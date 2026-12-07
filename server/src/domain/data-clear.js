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
 *   inventory     inventory rows (with their original cells).
 *   patching      findings (with their notes and original cells), Patching report history.
 *
 * Filtered exports can come from any page, so their history goes only when everything is emptied.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { STORAGE_DIR } from '../config/env.js';
import { writeAudit } from '../lib/audit.js';
import { invalidateCache } from '../lib/cache.js';
import { prisma } from '../lib/prisma.js';

export const EOS_SCOPES = ['os', 'db', 'hw'];
export const DATA_SCOPES = [...EOS_SCOPES, 'inventory', 'patching'];
const SCOPE_LABEL = { os: 'EOS OS', db: 'EOS DB', hw: 'EOS Hardware', inventory: 'Inventory', patching: 'Patching' };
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
  const [os, dbc, hw, assets, applications, inventoryByOrigin, patchingByOrigin, patchingNotes, patchingReports, sharedReports] = await Promise.all([
    categoryCounts(db, 'os'),
    categoryCounts(db, 'db'),
    categoryCounts(db, 'hw'),
    db.infrastructureAsset.count(),
    db.application.count(),
    db.inventoryItem.groupBy({ by: ['origin'], _count: true }),
    db.patchingItem.groupBy({ by: ['origin'], _count: true }),
    db.patchingItemNote.count(),
    db.reportHistory.count({ where: { reportType: 'patching' } }),
    db.reportHistory.count({ where: { reportType: 'filtered-export' } }),
  ]);
  return {
    os,
    db: dbc,
    hw,
    assets,
    applications,
    inventory: byOrigin(inventoryByOrigin),
    patching: { ...byOrigin(patchingByOrigin), notes: patchingNotes, reports: patchingReports },
    sharedReports,
  };
}

/** True when the scope has nothing left to remove. */
export function scopeEmpty(counts, scope) {
  const c = counts[scope];
  if (EOS_SCOPES.includes(scope)) return c.total + c.imports + c.reports + (c.demoHardwareModels ?? 0) === 0;
  if (scope === 'patching') return c.total + c.reports === 0;
  return c.total === 0;
}

function describeScope(scope, counts) {
  const c = counts[scope];
  if (EOS_SCOPES.includes(scope)) {
    const hw = scope === 'hw' ? `, ${c.demoHardwareModels} demo hardware models` : '';
    return `${c.total} ${scope.toUpperCase()} records (${c.demo} demo), ${c.imports} imports, ${c.reports} report history entries${hw}`;
  }
  if (scope === 'inventory') return `${c.total} inventory rows (${c.demo} demo)`;
  return `${c.total} patching findings (${c.demo} demo), ${c.reports} Patching report history entries`;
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
  // "Everything": every scope is chosen or already empty.
  const all = DATA_SCOPES.every((s) => wanted.includes(s) || scopeEmpty(counts, s));
  let storedFiles = [];
  let unused = { assets: 0, applications: 0 };
  let summary = '';

  await prisma.$transaction(
    async (tx) => {
      if (categories.length) {
        storedFiles = (await tx.importBatch.findMany({ where: { category: { in: categories }, storedFile: { not: null } }, select: { storedFile: true } })).map((b) => b.storedFile);
        // Deleting records cascades to details, actions, action history, original cells,
        // recommendations and notes; deleting batches cascades to their logs and row results.
        await tx.eosRecord.deleteMany({ where: { category: { in: categories } } });
        await tx.importBatch.deleteMany({ where: { category: { in: categories } } });
        await tx.reportHistory.deleteMany({ where: { reportType: { in: categories.map((c) => c.toLowerCase()) } } });
        if (categories.includes('HW')) await tx.hardwareModelEos.deleteMany({ where: { origin: 'SEED' } });
        // An asset or application can be shared by records of several categories.
        unused = {
          assets: (await tx.infrastructureAsset.deleteMany({ where: { records: { none: {} } } })).count,
          applications: (await tx.application.deleteMany({ where: { records: { none: {} } } })).count,
        };
      }
      if (wanted.includes('inventory')) await tx.inventoryItem.deleteMany();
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
