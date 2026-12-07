/**
 * Removes every EOS record, inventory row and patching finding together with import and report history, so real data can be
 * loaded on a laptop that ran with demo data. Demo entries of the hardware model reference go too;
 * entries the team added are kept. Kept: users, roles, teams, recommendation settings, value and
 * column mappings, the team's hardware model entries, and the audit log (which records this action).
 * The same removal, per module, is in the application under Settings → Data (admins).
 *
 *   npm run db:clear-data -w server            dry run: shows what would be removed
 *   npm run db:clear-data -w server -- --yes   removes it
 *
 * Prefer scripts\clear-data.ps1: it asks for confirmation and makes a backup first.
 */
import { clearData, DATA_SCOPES, dataCounts, scopeEmpty } from '../domain/data-clear.js';
import { SYSTEM_AUDIT } from '../lib/audit.js';
import { prisma } from '../lib/prisma.js';

async function main() {
  const apply = process.argv.includes('--yes');
  const { eos, inventory, patching, sharedReports } = await dataCounts();

  console.log('Will be removed:');
  console.log(`  EOS records         ${eos.total}  (OS ${eos.byCategory.OS}, DB ${eos.byCategory.DB}, HW ${eos.byCategory.HW})`);
  console.log(`    of which demo     ${eos.demo}`);
  console.log(`    imported/manual   ${eos.real}`);
  console.log(`  Follow-up actions   ${eos.actions}   Notes ${eos.notes}`);
  console.log(`  Assets              ${eos.assets}   Applications ${eos.applications}`);
  console.log(`  Inventory rows      ${inventory.total}  (demo ${inventory.demo}, imported/manual ${inventory.real})`);
  console.log(`  Patching findings   ${patching.total}  (demo ${patching.demo}, imported/manual ${patching.real})`);
  console.log(`  Import history      ${eos.imports}   Report history ${eos.reports + patching.reports + sharedReports}`);
  console.log(`  Demo HW models      ${eos.demoHardwareModels}  (hardware model reference entries from the demo seed)`);
  console.log('Kept: users, roles, teams, recommendation settings, value/column mappings, hardware models the team added, audit log.');

  const counts = { eos, inventory, patching, sharedReports };
  if (DATA_SCOPES.every((s) => scopeEmpty(counts, s)) && sharedReports === 0) {
    console.log('Nothing to remove.');
    return;
  }
  if (eos.real > 0) console.warn(`WARNING: ${eos.real} record(s) were imported or entered by hand. They are not demo data and will be removed too.`);
  if (inventory.real > 0) console.warn(`WARNING: ${inventory.real} inventory row(s) were imported or entered by hand. They will be removed too.`);
  if (patching.real > 0) console.warn(`WARNING: ${patching.real} patching finding(s) were imported or entered by hand. They will be removed too.`);
  if (!apply) {
    console.log('Dry run: nothing was changed. Add --yes to remove.');
    return;
  }

  const { summary } = await clearData(DATA_SCOPES, SYSTEM_AUDIT);
  console.log(`Done. ${summary}.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
