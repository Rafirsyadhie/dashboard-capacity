/**
 * Removes every EOS record, inventory row and patching finding together with import and report history, so real data can be
 * loaded on a laptop that ran with demo data. Demo entries of the hardware model reference go too;
 * entries the team added are kept. Kept: users, roles, teams, recommendation settings, value and
 * column mappings, the team's hardware model entries, and the audit log (which records this action).
 * The same removal, per module and per EOS category, is in the application under Settings → Empty data (admins).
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
  const counts = await dataCounts();
  const { os, db, hw, assets, applications, inventory, patching, sharedReports } = counts;
  const eos = [os, db, hw];
  const sum = (k) => eos.reduce((n, c) => n + c[k], 0);

  console.log('Will be removed:');
  console.log(`  EOS records         ${sum('total')}  (OS ${os.total}, DB ${db.total}, HW ${hw.total})`);
  console.log(`    of which demo     ${sum('demo')}`);
  console.log(`    imported/manual   ${sum('real')}`);
  console.log(`  Follow-up actions   ${sum('actions')}   Notes ${sum('notes')}`);
  console.log(`  Assets              ${assets}   Applications ${applications}`);
  console.log(`  Inventory rows      ${inventory.total}  (demo ${inventory.demo}, imported/manual ${inventory.real})`);
  console.log(`  Patching findings   ${patching.total}  (demo ${patching.demo}, imported/manual ${patching.real})`);
  console.log(`  Import history      ${sum('imports')}   Report history ${sum('reports') + patching.reports + sharedReports}`);
  console.log(`  Demo HW models      ${hw.demoHardwareModels}  (hardware model reference entries from the demo seed)`);
  console.log('Kept: users, roles, teams, recommendation settings, value/column mappings, hardware models the team added, audit log.');

  if (DATA_SCOPES.every((s) => scopeEmpty(counts, s)) && assets + applications + sharedReports === 0) {
    console.log('Nothing to remove.');
    return;
  }
  if (sum('real') > 0) console.warn(`WARNING: ${sum('real')} record(s) were imported or entered by hand. They are not demo data and will be removed too.`);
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
