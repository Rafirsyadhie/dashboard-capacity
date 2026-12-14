/**
 * Integration tests against the real API and the development PostgreSQL database.
 * They read data and check authorisation. Writes (sign-in sessions, audit entries, test
 * inventory rows and patching findings, password changes) are undone or harmless. Requires the seeded database
 * (npm run db:seed).
 */
import { inflateSync } from 'node:zlib';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Bulk delete backs the database up first; the tests must not write real backup files (only the newest 30 are kept).
vi.mock('../src/lib/backup.js', () => ({ backupDatabase: vi.fn(async () => 'D:/eos-backups/test-pre-bulk-delete.dump') }));
import '../src/config/env.js';
import '../src/routes.js';
import { createApp } from '../src/app.js';
import { SKIP_COLUMN } from '../src/domain/fields.js';
import { INVENTORY_COLUMNS, INVENTORY_SHEET } from '../src/domain/inventory.js';
import { hashPassword } from '../src/auth/password.js';
import { PATCHING_COLUMNS, PATCHING_FILE_COLUMNS } from '../src/domain/patching.js';
import { prepareOsInput } from '../src/domain/records/writer.js';
import { buildPreview as buildEosPreview } from '../src/modules/imports/import.service.js';
import { parseXlsx } from '../src/modules/imports/parser.js';
import { prisma } from '../src/lib/prisma.js';
import { Prisma } from '@prisma/client';
import { hwModelKey } from '../src/domain/hardware-models.js';
import { hwModelKeySql } from '../src/modules/inventory/query.js';

/** The text of a pdfmake PDF (standard fonts): inflates each content stream and joins every TJ (pdfmake writes one per word, its trailing space included). */
function pdfText(pdf) {
  const raw = pdf.toString('latin1');
  const lines = [];
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    let content;
    try {
      content = inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1');
    } catch {
      continue;
    }
    for (const tj of content.matchAll(/\[(.*?)\]\s*TJ/g)) {
      lines.push([...tj[1].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => Buffer.from(h[1], 'hex').toString('latin1')).join(''));
    }
  }
  return lines.join('');
}

let server;
let base = '';
/** Real ids from the seeded database (auto-increment ids change after a reseed). */
let recordId = 0;
let actionId = 0;
const cookies = {};
const PASSWORDS = {
  admin: process.env.SEED_ADMIN_PASSWORD ?? '',
  'cm.rina': process.env.SEED_CAPACITY_PASSWORD ?? '',
  'viewer.ops': process.env.SEED_VIEWER_PASSWORD ?? '',
  /** "Viewer · Patching" (Viewer split, 2026-11-27): created for the run and removed afterwards. */
  'zz.viewer.patch': process.env.SEED_VIEWER_PASSWORD ?? '',
};
const PATCH_VIEWER = 'zz.viewer.patch';

