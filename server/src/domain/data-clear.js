/**
 * Empties the data of one or more modules, so real data can be loaded after a demo or a trial run.
 * Used by Settings → Empty data (admins) and by scripts/clear-data.js (everything).
 *
 * Kept always: users, roles, teams, recommendation and scoring settings, value and column mappings,
 * the hardware models the team added, and the audit log (which records the clearing).
 *
 *   os / db / hw  that category's records (with their details, follow-up actions and history, notes,
 *                 recommendations and original cells), its import history (with uploaded files of
 *                 unfinished imports) and its report history. hw also removes the demo hardware
 *                 models (origin SEED). Assets and applications go once no record uses them.
 *   inventory_os  every inventory row (with its original cells) and the CMDB import history: the
 *                 Inventory Operating System page lists every server.
 *   inventory_db  the rows of the Inventory DB page; inventory_hw the rows of the Inventory Hardware
 *                 page (2026-12-09). A row on both pages goes when either is chosen.
 *   patching      findings (with their notes and original cells), the Patching import history (since
 *                 2026-12-10, when Patching imports joined Import history) and Patching report history.
 *
 * Filtered exports can come from any page, so their history goes only when everything is emptied.
 */
import fs from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import path from 'node:path';
import { STORAGE_DIR } from '../config/env.js';
import { writeAudit } from '../lib/audit.js';
import { invalidateCache } from '../lib/cache.js';
import { prisma } from '../lib/prisma.js';
import { viewCondition } from '../modules/inventory/query.js';

export const EOS_SCOPES = ['os', 'db', 'hw'];
/** Inventory, by page (2026-12-09, the project owner chose "follow the pages"; they overlap). */
export const INVENTORY_SCOPES = ['inventory_os', 'inventory_db', 'inventory_hw'];
export const DATA_SCOPES = [...EOS_SCOPES, ...INVENTORY_SCOPES, 'patching'];
const SCOPE_LABEL = {
  os: 'EOS OS',
  db: 'EOS DB',
  hw: 'EOS Hardware',
  inventory_os: 'Inventory Operating System',
  inventory_db: 'Inventory DB',
  inventory_hw: 'Inventory Hardware',
  patching: 'Patching',
};
const INVENTORY_VIEW = { inventory_db: 'db', inventory_hw: 'hardware' };

async function inventoryViewCount(db, view) {
  const rows = await db.$queryRaw`SELECT COUNT(*)::int AS n FROM inventory_items i WHERE ${viewCondition(view)}`;
  return rows[0]?.n ?? 0;
}
const IMPORT_DIR = path.join(STORAGE_DIR, 'imports');

const byOrigin = (groups) => {
  const total = groups.reduce((s, g) => s + g._count, 0);
  const demo = groups.find((g) => g.origin === 'SEED')?._count ?? 0;
  return { total, demo, real: total - demo };
};

async function categoryCounts(db, scope) {
  const category = scope.toUpperCase();
  const [origins, actions, notes, imports, reports, demoHardwareModels] = await Promise.all([
    db.eosRecord.groupBy({ by: ['origin'], where: { category }, _count: true }),
    db.eosAction.count({ where: { record: { category } } }),
    db.eosRecordNote.count({ where: { record: { category } } }),
    db.importBatch.count({ where: { category } }),
    db.reportHistory.count({ where: { reportType: scope } }),
    scope === 'hw' ? db.hardwareModelEos.count({ where: { origin: 'SEED' } }) : 0,
  ]);
  return { ...byOrigin(origins), actions, notes, imports, reports, ...(scope === 'hw' ? { demoHardwareModels } : {}) };
}

/** What each scope would remove right now. */
export async function dataCounts(db = prisma) {
  const [os, dbc, hw, assets, applications, inventoryByOrigin, inventoryImports, inventoryDb, inventoryHw, patchingByOrigin, patchingNotes, patchingImports, patchingReports, sharedReports] = await Promise.all([
    categoryCounts(db, 'os'),
    categoryCounts(db, 'db'),
    categoryCounts(db, 'hw'),
    db.infrastructureAsset.count(),
    db.application.count(),
    db.inventoryItem.groupBy({ by: ['origin'], _count: true }),
    db.importBatch.count({ where: { category: 'INVENTORY' } }),
    inventoryViewCount(db, 'db'),
    inventoryViewCount(db, 'hardware'),
    db.patchingItem.groupBy({ by: ['origin'], _count: true }),
    db.patchingItemNote.count(),
    db.importBatch.count({ where: { category: 'PATCHING' } }),
    db.reportHistory.count({ where: { reportType: 'patching' } }),
    db.reportHistory.count({ where: { reportType: 'filtered-export' } }),
  ]);
  const inventory = byOrigin(inventoryByOrigin);
  return {
    os,
    db: dbc,
    hw,
    assets,
    applications,
    inventory,
    inventory_os: { total: inventory.total, imports: inventoryImports },
    inventory_db: { total: inventoryDb },
    inventory_hw: { total: inventoryHw },
    patching: { ...byOrigin(patchingByOrigin), notes: patchingNotes, imports: patchingImports, reports: patchingReports },
    sharedReports,
  };
}

