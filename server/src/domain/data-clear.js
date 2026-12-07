/**
 * Empties the data of one or more modules (EOS, Inventory, Patching), so real data can be loaded
 * after a demo or a trial run. Used by Settings → Data (admins) and by scripts/clear-data.js.
 *
 * Kept always: users, roles, teams, recommendation and scoring settings, value and column mappings,
 * the hardware models the team added, and the audit log (which records the clearing).
 *
 *   EOS        records (with their details, follow-up actions and history, notes, recommendations
 *              and original cells), assets, applications, EOS import history, EOS report history,
 *              uploaded files of unfinished imports, demo hardware models (origin SEED).
 *   Inventory  inventory rows (with their original cells).
 *   Patching   findings (with their notes and original cells), Patching report history.
 *
 * Filtered exports can come from any page, so their history goes only when all three are emptied.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { STORAGE_DIR } from '../config/env.js';
import { writeAudit } from '../lib/audit.js';
import { invalidateCache } from '../lib/cache.js';
import { prisma } from '../lib/prisma.js';

export const DATA_SCOPES = ['eos', 'inventory', 'patching'];
const SCOPE_LABEL = { eos: 'EOS', inventory: 'Inventory', patching: 'Patching' };
const NOT_EOS_REPORTS = ['patching', 'filtered-export'];

const byOrigin = (groups) => {
  const n = (o) => groups.find((g) => g.origin === o)?._count ?? 0;
  const total = groups.reduce((s, g) => s + g._count, 0);
  return { total, demo: n('SEED'), real: total - n('SEED') };
};

/** What each scope would remove right now. */
export async function dataCounts(db = prisma) {
  const [eosByCategory, eosByOrigin, actions, notes, assets, applications, imports, eosReports, demoHardwareModels, inventoryByOrigin, patchingByOrigin, patchingNotes, patchingReports, sharedReports] =
    await Promise.all([
      db.eosRecord.groupBy({ by: ['category'], _count: true }),
      db.eosRecord.groupBy({ by: ['origin'], _count: true }),
      db.eosAction.count(),
      db.eosRecordNote.count(),
      db.infrastructureAsset.count(),
      db.application.count(),
      db.importBatch.count(),
      db.reportHistory.count({ where: { reportType: { notIn: NOT_EOS_REPORTS } } }),
      db.hardwareModelEos.count({ where: { origin: 'SEED' } }),
      db.inventoryItem.groupBy({ by: ['origin'], _count: true }),
      db.patchingItem.groupBy({ by: ['origin'], _count: true }),
      db.patchingItemNote.count(),
      db.reportHistory.count({ where: { reportType: 'patching' } }),
      db.reportHistory.count({ where: { reportType: 'filtered-export' } }),
    ]);
  const byCategory = Object.fromEntries(['OS', 'DB', 'HW'].map((c) => [c, eosByCategory.find((g) => g.category === c)?._count ?? 0]));
  return {
    eos: { ...byOrigin(eosByOrigin), byCategory, actions, notes, assets, applications, imports, reports: eosReports, demoHardwareModels },
    inventory: byOrigin(inventoryByOrigin),
    patching: { ...byOrigin(patchingByOrigin), notes: patchingNotes, reports: patchingReports },
    sharedReports,
  };
}

/** True when the scope has nothing left to remove. */
export function scopeEmpty(counts, scope) {
  const c = counts[scope];
  if (scope === 'eos') return c.total + c.assets + c.applications + c.imports + c.reports + c.demoHardwareModels === 0;
  if (scope === 'patching') return c.total + c.reports === 0;
  return c.total === 0;
}

export function clearSummary(scopes, counts) {
  const parts = [];
  if (scopes.includes('eos')) {
    const e = counts.eos;
    parts.push(`${e.total} EOS records (OS ${e.byCategory.OS}, DB ${e.byCategory.DB}, HW ${e.byCategory.HW}; ${e.demo} demo), ${e.assets} assets, ${e.applications} applications, ${e.imports} EOS imports, ${e.reports} EOS report history entries, ${e.demoHardwareModels} demo hardware models`);
  }
  if (scopes.includes('inventory')) parts.push(`${counts.inventory.total} inventory rows (${counts.inventory.demo} demo)`);
  if (scopes.includes('patching')) parts.push(`${counts.patching.total} patching findings (${counts.patching.demo} demo), ${counts.patching.reports} Patching report history entries`);
  if (DATA_SCOPES.every((s) => scopes.includes(s))) parts.push(`${counts.sharedReports} filtered export history entries`);
  return `Cleared ${scopes.map((s) => SCOPE_LABEL[s]).join(', ')} data: ${parts.join('; ')}`;
}

/**
 * Removes the data of the given scopes in one transaction and records it in the audit log.
 * Returns the counts that were removed and the audit summary.
 */
export async function clearData(scopes, auditCtx, extra = '') {
  const wanted = DATA_SCOPES.filter((s) => scopes.includes(s));
  if (!wanted.length) throw new Error('Choose at least one module to empty.');
  const counts = await dataCounts();
  const summary = clearSummary(wanted, counts) + extra;
  const all = wanted.length === DATA_SCOPES.length;

  await prisma.$transaction(async (tx) => {
    if (wanted.includes('eos')) {
      // Deleting records cascades to details, actions, action history, original cells,
      // recommendations and notes; deleting batches cascades to their logs and row results.
      await tx.eosRecord.deleteMany();
      await tx.importBatch.deleteMany();
      await tx.infrastructureAsset.deleteMany();
      await tx.application.deleteMany();
      await tx.reportHistory.deleteMany({ where: { reportType: { notIn: NOT_EOS_REPORTS } } });
      await tx.hardwareModelEos.deleteMany({ where: { origin: 'SEED' } });
    }
    if (wanted.includes('inventory')) await tx.inventoryItem.deleteMany();
    if (wanted.includes('patching')) {
      await tx.patchingItem.deleteMany();
      await tx.reportHistory.deleteMany({ where: { reportType: 'patching' } });
    }
    if (all) await tx.reportHistory.deleteMany({ where: { reportType: 'filtered-export' } });
    await writeAudit(tx, auditCtx, { action: 'DATA_CLEARED', entityType: 'database', summary });
  }, { timeout: 120_000 });

  // Uploaded files that belonged to unfinished EOS imports are no longer referenced.
  if (wanted.includes('eos')) await fs.rm(path.join(STORAGE_DIR, 'imports'), { recursive: true, force: true });
  invalidateCache();
  return { scopes: wanted, counts, summary };
}