async function call(method, path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (opts.csrf !== false) headers['X-Requested-With'] = 'XMLHttpRequest';
  if (opts.as) headers.Cookie = cookies[opts.as];
  const res = await fetch(`${base}/api${path}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* binary or empty */
  }
  return { status: res.status, json: json, headers: res.headers };
}

/** A 1×1 PNG and a 1×1 GIF for the images on team notes (2026-12-14). */
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const GIF_1PX = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/** Posts a team note as the page does: multipart, text "body" and files "images" ([name, bytes, type]). */
async function postNote(as, path, body, files = []) {
  const form = new FormData();
  form.append('body', body);
  for (const [name, bytes, type] of files) form.append('images', new Blob([bytes], { type }), name);
  const res = await fetch(`${base}/api${path}`, { method: 'POST', headers: { Cookie: cookies[as], 'X-Requested-With': 'XMLHttpRequest' }, body: form });
  return { status: res.status, json: await res.json().catch(() => null) };
}

/** A GET as an <img> tag makes it (no X-Requested-With), returning the bytes. */
async function getImage(as, path) {
  const res = await fetch(`${base}/api${path}`, { headers: { Cookie: cookies[as] } });
  return { status: res.status, type: res.headers.get('content-type'), bytes: Buffer.from(await res.arrayBuffer()) };
}

/** Runs a file through the import wizard's steps: upload, analyze, preview, then commit unless told not to. */
async function wizardImport(as, kind, buffer, { fileName = 'import-test.xlsx', strategy = 'UPSERT', mapping = (cols) => cols, decisions = {}, commit = true } = {}) {
  const form = new FormData();
  form.append('category', kind);
  form.append('file', new Blob([buffer]), fileName);
  const res = await fetch(`${base}/api/imports`, { method: 'POST', headers: { Cookie: cookies[as], 'X-Requested-With': 'XMLHttpRequest' }, body: form });
  const upload = { status: res.status, json: await res.json() };
  if (res.status !== 201) return { upload };
  const batchId = upload.json.batchId;
  // The sheet with the most recognised columns, as the wizard picks it.
  const sheet = upload.json.sheets.reduce((x, y) => (y.recognised > x.recognised ? y : x));
  const analysis = await call('POST', `/imports/${batchId}/analyze`, { as, body: { sheetName: sheet.name, headerRow: sheet.headerRow } });
  const columns = mapping(analysis.json.columns.map((c) => ({ columnIndex: c.columnIndex, header: c.header, targetField: c.targetField })));
  const preview = await call('POST', `/imports/${batchId}/preview`, { as, body: { sheetName: analysis.json.sheetName, headerRow: analysis.json.headerRow, strategy, columns } });
  const rows = await call('GET', `/imports/${batchId}/preview/rows?pageSize=200`, { as });
  const result = commit ? await call('POST', `/imports/${batchId}/commit`, { as, body: { decisions, saveMapping: false } }) : null;
  return { batchId, upload, analysis, preview, rows, result };
}

/** Removes the imports a test made (an unfinished one is cancelled first, so its uploaded file goes too). */
async function dropImports(ids) {
  for (const id of ids) await call('POST', `/imports/${id}/cancel`, { as: 'cm.rina' });
  await prisma.importBatch.deleteMany({ where: { id: { in: ids } } });
}

beforeAll(async () => {
  recordId = (await prisma.eosRecord.findFirstOrThrow({ orderBy: { id: 'asc' } })).id;
  actionId = (await prisma.eosAction.findFirstOrThrow({ where: { eosRecordId: recordId, isPrimary: true } })).id;
  const patchRole = await prisma.role.findUniqueOrThrow({ where: { code: 'VIEWER_PATCHING' } });
  await prisma.user.deleteMany({ where: { username: PATCH_VIEWER } });
  await prisma.user.create({ data: { username: PATCH_VIEWER, fullName: 'Test Patching Viewer', roleId: patchRole.id, passwordHash: await hashPassword(PASSWORDS[PATCH_VIEWER]) } });
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
  for (const username of Object.keys(PASSWORDS)) {
    const res = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ username, password: PASSWORDS[username] }),
    });
    expect(res.status, `login ${username}`).toBe(200);
    cookies[username] = (res.headers.get('set-cookie') ?? '').split(';')[0];
  }
});

afterAll(async () => {
  await new Promise((r) => server.close(r));
  await prisma.user.deleteMany({ where: { username: PATCH_VIEWER } });
  await prisma.$disconnect();
});

describe('viewer roles (split 2026-11-27)', () => {
  it('Viewer · EOS sees EOS and the inventory but not Patching; Viewer · Patching sees Patching only', async () => {
    for (const p of ['/records?pageSize=1', '/inventory?pageSize=1', '/dashboard', '/hardware-models']) expect((await call('GET', p, { as: 'viewer.ops' })).status, `EOS viewer ${p}`).toBe(200);
    for (const p of ['/patching?pageSize=1', '/dashboard/patching', '/patching/recommendations']) expect((await call('GET', p, { as: 'viewer.ops' })).status, `EOS viewer ${p}`).toBe(403);
    for (const p of ['/patching?pageSize=1', '/dashboard/patching', `/patching/layout`]) expect((await call('GET', p, { as: PATCH_VIEWER })).status, `Patching viewer ${p}`).toBe(200);
    for (const p of ['/records?pageSize=1', '/inventory?pageSize=1', '/dashboard', '/hardware-models', `/records/${recordId}`, '/reports/os?format=csv', '/exports/records?category=OS&format=csv']) {
      expect((await call('GET', p, { as: PATCH_VIEWER })).status, `Patching viewer ${p}`).toBe(403);
    }
    // Neither viewer can write.
    expect((await call('POST', '/patching', { as: PATCH_VIEWER, body: { values: { ipAddress: '10.1.1.1', pluginName: 'x' } } })).status).toBe(403);
    // Admin and Capacity Management still see both.
    for (const who of ['admin', 'cm.rina']) for (const p of ['/patching?pageSize=1', '/records?pageSize=1']) expect((await call('GET', p, { as: who })).status, `${who} ${p}`).toBe(200);
    // Each viewer's report history only lists its own kind of report.
    const hist = (await call('GET', '/reports/history?pageSize=100', { as: PATCH_VIEWER })).json;
    expect(hist.items.every((i) => i.reportType === 'patching')).toBe(true);
    const eosHist = (await call('GET', '/reports/history?type=patching', { as: 'viewer.ops' })).json;
    expect(eosHist.total).toBe(0);
  });

  it('Viewer · EOS & Patching (2026-11-30) sees both, writes nothing; a typed team name is created once', async () => {
    const username = 'zz.viewer.all';
    const team = 'ZZ Test Team';
    await prisma.user.deleteMany({ where: { username } });
    await prisma.team.deleteMany({ where: { name: team } });
    try {
      const roleId = (await prisma.role.findUniqueOrThrow({ where: { code: 'VIEWER_ALL' } })).id;
      const password = PASSWORDS[PATCH_VIEWER];
      const created = await call('POST', '/users', { as: 'admin', body: { username, fullName: 'Test Both Viewer', roleId, teamName: `  ${team} `, password } });
      expect(created.status).toBe(201);
      expect(created.json.team.name).toBe(team);
      // Typing the same name again (other case) reuses the team instead of making a second one.
      const id = created.json.id;
      expect((await call('PATCH', `/users/${id}`, { as: 'admin', body: { teamName: team.toLowerCase() } })).status).toBe(200);
      expect(await prisma.team.count({ where: { name: team } })).toBe(1);
      expect((await call('PATCH', `/users/${id}`, { as: 'admin', body: { teamName: '' } })).json.changed).toEqual(['team']);

      const login = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ username, password }),
      });
      expect(login.status).toBe(200);
      cookies[username] = (login.headers.get('set-cookie') ?? '').split(';')[0];
      for (const p of ['/records?pageSize=1', '/inventory?pageSize=1', '/dashboard', '/patching?pageSize=1', '/dashboard/patching']) {
        expect((await call('GET', p, { as: username })).status, `both viewer ${p}`).toBe(200);
      }
      for (const p of ['/patching/recommendations', '/settings/recommendation']) expect((await call('GET', p, { as: username })).status, `both viewer ${p}`).toBe(403);
      expect((await call('POST', '/patching', { as: username, body: { values: { ipAddress: '10.1.1.1', pluginName: 'x' } } })).status).toBe(403);
      expect((await call('GET', '/users', { as: username })).status).toBe(403);
      // Settings → Viewer access lists all three viewer roles.
      const access = (await call('GET', '/settings/access', { as: 'admin' })).json;
      expect(access.roles.map((r) => r.code)).toEqual(['VIEWER', 'VIEWER_PATCHING', 'VIEWER_ALL']);
    } finally {
      delete cookies[username];
      await prisma.user.deleteMany({ where: { username } });
      await prisma.team.deleteMany({ where: { name: team } });
    }
  });
});

describe('authentication', () => {
  it('rejects anonymous access to every protected endpoint', async () => {
    for (const p of ['/records', '/inventory', '/patching', '/dashboard', '/imports', '/reports/types', '/users', '/audit', '/settings/recommendation']) {
      expect((await call('GET', p)).status, p).toBe(401);
    }
  });
  it('requires the CSRF header on state-changing requests', async () => {
    expect((await call('POST', '/auth/login', { body: { username: 'x', password: 'y' }, csrf: false })).status).toBe(403);
  });
  it('returns the same error for unknown users and wrong passwords', async () => {
    try {
      const a = await call('POST', '/auth/login', { body: { username: 'nobody-here', password: 'x' } });
      const b = await call('POST', '/auth/login', { body: { username: 'cm.bayu', password: 'wrong-password' } });
      expect(a.status).toBe(401);
      expect(b.status).toBe(401);
      expect(a.json.error).toBe(b.json.error);
    } finally {
      // A failed attempt counts towards the lockout; reset it so repeated test runs never lock the demo account.
      await prisma.user.update({ where: { username: 'cm.bayu' }, data: { failedLoginCount: 0, lockedUntil: null } });
    }
  });
});

describe('role-based authorisation (enforced by the API)', () => {
  const writes = () => [
    ['POST', '/records', { category: 'OS', values: { assetName: 'x' } }],
    ['PATCH', `/records/${recordId}`, { values: { pic: 'x' } }],
    ['POST', `/records/${recordId}/notes`, { body: 'x' }],
    ['PATCH', `/actions/${actionId}`, { status: 'COMPLETED' }],
    ['POST', '/actions', { eosRecordId: recordId, title: 'x' }],
    ['POST', '/imports/1/commit', {}],
    ['PUT', '/settings/recommendation', {}],
    ['PUT', '/settings/value-mappings', { mappingType: 'ACTION_STATUS', sourceValue: 'x', standardValue: 'COMPLETED' }],
    ['PUT', '/settings/access', { permission: 'reports.export', enabled: false }],
    // Never a real password here: a broken permission check must not empty the development database.
    ['POST', '/settings/data/clear', { scopes: ['os'], password: 'not-the-password' }],
    ['POST', '/users', {}],
    ['PATCH', '/users/1', { isActive: false }],
  ];
  it('lets a viewer read', async () => {
    for (const p of ['/records?category=OS', `/records/${recordId}`, '/dashboard']) {
      expect((await call('GET', p, { as: 'viewer.ops' })).status, p).toBe(200);
    }
  });
  it('shows recommendations to administrators and Capacity Management, not to viewers (2026-11-30)', async () => {
    for (const p of ['/settings/recommendation', '/settings/patching-scoring', '/patching/recommendations', '/patching/recommendations/rules']) {
      expect((await call('GET', p, { as: 'cm.rina' })).status, `capacity ${p}`).toBe(200);
      for (const viewer of ['viewer.ops', PATCH_VIEWER]) expect((await call('GET', p, { as: viewer })).status, `${viewer} ${p}`).toBe(403);
    }
    // EOS record: viewers keep priority, score and phase but get no advice.
    const full = (await call('GET', `/records/${recordId}`, { as: 'cm.rina' })).json.recommendation;
    expect(full).toHaveProperty('nextStep');
    expect(full).toHaveProperty('reasons');
    const limited = (await call('GET', `/records/${recordId}`, { as: 'viewer.ops' })).json.recommendation;
    expect(limited).toMatchObject({ priority: full.priority, score: full.score, phase: full.phase });
    for (const k of ['nextStep', 'reasons', 'suggestedStartDate', 'recommendedTargetDate', 'rulesVersion']) expect(limited, k).not.toHaveProperty(k);
    const row = (await call('GET', '/records?pageSize=1', { as: 'viewer.ops' })).json.items [0];
    expect(row).toHaveProperty('priority');
    for (const k of ['nextStep', 'reasons', 'suggestedStartDate', 'recommendedTargetDate', 'recommendedAction']) expect(row, k).not.toHaveProperty(k);
    // Exports by a viewer leave the recommendation columns out.
    const csv = (who) => fetch(`${base}/api/exports/records?category=OS&format=csv`, { headers: { Cookie: cookies[who] } }).then((r) => r.text());
    expect((await csv('cm.rina')).split(/\r?\n/)[0]).toContain('Next step (app)');
    const viewerHeader = (await csv('viewer.ops')).split(/\r?\n/)[0];
    expect(viewerHeader).toContain('Priority (app)');
    expect(viewerHeader).not.toMatch(/Next step|Suggested start|Recommended/);
    // Patching finding: no recommendation, suggested start or finish-by for a viewer.
    const findingId = (await call('GET', '/patching?pageSize=1', { as: 'cm.rina' })).json.items [0]?.id;
    if (findingId) {
      expect((await call('GET', `/patching/${findingId}`, { as: 'cm.rina' })).json.recommendation).not.toBeNull();
      const f = (await call('GET', `/patching/${findingId}`, { as: PATCH_VIEWER })).json;
      expect(f.recommendation).toBeNull();
      expect(f).toHaveProperty('priority');
      for (const k of ['suggestedStart', 'recommendedFinish']) expect(f, k).not.toHaveProperty(k);
    }
  });
  it('blocks every write and admin endpoint for a viewer', async () => {
    for (const [m, p, body] of writes()) expect((await call(m, p, { as: 'viewer.ops', body })).status, `${m} ${p}`).toBe(403);
    for (const p of ['/users', '/audit', '/imports']) expect((await call('GET', p, { as: 'viewer.ops' })).status, p).toBe(403);
  });
  it('gives Capacity Management operations but not user or settings administration', async () => {
    expect((await call('GET', '/audit', { as: 'cm.rina' })).status).toBe(200);
    expect((await call('GET', '/imports', { as: 'cm.rina' })).status).toBe(200);
    expect((await call('GET', '/users', { as: 'cm.rina' })).status).toBe(403);
    expect((await call('PUT', '/settings/recommendation', { as: 'cm.rina', body: {} })).status).toBe(403);
  });
  it('lets an administrator manage users but not lock themselves out', async () => {
    expect((await call('GET', '/users', { as: 'admin' })).status).toBe(200);
    const me = (await prisma.user.findUniqueOrThrow({ where: { username: 'admin' } })).id;
    expect((await call('PATCH', `/users/${me}`, { as: 'admin', body: { isActive: false } })).status).toBe(400);
    expect((await call('DELETE', `/users/${me}`, { as: 'admin' })).status).toBe(400);
  });

  it('deletes an unused user for good and hides a user with history (2026-12-09)', async () => {
    const names = ['zz.del.fresh', 'zz.del.used'];
    await prisma.user.deleteMany({ where: { username: { in: names } } });
    try {
      const roleId = (await prisma.role.findUniqueOrThrow({ where: { code: 'VIEWER' } })).id;
      const password = PASSWORDS['viewer.ops'];
      const ids = [];
      for (const username of names) {
        const r = await call('POST', '/users', { as: 'admin', body: { username, fullName: `Test ${username}`, email: `${username}@example.local`, roleId, password } });
        expect(r.status).toBe(201);
        ids.push(r.json.id);
      }
      // History: having signed in once is enough to keep the row.
      await prisma.user.update({ where: { id: ids[1] }, data: { lastLoginAt: new Date() } });

      expect((await call('GET', `/users/${ids[0]}/delete-check`, { as: 'admin' })).json.mode).toBe('remove');
      expect((await call('GET', `/users/${ids[1]}/delete-check`, { as: 'cm.rina' })).status).toBe(403);
      expect((await call('DELETE', `/users/${ids[0]}`, { as: 'admin' })).json.mode).toBe('remove');
      expect(await prisma.user.findUnique({ where: { id: ids[0] } })).toBeNull();

      expect((await call('GET', `/users/${ids[1]}/delete-check`, { as: 'admin' })).json.mode).toBe('hide');
      expect((await call('DELETE', `/users/${ids[1]}`, { as: 'admin' })).json.mode).toBe('hide');
      const hidden = await prisma.user.findUniqueOrThrow({ where: { id: ids[1] } });
      expect(hidden.fullName).toBe('Test zz.del.used (deleted)');
      expect(hidden.email).toBeNull();
      expect(hidden.isActive).toBe(false);
      expect(hidden.deletedAt).not.toBeNull();
      // Gone from the list, cannot be edited or deleted again, cannot sign in.
      expect((await call('GET', '/users', { as: 'admin' })).json.users.some((u) => u.id === ids[1])).toBe(false);
      expect((await call('PATCH', `/users/${ids[1]}`, { as: 'admin', body: { isActive: true } })).status).toBe(404);
      expect((await call('DELETE', `/users/${ids[1]}`, { as: 'admin' })).status).toBe(404);
      const login = await call('POST', '/auth/login', { body: { username: names[1], password } });
      expect(login.status).toBe(401);

      // The fresh username is free again; the hidden one stays reserved (any case).
      const again = await call('POST', '/users', { as: 'admin', body: { username: names[0], fullName: 'Test again', roleId, password } });
      expect(again.status).toBe(201);
      const reuse = await call('POST', '/users', { as: 'admin', body: { username: names[1].toUpperCase(), fullName: 'Test reuse', roleId, password } });
      expect(reuse.status).toBe(409);
      expect(reuse.json.error ?? reuse.json.message).toMatch(/deleted user/);
    } finally {
      await prisma.user.deleteMany({ where: { username: { in: names } } });
    }
  });
});

/**
 * Settings → Data (2026-12-07). Only the refusals are tested here, never an actual clear: these
 * tests run against the development database. The removal itself was checked on a copy.
 */
describe('emptying data (Settings → Empty data)', () => {
  it('shows administrators what each module would remove', async () => {
    const r = await call('GET', '/settings/data', { as: 'admin' });
    expect(r.status).toBe(200);
    for (const c of ['OS', 'DB', 'HW']) expect(r.json[c.toLowerCase()].total, c).toBe(await prisma.eosRecord.count({ where: { category: c } }));
    expect(r.json.inventory.total).toBe(await prisma.inventoryItem.count());
    // Inventory by page (2026-12-09): Operating System = every row, DB and Hardware = their pages' rows.
    expect(r.json.inventory_os.total).toBe(r.json.inventory.total);
    for (const [scope, view] of [['inventory_db', 'db'], ['inventory_hw', 'hardware']]) {
      expect(r.json[scope].total, scope).toBe((await call('GET', `/inventory?view=${view}&pageSize=1`, { as: 'admin' })).json.total);
    }
    expect(r.json.patching.total).toBe(await prisma.patchingItem.count());
    // Emptying Patching or every inventory row also removes its import history (2026-12-10).
    expect(r.json.patching.imports).toBe(await prisma.importBatch.count({ where: { category: 'PATCHING' } }));
    expect(r.json.inventory_os.imports).toBe(await prisma.importBatch.count({ where: { category: 'INVENTORY' } }));
    expect(r.json.hw.demoHardwareModels).toBe(await prisma.hardwareModelEos.count({ where: { origin: 'SEED' } }));
  });
  it('is for administrators only', async () => {
    expect((await call('GET', '/settings/data', { as: 'cm.rina' })).status).toBe(403);
    expect((await call('POST', '/settings/data/clear', { as: 'cm.rina', body: { scopes: ['os'], password: 'not-the-password' } })).status).toBe(403);
  });
  // Only wrong passwords are ever sent to /data/clear: the real one would empty the development database.
  it('refuses a wrong or missing password or an unknown module, and removes nothing (2026-12-09)', async () => {
    const before = await prisma.eosRecord.count();
    const wrong = await call('POST', '/settings/data/clear', { as: 'admin', body: { scopes: ['os'], password: 'not-the-password' } });
    expect(wrong.status).toBe(400);
    expect(wrong.json.error).toBe('Wrong password.');
    expect((await call('POST', '/settings/data/clear', { as: 'admin', body: { scopes: ['os'], confirm: 'DELETE' } })).status).toBe(400);
    expect((await call('POST', '/settings/data/clear', { as: 'admin', body: { scopes: ['os'], password: '' } })).status).toBe(400);
    expect((await call('POST', '/settings/data/clear', { as: 'admin', body: { scopes: ['users'], password: 'not-the-password' } })).status).toBe(400);
    expect((await call('POST', '/settings/data/clear', { as: 'admin', body: { scopes: ['eos'], password: 'not-the-password' } })).status).toBe(400);
    expect((await call('POST', '/settings/data/clear', { as: 'admin', body: { scopes: ['inventory'], password: 'not-the-password' } })).status).toBe(400);
    const inv = await call('POST', '/settings/data/clear', { as: 'admin', body: { scopes: ['inventory_db', 'inventory_hw'], password: 'not-the-password' } });
    expect(inv.json.error).toBe('Wrong password.');
    expect((await call('POST', '/settings/data/clear', { as: 'admin', body: { scopes: [], password: 'not-the-password' } })).status).toBe(400);
    expect(await prisma.eosRecord.count()).toBe(before);
    expect(await prisma.inventoryItem.count()).toBeGreaterThan(0);
  });
  it('checks the password before the checklist without removing anything', async () => {
    const before = await prisma.eosRecord.count();
    expect((await call('POST', '/settings/data/check-password', { as: 'admin', body: { password: 'not-the-password' } })).status).toBe(400);
    expect((await call('POST', '/settings/data/check-password', { as: 'admin', body: { password: PASSWORDS.admin } })).status).toBe(200);
    expect((await call('POST', '/settings/data/check-password', { as: 'cm.rina', body: { password: PASSWORDS['cm.rina'] } })).status).toBe(403);
    expect(await prisma.eosRecord.count()).toBe(before);
  });
});

describe('bulk delete (2026-12-09)', () => {
  it('needs the edit permission, at least one id, and ids that exist', async () => {
    for (const path of ['/records', '/patching', '/inventory']) {
      expect((await call('POST', `${path}/bulk-delete`, { as: 'viewer.ops', body: { ids: [1] } })).status, path).toBe(403);
      expect((await call('POST', `${path}/bulk-delete`, { as: 'cm.rina', body: { ids: [] } })).status, path).toBe(400);
      expect((await call('POST', `${path}/bulk-delete`, { as: 'cm.rina', body: { ids: ['x'] } })).status, path).toBe(400);
      expect((await call('POST', `${path}/bulk-delete`, { as: 'cm.rina', body: { ids: [2_000_000_000] } })).status, path).toBe(404);
    }
  });
  it('deletes the ticked inventory rows and patching findings, each with its own audit entry', async () => {
    const stamp = Date.now();
    const inv = [];
    for (const n of [1, 2]) {
      const r = await call('POST', '/inventory', { as: 'cm.rina', body: { values: { hostname: `zz-bulk-${stamp}-${n}`, ipAddress: `10.250.249.${n}`, application: 'zz bulk test' } } });
      expect(r.status).toBe(201);
      inv.push(Number(r.json.id));
    }
    const fnd = [];
    for (const n of [1, 2]) {
      const r = await call('POST', '/patching', { as: 'cm.rina', body: { values: { ipAddress: '10.250.250.250', pluginName: `zz bulk ${stamp} ${n}` } } });
      expect(r.status).toBe(201);
      fnd.push(Number(r.json.id));
    }
    const a = await call('POST', '/inventory/bulk-delete', { as: 'cm.rina', body: { ids: inv } });
    expect(a.status).toBe(200);
    expect(a.json).toEqual({ deleted: 2, backupFile: 'D:/eos-backups/test-pre-bulk-delete.dump' });
    expect(await prisma.inventoryItem.count({ where: { id: { in: inv } } })).toBe(0);
    const b = await call('POST', '/patching/bulk-delete', { as: 'cm.rina', body: { ids: fnd } });
    expect(b.json.deleted).toBe(2);
    expect(await prisma.patchingItem.count({ where: { id: { in: fnd } } })).toBe(0);
    const audits = await prisma.auditLog.findMany({ where: { OR: [{ action: 'INVENTORY_DELETE', entityId: { in: inv.map(String) } }, { action: 'PATCHING_DELETE', entityId: { in: fnd.map(String) } }] } });
    expect(audits).toHaveLength(4);
    for (const e of audits) expect(e.summary).toContain('(bulk delete of 2, backup test-pre-bulk-delete.dump)');
  });
});

describe('input handling', () => {
  it('treats SQL-like search input as plain text', async () => {
    const r = await call('GET', `/records?q=${encodeURIComponent("' OR 1=1 -- ")}`, { as: 'viewer.ops' });
    expect(r.status).toBe(200);
    expect(r.json.total).toBe(0);
  });
  it('validates input and reports field errors', async () => {
    const r = await call('PATCH', `/actions/${actionId}`, { as: 'cm.rina', body: { progressPercent: 250 } });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.json.details)).toContain('progressPercent');
  });
  it('rejects unknown report types', async () => {
    expect((await call('GET', '/reports/nope', { as: 'cm.rina' })).status).toBe(400);
  });
});

describe('data integrity', () => {
  it('dashboard totals reconcile with the database', async () => {
    const total = await prisma.eosRecord.count();
    const d = (await call('GET', '/dashboard', { as: 'viewer.ops' })).json;
    expect(d.kpis.total.total).toBe(total);
    expect(d.byActionStatus.reduce((s, r) => s + r.total, 0)).toBe(total);
    const list = await call('GET', '/records?pageSize=1', { as: 'viewer.ops' });
    expect(list.json.total).toBe(total);
  });
  it('heatmap: 24 months of the EOS report from this month, counts matching the records', async () => {
    const d = (await call('GET', '/dashboard', { as: 'viewer.ops' })).json;
    expect(d.byMonth).toHaveLength(24);
    expect(d.byMonth[0].month).toBe(d.asOf.slice(0, 7));
    const from = new Date(`${d.byMonth[0].month}-01T00:00:00Z`);
    const until = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 24, 1));
    for (const category of ['OS', 'DB', 'HW']) {
      const n = await prisma.eosRecord.count({ where: { category, eosDate: { gte: from, lt: until } } });
      expect(d.byMonth.reduce((sum, m) => sum + m[category], 0), category).toBe(n);
    }
  });
  it('heatmap buttons (2026-12-10): the status groups add up to All, and a cell opens the same records', async () => {
    const d = (await call('GET', '/dashboard', { as: 'viewer.ops' })).json;
    const groups = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];
    for (const [i, m] of d.byMonth.entries()) {
      for (const c of ['OS', 'DB', 'HW']) expect(groups.reduce((sum, g) => sum + d.byMonthGroup[g][i][c], 0), `${m.month} ${c}`).toBe(m[c]);
    }
    const statusOf = { NOT_STARTED: [null, 'NOT_STARTED', 'UNMAPPED'], IN_PROGRESS: ['IN_PROGRESS', 'PENDING', 'ON_HOLD'], COMPLETED: ['COMPLETED'] };
    for (const g of groups) {
      const cell = d.byMonthGroup[g].find((m) => m.OS > 0);
      if (!cell) continue;
      const [y, mo] = cell.month.split('-').map(Number);
      const last = new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
      const list = await call('GET', `/records?category=OS&eosFrom=${cell.month}-01&eosTo=${last}&statusGroup=${g}&pageSize=100`, { as: 'viewer.ops' });
      expect(list.json.total, `${g} ${cell.month}`).toBe(cell.OS);
      for (const r of list.json.items) expect(statusOf[g], `${g} record ${r.id}`).toContain(r.actionStatus ?? null);
    }
  });

  it('computes Q EOES and Q Penyelesaian from EOS OS Date and Timeline', async () => {
    const label = (iso) => (iso ? `${iso.slice(2, 4)}-Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1}` : null);
    const list = await call('GET', '/records?category=OS&pageSize=200', { as: 'viewer.ops' });
    const items = list.json.items;
    expect(items.length).toBeGreaterThan(0);
    for (const r of items) {
      expect(r.sheet.qEoes, `record ${r.id}`).toBe(label(r.sheet.eosDate));
      expect(r.sheet.qPenyelesaian, `record ${r.id}`).toBe(label(r.sheet.timeline));
    }
    const withTimeline = items.find((r) => r.sheet.timeline);
    const detail = await call('GET', `/records/${withTimeline.id}`, { as: 'viewer.ops' });
    expect(detail.json.os).toMatchObject({ qEoes: withTimeline.sheet.qEoes, qPenyelesaian: withTimeline.sheet.qPenyelesaian });
    const layout = await call('GET', '/records/layout?category=OS', { as: 'viewer.ops' });
    expect(layout.json.columns.slice(10, 13).map((c) => c.header)).toEqual(['EOS OS Date', 'Q EOES', 'Q Penyelesaian']);
    // IP Address is the leftmost table column on EOS OS and in every inventory view.
    expect(layout.json.columns.slice(0, 3).map((c) => c.header)).toEqual(['IP Address', 'Fullname', 'Hostname']);
    for (const view of ['server', 'db', 'hardware']) {
      const inv = await call('GET', `/inventory/layout?view=${view}`, { as: 'viewer.ops' });
      expect(inv.json.columns.slice(0, 3).map((c) => c.header), view).toEqual(['IP Address', 'Fullname', 'Hostname']);
    }
  });

  it('names the EOS date EOS OS/DB/HW Date in the import templates and the record fields', async () => {
    for (const category of ['OS', 'DB', 'HW']) {
      const res = await fetch(`${base}/api/imports/template?category=${category}`, { headers: { Cookie: cookies['cm.rina'] } });
      expect(res.status, category).toBe(200);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await res.arrayBuffer());
      const header = wb.worksheets[0].getRow(1).values.slice(1);
      expect(header, category).toContain(`EOS ${category} Date`);
      expect(header.some((h) => /EOES/.test(String(h)) && h !== 'Q EOES' && h !== 'EOES/Nearly?'), category).toBe(false);
      const fields = (await call('GET', `/records/fields?category=${category}`, { as: 'viewer.ops' })).json;
      expect(fields.find((f) => f.key === 'eosDate'), category).toMatchObject({ label: `EOS ${category} Date`, sourceHeader: `EOS ${category} Date` });
    }
  });

  it('every record has exactly one primary follow-up and a recommendation', async () => {
    const [noPrimary, multiPrimary, noRec] = await Promise.all([
      prisma.$queryRaw`SELECT COUNT(*) AS n FROM eos_records r WHERE NOT EXISTS (SELECT 1 FROM eos_actions a WHERE a.eos_record_id = r.id AND a.is_primary)`,
      prisma.$queryRaw`SELECT COUNT(*) AS n FROM (SELECT eos_record_id FROM eos_actions WHERE is_primary GROUP BY eos_record_id HAVING COUNT(*) > 1) x`,
      prisma.$queryRaw`SELECT COUNT(*) AS n FROM eos_records r LEFT JOIN eos_recommendations rec ON rec.eos_record_id = r.id WHERE rec.eos_record_id IS NULL`,
    ]);
    expect(Number(noPrimary[0].n)).toBe(0);
    expect(Number(multiPrimary[0].n)).toBe(0);
    expect(Number(noRec[0].n)).toBe(0);
  });
  it('category detail rows match their category', async () => {
    const [osWrong, dbWrong] = await Promise.all([
      prisma.$queryRaw`SELECT COUNT(*) AS n FROM os_details d JOIN eos_records r ON r.id = d.eos_record_id WHERE r.category <> 'OS'`,
      prisma.$queryRaw`SELECT COUNT(*) AS n FROM database_details d JOIN eos_records r ON r.id = d.eos_record_id WHERE r.category <> 'DB'`,
    ]);
    expect(Number(osWrong[0].n)).toBe(0);
    expect(Number(dbWrong[0].n)).toBe(0);
  });
  it('derived year and quarter always agree with the EOS date', async () => {
    const rows = await prisma.$queryRaw`SELECT COUNT(*) AS n FROM eos_records WHERE eos_date IS NOT NULL AND (eos_year <> EXTRACT(YEAR FROM eos_date) OR eos_quarter <> EXTRACT(QUARTER FROM eos_date))`;
    expect(Number(rows[0].n)).toBe(0);
  });
  it('no stored status is ever "overdue": it is derived', async () => {
    const statuses = await prisma.eosAction.groupBy({ by: ['status'], _count: true });
    expect(statuses.map((s) => s.status)).not.toContain('OVERDUE');
  });
  it('inventory rows always carry the normalised IP of their IP_Address', async () => {
    const rows = await prisma.$queryRaw`SELECT COUNT(*) AS n FROM inventory_items WHERE ip_address_normalized IS NOT NULL AND ip_address_normalized <> ip_address AND ip_address NOT LIKE '%,%'`;
    expect(Number(rows[0].n)).toBe(0);
  });
});

describe('deleting an EOS record', () => {
  it('only Capacity Management can delete; everything of the record goes, the audit keeps the values', async () => {
    const name = `zz-test-delete-${Date.now()}.example.local`;
    // Every identifier column of the sheet is required (2026-11-30): OS needs Fullname, IP_Address and SerialNumber.
    const partial = await call('POST', '/records', { as: 'cm.rina', body: { category: 'OS', values: { assetName: name, ipAddress: '10.251.1.1' } } });
    expect(partial.status).toBe(400);
    expect(partial.json.details).toEqual([{ path: 'serialNumber', message: 'Serial Number is required' }]);
    const created = await call('POST', '/records', { as: 'cm.rina', body: { category: 'OS', values: { assetName: name, ipAddress: '10.251.1.1', serialNumber: 'ZZDELTEST1', osNormalized: 'Windows Server 2016', eosDate: '2027-01-12' } } });
    expect(created.status).toBe(201);
    const id = Number(created.json.id);
    try {
      const cleared = await call('PATCH', `/records/${id}`, { as: 'cm.rina', body: { values: { ipAddress: null } } });
      expect(cleared.status).toBe(400);
      expect(cleared.json.details).toEqual([{ path: 'ipAddress', message: 'IP Address is required' }]);
      // OS_Normalized is split into OS and OS Version.
      const detail = await call('GET', `/records/${id}`, { as: 'viewer.ops' });
      expect(detail.json.os).toMatchObject({ osName: 'Windows Server', osVersion: '2016', osNormalized: 'Windows Server 2016' });
      expect((await call('PATCH', `/records/${id}`, { as: 'cm.rina', body: { values: { osVersion: '2019' } } })).status).toBe(200);
      const edited = (await call('GET', `/records/${id}`, { as: 'viewer.ops' })).json;
      expect(edited.os).toMatchObject({ osName: 'Windows Server', osVersion: '2019', osNormalized: 'Windows Server 2019' });
      // Edit record shows in Monitoring history with the sheet header, also for viewers (2026-11-30).
      expect(edited.history).toContainEqual(expect.objectContaining({ changeType: 'RECORD_EDITED', fieldName: 'osVersion', fieldLabel: 'OS Version', oldValue: '2016', newValue: '2019' }));
      // Values the app derives (OS Normalized) are not listed; they only repeat the edited column.
      expect(edited.history.some((h) => h.fieldName === 'osNormalized')).toBe(false);
      expect((await call('POST', `/records/${id}/notes`, { as: 'cm.rina', body: { body: 'test note' } })).status).toBe(201);
      // The note keeps the priority and follow-up status shown on the page when it was written (2026-11-27).
      const withNote = (await call('GET', `/records/${id}`, { as: 'viewer.ops' })).json;
      expect(withNote.notes[0]).toMatchObject({ priority: withNote.recommendation.priority, status: withNote.displayStatus });
      expect(withNote.notes[0].priority).toBeTruthy();
      // Images on a note (2026-12-14): several per note, or an image-only note; the type is read from the bytes.
      expect((await postNote('cm.rina', `/records/${id}/notes`, 'Screenshot dari vendor', [['bukti 1.png', PNG_1PX, 'image/png'], ['bukti-é.gif', GIF_1PX, 'image/gif']])).status).toBe(201);
      expect((await postNote('cm.rina', `/records/${id}/notes`, '', [['only.png', PNG_1PX, 'image/png']])).status).toBe(201);
      expect((await postNote('cm.rina', `/records/${id}/notes`, '   ')).status).toBe(400);
      const fake = await postNote('cm.rina', `/records/${id}/notes`, 'x', [['script.png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 'image/png']]);
      expect(fake.status).toBe(400);
      expect(fake.json.error).toContain('script.png');
      expect((await postNote('cm.rina', `/records/${id}/notes`, 'x', Array.from({ length: 11 }, (_, i) => [`p${i}.png`, PNG_1PX, 'image/png']))).status).toBe(400);
      expect((await postNote('cm.rina', `/records/${id}/notes`, 'x', [['big.png', Buffer.concat([PNG_1PX, Buffer.alloc(5 * 1024 * 1024)]), 'image/png']])).status).toBe(413);
      expect((await postNote('viewer.ops', `/records/${id}/notes`, 'x', [['a.png', PNG_1PX, 'image/png']])).status).toBe(403);
      const imaged = (await call('GET', `/records/${id}`, { as: 'viewer.ops' })).json;
      expect(imaged.notes[0]).toMatchObject({ body: '', images: [expect.objectContaining({ fileName: 'only.png' })] });
      expect(imaged.notes[1].body).toBe('Screenshot dari vendor');
      expect(imaged.notes[1].images.map((i) => i.fileName)).toEqual(['bukti 1.png', 'bukti-é.gif']);
      const [png, gif] = imaged.notes[1].images;
      expect(png.url).toBe(`/records/${id}/note-images/${png.id}`);
      const shown = await getImage('viewer.ops', png.url);
      expect(shown).toMatchObject({ status: 200, type: 'image/png' });
      expect(shown.bytes.equals(PNG_1PX)).toBe(true);
      expect((await getImage('viewer.ops', gif.url)).type).toBe('image/gif');
      // Only through its own record, and only for users who can open EOS records.
      expect((await getImage('viewer.ops', `/records/${recordId}/note-images/${png.id}`)).status).toBe(404);
      expect((await getImage(PATCH_VIEWER, png.url)).status).toBe(403);
      const imageAudit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'NOTE_ADD', entityId: String(id), summary: { contains: '2 images' } }, include: { changes: true } });
      expect(imageAudit.changes.find((c) => c.fieldName === 'images')?.newValue).toBe('bukti 1.png, bukti-é.gif');
      const eosImageIds = [...imaged.notes[0].images, png, gif].map((i) => i.id);
      expect((await call('DELETE', `/records/${id}`, { as: 'viewer.ops' })).status).toBe(403);
      expect((await call('DELETE', `/records/${id}`, { as: 'cm.rina', csrf: false })).status).toBe(403);
      expect((await call('DELETE', `/records/${id}`, { as: 'cm.rina' })).status).toBe(204);
      expect((await call('GET', `/records/${id}`, { as: 'viewer.ops' })).status).toBe(404);
      expect((await call('DELETE', `/records/${id}`, { as: 'cm.rina' })).status).toBe(404);
      expect(await prisma.eosRecordNote.count({ where: { eosRecordId: id } })).toBe(0);
      expect(await prisma.eosRecordNoteImage.count({ where: { id: { in: eosImageIds } } })).toBe(0);
      expect(await prisma.eosAction.count({ where: { eosRecordId: id } })).toBe(0);
      expect(await prisma.infrastructureAsset.count({ where: { assetName: name } })).toBe(0);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'RECORD_DELETE', entityId: String(id) }, include: { changes: true } });
      expect(audit.username).toBe('cm.rina');
      expect(audit.changes.find((c) => c.fieldName === 'assetName')).toMatchObject({ oldValue: name, newValue: null });
      expect(audit.changes.find((c) => c.fieldName === 'eosDate')?.oldValue).toBe('2027-01-12');
    } finally {
      await prisma.eosRecord.deleteMany({ where: { asset: { assetName: name } } });
      await prisma.infrastructureAsset.deleteMany({ where: { assetName: name } });
    }
  });
});

describe('Tindak Lanjut and Status from the dropdown lists (2026-12-09)', () => {
  it('stores the choice name, keeps a value not in the list as written, and counts it like an import does', async () => {
    const created = await call('POST', '/actions', { as: 'cm.rina', body: { eosRecordId: recordId, title: `zz-test-typed-${Date.now()}`, tindakLanjut: 'decommission', summaryStatus: '2. done' } });
    expect(created.status).toBe(201);
    const id = Number(created.json.id);
    const read = async () => {
      const d = (await call('GET', `/records/${recordId}`, { as: 'cm.rina' })).json
      return d.actions.find((a) => a.id === id);
    };
    try {
      // "decommission" is read as Terminate and "2. done" as Done: rows store the choice's name, Done with the Tindak Lanjut.
      expect(await read()).toMatchObject({ tindakLanjutRaw: 'Terminate', mitigationType: 'TERMINATE', sourceStatus: 'Done Terminate', status: 'COMPLETED' });
      expect((await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { tindakLanjut: 'Upgrade In Place', summaryStatus: 'zz lagi dikerjakan' } })).status).toBe(200);
      expect(await read()).toMatchObject({ tindakLanjutRaw: 'Upgrade', mitigationType: 'UPGRADE', sourceStatus: 'zz lagi dikerjakan', status: 'UNMAPPED' });
      expect((await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { tindakLanjut: 'zz migrasi', summaryStatus: '' } })).status).toBe(200);
      expect(await read()).toMatchObject({ tindakLanjutRaw: 'zz migrasi', mitigationType: 'UNDECIDED', sourceStatus: null, status: 'NOT_STARTED' });
      expect((await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { tindakLanjut: null } })).status).toBe(200);
      expect(await read()).toMatchObject({ tindakLanjutRaw: null, mitigationType: 'UNDECIDED' });
      // The old enum fields are no longer accepted as a way around the text.
      expect((await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { status: 'COMPLETED' } })).status).toBe(200);
      expect((await read()).status).toBe('NOT_STARTED');
    } finally {
      await call('DELETE', `/actions/${id}`, { as: 'cm.rina' });
    }
  });
});

describe('Done follows the Tindak Lanjut (team rule, 2026-12-10)', () => {
  it('EOS: Done needs a Tindak Lanjut, is saved as "Done " + it, and follows its changes', async () => {
    const stamp = Date.now();
    const title = `zz-test-done-${stamp}`;
    const noTl = await call('POST', '/actions', { as: 'cm.rina', body: { eosRecordId: recordId, title, summaryStatus: 'Done' } });
    expect(noTl.status).toBe(400);
    expect(noTl.json.details).toEqual([{ path: 'summaryStatus', message: 'Choose a Tindak Lanjut first' }]);
    const created = await call('POST', '/actions', { as: 'cm.rina', body: { eosRecordId: recordId, title, tindakLanjut: 'Upgrade', summaryStatus: 'Done' } });
    expect(created.status).toBe(201);
    const id = Number(created.json.id);
    const read = () => prisma.eosAction.findUnique({ where: { id } });
    let optionId;
    try {
      const first = await read();
      expect(first).toMatchObject({ sourceStatus: 'Done Upgrade', status: 'COMPLETED' });
      // A new Tindak Lanjut renames the Done; it stays completed since the same day.
      expect((await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { tindakLanjut: 'Terminate' } })).status).toBe(200);
      const moved = await read();
      expect(moved).toMatchObject({ sourceStatus: 'Done Terminate', status: 'COMPLETED', mitigationType: 'TERMINATE' });
      expect(moved.completedAt).toEqual(first.completedAt);
      const cleared = await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { tindakLanjut: null } });
      expect(cleared.status).toBe(400);
      expect(cleared.json.details).toEqual([{ path: 'tindakLanjut', message: 'Done needs a Tindak Lanjut' }]);

      // Settings: renaming or deleting the Tindak Lanjut choice renames the Done text too.
      const add = await call('POST', '/settings/dropdowns/EOS_TINDAK_LANJUT/options', { as: 'admin', body: { label: `ZZ Opsi ${stamp}`, countsAs: 'UPGRADE' } });
      expect(add.status).toBe(201);
      const lists = Object.fromEntries((await call('GET', '/settings/dropdowns', { as: 'admin' })).json.lists.map((l) => [l.key, l]));
      optionId = lists.EOS_TINDAK_LANJUT.options.find((o) => o.label === `ZZ Opsi ${stamp}`).id;
      expect((await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { tindakLanjut: `zz opsi ${stamp}` } })).status).toBe(200);
      expect((await read()).sourceStatus).toBe(`Done ZZ Opsi ${stamp}`);
      const renamed = await call('PATCH', `/settings/dropdowns/options/${optionId}`, { as: 'admin', body: { label: `ZZ Option ${stamp}` } });
      expect(renamed.json.rowsUpdated).toBe(2);
      expect(await read()).toMatchObject({ tindakLanjutRaw: `ZZ Option ${stamp}`, sourceStatus: `Done ZZ Option ${stamp}`, status: 'COMPLETED' });
      const manage = lists.EOS_TINDAK_LANJUT.options.find((o) => o.label === 'Manage');
      expect((await call('DELETE', `/settings/dropdowns/options/${optionId}`, { as: 'admin', body: { replacementId: manage.id } })).json.rowsUpdated).toBe(2);
      optionId = null;
      expect(await read()).toMatchObject({ tindakLanjutRaw: 'Manage', sourceStatus: 'Done Manage', status: 'COMPLETED', mitigationType: 'MANAGE' });
      const history = await prisma.eosActionHistory.findMany({ where: { actionId: id, fieldName: 'sourceStatus' }, orderBy: { id: 'asc' } });
      expect(history.map((h) => h.newValue)).toEqual(['Done Terminate', `Done ZZ Opsi ${stamp}`, `Done ZZ Option ${stamp}`, 'Done Manage']);

      expect((await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { summaryStatus: '1. In Progress' } })).status).toBe(200);
      expect(await read()).toMatchObject({ sourceStatus: 'In Progress', status: 'IN_PROGRESS', completedAt: null });
    } finally {
      if (optionId) await prisma.dropdownOption.delete({ where: { id: optionId } }).catch(() => {});
      await prisma.dropdownAlias.deleteMany({ where: { value: { contains: String(stamp) } } });
      await call('DELETE', `/actions/${id}`, { as: 'cm.rina' });
    }
  });

  it('EOS import: a Done naming another Tindak Lanjut is saved with the Tindak Lanjut of the row, with a warning', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('OS');
    ws.addRow(['Fullname', 'IP Address', 'Tindak Lanjut', 'Summary Status']);
    ws.addRow([`zz-done-import-${Date.now()}`, '10.250.250.253', 'Upgrade', 'Done Terminate']);
    ws.addRow([`zz-done-import-b-${Date.now()}`, '10.250.250.254', null, '2. Done']);
    const file = await parseXlsx(Buffer.from(await wb.xlsx.writeBuffer()));
    const columns = ['assetName', 'ipAddress', 'tindakLanjut', 'summaryStatus'].map((targetField, i) => ({ columnIndex: i + 1, targetField }));
    const preview = await buildEosPreview({ category: 'OS', file, sheetName: 'OS', headerRow: 1, columns, strategy: 'UPSERT', sourceSheet: 'OS' });
    const [mismatch, bare] = preview.rows;
    expect(mismatch.messages).toContainEqual(expect.objectContaining({ level: 'WARNING', code: 'DONE_TINDAK_LANJUT_MISMATCH', message: '"Done Terminate" does not match Tindak Lanjut "Upgrade"; saved as "Done Upgrade".' }));
    expect(prepareOsInput(mismatch.input, null).values.summaryStatus).toBe('Done Upgrade');
    // The original cell stays in the source values.
    expect(mismatch.input.sourceValues.find((v) => v.sourceColumn === 'Summary Status')?.rawValue).toBe('Done Terminate');
    // A bare Done without a Tindak Lanjut is accepted from a file.
    expect(bare.messages.some((m) => m.code === 'DONE_TINDAK_LANJUT_MISMATCH')).toBe(false);
    expect(prepareOsInput(bare.input, null).values.summaryStatus).toBe('Done');
  });

  it("EOS import: a column set to Don't import is neither read nor kept as an original value", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('OS');
    ws.addRow(['Fullname', 'IP Address', 'Coretan', 'Catatan', 'LKTI OJK']);
    ws.addRow([`zz-skip-import-${Date.now()}`, '10.250.250.251', 'jangan disimpan', 'disimpan', 'Ya']);
    const file = await parseXlsx(Buffer.from(await wb.xlsx.writeBuffer()));
    const columns = [
      { columnIndex: 1, header: 'Fullname', targetField: 'assetName' },
      { columnIndex: 2, header: 'IP Address', targetField: 'ipAddress' },
      { columnIndex: 3, header: 'Coretan', targetField: SKIP_COLUMN },
      { columnIndex: 4, header: 'Catatan', targetField: null },
      // A note column the team chose to keep is kept.
      { columnIndex: 5, header: 'LKTI OJK', targetField: null },
    ];
    const preview = await buildEosPreview({ category: 'OS', file, sheetName: 'OS', headerRow: 1, columns, strategy: 'UPSERT', sourceSheet: 'OS' });
    expect(preview.rows[0].input.sourceValues.map((v) => v.sourceColumn)).toEqual(['Fullname', 'IP Address', 'Catatan', 'LKTI OJK']);
    expect(preview.batchMessages).toContainEqual(expect.objectContaining({ code: 'COLUMNS_NOT_IMPORTED', message: '1 column(s) are not imported: "Coretan".' }));
    expect(preview.batchMessages).toContainEqual(expect.objectContaining({ code: 'COLUMNS_PRESERVED_ONLY' }));
  });

  it('Patching: the same rule, and "Done …" counts as Completed in the lists', async () => {
    const plugin = `zz done rule ${Date.now()}`;
    const noTl = await call('POST', '/patching', { as: 'cm.rina', body: { values: { ipAddress: '10.250.250.252', pluginName: plugin, status: 'Done' } } });
    expect(noTl.status).toBe(400);
    expect(noTl.json.details).toEqual([{ path: 'status', message: 'Choose a Tindak Lanjut first' }]);
    const created = await call('POST', '/patching', { as: 'cm.rina', body: { values: { ipAddress: '10.250.250.252', pluginName: plugin, tindakLanjut: 'patch', status: '2. Done' } } });
    expect(created.status).toBe(201);
    const id = Number(created.json.id);
    try {
      const q = encodeURIComponent(plugin);
      expect(await prisma.patchingItem.findUnique({ where: { id } })).toMatchObject({ tindakLanjut: 'Patch', status: 'Done Patch', progressPercent: 100 });
      expect((await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json).toMatchObject({ actionStatus: 'COMPLETED', notInList: [] });
      expect((await call('GET', `/patching?actionStatus=COMPLETED&q=${q}`, { as: PATCH_VIEWER })).json.items.map((r) => r.id)).toEqual([id]);
      expect((await call('GET', `/patching?notInList=status&q=${q}`, { as: PATCH_VIEWER })).json.total).toBe(0);
      expect((await call('PATCH', `/patching/${id}/follow-up`, { as: 'cm.rina', body: { values: { tindakLanjut: 'Terminate' } } })).status).toBe(200);
      expect((await prisma.patchingItem.findUnique({ where: { id } })).status).toBe('Done Terminate');
      const cleared = await call('PATCH', `/patching/${id}/follow-up`, { as: 'cm.rina', body: { values: { tindakLanjut: null } } });
      expect(cleared.status).toBe(400);
      expect(cleared.json.details).toEqual([{ path: 'tindakLanjut', message: 'Done needs a Tindak Lanjut' }]);
    } finally {
      await prisma.patchingItem.deleteMany({ where: { id } });
    }
  });
});

describe('Settings → Dropdown lists (2026-12-09)', () => {
  const lists = async (as = 'admin') => Object.fromEntries((await call('GET', '/settings/dropdowns', { as })).json.lists.map((l) => [l.key, l]));

  it('is readable by EOS and Patching users, editable by admins only, and checks its rules', async () => {
    for (const who of ['viewer.ops', PATCH_VIEWER, 'cm.rina', 'admin']) expect((await call('GET', '/settings/dropdowns', { as: who })).status, who).toBe(200);
    const l = await lists();
    expect(l.EOS_TINDAK_LANJUT.options.map((o) => o.label)).toEqual(expect.arrayContaining(['Upgrade', 'Terminate', 'Manage']));
    expect(l.PATCHING_STATUS.countsAs).toEqual(['IN_PROGRESS', 'COMPLETED']);
    // Status: In Progress and Done are required; blank means Not started (2026-12-10).
    for (const key of ['EOS_STATUS', 'PATCHING_STATUS']) {
      expect(l[key].required).toEqual(['IN_PROGRESS', 'COMPLETED']);
      expect(l[key].countsAs).toEqual(['IN_PROGRESS', 'COMPLETED']);
      expect(l[key].options.map((o) => o.countsAs)).toEqual(expect.arrayContaining(['IN_PROGRESS', 'COMPLETED']));
      expect(l[key].options.some((o) => ['NOT_STARTED', 'PENDING', 'ON_HOLD'].includes(o.countsAs)), key).toBe(false);
      expect(l[key].blank.map((b) => b.value)).toContain('Not Started');
    }
    expect((await call('POST', '/settings/dropdowns/PATCHING_TINDAK_LANJUT/options', { as: 'cm.rina', body: { label: 'zz nope' } })).status).toBe(403);
    // A word belongs to one choice; EOS choices need "counts as"; every standard value keeps a choice.
    expect((await call('POST', '/settings/dropdowns/PATCHING_TINDAK_LANJUT/options', { as: 'admin', body: { label: ' patch ' } })).status).toBe(400);
    expect((await call('POST', '/settings/dropdowns/EOS_TINDAK_LANJUT/options', { as: 'admin', body: { label: 'zz Migrasi' } })).status).toBe(400);
    const done = l.PATCHING_STATUS.options.find((o) => o.countsAs === 'COMPLETED' && l.PATCHING_STATUS.options.filter((x) => x.countsAs === 'COMPLETED').length === 1);
    if (done) expect((await call('PATCH', `/settings/dropdowns/options/${done.id}`, { as: 'admin', body: { countsAs: 'IN_PROGRESS' } })).status).toBe(400);
  });

  it('adds a word read as blank, and turns one into a choice; counts the original cells of each word', async () => {
    const stamp = Date.now();
    let l = await lists();
    // Original cells: every word carries the number of imported rows whose cell held it (Settings only).
    for (const w of [...l.EOS_STATUS.options.flatMap((o) => o.aliases), ...l.EOS_STATUS.blank]) expect(typeof w.originalRows, w.value).toBe('number');
    const viewerLists = Object.fromEntries((await call('GET', '/settings/dropdowns', { as: 'viewer.ops' })).json.lists.map((x) => [x.key, x]));
    expect(viewerLists.EOS_STATUS.options.flatMap((o) => o.aliases).every((a) => a.originalRows === 0)).toBe(true);
    const sourceRows = await prisma.$queryRaw`SELECT COUNT(DISTINCT eos_record_id)::int AS n FROM eos_record_source_values WHERE LOWER(BTRIM(raw_value)) = '1. in progress' AND LOWER(source_column) = 'summary status' AND import_batch_id IS NULL`;
    const inProgressWord = l.EOS_STATUS.options.flatMap((o) => o.aliases).find((a) => a.value === '1. In Progress');
    if (inProgressWord) expect(inProgressWord.originalRows).toBeGreaterThanOrEqual(Number(sourceRows[0].n));

    // + Add word: a word nobody uses yet is read as blank.
    const add = (value) => call('POST', '/settings/dropdowns/PATCHING_TINDAK_LANJUT/values', { as: 'admin', body: { value, optionId: null } });
    expect((await add(`zz kosong ${stamp}`)).status).toBe(201);
    expect((await add('patch')).status).toBe(400);
    l = await lists();
    const blankWord = l.PATCHING_TINDAK_LANJUT.blank.find((b) => b.value === `zz kosong ${stamp}`);
    expect(blankWord).toBeTruthy();
    try {
      // Read it as an existing choice instead.
      const patchChoice = l.PATCHING_TINDAK_LANJUT.options.find((o) => o.label === 'Patch');
      expect((await call('PATCH', `/settings/dropdowns/aliases/${blankWord.id}`, { as: 'cm.rina', body: { optionId: patchChoice.id } })).status).toBe(403);
      expect((await call('PATCH', `/settings/dropdowns/aliases/${blankWord.id}`, { as: 'admin', body: { optionId: patchChoice.id } })).status).toBe(200);
      l = await lists();
      expect(l.PATCHING_TINDAK_LANJUT.blank.some((b) => b.id === blankWord.id)).toBe(false);
      expect(l.PATCHING_TINDAK_LANJUT.options.find((o) => o.id === patchChoice.id).aliases.map((a) => a.value)).toContain(`zz kosong ${stamp}`);
      // Only words read as blank are changed here.
      expect((await call('PATCH', `/settings/dropdowns/aliases/${blankWord.id}`, { as: 'admin', body: { optionId: patchChoice.id } })).status).toBe(400);

      // Add it as a new choice instead: the word becomes the choice's name.
      expect((await add(`zz Belum ${stamp}`)).status).toBe(201);
      l = await lists();
      const second = l.PATCHING_TINDAK_LANJUT.blank.find((b) => b.value === `zz Belum ${stamp}`);
      expect((await call('PATCH', `/settings/dropdowns/aliases/${second.id}`, { as: 'admin', body: { newChoice: true } })).status).toBe(200);
      l = await lists();
      expect(l.PATCHING_TINDAK_LANJUT.options.map((o) => o.label)).toContain(`zz Belum ${stamp}`);
      expect(l.PATCHING_TINDAK_LANJUT.blank.some((b) => b.value === `zz Belum ${stamp}`)).toBe(false);
      // Status choices count as In progress or Completed only.
      const eosBlank = (await call('POST', '/settings/dropdowns/EOS_STATUS/values', { as: 'admin', body: { value: `zz tunggu ${stamp}`, optionId: null } }));
      expect(eosBlank.status).toBe(201);
      l = await lists();
      const eosWord = l.EOS_STATUS.blank.find((b) => b.value === `zz tunggu ${stamp}`);
      expect((await call('PATCH', `/settings/dropdowns/aliases/${eosWord.id}`, { as: 'admin', body: { newChoice: true, countsAs: 'PENDING' } })).status).toBe(400);
      const audit = await prisma.auditLog.findFirst({ where: { action: 'DROPDOWN_UPDATE', entityId: 'PATCHING_TINDAK_LANJUT', summary: { contains: `zz Belum ${stamp}` } }, orderBy: { id: 'desc' } });
      expect(audit.summary).toContain('no longer read as blank, added as a choice');
    } finally {
      await prisma.dropdownOption.deleteMany({ where: { label: { contains: String(stamp) } } });
      await prisma.dropdownAlias.deleteMany({ where: { value: { contains: String(stamp) } } });
    }
  });

  it('fixes values not in the list: rows take the choice name and EOS follow-ups are re-counted', async () => {
    const stamp = Date.now();
    const odd = `zz migrasi ${stamp}`;
    const created = await call('POST', '/actions', { as: 'cm.rina', body: { eosRecordId: recordId, title: `zz-test-list-${stamp}`, tindakLanjut: odd } });
    const actionId2 = Number(created.json.id);
    const finding = await call('POST', '/patching', { as: 'cm.rina', body: { values: { ipAddress: '10.250.250.251', pluginName: `zz list ${stamp}`, tindakLanjut: `zz cek dulu ${stamp}` } } });
    expect(finding.status).toBe(201);
    const findingId = Number(finding.json.id);
    let optionId;
    try {
      let l = await lists();
      expect(l.EOS_TINDAK_LANJUT.notInList).toContainEqual({ value: odd, rows: 1 });
      expect(l.PATCHING_TINDAK_LANJUT.notInList).toContainEqual({ value: `zz cek dulu ${stamp}`, rows: 1 });
      // Not in the list = undecided (EOS) and "Tindak Lanjut not in the list" points (Patching).
      const detail = (await call('GET', `/patching/${findingId}`, { as: 'cm.rina' })).json;
      expect(detail.item?.notInList ?? detail.notInList).toContain('tindakLanjut');
      const notIn = (await call('GET', `/patching?notInList=tindakLanjut&q=${encodeURIComponent(`zz list ${stamp}`)}`, { as: 'cm.rina' })).json;
      expect(notIn.items.map((r) => r.id)).toEqual([findingId]);
      const eosNotIn = (await call('GET', '/records?notInList=tindakLanjut&pageSize=100', { as: 'cm.rina' })).json;
      expect(eosNotIn.items.some((r) => r.id === recordId)).toBe(true);

      // Add it as a new choice counting as Upgrade: the row takes its name and counts as Upgrade.
      const add = await call('POST', '/settings/dropdowns/EOS_TINDAK_LANJUT/options', { as: 'admin', body: { label: `ZZ Migrasi ${stamp}`, countsAs: 'UPGRADE' } });
      expect(add.status).toBe(201);
      expect(add.json.rowsUpdated).toBe(1);
      const action = await prisma.eosAction.findUnique({ where: { id: actionId2 } });
      expect(action).toMatchObject({ tindakLanjutRaw: `ZZ Migrasi ${stamp}`, mitigationType: 'UPGRADE' });
      l = await lists();
      optionId = l.EOS_TINDAK_LANJUT.options.find((o) => o.label === `ZZ Migrasi ${stamp}`).id;
      expect(l.EOS_TINDAK_LANJUT.options.find((o) => o.id === optionId).rows).toBe(1);

      // Rename: rows follow, the old name stays readable.
      expect((await call('PATCH', `/settings/dropdowns/options/${optionId}`, { as: 'admin', body: { label: `ZZ Migrate ${stamp}` } })).json.rowsUpdated).toBe(1);
      l = await lists();
      expect(l.EOS_TINDAK_LANJUT.options.find((o) => o.id === optionId).aliases.map((a) => a.value)).toContain(`ZZ Migrasi ${stamp}`);

      // A used choice cannot be deleted without a replacement; with Manage as replacement the row counts as Manage.
      expect((await call('DELETE', `/settings/dropdowns/options/${optionId}`, { as: 'admin' })).status).toBe(400);
      const manage = l.EOS_TINDAK_LANJUT.options.find((o) => o.label === 'Manage');
      expect((await call('DELETE', `/settings/dropdowns/options/${optionId}`, { as: 'admin', body: { replacementId: manage.id } })).json.rowsUpdated).toBe(1);
      optionId = null;
      expect(await prisma.eosAction.findUnique({ where: { id: actionId2 } })).toMatchObject({ tindakLanjutRaw: 'Manage', mitigationType: 'MANAGE' });
      const history = await prisma.eosActionHistory.findMany({ where: { actionId: actionId2, note: { startsWith: 'Settings → Dropdown lists' } } });
      expect(history.length).toBeGreaterThanOrEqual(3);

      // Patching: read the odd value as blank, then the row is blank.
      expect((await call('POST', '/settings/dropdowns/PATCHING_TINDAK_LANJUT/values', { as: 'admin', body: { value: `zz cek dulu ${stamp}`, optionId: null } })).json.rowsUpdated).toBe(1);
      expect((await prisma.patchingItem.findUnique({ where: { id: findingId } })).tindakLanjut).toBeNull();
      const audit = await prisma.auditLog.findFirst({ where: { action: 'DROPDOWN_UPDATE', entityId: 'PATCHING_TINDAK_LANJUT' }, orderBy: { id: 'desc' } });
      expect(audit.summary).toContain('read as blank (1 row updated)');
    } finally {
      if (optionId) await prisma.dropdownOption.delete({ where: { id: optionId } }).catch(() => {});
      await prisma.dropdownAlias.deleteMany({ where: { value: { contains: String(stamp) } } });
      await call('DELETE', `/actions/${actionId2}`, { as: 'cm.rina' });
      await prisma.patchingItem.deleteMany({ where: { id: findingId } });
    }
  });
});

describe('deleting a follow-up action (2026-11-30)', () => {
  it('deletes an additional action only, keeps its history marked deleted, never the workbook follow-up', async () => {
    const title = `zz-test-action-${Date.now()}`;
    const created = await call('POST', '/actions', { as: 'cm.rina', body: { eosRecordId: recordId, title, remark: 'to be deleted' } });
    expect(created.status).toBe(201);
    const id = Number(created.json.id);
    try {
      expect((await call('DELETE', `/actions/${id}`, { as: 'viewer.ops' })).status).toBe(403);
      expect((await call('DELETE', `/actions/${id}`, { as: 'cm.rina', csrf: false })).status).toBe(403);
      expect((await call('DELETE', `/actions/${actionId}`, { as: 'cm.rina' })).status).toBe(400);
      expect((await call('DELETE', `/actions/${id}`, { as: 'cm.rina', body: { note: 'Added by mistake' } })).status).toBe(204);
      expect((await call('DELETE', `/actions/${id}`, { as: 'cm.rina' })).status).toBe(404);
      expect((await call('PATCH', `/actions/${id}`, { as: 'cm.rina', body: { progressPercent: 50 } })).status).toBe(404);

      const detail = (await call('GET', `/records/${recordId}`, { as: 'cm.rina' })).json
      expect(detail.actions.some((a) => a.id === id)).toBe(false);
      expect(detail.actions.some((a) => a.isPrimary)).toBe(true);
      const own = detail.history.filter((h) => h.actionId === id);
      expect(own.map((h) => h.changeType).sort()).toEqual(['CREATED', 'DELETED']);
      expect(own.every((h) => h.actionDeleted)).toBe(true);
      expect(own.find((h) => h.changeType === 'DELETED')?.note).toBe('Added by mistake');

      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: 'ACTION_DELETE', entityId: String(id) }, include: { changes: true } });
      expect(audit.username).toBe('cm.rina');
      expect(audit.changes.find((c) => c.fieldName === 'title')).toMatchObject({ oldValue: title, newValue: null });
      expect(audit.changes.find((c) => c.fieldName === 'remark')?.oldValue).toBe('to be deleted');
    } finally {
      await prisma.eosAction.deleteMany({ where: { id } });
    }
  });
});

describe('reports (one per EOS category)', () => {
  it('offers exactly the OS, DB and Hardware reports', async () => {
    const res = await call('GET', '/reports/types', { as: 'cm.rina' });
    expect(res.status).toBe(200);
    expect(res.json.map((t) => `${t.key}:${t.category}`)).toEqual(['os:OS', 'db:DB', 'hw:HW']);
    expect((await call('GET', '/reports/summary?format=csv', { as: 'cm.rina' })).status).toBe(400);
  });

  it('generates a category report and lists it in that category history only', async () => {
    const before = await prisma.reportHistory.findFirst({ orderBy: { id: 'desc' } });
    const res = await fetch(`${base}/api/reports/db?format=csv`, { headers: { Cookie: cookies['cm.rina'] } });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    await res.text();
    // The history row is written right after the file is sent.
    let created = await prisma.reportHistory.findMany({ where: { id: { gt: before?.id ?? 0 } } });
    for (let i = 0; i < 20 && created.length === 0; i++) {
      await new Promise((r) => setTimeout(r, 50));
      created = await prisma.reportHistory.findMany({ where: { id: { gt: before?.id ?? 0 } } });
    }
    try {
      expect(created.map((h) => h.reportType)).toEqual(['db']);
      expect(created[0].filters).toContain('category=DB');
      const db = (await call('GET', '/reports/history?category=DB&pageSize=100', { as: 'cm.rina' })).json;
      expect(db.items.length).toBeGreaterThan(0);
      expect(new Set(db.items.map((i) => i.reportType))).toEqual(new Set(['db']));
      expect(db.items.some((i) => i.id === created[0].id)).toBe(true);
      const os = (await call('GET', '/reports/history?category=OS&pageSize=100', { as: 'cm.rina' })).json;
      expect(os.items.every((i) => i.reportType === 'os')).toBe(true);
    } finally {
      await prisma.reportHistory.deleteMany({ where: { id: { in: created.map((h) => h.id) } } });
    }
  });

  it('builds the Excel and PDF versions', async () => {
    const before = await prisma.reportHistory.findFirst({ orderBy: { id: 'desc' } });
    try {
      for (const [format, type] of [['xlsx', 'spreadsheetml'], ['pdf', 'application/pdf']]) {
        const res = await fetch(`${base}/api/reports/hw?format=${format}`, { headers: { Cookie: cookies['cm.rina'] } });
        expect(res.status, format).toBe(200);
        expect(res.headers.get('content-type'), format).toContain(type);
        expect((await res.arrayBuffer()).byteLength, format).toBeGreaterThan(1000);
      }
    } finally {
      await new Promise((r) => setTimeout(r, 200));
      await prisma.reportHistory.deleteMany({ where: { id: { gt: before?.id ?? 0 } } });
    }
  });

  it('builds the PDF report of one EOS record and one finding from its detail page (2026-12-01)', async () => {
    const get = (path, who) => fetch(`${base}/api${path}`, { headers: { Cookie: cookies[who] } });
    const record = await prisma.eosRecord.findFirstOrThrow({ select: { id: true } });
    const finding = await prisma.patchingItem.findFirst({ select: { id: true } });
    const res = await get(`/reports/eos-record/${record.id}`, 'cm.rina');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/pdf');
    expect(res.headers.get('content-disposition')).toMatch(/Record-.*\.pdf"/);
    const full = pdfText(Buffer.from(await res.arrayBuffer()));
    if (finding) {
      const f = await get(`/reports/patching-finding/${finding.id}`, 'cm.rina');
      expect(f.status).toBe(200);
      expect(f.headers.get('content-type')).toContain('application/pdf');
      expect(pdfText(Buffer.from(await f.arrayBuffer()))).not.toMatch(/Source and provenance|Worksheet \/ row|Last import/);
    }
    // No Source and provenance; a viewer's report leaves out the recommendation.
    expect(full).toContain('Recommended mitigation');
    expect(full).toContain('Monitoring history');
    expect(full).not.toMatch(/Source and provenance|Worksheet \/ row|Last import/);
    const viewer = await get(`/reports/eos-record/${record.id}`, 'viewer.ops');
    expect(viewer.status).toBe(200);
    expect(pdfText(Buffer.from(await viewer.arrayBuffer()))).not.toContain('Recommended mitigation');
    // Same permissions as the page: Viewer · EOS cannot open a finding; unknown ids are 404.
    if (finding) expect((await get(`/reports/patching-finding/${finding.id}`, 'viewer.ops')).status).toBe(403);
    expect((await get('/reports/eos-record/999999999', 'cm.rina')).status).toBe(404);
  });
});

describe('inventory', () => {
  const HOST = `zz-test-inventory-${Date.now()}`;

  it('lists every view for a viewer, each with its own rows', async () => {
    const all = await call('GET', '/inventory?view=all&pageSize=5', { as: 'viewer.ops' });
    expect(all.status).toBe(200);
    expect(Number(all.json.total)).toBeGreaterThan(0);
    const summary = all.json.summary;
    expect(summary.total).toBe(all.json.total);
    const db = await call('GET', '/inventory?view=db&pageSize=200', { as: 'viewer.ops' });
    for (const r of db.json.items) {
      expect(r.serverFunction === 'Database' || !!r.databaseType).toBe(true);
    }
    const hw = await call('GET', '/inventory?view=hardware&pageSize=200', { as: 'viewer.ops' });
    for (const r of hw.json.items) expect(r.isVirtual).toBe('Physic');
    const server = await call('GET', '/inventory?view=server&pageSize=1', { as: 'viewer.ops' });
    expect(server.json.total).toBe(all.json.total);
    expect((await call('GET', '/inventory?view=nope', { as: 'viewer.ops' })).status).toBe(400);
  });

  it('takes EOS DB and EOS Hardware from the EOS record of the same IP address', async () => {
    const db = await call('GET', '/inventory?view=db&pageSize=200', { as: 'viewer.ops' });
    const withDb = db.json.items.find((r) => r.eosDb);
    expect(withDb).toBeTruthy();
    const rec = await prisma.eosRecord.findUniqueOrThrow({ where: { id: withDb.eosDb.recordId }, include: { asset: true } });
    expect(rec.category).toBe('DB');
    expect(rec.asset.ipAddressNormalized).toBe(withDb.ipAddressNormalized);
    expect(rec.eosDate?.toISOString().slice(0, 10) ?? null).toBe(withDb.eosDb.date);
    const hw = await call('GET', '/inventory?view=hardware&pageSize=200', { as: 'viewer.ops' });
    const withHw = hw.json.items.find((r) => r.eosHw);
    const hwRec = await prisma.eosRecord.findUniqueOrThrow({ where: { id: withHw.eosHw.recordId }, include: { asset: true } });
    expect(hwRec.category).toBe('HW');
    expect(hwRec.asset.ipAddressNormalized).toBe(withHw.ipAddressNormalized);
  });

  it('takes EOS OS from the OS sheet, and the inventory date only when the server is not in it', async () => {
    const osRec = await prisma.eosRecord.findFirstOrThrow({ where: { category: 'OS', eosDate: { not: null }, applicationId: { not: null }, asset: { ipAddressNormalized: { not: null } } }, include: { asset: true, application: true } });
    const ip = osRec.asset.ipAddressNormalized;
    const app = osRec.application.name;
    // The record used is the earliest EOS OS of the same IP + Application.
    const expected = await prisma.eosRecord.findFirstOrThrow({ where: { category: 'OS', applicationId: osRec.applicationId, asset: { ipAddressNormalized: ip } }, orderBy: [{ eosDate: 'asc' }, { id: 'asc' }] });
    // Linked by IP + Application (decided 2026-12-01): the host name does not matter, the application ignores case and outer spaces.
    const created = await call('POST', '/inventory', { as: 'cm.rina', body: { values: { hostname: `zz-other-name-${Date.now()}`, ipAddress: ip, application: `  ${app.toUpperCase()} `, databaseType: 'Q10 test', eosOsDate: '2099-01-01' } } });
    expect(created.status).toBe(201);
    const id = Number(created.json.id);
    try {
      const detail = await call('GET', `/inventory/${id}`, { as: 'viewer.ops' });
      expect(detail.json).toMatchObject({ eosOsDate: '2099-01-01', eosOsDiffers: true, eosOs: { source: 'os-sheet', date: expected.eosDate.toISOString().slice(0, 10) } });
      expect(detail.json.eosOs.recordId).toBe(expected.id);
      const linked = detail.json.linked;
      expect(linked.find((l) => l.id === expected.id)?.usedFor).toBe('EOS OS');
      const linkedRecs = await prisma.eosRecord.findMany({ where: { id: { in: linked.map((l) => l.id) } }, include: { asset: true } });
      for (const r of linkedRecs) {
        expect(r.applicationId).toBe(osRec.applicationId);
        expect(r.asset.ipAddressNormalized).toBe(ip);
      }

      // Another application, or none: no EOS record, the inventory date is used.
      for (const application of ['zz-no-such-application', null]) {
        await call('PATCH', `/inventory/${id}`, { as: 'cm.rina', body: { values: { application } } });
        const other = await call('GET', `/inventory/${id}`, { as: 'viewer.ops' });
        expect(other.json, String(application)).toMatchObject({ eosOs: { source: 'inventory', date: '2099-01-01' }, eosDb: null, eosHw: null, linked: [] });
      }
    } finally {
      await prisma.inventoryItem.delete({ where: { id } });
    }
  });

  it('filters by EOS status and returns filter options from the data', async () => {
    const reached = await call('GET', '/inventory?view=server&eosStatus=REACHED&pageSize=200', { as: 'viewer.ops' });
    const today = new Date().toISOString().slice(0, 10);
    for (const r of reached.json.items) expect(r.eosOs.date < today).toBe(true);
    const opts = await call('GET', '/inventory/filter-options?view=hardware', { as: 'viewer.ops' });
    expect(opts.json.isVirtual.map((o) => o.value)).toEqual(['Physic']);
  });

  it('only Capacity Management can add, edit and delete rows', async () => {
    expect((await call('POST', '/inventory', { as: 'viewer.ops', body: { values: { hostname: HOST } } })).status).toBe(403);
    expect((await call('POST', '/inventory', { as: 'cm.rina', body: { values: { hostname: HOST, ipAddress: '10.250.1.1', eosOsDate: 'soon' } } })).status).toBe(400);
    // Fullname and IP_Address are both required (2026-11-30).
    const noIp = await call('POST', '/inventory', { as: 'cm.rina', body: { values: { hostname: HOST } } });
    expect(noIp.status).toBe(400);
    expect(noIp.json.details).toEqual([{ path: 'ipAddress', message: 'IP Address is required' }]);
    const created = await call('POST', '/inventory', { as: 'cm.rina', body: { values: { hostname: HOST, ipAddress: '10.250.1.1', operatingSystem: 'Red Hat Enterprise Linux 8.10', eosOsDate: '2029-05-31', core: '8', ramGb: '16' } } });
    expect(created.status).toBe(201);
    const id = Number(created.json.id);
    try {
      expect((await call('POST', '/inventory', { as: 'cm.rina', body: { values: { hostname: HOST, ipAddress: '10.250.1.1' } } })).status).toBe(409);
      const patched = await call('PATCH', `/inventory/${id}`, { as: 'cm.rina', body: { values: { core: 16, criticality: 'Critical' } } });
      expect(patched.status).toBe(200);
      expect(patched.json.changed.map((c) => c.field).sort()).toEqual(['core', 'criticality']);
      const detail = await call('GET', `/inventory/${id}`, { as: 'viewer.ops' });
      expect(detail.json).toMatchObject({ hostname: HOST, core: 16, ramGb: 16, eosOsDate: '2029-05-31', ipAddressNormalized: '10.250.1.1', osName: 'Red Hat Enterprise Linux', osVersion: '8.10', operatingSystem: 'Red Hat Enterprise Linux 8.10' });
      // Not in the OS sheet: EOS OS falls back to the inventory date.
      expect(detail.json).toMatchObject({ eosOs: { recordId: null, source: 'inventory', date: '2029-05-31' }, eosOsDiffers: false });
      expect(detail.json.history.map((h) => h.action)).toEqual(['INVENTORY_UPDATE', 'INVENTORY_CREATE']);
      expect((await call('DELETE', `/inventory/${id}`, { as: 'viewer.ops' })).status).toBe(403);
      expect((await call('DELETE', `/inventory/${id}`, { as: 'cm.rina' })).status).toBe(204);
      expect((await call('GET', `/inventory/${id}`, { as: 'viewer.ops' })).status).toBe(404);
    } finally {
      await prisma.inventoryItem.deleteMany({ where: { hostname: HOST } });
    }
  });

  it('imports a sheet with the import wizard: mapping, preview, commit and Import history (2026-12-10)', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Inventori');
    // The team's own sheet layout: IP_Address, then Hostname holding the full name, and one
    // OperatingSystem column (split into OS + OS Version on import); a notes column at the end.
    ws.addRow(['IP_Address', 'Hostname', ...INVENTORY_COLUMNS.slice(2).flatMap((c) => (c.key === 'osName' ? ['OperatingSystem'] : c.key === 'osVersion' ? [] : [c.header])), 'Coretan']);
    ws.addRow(['10.250.2.1', `${HOST}-a`, 'Application', 'Production', 'Aplikasi1', 'Database', 'Critical', 'ASP', 'PIC1', 'Red Hat Enterprise Linux 8.10', new Date(Date.UTC(2027, 0, 1)), 10, 20, '3.000', 'RHEL', 'Vendor RHEL1', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', 'DB1', 'V1', 'jangan disimpan']);
    ws.addRow(['10.250.2.2', `${HOST}-b`, 'Application', 'Non Production', 'Aplikasi2', 'Web', 'Moderate', 'ASP', 'PIC2', 'Windows Server 2019', 'TBD', 4, 8, 100, null, null, 'Windows', 'Physic', 'DC South', 'Physic', '(kosong karena bukan DB)', '(kosong karena bukan DB)']);
    ws.addRow([null, null, 'Application']);
    ws.addRow(['10.250.2.1', `${HOST}-a`, 'Application', 'Production', 'Duplicate', null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, 'DB1']);
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    expect((await wizardImport('viewer.ops', 'INVENTORY', buffer)).upload.status).toBe(403);
    const batchIds = [];
    try {
      const skipNotes = (cols) => cols.map((c) => (c.header === 'Coretan' ? { ...c, targetField: SKIP_COLUMN } : c));
      const first = await wizardImport('cm.rina', 'INVENTORY', buffer, { fileName: 'inventori-test.xlsx', mapping: skipNotes, commit: false });
      batchIds.push(first.batchId);
      expect(first.upload.status).toBe(201);
      // Every sheet column is recognised, with the team's IP_Address, Hostname and OperatingSystem headers.
      const cols = first.analysis.json.columns;
      expect(cols.filter((c) => c.header !== 'Coretan').every((c) => c.targetField)).toBe(true);
      expect(cols.find((c) => c.header === 'Hostname').targetField).toBe('hostname');
      expect(cols.find((c) => c.header === 'OperatingSystem').targetField).toBe('operatingSystem');
      expect(cols.find((c) => c.header === 'Coretan')).toMatchObject({ targetField: null, matchedBy: null });
      expect(first.analysis.json.fields.map((f) => f.key)).toContain('operatingSystem');
      expect(first.preview.json.summary).toMatchObject({ totalRows: 4, new: 2, failed: 1, duplicateInFile: 1 });
      expect(first.preview.json.batchMessages.map((m) => m.code)).toEqual(expect.arrayContaining(['OS_SPLIT', 'COLUMNS_NOT_IMPORTED', 'BLANK_CELLS_KEEP']));
      expect(await prisma.inventoryItem.count({ where: { hostname: { startsWith: HOST } } })).toBe(0);
      const commit = await call('POST', `/imports/${first.batchId}/commit`, { as: 'cm.rina', body: { saveMapping: false } });
      expect(commit.status).toBe(200);
      expect(commit.json).toMatchObject({ inserted: 2, updated: 0, failed: 1, skipped: 1 });
      const a = await prisma.inventoryItem.findFirstOrThrow({ where: { hostname: `${HOST}-a` }, include: { sourceValues: true } });
      expect(a).toMatchObject({ totalDisk: 3000, databaseType: 'DB1', origin: 'IMPORT', sourceRowNumber: 2, osName: 'Red Hat Enterprise Linux', osVersion: '8.10', operatingSystem: 'Red Hat Enterprise Linux 8.10' });
      expect(a.eosOsDate?.toISOString().slice(0, 10)).toBe('2027-01-01');
      // Don't import: the column is not kept as an original value either.
      expect(a.sourceValues.some((s) => s.sourceColumn === 'Coretan')).toBe(false);
      const b = await prisma.inventoryItem.findFirstOrThrow({ where: { hostname: `${HOST}-b` }, include: { sourceValues: true } });
      expect(b).toMatchObject({ databaseType: null, eosOsDate: null, eosOsDateRaw: 'TBD' });
      expect(b.sourceValues.find((s) => s.sourceColumn === 'Database Type')?.rawValue).toBe('(kosong karena bukan DB)');

      // Import history: the Inventory tab, with each row outcome linked to its inventory row.
      const history = await call('GET', '/imports?category=INVENTORY', { as: 'cm.rina' });
      expect(history.json.kinds).toEqual(['OS', 'DB', 'HW', 'PATCHING', 'INVENTORY']);
      expect(history.json.items[0]).toMatchObject({ id: first.batchId, category: 'INVENTORY', status: 'COMMITTED', insertedRows: 2, skippedRows: 1, failedRows: 1 });
      const inserted = await call('GET', `/imports/${first.batchId}/rows?outcome=INSERTED`, { as: 'cm.rina' });
      expect(inserted.json.items.map((r) => r.inventoryItemId).sort()).toEqual([a.id, b.id].sort());
      const detail = await call('GET', `/imports/${first.batchId}`, { as: 'cm.rina' });
      expect(detail.json.columnMappings.find((m) => m.sourceHeader === 'Coretan').targetLabel).toBe("Don't import");
      const results = await fetch(`${base}/api/imports/${first.batchId}/results.xlsx`, { headers: { Cookie: cookies['cm.rina'] } });
      const rwb = new ExcelJS.Workbook();
      await rwb.xlsx.load(await results.arrayBuffer());
      expect(rwb.getWorksheet('Row outcomes').getRow(1).values.slice(1)).toEqual(['Row', 'Outcome', 'Inventory row ID', 'Message']);

      // The same file again: nothing changes, and the first import cannot be committed twice.
      expect((await call('POST', `/imports/${first.batchId}/commit`, { as: 'cm.rina', body: {} })).status).toBe(409);
      const again = await wizardImport('cm.rina', 'INVENTORY', buffer, { mapping: skipNotes, commit: false });
      batchIds.push(again.batchId);
      expect(again.upload.json.previousImport?.id).toBe(first.batchId);
      expect(again.preview.json.summary).toMatchObject({ new: 0, update: 0, unchanged: 2 });
    } finally {
      await prisma.inventoryItem.deleteMany({ where: { hostname: { startsWith: HOST } } });
      await dropImports(batchIds);
    }
  });

  it('exports the current view with its own columns', async () => {
    const res = await fetch(`${base}/api/inventory/export?view=db&format=csv`, { headers: { Cookie: cookies['cm.rina'] } });
    expect(res.status).toBe(200);
    const header = (await res.text()).replace(/^﻿/, '').split('\r\n')[0];
    expect(header).toContain('Database Type');
    expect(header).toContain('EOS DB (app)');
    expect(header).not.toContain('EOS Hardware');
  });

  it('offers a template with the sheet headers', async () => {
    const res = await fetch(`${base}/api/inventory/template`, { headers: { Cookie: cookies['viewer.ops'] } });
    expect(res.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await res.arrayBuffer());
    const header = wb.getWorksheet('Inventori').getRow(1).values.slice(1);
    expect(header).toEqual(INVENTORY_SHEET.map((c) => c.header));
  });
});

describe('self-service password change and account unlock', () => {
  async function login(username, password) {
    const res = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ username, password }),
    });
    return { status: res.status, cookie: (res.headers.get('set-cookie') ?? '').split(';')[0] };
  }

  it('lets a user change their own password, with checks', async () => {
    const original = await prisma.user.findUniqueOrThrow({ where: { username: 'cm.bayu' } });
    const oldPw = process.env.SEED_CAPACITY_PASSWORD ?? '';
    const newPw = 'Integration#Test2026';
    try {
      const s = await login('cm.bayu', oldPw);
      expect(s.status).toBe(200);
      cookies['cm.bayu'] = s.cookie;
      const change = (currentPassword, newPassword) => call('POST', '/auth/change-password', { as: 'cm.bayu', body: { currentPassword, newPassword } });
      expect((await change('wrong-password', newPw)).status).toBe(400);
      expect((await change(oldPw, 'short')).status).toBe(400);
      expect((await change(oldPw, oldPw)).status).toBe(400);
      expect((await change(oldPw, newPw)).status).toBe(200);
      // The old session was revoked; the old password no longer works, the new one does.
      expect((await call('GET', '/auth/me', { as: 'cm.bayu' })).status).toBe(401);
      expect((await login('cm.bayu', oldPw)).status).toBe(401);
      expect((await login('cm.bayu', newPw)).status).toBe(200);
      const audit = await prisma.auditLog.findFirst({ where: { action: 'PASSWORD_CHANGED', userId: original.id }, orderBy: { id: 'desc' } });
      expect(audit).not.toBeNull();
    } finally {
      await prisma.user.update({ where: { id: original.id }, data: { passwordHash: original.passwordHash, failedLoginCount: 0, lockedUntil: null } });
    }
  });

  it('lets an administrator unlock a locked account', async () => {
    const original = await prisma.user.findUniqueOrThrow({ where: { username: 'viewer.audit' } });
    try {
      await prisma.user.update({ where: { id: original.id }, data: { lockedUntil: new Date(Date.now() + 10 * 60_000) } });
      expect((await login('viewer.audit', process.env.SEED_VIEWER_PASSWORD ?? '')).status).toBe(423);
      expect((await call('PATCH', `/users/${original.id}`, { as: 'cm.rina', body: { unlock: true } })).status).toBe(403);
      expect((await call('PATCH', `/users/${original.id}`, { as: 'admin', body: { unlock: true } })).status).toBe(200);
      expect((await login('viewer.audit', process.env.SEED_VIEWER_PASSWORD ?? '')).status).toBe(200);
      const audit = await prisma.auditLog.findFirst({ where: { action: 'USER_UNLOCK', entityId: String(original.id) }, orderBy: { id: 'desc' } });
      expect(audit).not.toBeNull();
    } finally {
      await prisma.user.update({ where: { id: original.id }, data: { lockedUntil: null, failedLoginCount: 0 } });
    }
  });
});

describe('patching', () => {
  const PLUGIN = `zz-test-patching-${Date.now()}`;

  it('lists findings with the summary and SLA due computed from First Seen + 180 days', async () => {
    const res = await call('GET', '/patching?pageSize=200', { as: PATCH_VIEWER });
    expect(res.status).toBe(200);
    const summary = res.json.summary;
    expect(summary.total).toBe(res.json.total);
    expect(Object.values(summary.slaStatus).reduce((a, b) => a + b, 0)).toBe(summary.total);
    for (const r of res.json.items) {
      // SLA CISO is always 180 days and is not sent (2026-12-10).
      expect(r).not.toHaveProperty('slaCiso');
      if (!r.firstSeen) expect(r.slaDue).toBeNull();
      else expect(r.slaDue).toBe(new Date(Date.parse(`${r.firstSeen.slice(0, 10)}T00:00:00Z`) + 180 * 86_400_000).toISOString().slice(0, 10));
    }
    const layout = await call('GET', '/patching/layout', { as: PATCH_VIEWER });
    expect(layout.json.columns.map((c) => c.header)).toEqual([...PATCHING_COLUMNS.map((c) => c.header), 'SLA due', 'Priority', 'Action status']);
  });

  it('filters by Group and SLA status', async () => {
    const group = (await call('GET', '/patching/filter-options', { as: PATCH_VIEWER })).json.groupName.find((o) => o.value !== '__EMPTY__');
    expect(group).toBeDefined();
    const byGroup = await call('GET', `/patching?groupName=${encodeURIComponent(group.value)}&pageSize=200`, { as: PATCH_VIEWER });
    expect(byGroup.json.total).toBe(group.count);
    for (const r of byGroup.json.items) expect(r.groupName).toBe(group.value);
    const passed = await call('GET', '/patching?slaStatus=PASSED&pageSize=200', { as: PATCH_VIEWER });
    const today = new Date().toISOString().slice(0, 10);
    for (const r of passed.json.items) expect(r.slaDue <= today).toBe(true);
    const opts = await call('GET', '/patching/filter-options', { as: PATCH_VIEWER });
    expect(opts.status).toBe(200);
    expect(Array.isArray(opts.json.tindakLanjut)).toBe(true);
  });

  it('heatmap: 6 months of SLA due per priority; a cell opens the same findings', async () => {
    const d = (await call('GET', '/dashboard/patching', { as: PATCH_VIEWER })).json;
    expect(d.slaByMonthPriority).toHaveLength(6);
    expect(d.slaByMonth).toHaveLength(6);
    expect(d.slaByMonthPriority[0].month).toBe(d.asOf.slice(0, 7));
    for (const [i, row] of d.slaByMonthPriority.entries()) {
      const cells = Object.entries(row).filter(([k]) => k !== 'month');
      expect(cells.reduce((sum, [, v]) => sum + v, 0)).toBe(d.slaByMonth[i].count);
      for (const [priority, count] of cells) {
        const q = `slaDueMonth=${row.month}&priority=${priority}&slaStatus=PASSED&slaStatus=WITHIN_30&slaStatus=LATER&slaStatus=NO_DATE&pageSize=200`;
        const list = await call('GET', `/patching?${q}`, { as: PATCH_VIEWER });
        expect(list.json.total, `${row.month} ${priority}`).toBe(count);
        for (const r of list.json.items) expect(r.slaDue.slice(0, 7)).toBe(row.month);
      }
    }
  });

  it('heatmap buttons (2026-12-10): All = the three status groups; Completed is not in the open heatmap; a cell opens the same findings', async () => {
    const d = (await call('GET', '/dashboard/patching', { as: PATCH_VIEWER })).json;
    const groups = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];
    const priorities = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
    for (const [i, m] of d.slaHeatmap.ALL.entries()) {
      for (const p of priorities) {
        expect(groups.reduce((sum, g) => sum + (d.slaHeatmap[g][i][p] ?? 0), 0), `${m.month} ${p}`).toBe(m[p] ?? 0);
        expect((d.slaHeatmap.NOT_STARTED[i][p] ?? 0) + (d.slaHeatmap.IN_PROGRESS[i][p] ?? 0)).toBe(d.slaByMonthPriority[i][p] ?? 0);
      }
    }
    for (const g of groups) {
      for (const row of d.slaHeatmap[g]) {
        for (const p of priorities.filter((x) => row[x])) {
          const list = await call('GET', `/patching?slaDueMonth=${row.month}&priority=${p}&statusGroup=${g}&pageSize=200`, { as: PATCH_VIEWER });
          expect(list.json.total, `${g} ${row.month} ${p}`).toBe(row[p]);
        }
      }
    }
  });

  it('only Capacity Management can add, edit and delete findings', async () => {
    const values = { ipAddress: '10.251.1.1', pluginName: PLUGIN, firstSeen: 'Oct 29, 2026 @ 05:20:17.000', tindakLanjut: 'Patch', remark: 'Baris 1\nBaris 2', groupName: 'INFRA', agingDays: '42', cve: 'CVE-2025-29824' };
    expect((await call('POST', '/patching', { as: PATCH_VIEWER, body: { values } })).status).toBe(403);
    // SLA CISO, Aging Status, Priority CISO, DAC and Note are no longer fields (2026-12-10).
    const removed = await call('POST', '/patching', { as: 'cm.rina', body: { values: { ...values, slaCiso: '90', agingStatus: 'Overdue', priorityCiso: 'High', dac: 'Done', note: 'x' } } });
    expect(removed.status).toBe(400);
    expect(removed.json.details.map((e) => e.path).sort()).toEqual(['agingStatus', 'dac', 'note', 'priorityCiso', 'slaCiso']);
    expect((await call('POST', '/patching', { as: 'cm.rina', body: { values: { ...values, timeline: 'minggu depan' } } })).status).toBe(400);
    // ip and pluginName are both required (2026-11-30).
    const noPlugin = await call('POST', '/patching', { as: 'cm.rina', body: { values: { ...values, pluginName: null } } });
    expect(noPlugin.status).toBe(400);
    expect(noPlugin.json.details).toEqual([{ path: 'pluginName', message: 'Plugin Name is required' }]);
    const created = await call('POST', '/patching', { as: 'cm.rina', body: { values } });
    expect(created.status).toBe(201);
    const id = Number(created.json.id);
    try {
      // SLA CISO is stored automatically as 180 days.
      expect((await prisma.patchingItem.findUniqueOrThrow({ where: { id } })).slaCiso).toBe(180);
      // Blank Status = Not started.
      const fresh = (await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json;
      expect(fresh.actionStatus).toBe('NOT_STARTED');
      expect((await call('POST', '/patching', { as: 'cm.rina', body: { values: { ipAddress: '10.251.1.1', pluginName: PLUGIN } } })).status).toBe(409);
      const patched = await call('PATCH', `/patching/${id}`, { as: 'cm.rina', body: { values: { timeline: '22-Oct-26', status: 'Not Done' } } });
      expect(patched.status).toBe(200);
      expect(patched.json.changed.map((c) => c.field).sort()).toEqual(['status', 'timeline', 'timelineRaw']);
      const detail = await call('GET', `/patching/${id}`, { as: PATCH_VIEWER });
      expect(detail.json).toMatchObject({ pluginName: PLUGIN, firstSeen: '2026-10-29T05:20:17', slaDue: '2027-04-27', timeline: '2026-10-22', remark: 'Baris 1\nBaris 2', groupName: 'INFRA', agingDays: 42, cve: 'CVE-2025-29824', ipAddressNormalized: '10.251.1.1' });
      // Count Days was removed on 2026-12-11.
      expect(detail.json).not.toHaveProperty('countDays');
      // "Not Done" with a passed Timeline: Timeline missed (code OVERDUE), and the passed Timeline adds 20 points.
      expect(detail.json).toMatchObject({ actionStatus: 'OVERDUE', priorityScore: fresh.priorityScore + 20 });
      const overdueList = await call('GET', `/patching?actionStatus=OVERDUE&priority=${detail.json.priority}&q=${encodeURIComponent(PLUGIN)}`, { as: PATCH_VIEWER });
      expect(overdueList.json.items.map((r) => r.id)).toEqual([id]);
      expect((await call('GET', `/patching?actionStatus=COMPLETED&q=${encodeURIComponent(PLUGIN)}`, { as: PATCH_VIEWER })).json.total).toBe(0);
      const unmapped = await call('PATCH', `/patching/${id}`, { as: 'cm.rina', body: { values: { status: 'Menunggu CISO' } } });
      expect(unmapped.status).toBe(200);
      expect((await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json).toMatchObject({ actionStatus: 'OVERDUE', priorityScore: fresh.priorityScore + 25 });
      expect((await call('PATCH', `/patching/${id}`, { as: 'cm.rina', body: { values: { status: 'Not Done' } } })).status).toBe(200);
      // SLA overdue comes before Timeline missed (2026-11-30); the Timeline missed tab still lists the finding.
      expect((await call('PATCH', `/patching/${id}`, { as: 'cm.rina', body: { values: { firstSeen: 'Jan 2, 2026 @ 05:20:17.000' } } })).status).toBe(200);
      expect((await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json.actionStatus).toBe('SLA_OVERDUE');
      const q = encodeURIComponent(PLUGIN);
      expect((await call('GET', `/patching?tab=overdue&q=${q}`, { as: PATCH_VIEWER })).json.items.map((r) => r.id)).toContain(id);
      expect((await call('GET', `/patching?tab=slaPassed&q=${q}`, { as: PATCH_VIEWER })).json.items.map((r) => r.id)).toContain(id);
      expect((await call('GET', `/patching?actionStatus=SLA_OVERDUE&q=${q}`, { as: PATCH_VIEWER })).json.items.map((r) => r.id)).toEqual([id]);
      expect((await call('PATCH', `/patching/${id}`, { as: 'cm.rina', body: { values: { firstSeen: 'Oct 29, 2026 @ 05:20:17.000' } } })).status).toBe(200);
      const removed = await call('PATCH', `/patching/${id}`, { as: 'cm.rina', body: { values: { countDays: '3' } } });
      expect(removed.status).toBe(400);
      expect(removed.json.details).toEqual([expect.objectContaining({ path: 'countDays', message: 'Unknown field' })]);
      // A saved sort on the removed column falls back to the default order.
      const sorted = await call('GET', `/patching?sort=countDays&dir=desc&q=${encodeURIComponent(PLUGIN)}`, { as: PATCH_VIEWER });
      expect(sorted.status).toBe(200);
      expect(sorted.json.items.map((r) => r.id)).toContain(id);
      expect(detail.json.history.map((h) => h.action)).toEqual(['PATCHING_UPDATE', 'PATCHING_CREATE']);

      // Update follow-up: only the follow-up columns, audited separately.
      const followUp = { status: 'Done', pic: 'budi@example.co.id', responseSme: 'Sudah dipatch saat maintenance', validasiTimVa: 'Valid, tidak ditemukan pada scan ulang' };
      expect((await call('PATCH', `/patching/${id}/follow-up`, { as: PATCH_VIEWER, body: { values: followUp } })).status).toBe(403);
      const outside = await call('PATCH', `/patching/${id}/follow-up`, { as: 'cm.rina', body: { values: { ...followUp, groupName: 'IT', countDays: '3', note: 'x' } } });
      expect(outside.status).toBe(400);
      expect(outside.json.details.map((e) => e.path).sort()).toEqual(['countDays', 'groupName', 'note']);
      // Progress is typed in Update follow-up (0–100) …
      const bad = await call('PATCH', `/patching/${id}/follow-up`, { as: 'cm.rina', body: { values: { progressPercent: '150' } } });
      expect(bad.status).toBe(400);
      expect(bad.json.details.map((e) => e.path)).toEqual(['progressPercent']);
      expect((await call('PATCH', `/patching/${id}/follow-up`, { as: 'cm.rina', body: { values: { progressPercent: '40' } } })).status).toBe(200);
      expect((await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json.progressPercent).toBe(40);
      // … and Status becoming Done sets it to 100%.
      const fu = await call('PATCH', `/patching/${id}/follow-up`, { as: 'cm.rina', body: { values: followUp, changeNote: 'Patch dipasang saat maintenance window' } });
      expect(fu.status).toBe(200);
      expect(fu.json.changed.map((c) => c.field).sort()).toEqual(['pic', 'progressPercent', 'responseSme', 'status', 'validasiTimVa']);
      // A change note alone is recorded too, as on the EOS follow-up.
      expect((await call('PATCH', `/patching/${id}/follow-up`, { as: 'cm.rina', body: { values: {}, changeNote: 'Sudah dicek ulang' } })).status).toBe(200);
      const afterFu = await call('GET', `/patching/${id}`, { as: PATCH_VIEWER });
      // Done is saved with the Tindak Lanjut (2026-12-10).
      expect(afterFu.json).toMatchObject({ ...followUp, status: 'Done Patch', tindakLanjut: 'Patch', timeline: '2026-10-22', actionStatus: 'COMPLETED', progressPercent: 100 });
      const history = afterFu.json.history;
      // Progress is not shown in the history (2026-11-30): the Progress-only change (40%) is left
      // out, and the Done entry lists its other fields without Progress.
      expect(history.map((h) => h.action)).toEqual(['PATCHING_FOLLOW_UP', 'PATCHING_FOLLOW_UP', 'PATCHING_UPDATE', 'PATCHING_UPDATE', 'PATCHING_UPDATE', 'PATCHING_UPDATE', 'PATCHING_UPDATE', 'PATCHING_CREATE']);
      expect(history.some((h) => h.changes.some((c) => c.field === 'progressPercent'))).toBe(false);
      expect(history[0].changes).toEqual([{ field: 'changeNote', oldValue: null, newValue: 'Sudah dicek ulang' }]);
      expect(history[1].changes.find((c) => c.field === 'changeNote')?.newValue).toBe('Patch dipasang saat maintenance window');
      // Completed / Resolved (§7, 2026-11-27): Status alone decides; vuln_status plays no part.
      // Status Done with vuln_status not CLOSED: Completed (not Overdue, though the Timeline has passed), Resolved, score 0.
      expect(afterFu.json).toMatchObject({ slaStatus: 'RESOLVED', priority: 'LOW', priorityScore: 0 });
      expect(String(afterFu.json.vulnStatus ?? '').toUpperCase()).not.toBe('CLOSED');
      // vuln_status CLOSED with Status not Done: still open.
      expect((await call('PATCH', `/patching/${id}/follow-up`, { as: 'cm.rina', body: { values: { vulnStatus: 'CLOSED', status: 'Not Done' } } })).status).toBe(200);
      const closedOnly = (await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json;
      expect(closedOnly.slaStatus).not.toBe('RESOLVED');
      expect(closedOnly.actionStatus).toBe('OVERDUE');
      expect(closedOnly.priorityScore).toBeGreaterThan(0);

      // Team notes (2026-11-27): newest first, records.edit only, kept out of the Monitoring history, removed with the finding.
      expect((await call('POST', `/patching/${id}/notes`, { as: PATCH_VIEWER, body: { body: 'x' } })).status).toBe(403);
      expect((await call('POST', `/patching/${id}/notes`, { as: 'cm.rina', body: { body: '   ' } })).status).toBe(400);
      expect((await call('POST', '/patching/999999999/notes', { as: 'cm.rina', body: { body: 'x' } })).status).toBe(404);
      expect((await call('POST', `/patching/${id}/notes`, { as: 'cm.rina', body: { body: 'Menunggu jadwal downtime' } })).status).toBe(201);
      expect((await call('POST', `/patching/${id}/notes`, { as: 'cm.rina', body: { body: 'Sudah koordinasi dengan PIC' } })).status).toBe(201);
      const withNotes = (await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json;
      expect(withNotes.notes.map((n) => n.body)).toEqual(['Sudah koordinasi dengan PIC', 'Menunggu jadwal downtime']);
      expect(withNotes.notes[0].author).toBeTruthy();
      const nowState = (await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json;
      expect(nowState.notes[0]).toMatchObject({ priority: nowState.priority, status: nowState.actionStatus });
      expect(withNotes.history.some((h) => h.action === 'PATCHING_NOTE_ADD')).toBe(false);
      expect(await prisma.auditLog.count({ where: { action: 'PATCHING_NOTE_ADD', entityType: 'patching_item', entityId: String(id) } })).toBe(2);
      // Images on patching notes too (2026-12-14), served only through the finding.
      expect((await postNote('cm.rina', `/patching/${id}/notes`, 'Bukti scan ulang', [['scan.png', PNG_1PX, 'image/png']])).status).toBe(201);
      const patchImage = (await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).json.notes[0].images[0];
      expect(patchImage).toMatchObject({ fileName: 'scan.png', url: `/patching/${id}/note-images/${patchImage.id}` });
      expect((await getImage(PATCH_VIEWER, patchImage.url)).bytes.equals(PNG_1PX)).toBe(true);
      expect((await getImage(PATCH_VIEWER, `/patching/999999999/note-images/${patchImage.id}`)).status).toBe(404);

      expect((await call('DELETE', `/patching/${id}`, { as: PATCH_VIEWER })).status).toBe(403);
      expect((await call('DELETE', `/patching/${id}`, { as: 'cm.rina' })).status).toBe(204);
      expect(await prisma.patchingItemNote.count({ where: { patchingItemId: id } })).toBe(0);
      expect(await prisma.patchingItemNoteImage.count({ where: { id: patchImage.id } })).toBe(0);
      expect((await call('GET', `/patching/${id}`, { as: PATCH_VIEWER })).status).toBe(404);
    } finally {
      await prisma.patchingItem.deleteMany({ where: { pluginName: { startsWith: PLUGIN } } });
    }
  });

  it('imports with the import wizard; a re-import updates by ip + pluginName (2026-12-10)', async () => {
    // The team's file headers for columns A–O (2026-12-10), then the follow-up columns; the app's own
    // files use the tidied headers. A column the app does not know (the old sla_ciso) is kept only as an original value.
    const ORIGINAL_SPELLING = {
      'IP Address': 'ip', 'App Name': 'appname', 'Plugin Name': 'pluginName', 'Plugin Text': 'pluginText', Solution: 'solution', PIC: 'pic',
      Group: 'group', 'Vuln Status': 'vuln_status', 'First Seen': 'firstSeen', 'Aging Days': 'agingDays', CVE: 'cve', 'Exploit Available': 'exploitAvailable',
    };
    const sheet = async (rows, original = false) => {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Patching');
      const headers = PATCHING_COLUMNS.map((c) => (original ? (ORIGINAL_SPELLING[c.header] ?? c.header) : c.header));
      // The team's older file still has Count Days (removed from the app on 2026-12-11) before Status.
      if (original) headers.splice(headers.indexOf('Status'), 0, 'Count Days');
      ws.addRow([...headers, ...(original ? ['sla_ciso'] : [])]);
      for (const r of rows) ws.addRow(r);
      return Buffer.from(await wb.xlsx.writeBuffer());
    };
    const first = await sheet([
      ['10.251.2.1', 'App A', `${PLUGIN} a`, 'Plugin output a', 'Apply update', 'pic.a@example.local', 'INFRA', 'OPEN', 'Oct 29, 2026 @ 05:20:17.000', 42, 'CVE-2025-29824', 'true', 'Dijadwalkan', 'Rencana patch', 'Belum divalidasi', 'Patch', '22-Oct-26', 29, 'Not Done', 90],
      ['10.251.2.1', 'App A', `${PLUGIN} b`, null, 'Terminate', 'pic.a@example.local', 'INFRA', 'OPEN', 'May 28, 2024 @ 10:53:46.000', 926, null, 'false', null, 'Dokumen security control', null, 'Terminate', null, null, 'Done Patch'],
      [null, 'No ip and no plugin'],
      ['10.251.2.1', 'App A', `${PLUGIN} a`, 'Duplicate row'],
    ], true);
    expect((await wizardImport('viewer.ops', 'PATCHING', first)).upload.status).toBe(403);
    const batchIds = [];
    try {
      const run = await wizardImport('cm.rina', 'PATCHING', first, { fileName: 'patching-test.xlsx', commit: false });
      batchIds.push(run.batchId);
      const cols = run.analysis.json.columns;
      // Count Days was removed (2026-12-11): suggested as Don't import. sla_ciso is unknown: kept as an original value only.
      expect(cols.filter((c) => !c.targetField).map((c) => c.header)).toEqual(['sla_ciso']);
      expect(cols.find((c) => c.header === 'Count Days')).toMatchObject({ targetField: '__skip', matchedBy: 'removed' });
      expect(cols.find((c) => c.header === 'firstSeen').targetField).toBe('firstSeen');
      expect(run.analysis.json.fields.map((f) => f.key)).not.toContain('countDays');
      expect(run.preview.json.summary).toMatchObject({ totalRows: 4, new: 2, failed: 1, duplicateInFile: 1 });
      // The count behind the review step's "Rows with warnings or errors" (2026-12-11) matches that view.
      const withIssues = await call('GET', `/imports/${run.batchId}/preview/rows?status=WARNING&pageSize=200`, { as: 'cm.rina' });
      expect(run.preview.json.summary.rowsWithIssues).toBe(withIssues.json.total);
      expect(withIssues.json.total).toBeGreaterThan(0);
      // Done follows the Tindak Lanjut (2026-12-10): "Done Patch" with Terminate is saved as "Done Terminate", with a warning.
      expect(run.rows.json.items.find((r) => r.rowNumber === 3).messages).toContainEqual(
        expect.objectContaining({ level: 'WARNING', code: 'DONE_TINDAK_LANJUT_MISMATCH', message: '"Done Patch" does not match Tindak Lanjut "Terminate"; saved as "Done Terminate".' }),
      );
      expect(await prisma.patchingItem.count({ where: { pluginName: { startsWith: PLUGIN } } })).toBe(0);
      const commit = await call('POST', `/imports/${run.batchId}/commit`, { as: 'cm.rina', body: { saveMapping: false } });
      expect(commit.json).toMatchObject({ inserted: 2, updated: 0, failed: 1, skipped: 1 });
      const a = await prisma.patchingItem.findFirstOrThrow({ where: { pluginName: `${PLUGIN} a` }, include: { sourceValues: true } });
      expect(a).toMatchObject({
        slaCiso: 180, pluginText: 'Plugin output a', groupName: 'INFRA', agingDays: 42, cve: 'CVE-2025-29824', exploitAvailable: 'true', responseSme: 'Dijadwalkan',
        remark: 'Rencana patch', validasiTimVa: 'Belum divalidasi', tindakLanjut: 'Patch', status: 'In Progress', origin: 'IMPORT', sourceRowNumber: 2,
      });
      const b = await prisma.patchingItem.findFirstOrThrow({ where: { pluginName: `${PLUGIN} b` }, include: { sourceValues: true } });
      expect(b.status).toBe('Done Terminate');
      expect(b.sourceValues.find((s) => s.sourceColumn === 'Status')?.rawValue).toBe('Done Patch');
      // The original header is kept with the original cell; the old sla_ciso column changes nothing.
      expect(a.sourceValues.find((s) => s.sourceColumn === 'agingDays')?.rawValue).toBe('42');
      expect(a.sourceValues.find((s) => s.sourceColumn === 'sla_ciso')?.rawValue).toBe('90');
      // Count Days (Don't import) is neither imported nor kept as an original value.
      expect(a).not.toHaveProperty('countDays');
      expect(a.sourceValues.find((s) => s.sourceColumn === 'Count Days')).toBeUndefined();
      expect(a.firstSeen?.toISOString()).toBe('2026-10-29T05:20:17.000Z');
      expect(a.timeline?.toISOString().slice(0, 10)).toBe('2026-10-22');
      expect(a.sourceValues.find((s) => s.sourceColumn === 'firstSeen')?.rawValue).toBe('Oct 29, 2026 @ 05:20:17.000');

      // Import history: the Patching tab, with each row outcome linked to its finding.
      const detail = await call('GET', `/imports/${run.batchId}`, { as: 'cm.rina' });
      expect(detail.json).toMatchObject({ category: 'PATCHING', status: 'COMMITTED', insertedRows: 2, skippedRows: 1, failedRows: 1 });
      expect(detail.json.columnMappings.find((m) => m.sourceHeader === 'sla_ciso').targetLabel).toBe('Keep as original value only');
      expect(detail.json.columnMappings.find((m) => m.sourceHeader === 'ip').targetLabel).toBe('IP Address');
      const outcomes = await call('GET', `/imports/${run.batchId}/rows`, { as: 'cm.rina' });
      expect(outcomes.json.items.find((r) => r.rowNumber === 2)).toMatchObject({ outcome: 'INSERTED', patchingItemId: a.id });
      expect(outcomes.json.items.find((r) => r.rowNumber === 4)).toMatchObject({ outcome: 'FAILED', patchingItemId: null });
      expect((await call('GET', '/imports?category=PATCHING', { as: 'cm.rina' })).json.items[0].id).toBe(run.batchId);
      // Import history opened from an EOS page lists only the EOS sheets (2026-12-11).
      const eosHistory = await call('GET', '/imports?category=EOS&pageSize=100', { as: 'cm.rina' });
      expect(eosHistory.json.items.map((b) => b.id)).not.toContain(run.batchId);
      expect(eosHistory.json.items.every((b) => ['OS', 'DB', 'HW'].includes(b.category))).toBe(true);

      // Second file: "add new only" leaves the finding as it is; "add and update" applies the new
      // Tindak Lanjut, and blank cells keep the stored values.
      const second = await sheet([['10.251.2.1', null, `${PLUGIN} a`, null, null, null, null, null, null, null, null, null, null, null, null, 'Assessment']]);
      const insertOnly = await wizardImport('cm.rina', 'PATCHING', second, { strategy: 'INSERT_ONLY' });
      batchIds.push(insertOnly.batchId);
      expect(insertOnly.preview.json.summary).toMatchObject({ update: 1, new: 0 });
      expect(insertOnly.result.json).toMatchObject({ inserted: 0, updated: 0, skipped: 1 });
      expect((await prisma.patchingItem.findUniqueOrThrow({ where: { id: a.id } })).tindakLanjut).toBe('Patch');
      const again = await wizardImport('cm.rina', 'PATCHING', second);
      batchIds.push(again.batchId);
      expect(again.rows.json.items[0].diffs).toEqual([{ field: 'tindakLanjut', oldValue: 'Patch', newValue: 'Assessment', label: 'Tindak Lanjut' }]);
      expect(again.result.json).toMatchObject({ updated: 1 });
      const a2 = await prisma.patchingItem.findUniqueOrThrow({ where: { id: a.id } });
      expect(a2).toMatchObject({ tindakLanjut: 'Assessment', appName: 'App A', slaCiso: 180 });

      // Third file: the same First Seen written another way (as the app's export does) is not a
      // change, and the sheet's original text is kept (2026-11-30).
      const third = await sheet([['10.251.2.1', null, `${PLUGIN} a`, null, null, null, null, null, '2026-10-29 05:20:17']]);
      const same = await wizardImport('cm.rina', 'PATCHING', third, { commit: false });
      batchIds.push(same.batchId);
      expect(same.preview.json.summary).toMatchObject({ update: 0, unchanged: 1 });
      expect((await prisma.patchingItem.findUniqueOrThrow({ where: { id: a.id } })).firstSeenRaw).toBe(a.firstSeenRaw);
    } finally {
      await prisma.patchingItem.deleteMany({ where: { pluginName: { startsWith: PLUGIN } } });
      await dropImports(batchIds);
    }
  });

  it("remembers a column set to Don't import for the next Patching import (2026-12-10)", async () => {
    const header = `Coretan Tim ${Date.now()}`;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Patching');
    ws.addRow(['ip', 'pluginName', header]);
    ws.addRow(['10.251.3.1', `${PLUGIN} skip`, 'jangan disimpan']);
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const batchIds = [];
    try {
      const first = await wizardImport('cm.rina', 'PATCHING', buffer, { commit: false, mapping: (cols) => cols.map((c) => (c.header === header ? { ...c, targetField: SKIP_COLUMN } : c)) });
      batchIds.push(first.batchId);
      expect(first.preview.json.batchMessages).toContainEqual(expect.objectContaining({ code: 'FIRST_SEEN_NOT_MAPPED' }));
      expect((await call('POST', `/imports/${first.batchId}/commit`, { as: 'cm.rina', body: { saveMapping: true } })).status).toBe(200);
      const item = await prisma.patchingItem.findFirstOrThrow({ where: { pluginName: `${PLUGIN} skip` }, include: { sourceValues: true } });
      expect(item.sourceValues.map((s) => s.sourceColumn).sort()).toEqual(['ip', 'pluginName']);
      const saved = await call('GET', '/settings/column-mappings?category=PATCHING', { as: 'admin' });
      expect(saved.json.find((m) => m.sourceHeader === header)).toMatchObject({ category: 'PATCHING', targetField: SKIP_COLUMN, targetLabel: "Don't import" });
      const next = await wizardImport('cm.rina', 'PATCHING', buffer, { commit: false });
      batchIds.push(next.batchId);
      expect(next.analysis.json.columns.find((c) => c.header === header)).toMatchObject({ targetField: SKIP_COLUMN, matchedBy: 'saved' });
    } finally {
      await prisma.patchingItem.deleteMany({ where: { pluginName: `${PLUGIN} skip` } });
      await prisma.sourceColumnMapping.deleteMany({ where: { category: 'PATCHING', sourceHeader: header } });
      await dropImports(batchIds);
    }
  });

  it('exports with the sheet columns and the app columns, and offers a template', async () => {
    const res = await fetch(`${base}/api/patching/export?format=csv`, { headers: { Cookie: cookies['cm.rina'] } });
    expect(res.status).toBe(200);
    const header = (await res.text()).replace(/^﻿/, '').split('\r\n')[0];
    expect(header.startsWith('IP Address,App Name,Plugin Name,Plugin Text,Solution,PIC,Group')).toBe(true);
    expect(header.endsWith('Tindak Lanjut,Timeline,Status,SLA due (app),Priority (app),Action status (app)')).toBe(true);
    const tpl = await fetch(`${base}/api/patching/template`, { headers: { Cookie: cookies[PATCH_VIEWER] } });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await tpl.arrayBuffer());
    // The template has the file's columns A–O only (2026-12-10).
    expect(wb.getWorksheet('Patching').getRow(1).values.slice(1)).toEqual(PATCHING_FILE_COLUMNS.map((c) => c.header));
    expect(PATCHING_FILE_COLUMNS).toHaveLength(15);
  });
});

/** Filter options follow the other active filters (2026-12-09). */
describe('filter options narrowed by the other filters', () => {
  const sum = (opts) => opts.reduce((n, o) => n + o.count, 0);

  it('EOS: a chosen support group narrows the other lists but not its own', async () => {
    const all = (await call('GET', '/records/filter-options?category=OS', { as: 'viewer.ops' })).json;
    const group = all.supportGroup[0];
    expect(group).toBeDefined();
    const q = `category=OS&supportGroup=${encodeURIComponent(group.value)}`;
    const narrowed = (await call('GET', `/records/filter-options?${q}`, { as: 'viewer.ops' })).json;
    const rows = await prisma.eosRecord.findMany({ where: { category: 'OS', supportGroup: group.value }, select: { criticality: true, applicationId: true } });
    // Every other list only holds values of that group's records (counts add up to them, blanks aside).
    expect(sum(narrowed.criticality)).toBe(rows.filter((r) => r.criticality).length);
    expect(narrowed.application.map((o) => Number(o.value)).sort()).toEqual([...new Set(rows.map((r) => r.applicationId).filter(Boolean))].sort());
    // Its own list still offers every group, so more can be added.
    expect(narrowed.supportGroup.map((o) => o.value)).toEqual(all.supportGroup.map((o) => o.value));
    // The list endpoint agrees with the counts.
    const list = (await call('GET', `/records?${q}&pageSize=1`, { as: 'viewer.ops' })).json;
    expect(list.total).toBe(rows.length);
  });

  it('keeps a chosen value the other filters left out, with count 0', async () => {
    const r = await call('GET', '/records/filter-options?category=OS&supportGroup=__no_such_group__&criticality=__nothing__', { as: 'viewer.ops' });
    expect(r.json.criticality).toContainEqual({ value: '__nothing__', label: '__nothing__', count: 0 });
    expect(r.json.pic).toEqual([]);
  });

  it('Patching and Inventory narrow the same way', async () => {
    const all = (await call('GET', '/patching/filter-options', { as: PATCH_VIEWER })).json;
    const group = all.groupName[0];
    const narrowed = (await call('GET', `/patching/filter-options?groupName=${encodeURIComponent(group.value)}`, { as: PATCH_VIEWER })).json;
    expect(sum(narrowed.appName)).toBe(await prisma.patchingItem.count({ where: { groupName: group.value, NOT: [{ appName: null }, { appName: '' }] } }));
    expect(narrowed.groupName.map((o) => o.value)).toEqual(all.groupName.map((o) => o.value));

    const inv = (await call('GET', '/inventory/filter-options?view=all', { as: 'viewer.ops' })).json;
    const crit = inv.criticality[0];
    const invNarrowed = (await call('GET', `/inventory/filter-options?view=all&criticality=${encodeURIComponent(crit.value)}`, { as: 'viewer.ops' })).json;
    expect(sum(invNarrowed.application)).toBe(await prisma.inventoryItem.count({ where: { criticality: crit.value, NOT: [{ application: null }, { application: '' }] } }));
  });
});

describe('tabs of the EOS and Patching pages', () => {
  it('counts each EOS tab like the list filtered by that tab', async () => {
    for (const category of ['OS', 'DB', 'HW']) {
      const summary = await call('GET', `/records/summary?category=${category}`, { as: 'viewer.ops' });
      expect(summary.status).toBe(200);
      const all = await call('GET', `/records?category=${category}&pageSize=1`, { as: 'viewer.ops' });
      expect(summary.json.total).toBe(all.json.total);
      // The five action states (EOS overdue added 2026-12-11) cover every record once.
      const n = summary.json.states;
      expect(n.completed + n.onTrack + n.attention + n.overdue + n.eosOverdue).toBe(summary.json.total);
      expect([n.completed, n.onTrack, n.attention]).toEqual([summary.json.completed, summary.json.onTrack, summary.json.attention]);
      expect(n.eosOverdue).toBe(summary.json.eosOverdue);
      // The Target date missed state is the Action status filter's "Target date missed".
      expect((await call('GET', `/records?category=${category}&actionStatus=OVERDUE&pageSize=1`, { as: 'viewer.ops' })).json.total).toBe(n.overdue);
      for (const tab of ['eosOverdue', 'overdue', 'attention', 'onTrack', 'dueSoon', 'completed']) {
        const list = await call('GET', `/records?category=${category}&tab=${tab}&pageSize=200`, { as: 'viewer.ops' });
        expect(list.json.total).toBe(summary.json[tab]);
        const items = list.json.items;
        if (tab === 'eosOverdue') for (const r of items) expect([r.displayStatus, r.daysToEos < 0]).toEqual(['EOS_OVERDUE', true]);
        // Target date missed also lists records whose EOS is overdue (like Patching's SLA overdue).
        if (tab === 'overdue') for (const r of items) expect(['OVERDUE', 'EOS_OVERDUE']).toContain(r.displayStatus);
        if (tab === 'attention') for (const r of items) expect(r.displayStatus).toBe('REQUIRES_ATTENTION');
        if (tab === 'completed') for (const r of items) expect(r.displayStatus).toBe('COMPLETED');
        if (tab === 'onTrack') for (const r of items) expect(['IN_PROGRESS', 'PENDING', 'ON_HOLD', 'NOT_STARTED']).toContain(r.displayStatus);
      }
    }
    // An unknown tab is ignored rather than rejected.
    expect((await call('GET', '/records?category=OS&tab=escalated&pageSize=1', { as: 'viewer.ops' })).status).toBe(200);
  });

  it('cross-filters the EOS summary cards: each follows every choice except its own (2026-12-11)', async () => {
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    const get = async (q) => (await call('GET', `/records/summary?category=OS${q}`, { as: 'viewer.ops' })).json;
    const count = async (q) => (await call('GET', `/records?category=OS${q}&pageSize=1`, { as: 'viewer.ops' })).json.total;
    const base = await get('');
    // A tab: the Action status card and the tab counts leave it out; EOS due and Priority follow it.
    const tab = await get('&tab=onTrack');
    expect(tab.states).toEqual(base.states);
    expect(tab.onTrack).toBe(base.onTrack);
    expect(sum(tab.byEosDue)).toBe(await count('&tab=onTrack'));
    // A priority: the Priority card stays whole; Action status and EOS due follow it.
    const high = await get('&priority=HIGH');
    expect(high.byPriority).toEqual(base.byPriority);
    expect(sum(high.states)).toBe(await count('&priority=HIGH'));
    expect(sum(high.byEosDue)).toBe(await count('&priority=HIGH'));
    // An EOS due choice: the EOS due card stays whole.
    expect((await get('&eosDue=PASSED')).byEosDue).toEqual(base.byEosDue);
  });

  it('cross-filters the Patching summary cards, Unmapped included (2026-12-11)', async () => {
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    const get = async (q) => (await call('GET', `/patching?pageSize=1${q}`, { as: PATCH_VIEWER })).json;
    const base = await get('');
    const tab = await get('&tab=notStarted');
    expect(tab.summary.charts.actionStatus).toEqual(base.summary.charts.actionStatus);
    expect(sum(tab.summary.charts.priority)).toBe(tab.total);
    expect(sum(tab.summary.charts.sla)).toBe(tab.total);
    // Unmapped (the Action status filter) leaves the Action status card whole.
    expect((await get('&actionStatus=UNMAPPED')).summary.charts.actionStatus).toEqual(base.summary.charts.actionStatus);
    const high = await get('&priority=HIGH');
    expect(high.summary.charts.priority).toEqual(base.summary.charts.priority);
    expect(sum(high.summary.charts.actionStatus)).toBe(high.total);
    expect((await get('&slaStatus=PASSED')).summary.charts.sla).toEqual(base.summary.charts.sla);
  });

  it('counts each Patching tab like the list filtered by that tab', async () => {
    const base = await call('GET', '/patching?pageSize=1', { as: PATCH_VIEWER });
    const tabs = base.json.summary.tabs;
    expect(tabs.all).toBe(base.json.total);
    for (const tab of ['overdue', 'slaPassed', 'dueSoon', 'inProgress', 'notStarted', 'completed']) {
      const list = await call('GET', `/patching?tab=${tab}&pageSize=200`, { as: PATCH_VIEWER });
      expect(list.json.total).toBe(tabs[tab]);
      // The tab counts ignore the selected tab.
      expect(list.json.summary.tabs.all).toBe(tabs.all);
      const items = list.json.items;
      if (tab === 'slaPassed') for (const r of items) expect([r.slaStatus, r.actionStatus]).not.toContain('COMPLETED');
      if (tab === 'slaPassed') for (const r of items) expect(r.slaStatus).toBe('PASSED');
      // In progress tab (2026-12-11): the same findings as the In progress row of the Action status card.
      if (tab === 'inProgress') for (const r of items) expect(r.actionStatus).toBe('IN_PROGRESS');
      // Completed = Status Done, whatever vuln_status says (§7, 2026-11-27); Done is stored with the Tindak Lanjut ("Done Patch", 2026-12-10).
      if (tab === 'completed') for (const r of items) expect([r.actionStatus, r.slaStatus, /^done( |$)/i.test(r.status?.trim() ?? '')]).toEqual(['COMPLETED', 'RESOLVED', true]);
    }
  });

  it('EOS dashboard tile counts per category match the EOS page they open', async () => {
    const d = (await call('GET', '/dashboard', { as: 'viewer.ops' })).json;
    const open = ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'EOS_OVERDUE', 'OVERDUE', 'REQUIRES_ATTENTION'].map((s) => `actionStatus=${s}`).join('&');
    const links = [
      // EOS overdue counts the open follow-ups only (2026-12-11) and opens the EOS overdue tab.
      ['eosOverdue', 'tab=eosOverdue'],
      ['approaching', `eosFrom=${d.asOf}&eosTo=${d.approachingUntil}`],
      ['immediate', `priority=CRITICAL&priority=HIGH&${open}`],
      ['targetMissed', 'tab=overdue'],
      ['ongoing', 'actionStatus=IN_PROGRESS&actionStatus=PENDING&actionStatus=ON_HOLD'],
      ['completed', 'tab=completed'],
    ];
    for (const cat of ['OS', 'DB', 'HW']) {
      for (const [kpi, query] of links) {
        const list = await call('GET', `/records?category=${cat}&${query}&pageSize=1`, { as: 'viewer.ops' });
        expect([kpi, cat, list.json.total]).toEqual([kpi, cat, d.kpis[kpi][cat]]);
      }
    }
  });

  it('Patching dashboard figures match the Patching page tabs', async () => {
    const page = await call('GET', '/patching?pageSize=1', { as: PATCH_VIEWER });
    const tabs = page.json.summary.tabs;
    const res = await call('GET', '/dashboard/patching', { as: PATCH_VIEWER });
    expect(res.status).toBe(200);
    const d = res.json;
    expect(d.kpis.total).toBe(page.json.total);
    expect(d.kpis.slaPassed).toBe(tabs.slaPassed);
    expect(d.kpis.dueSoon).toBe(tabs.dueSoon);
    expect(d.kpis.overdue).toBe(tabs.overdue);
    expect(d.kpis.notStarted).toBe(tabs.notStarted);
    // The tiles' "Show findings" links: Resolved opens tab Completed, immediate attention opens Priority Critical/High.
    expect(d.kpis.resolved).toBe(tabs.completed);
    expect((await call('GET', '/patching?priority=CRITICAL&priority=HIGH&pageSize=1', { as: PATCH_VIEWER })).json.total).toBe(d.kpis.immediate);
    expect(Object.values(d.sla).reduce((a, b) => a + b, 0)).toBe(d.kpis.total);
    expect(d.sla.RESOLVED).toBe(d.kpis.resolved);
    expect(d.kpis.open + d.kpis.resolved).toBe(d.kpis.total);
    expect(Object.values(d.priority).reduce((a, b) => a + b, 0)).toBe(d.kpis.open);
    // Filters apply as on the Patching page.
    const filtered = await call('GET', '/dashboard/patching?slaStatus=RESOLVED', { as: PATCH_VIEWER });
    expect(filtered.json.kpis.total).toBe(d.kpis.resolved);
  });
});

describe('hardware model EOS (models from inventory, End of Support from EOS Hardware records)', () => {
  const MODEL = 'Test Model ZX-9000';
  const APP = 'zz hw model test';
  it('lists models of physical inventory servers with an EOS Hardware record, reads their dates, and saves only typed information', async () => {
    const key = MODEL.toLowerCase();
    const ids = [];
    const inventoryIds = [];
    const createRecord = async (ip, serial, eosDate) => {
      const r = await call('POST', '/records', { as: 'cm.rina', body: { category: 'HW', values: { assetName: `hw-model-ref-${serial}`, ipAddress: ip, application: APP, serialNumber: serial, hardwareModel: MODEL, eosDate } } });
      expect(r.status).toBe(201);
      ids.push(r.json.id);
      return r.json.id;
    };
    const addServer = async (ip, hardwareModel) => {
      const inv = await call('POST', '/inventory', { as: 'cm.rina', body: { values: { hostname: `zz-hw-model-${ip.split('.').pop()}`, ipAddress: ip, application: APP.toUpperCase(), isVirtual: 'Physic', vendorHardware: 'Test', hardwareModel } } });
      expect(inv.status).toBe(201);
      inventoryIds.push(inv.json.id);
      return inv.json.id;
    };
    const item = async (as = 'cm.rina') => (await call('GET', '/hardware-models', { as })).json.items.find((i) => i.modelKey === key);
    const detail = async (id) => (await call('GET', `/records/${id}`, { as: 'cm.rina' })).json;
    const info = { category: 'Test Appliance', generation: '14th Gen', firstAvailable: '2017-07-01', salesStatus: 'No longer sold', endOfSale: '2022-05-31', replacement: 'Test Model ZX-9100', notes: 'Vendor bulletin' };
    try {
      const first = await createRecord('10.252.0.9', 'HWREFTEST1', '2030-01-15');
      const second = await createRecord('10.252.0.10', 'HWREFTEST2', '2030-03-31');

      // No inventory server yet: the model is not listed, has no page and cannot be saved.
      expect(await item()).toBeUndefined();
      expect((await call('GET', `/hardware-models/${encodeURIComponent(key)}`, { as: 'cm.rina' })).status).toBe(404);
      expect((await call('PUT', '/hardware-models', { as: 'cm.rina', body: { model: MODEL, ...info } })).status).toBe(400);

      // One physical server (model spelled differently): listed with the date of that server's record.
      const firstServer = await addServer('10.252.0.9', '  test model  zx-9000 ');
      let m = await item('viewer.ops');
      expect(m).toMatchObject({ eosDates: ['2030-01-15'], serversWithoutDate: 0, recordCount: 2, vendor: 'Test', category: null, generation: null, endOfSale: null });
      expect(m.servers.map((s) => s.recordId)).toEqual([first]);
      expect((await detail(first)).hwModelKey).toBe(key);

      // A second server whose record carries another date: both dates are shown, the earliest first.
      await addServer('10.252.0.10', MODEL);
      m = await item();
      expect(m.eosDates).toEqual(['2030-01-15', '2030-03-31']);
      expect(m.servers).toHaveLength(2);

      const page = await call('GET', `/hardware-models/${encodeURIComponent(key)}`, { as: 'viewer.ops' });
      expect(page.status).toBe(200);
      expect(page.json).toMatchObject({ modelKey: key, eosDates: ['2030-01-15', '2030-03-31'] });
      expect(Array.isArray(page.json.categories)).toBe(true);

      // Typed information: viewers cannot save it; saving never touches the EOS Hardware records.
      expect((await call('PUT', '/hardware-models', { as: 'viewer.ops', body: { model: MODEL, ...info } })).status).toBe(403);
      const saved = await call('PUT', '/hardware-models', { as: 'cm.rina', body: { model: MODEL.toUpperCase(), ...info } });
      expect(saved.status).toBe(200);
      expect(saved.json.changed).toEqual(expect.arrayContaining(['category', 'generation', 'firstAvailable', 'salesStatus', 'endOfSale', 'replacement', 'notes']));
      expect(await item()).toMatchObject({ ...info, eosDates: ['2030-01-15', '2030-03-31'] });
      expect((await detail(first)).record.eosDate).toBe('2030-01-15');
      expect((await detail(second)).record.eosDate).toBe('2030-03-31');

      // A date that is not a date is refused.
      expect((await call('PUT', '/hardware-models', { as: 'cm.rina', body: { model: MODEL, ...info, endOfSale: 'soon' } })).status).toBe(400);

      // The record's own date can be changed (nothing is locked), and the page follows it.
      await call('PATCH', `/records/${first}`, { as: 'cm.rina', body: { values: { eosDate: '2030-03-31' } } });
      expect((await detail(first)).record.eosDate).toBe('2030-03-31');
      expect((await item()).eosDates).toEqual(['2030-03-31']);

      // A category typed in other case and spacing keeps the spelling in use: nothing changes.
      const same = await call('PUT', '/hardware-models', { as: 'cm.rina', body: { model: MODEL, ...info, category: '  test   APPLIANCE ' } });
      expect(same.json.changed).toEqual([]);
      expect((await call('GET', '/hardware-models', { as: 'viewer.ops' })).json.categories).toContain('Test Appliance');

      // Both servers become virtual: the model leaves the list; its information is kept for when it comes back.
      for (const id of inventoryIds) await call('PATCH', `/inventory/${id}`, { as: 'cm.rina', body: { values: { isVirtual: 'Virtual' } } });
      expect(await item()).toBeUndefined();
      expect((await detail(first)).hwModelKey).toBeNull();
      await call('PATCH', `/inventory/${firstServer}`, { as: 'cm.rina', body: { values: { isVirtual: 'Physic' } } });
      expect(await item()).toMatchObject({ generation: '14th Gen', eosDates: ['2030-03-31'] });

      // Clearing the information is allowed.
      await call('PUT', '/hardware-models', { as: 'cm.rina', body: { model: MODEL, category: null } });
      expect(await item()).toMatchObject({ category: null, generation: null, firstAvailable: null, salesStatus: null, endOfSale: null, replacement: null, notes: null });

      const entry = await prisma.hardwareModelEos.findUniqueOrThrow({ where: { modelKey: key } });
      const audit = await prisma.auditLog.findMany({ where: { entityType: 'hardware_model_eos', entityId: String(entry.id) }, orderBy: { id: 'desc' } });
      expect(audit.map((a) => a.action)).toEqual(['HW_MODEL_UPDATE', 'HW_MODEL_CREATE']);
    } finally {
      await prisma.hardwareModelEos.deleteMany({ where: { modelKey: key } });
      for (const id of ids) await call('DELETE', `/records/${id}`, { as: 'cm.rina' });
      for (const id of inventoryIds) await call('DELETE', `/inventory/${id}`, { as: 'cm.rina' });
    }
  });

  it('computes the model key in SQL as in JS, so Inventory finds the typed date of a model', async () => {
    for (const s of ['  PowerEdge   R740 ', 'ProLiant DL380 Gen10 / Plus', "HP ( ProLiant ) , DL - 380 : x ' y ?", 'a\tb\nc', '   ', 'x'.repeat(200)]) {
      const [row] = await prisma.$queryRaw`SELECT ${hwModelKeySql(Prisma.sql`${s}::text`)} AS k`;
      expect(row.k, s).toBe(hwModelKey(s) ?? '');
    }
  });

  it('Inventory reference lists every physical model; a typed EOS date fills in only servers without a record (2026-12-11)', async () => {
    const MODEL = 'Test Model QX-7';
    const key = MODEL.toLowerCase();
    const APP = 'zz hw inventory ref test';
    const recordIds = [];
    const inventoryIds = [];
    const list = async (scope) => (await call('GET', `/hardware-models${scope === 'inventory' ? '?scope=inventory' : ''}`, { as: 'viewer.ops' })).json.items.find((i) => i.modelKey === key);
    const row = async (id) => (await call('GET', `/inventory/${id}`, { as: 'cm.rina' })).json;
    const addServer = async (ip, isVirtual = 'Physic') => {
      const inv = await call('POST', '/inventory', { as: 'cm.rina', body: { values: { hostname: `zz-hw-invref-${ip.split('.').pop()}`, ipAddress: ip, application: APP, isVirtual, vendorHardware: 'Test', hardwareModel: MODEL } } });
      expect(inv.status).toBe(201);
      inventoryIds.push(inv.json.id);
      return inv.json.id;
    };
    try {
      // Two physical servers and no EOS Hardware record: only the Inventory reference lists the model.
      const a = await addServer('10.252.1.1');
      const b = await addServer('10.252.1.2');
      const virtual = await addServer('10.252.1.3', 'Virtual');
      expect(await list('eos')).toBeUndefined();
      expect(await list('inventory')).toMatchObject({ hasRecord: false, serversWithoutRecord: 2, eosDates: [], referenceEosDate: null, recordCount: 0 });
      expect((await call('GET', `/hardware-models/${encodeURIComponent(key)}`, { as: 'viewer.ops' })).status).toBe(404);
      expect((await call('GET', `/hardware-models/${encodeURIComponent(key)}?scope=inventory`, { as: 'viewer.ops' })).status).toBe(200);
      expect((await call('GET', '/hardware-models?scope=other', { as: 'viewer.ops' })).status).toBe(400);
      expect((await row(a)).eosHw).toBeNull();

      // A reference EOS date typed for the model: its servers without a record use it, marked as typed.
      expect((await call('PUT', '/hardware-models', { as: 'cm.rina', body: { model: MODEL, referenceEosDate: 'later' } })).status).toBe(400);
      const saved = await call('PUT', '/hardware-models', { as: 'cm.rina', body: { model: MODEL, referenceEosDate: '2029-06-30' } });
      expect(saved.status).toBe(200);
      expect(saved.json.changed).toContain('referenceEosDate');
      let m = await list('inventory');
      expect(m).toMatchObject({ referenceEosDate: '2029-06-30', hasRecord: false });
      expect(m.servers.map((s) => [s.eosDate, s.eosSource])).toEqual([['2029-06-30', 'typed'], ['2029-06-30', 'typed']]);
      expect((await row(a)).eosHw).toMatchObject({ recordId: null, date: '2029-06-30', source: 'model', modelKey: key, label: MODEL });
      // Only physical servers take it.
      expect((await row(virtual)).eosHw).toBeNull();
      // The Inventory Hardware tab sorts and filters by it like any EOS date.
      const tab = await call('GET', '/inventory?view=hardware&q=zz-hw-invref&eosStatus=LATER&pageSize=50', { as: 'viewer.ops' });
      expect(tab.json.items.map((r) => [r.id, r.eosHw?.date, r.status.eosHw])).toEqual([[a, '2029-06-30', 'LATER'], [b, '2029-06-30', 'LATER']]);

      // A record for one server: its date comes first; the other server keeps the typed date.
      const rec = await call('POST', '/records', { as: 'cm.rina', body: { category: 'HW', values: { assetName: 'hw-inventory-ref-1', ipAddress: '10.252.1.1', application: APP, serialNumber: 'HWINVREF1', hardwareModel: MODEL, eosDate: '2028-01-31' } } });
      expect(rec.status).toBe(201);
      recordIds.push(rec.json.id);
      m = await list('inventory');
      expect(m).toMatchObject({ hasRecord: true, serversWithoutRecord: 1, eosDates: ['2028-01-31'], referenceEosDate: '2029-06-30', recordCount: 1 });
      expect((await row(a)).eosHw).toMatchObject({ recordId: rec.json.id, date: '2028-01-31', source: 'eos-record' });
      expect((await row(b)).eosHw).toMatchObject({ recordId: null, date: '2029-06-30', source: 'model' });
      // The EOS reference now lists the model with the record's date only; the typed date rides along for its page.
      const eos = await list('eos');
      expect(eos).toMatchObject({ eosDates: ['2028-01-31'], serversWithoutRecord: 0, referenceEosDate: '2029-06-30' });
      expect(eos.servers.map((s) => s.recordId)).toEqual([rec.json.id]);

      // The Inventory export adds the reference date and where each server's date comes from.
      const res = await fetch(`${base}/api/hardware-models/export?scope=inventory`, { headers: { Cookie: cookies['viewer.ops'] } });
      expect(res.status).toBe(200);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await res.arrayBuffer());
      expect(wb.worksheets[0].getRow(1).values).toEqual(expect.arrayContaining(['EOS date (reference)', 'Servers without an EOS record']));
      expect(wb.worksheets[1].getRow(1).values).toContain('Date from');
      const sources = [];
      wb.worksheets[1].eachRow((r, i) => i > 1 && r.getCell(2).value === MODEL && sources.push(r.getCell(7).value));
      expect(sources.sort()).toEqual(['EOS Hardware record', 'Typed for the model']);

      const entry = await prisma.hardwareModelEos.findUniqueOrThrow({ where: { modelKey: key } });
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { entityType: 'hardware_model_eos', entityId: String(entry.id) }, include: { changes: true } });
      expect(audit.changes.map((c) => c.fieldName)).toContain('referenceEosDate');
    } finally {
      await prisma.hardwareModelEos.deleteMany({ where: { modelKey: key } });
      for (const id of recordIds) await call('DELETE', `/records/${id}`, { as: 'cm.rina' });
      for (const id of inventoryIds) await call('DELETE', `/inventory/${id}`, { as: 'cm.rina' });
    }
  });

  it('exports the models and their servers', async () => {
    const res = await fetch(`${base}/api/hardware-models/export`, { headers: { Cookie: cookies['viewer.ops'] } });
    expect(res.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await res.arrayBuffer());
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Hardware models', 'Servers', 'Report info']);
    expect(wb.worksheets[0].getRow(1).values).toEqual([undefined, 'Vendor', 'Model', 'Category', 'Generation', 'First available', 'Sales status', 'End of Sale', 'End of Support', 'Replacement', 'Servers', 'EOS Hardware records', 'Notes']);
    expect(wb.worksheets[1].getRow(1).values).toEqual([undefined, 'Vendor', 'Model', 'IP Address', 'Fullname', 'Application', 'EOS HW Date']);
  });
});