/** True when the scope has nothing left to remove. */
export function scopeEmpty(counts, scope) {
  const c = counts[scope];
  if (EOS_SCOPES.includes(scope)) return c.total + c.imports + c.reports + (c.demoHardwareModels ?? 0) === 0;
  if (scope === 'patching') return c.total + c.imports + c.reports === 0;
  return c.total + (c.imports ?? 0) === 0;
}

function describeScope(scope, counts) {
  const c = counts[scope];
  if (EOS_SCOPES.includes(scope)) {
    const hw = scope === 'hw' ? `, ${c.demoHardwareModels} preloaded hardware models` : '';
    return `${c.total} ${scope.toUpperCase()} records, ${c.imports} imports, ${c.reports} report history entries${hw}`;
  }
  if (scope === 'inventory_os') return `${c.total} ${SCOPE_LABEL[scope]} rows, ${c.imports} CMDB imports`;
  if (INVENTORY_SCOPES.includes(scope)) return `${c.total} ${SCOPE_LABEL[scope]} rows`;
  return `${c.total} patching findings, ${c.imports} imports, ${c.reports} Patching report history entries`;
}

/**
 * Removes the data of the given scopes in one transaction and records it in the audit log.
 * Returns the counts before removal, the assets/applications that were left unused, and the summary.
 */
export async function clearData(scopes, auditCtx, extra = '') {
  const wanted = DATA_SCOPES.filter((s) => scopes.includes(s));
  if (!wanted.length) throw new Error('Choose at least one module to empty.');
  const counts = await dataCounts();
  const categories = EOS_SCOPES.filter((s) => wanted.includes(s)).map((s) => s.toUpperCase());
  // Import history of the kinds that are emptied (EOS categories, Patching, every inventory row).
  const importKinds = [...categories, ...(wanted.includes('patching') ? ['PATCHING'] : []), ...(wanted.includes('inventory_os') ? ['INVENTORY'] : [])];
  // "Everything": every scope is chosen or already empty.
  const all = DATA_SCOPES.every((s) => wanted.includes(s) || scopeEmpty(counts, s));
  let storedFiles = [];
  let unused = { assets: 0, applications: 0 };
  let summary = '';

  await prisma.$transaction(
    async (tx) => {
      if (importKinds.length) {
        storedFiles = (await tx.importBatch.findMany({ where: { category: { in: importKinds }, storedFile: { not: null } }, select: { storedFile: true } })).map((b) => b.storedFile);
        // Deleting batches cascades to their logs and row results.
        await tx.importBatch.deleteMany({ where: { category: { in: importKinds } } });
      }
      if (categories.length) {
        // Deleting records cascades to details, actions, action history, original cells,
        // recommendations and notes.
        await tx.eosRecord.deleteMany({ where: { category: { in: categories } } });
        await tx.reportHistory.deleteMany({ where: { reportType: { in: categories.map((c) => c.toLowerCase()) } } });
        if (categories.includes('HW')) await tx.hardwareModelEos.deleteMany({ where: { origin: 'SEED' } });
        // An asset or application can be shared by records of several categories.
        unused = {
          assets: (await tx.infrastructureAsset.deleteMany({ where: { records: { none: {} } } })).count,
          applications: (await tx.application.deleteMany({ where: { records: { none: {} } } })).count,
        };
      }
      // Original cells go with their rows (ON DELETE CASCADE).
      if (wanted.includes('inventory_os')) await tx.inventoryItem.deleteMany();
      else {
        const views = wanted.filter((sc) => INVENTORY_VIEW[sc]).map((sc) => viewCondition(INVENTORY_VIEW[sc]));
        if (views.length) await tx.$executeRaw`DELETE FROM inventory_items AS i WHERE ${Prisma.join(views, ' OR ')}`;
      }
      if (wanted.includes('patching')) {
        await tx.patchingItem.deleteMany();
        await tx.reportHistory.deleteMany({ where: { reportType: 'patching' } });
      }
      if (all) await tx.reportHistory.deleteMany({ where: { reportType: 'filtered-export' } });

      const parts = wanted.map((s) => describeScope(s, counts));
      if (categories.length) parts.push(`${unused.assets} assets and ${unused.applications} applications no longer used by any record`);
      if (all) parts.push(`${counts.sharedReports} filtered export history entries`);
      summary = `Cleared ${wanted.map((s) => SCOPE_LABEL[s]).join(', ')} data: ${parts.join('; ')}${extra}`;
      await writeAudit(tx, auditCtx, { action: 'DATA_CLEARED', entityType: 'database', summary });
    },
    { timeout: 120_000 },
  );

  // Uploaded files that belonged to unfinished imports of those categories are no longer referenced.
  await Promise.all(storedFiles.map((f) => fs.rm(path.join(IMPORT_DIR, f), { force: true })));
  invalidateCache();
  return { scopes: wanted, counts, unused, summary };
}
