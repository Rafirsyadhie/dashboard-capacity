/**
 * Integration tests against the real API and the development MySQL database.
 * They read data and check authorisation; the only writes are sign-in sessions and
 * audit entries. Requires the seeded database (npm run db:seed).
 */
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../src/config/env';
import '../src/routes';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

let server: Server;
let base = '';
/** Real ids from the seeded database (auto-increment ids change after a reseed). */
let recordId = 0;
let actionId = 0;
const cookies: Record<string, string> = {};
const PASSWORDS: Record<string, string> = {
  admin: process.env.SEED_ADMIN_PASSWORD ?? '',
  'cm.rina': process.env.SEED_CAPACITY_PASSWORD ?? '',
  'viewer.ops': process.env.SEED_VIEWER_PASSWORD ?? '',
};

async function call(method: string, path: string, opts: { as?: string; body?: unknown; csrf?: boolean } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.csrf !== false) headers['X-Requested-With'] = 'XMLHttpRequest';
  if (opts.as) headers.Cookie = cookies[opts.as];
  const res = await fetch(`${base}/api${path}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* binary or empty */
  }
  return { status: res.status, json: json as Record<string, unknown>, headers: res.headers };
}

beforeAll(async () => {
  recordId = (await prisma.eosRecord.findFirstOrThrow({ orderBy: { id: 'asc' } })).id;
  actionId = (await prisma.eosAction.findFirstOrThrow({ where: { eosRecordId: recordId, isPrimary: true } })).id;
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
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
  await prisma.$disconnect();
});

describe('authentication', () => {
  it('rejects anonymous access to every protected endpoint', async () => {
    for (const p of ['/records', '/dashboard', '/actions', '/imports', '/reports/types', '/users', '/audit', '/settings/recommendation']) {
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
  const writes = (): [string, string, unknown][] => [
    ['POST', '/records', { category: 'OS', values: { assetName: 'x' } }],
    ['PATCH', `/records/${recordId}`, { values: { pic: 'x' } }],
    ['POST', `/records/${recordId}/notes`, { body: 'x' }],
    ['PATCH', `/actions/${actionId}`, { status: 'COMPLETED' }],
    ['POST', '/actions', { eosRecordId: recordId, title: 'x' }],
    ['POST', '/imports/1/commit', {}],
    ['PUT', '/settings/recommendation', {}],
    ['PUT', '/settings/value-mappings', { mappingType: 'ACTION_STATUS', sourceValue: 'x', standardValue: 'COMPLETED' }],
    ['PUT', '/settings/access', { permission: 'reports.export', enabled: false }],
    ['POST', '/users', {}],
    ['PATCH', '/users/1', { isActive: false }],
  ];
  it('lets a viewer read', async () => {
    for (const p of ['/records?category=OS', `/records/${recordId}`, '/dashboard', '/actions', '/settings/recommendation']) {
      expect((await call('GET', p, { as: 'viewer.ops' })).status, p).toBe(200);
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
    const d = (await call('GET', '/dashboard', { as: 'viewer.ops' })).json as { kpis: { total: { total: number } }; byActionStatus: { total: number }[] };
    expect(d.kpis.total.total).toBe(total);
    expect(d.byActionStatus.reduce((s, r) => s + r.total, 0)).toBe(total);
    const list = await call('GET', '/records?pageSize=1', { as: 'viewer.ops' });
    expect(list.json.total).toBe(total);
  });
  it('every record has exactly one primary follow-up and a recommendation', async () => {
    const [noPrimary, multiPrimary, noRec] = await Promise.all([
      prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM eos_records r WHERE NOT EXISTS (SELECT 1 FROM eos_actions a WHERE a.eos_record_id = r.id AND a.is_primary = 1)`,
      prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM (SELECT eos_record_id FROM eos_actions WHERE is_primary = 1 GROUP BY eos_record_id HAVING COUNT(*) > 1) x`,
      prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM eos_records r LEFT JOIN eos_recommendations rec ON rec.eos_record_id = r.id WHERE rec.eos_record_id IS NULL`,
    ]);
    expect(Number(noPrimary[0].n)).toBe(0);
    expect(Number(multiPrimary[0].n)).toBe(0);
    expect(Number(noRec[0].n)).toBe(0);
  });
  it('category detail rows match their category', async () => {
    const [osWrong, dbWrong] = await Promise.all([
      prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM os_details d JOIN eos_records r ON r.id = d.eos_record_id WHERE r.category <> 'OS'`,
      prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM database_details d JOIN eos_records r ON r.id = d.eos_record_id WHERE r.category <> 'DB'`,
    ]);
    expect(Number(osWrong[0].n)).toBe(0);
    expect(Number(dbWrong[0].n)).toBe(0);
  });
  it('derived year and quarter always agree with the EOS date', async () => {
    const rows = await prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM eos_records WHERE eos_date IS NOT NULL AND (eos_year <> YEAR(eos_date) OR eos_quarter <> QUARTER(eos_date))`;
    expect(Number(rows[0].n)).toBe(0);
  });
  it('no stored status is ever "overdue": it is derived', async () => {
    const statuses = await prisma.eosAction.groupBy({ by: ['status'], _count: true });
    expect(statuses.map((s) => s.status)).not.toContain('OVERDUE');
  });
  it('contains no inventory tables', async () => {
    const tables = await prisma.$queryRaw<{ t: string }[]>`SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE '%inventor%'`;
    expect(tables).toEqual([]);
  });
});

describe('self-service password change and account unlock', () => {
  async function login(username: string, password: string) {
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
      const change = (currentPassword: string, newPassword: string) => call('POST', '/auth/change-password', { as: 'cm.bayu', body: { currentPassword, newPassword } });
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
