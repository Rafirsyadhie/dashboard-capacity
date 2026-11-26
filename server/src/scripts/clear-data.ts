/**
 * Removes every EOS record, inventory row and patching finding together with import and report history, so real data can be
 * loaded on a laptop that ran with demo data. Demo entries of the hardware model reference go too;
 * entries the team added are kept. Kept: users, roles, teams, recommendation settings, value and
 * column mappings, the team's hardware model entries, and the audit log (which records this action).
 *
 *   npm run db:clear-data -w server            dry run: shows what would be removed
 *   npm run db:clear-data -w server -- --yes   removes it
 *
 * Prefer scripts\clear-data.ps1: it asks for confirmation and makes a backup first.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { STORAGE_DIR } from '../config/env';
import { prisma } from '../lib/prisma';

async function main() {
  const apply = process.argv.includes('--yes');
  const [byCategory, byOrigin, assets, applications, actions, notes, batches, reports, inventoryByOrigin, patchingByOrigin, hwModelsDemo] = await Promise.all([
    prisma.eosRecord.groupBy({ by: ['category'], _count: true }),
    prisma.eosRecord.groupBy({ by: ['origin'], _count: true }),
    prisma.infrastructureAsset.count(),
    prisma.application.count(),
    prisma.eosAction.count(),
    prisma.eosRecordNote.count(),
    prisma.importBatch.count(),
    prisma.reportHistory.count(),
    prisma.inventoryItem.groupBy({ by: ['origin'], _count: true }),
    prisma.patchingItem.groupBy({ by: ['origin'], _count: true }),
    prisma.hardwareModelEos.count({ where: { origin: 'SEED' } }),
  ]);
  const records = byCategory.reduce((n, c) => n + c._count, 0);
  const count = (origin: string) => byOrigin.find((o) => o.origin === origin)?._count ?? 0;
  const notDemo = count('IMPORT') + count('MANUAL');
  const inventory = inventoryByOrigin.reduce((n, c) => n + c._count, 0);
  const inventoryDemo = inventoryByOrigin.find((o) => o.origin === 'SEED')?._count ?? 0;
  const patching = patchingByOrigin.reduce((n, c) => n + c._count, 0);
  const patchingDemo = patchingByOrigin.find((o) => o.origin === 'SEED')?._count ?? 0;

  console.log('Will be removed:');
  console.log(`  EOS records         ${records}  (${byCategory.map((c) => `${c.category} ${c._count}`).join(', ') || 'none'})`);
  console.log(`    of which demo     ${count('SEED')}`);
  console.log(`    imported/manual   ${notDemo}`);
  console.log(`  Follow-up actions   ${actions}   Notes ${notes}`);
  console.log(`  Assets              ${assets}   Applications ${applications}`);
  console.log(`  Inventory rows      ${inventory}  (demo ${inventoryDemo}, imported/manual ${inventory - inventoryDemo})`);
  console.log(`  Patching findings   ${patching}  (demo ${patchingDemo}, imported/manual ${patching - patchingDemo})`);
  console.log(`  Import history      ${batches}   Report history ${reports}`);
  console.log(`  Demo HW models      ${hwModelsDemo}  (hardware model reference entries from the demo seed)`);
  console.log('Kept: users, roles, teams, recommendation settings, value/column mappings, hardware models the team added, audit log.');

  if (records + assets + applications + batches + reports + inventory + patching + hwModelsDemo === 0) {
    console.log('Nothing to remove.');
    return;
  }
  if (notDemo > 0) {
    console.warn(`WARNING: ${notDemo} record(s) were imported or entered by hand. They are not demo data and will be removed too.`);
  }
  if (inventory > inventoryDemo) {
    console.warn(`WARNING: ${inventory - inventoryDemo} inventory row(s) were imported or entered by hand. They will be removed too.`);
  }
  if (patching > patchingDemo) {
    console.warn(`WARNING: ${patching - patchingDemo} patching finding(s) were imported or entered by hand. They will be removed too.`);
  }
  if (!apply) {
    console.log('Dry run: nothing was changed. Add --yes to remove.');
    return;
  }

  const summary = `Cleared EOS data: ${records} records (${count('SEED')} demo, ${notDemo} imported/manual), ${assets} assets, ${applications} applications, ${inventory} inventory rows, ${patching} patching findings, ${batches} imports, ${reports} report history entries, ${hwModelsDemo} demo hardware models`;
  // Deleting records cascades to details, actions, action history, snapshots, source
  // values, recommendations and notes; deleting batches cascades to their logs and results.
  await prisma.$transaction([
    prisma.eosRecord.deleteMany(),
    prisma.inventoryItem.deleteMany(),
    prisma.patchingItem.deleteMany(),
    prisma.infrastructureAsset.deleteMany(),
    prisma.application.deleteMany(),
    prisma.importBatch.deleteMany(),
    prisma.reportHistory.deleteMany(),
    prisma.hardwareModelEos.deleteMany({ where: { origin: 'SEED' } }),
    prisma.auditLog.create({ data: { username: 'system', action: 'DATA_CLEARED', entityType: 'database', summary: summary.slice(0, 500) } }),
  ]);
  // Uploaded files that belonged to unfinished imports are no longer referenced.
  await fs.rm(path.join(STORAGE_DIR, 'imports'), { recursive: true, force: true });
  console.log(`Done. ${summary}.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
