/**
 * Seed script: roles, permissions, demo users, default configuration and FICTIONAL
 * EOS records for development. No real company data is used: host names use the
 * reserved example.local domain, applications/PICs/locations are invented, and
 * product lifecycle dates are public approximations.
 *
 * Usage:  npm run db:seed            (adds dummy records only when the table is empty)
 *         npm run db:seed -- --fresh (deletes all EOS records, inventory rows and patching findings first, then reseeds)
 *         npm run db:seed -- --fresh --scale=12000 (performance test volume)
 */
import { randomUUID } from 'node:crypto';
import { PrismaClient, type EosCategory, type Prisma } from '@prisma/client';
import '../src/config/env';
import { hashPassword } from '../src/auth/password';
import { PERMISSION_DESCRIPTIONS, ROLE_DEFINITIONS, type RoleCode } from '../src/auth/permissions';
import { DEFAULT_SETTINGS, DEFAULT_THRESHOLDS, DEFAULT_VALUE_MAPPINGS, REPORT_HORIZON_MONTHS } from '../src/domain/defaults';
import { FIELD_BY_KEY, sourceHeaderFor } from '../src/domain/fields';
import { getValueMaps, invalidateValueMaps } from '../src/domain/mappings';
import { recomputeRecommendations } from '../src/domain/recommendation/service';
import { joinOs, parseOs } from '../src/domain/normalize';
import { createRecord, WriterCache, type RecordInput } from '../src/domain/records/writer';
import { hwModelKey } from '../src/domain/hardware-models';

/** OS + OS Version, and the combined value kept for search (inventory rows). */
function osFields(os: string | null) {
  const { osName, osVersion } = parseOs(os);
  return { operatingSystem: joinOs(osName, osVersion), osName, osVersion };
}
import { inventoryKey } from '../src/domain/inventory';
import { patchingKey } from '../src/domain/patching';
import { seedPastEosRecords } from './seed-eos-past';
import { seedSlaPassedFindings } from './seed-patching-sla-passed';
import { addDaysUtc, addMonthsUtc, todayUtc, toIsoDate, utcDate } from '../src/lib/dates';
import { normalizeIpv4 } from '../src/lib/ip';

const prisma = new PrismaClient();
const FRESH = process.argv.includes('--fresh');
/** --config-only: roles, permissions, teams and default settings; no demo users, no dummy records (production). */
const CONFIG_ONLY = process.argv.includes('--config-only');
/** --scale=N generates about N records (default 46: a small demo set; e.g. 12000 for performance testing). */
const SCALE = Number(process.argv.find((a) => a.startsWith('--scale='))?.split('=')[1] ?? 46);

// --- Deterministic random helpers ------------------------------------------------
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261120);
const chance = (p: number) => rand() < p;
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const pick = <T>(items: readonly T[]): T => items[Math.floor(rand() * items.length)];
function weighted<T>(items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of items) {
    if ((r -= w) <= 0) return v;
  }
  return items[items.length - 1][0];
}
const d = (iso: string) => {
  const [y, m, day] = iso.split('-').map(Number);
  return utcDate(y, m - 1, day)!;
};

// --- Fictional organisation ----------------------------------------------------------
const TEAMS = [
  { name: 'Capacity Management', description: 'Owns EOS monitoring and follow-up' },
  { name: 'Infrastructure Operations', description: 'Server and platform operations' },
  { name: 'Application Support', description: 'Application owners and SMEs' },
  { name: 'Information Security', description: 'Security governance' },
  { name: 'Internal Audit', description: 'Independent assurance' },
];

const SUPPORT_GROUPS = ['INFRA', 'APPS', 'SECOPS', 'DATA', 'EUC'] as const;

const PEOPLE = [
  'Arif Hidayat', 'Dewi Anggraini', 'Fajar Ramadhan', 'Galih Pratama', 'Hana Safitri', 'Indra Wijaya',
  'Joko Santoso', 'Kartika Putri', 'Lukman Hakim', 'Nadia Rahmawati', 'Oki Firmansyah', 'Putri Ayu Lestari',
  'Rizky Maulana', 'Sinta Permata', 'Teguh Wibowo', 'Wulan Sari',
];

interface AppDef { name: string; code: string; crit: string; group: (typeof SUPPORT_GROUPS)[number]; pics: string[] }
const APPS: AppDef[] = [
  { name: 'Core Banking System', code: 'cbs', crit: 'Critical', group: 'APPS', pics: ['Arif Hidayat', 'Dewi Anggraini'] },
  { name: 'Internet Banking', code: 'ibk', crit: 'Critical', group: 'APPS', pics: ['Fajar Ramadhan'] },
  { name: 'Mobile Banking Gateway', code: 'mbg', crit: 'Critical', group: 'APPS', pics: ['Fajar Ramadhan', 'Hana Safitri'] },
  { name: 'Payment Switching', code: 'psw', crit: 'Critical', group: 'APPS', pics: ['Galih Pratama'] },
  { name: 'Treasury Management', code: 'trs', crit: 'Critical', group: 'APPS', pics: ['Indra Wijaya'] },
  { name: 'Card Management', code: 'crd', crit: 'Critical', group: 'APPS', pics: ['Hana Safitri'] },
  { name: 'Directory Services', code: 'dir', crit: 'Critical', group: 'INFRA', pics: ['Joko Santoso'] },
  { name: 'Backup Platform', code: 'bkp', crit: 'Critical', group: 'INFRA', pics: ['Lukman Hakim'] },
  { name: 'Virtualization Cluster', code: 'vrt', crit: 'Critical', group: 'INFRA', pics: ['Joko Santoso', 'Teguh Wibowo'] },
  { name: 'Loan Origination', code: 'lno', crit: 'Moderate', group: 'APPS', pics: ['Kartika Putri'] },
  { name: 'Customer Data Hub', code: 'cdh', crit: 'Moderate', group: 'DATA', pics: ['Nadia Rahmawati'] },
  { name: 'Enterprise Data Warehouse', code: 'edw', crit: 'Moderate', group: 'DATA', pics: ['Nadia Rahmawati', 'Oki Firmansyah'] },
  { name: 'Big Data Analytics', code: 'bda', crit: 'Moderate', group: 'DATA', pics: ['Oki Firmansyah'] },
  { name: 'Anti Money Laundering', code: 'aml', crit: 'Critical', group: 'APPS', pics: ['Putri Ayu Lestari'] },
  { name: 'Regulatory Reporting', code: 'rgr', crit: 'Moderate', group: 'DATA', pics: ['Putri Ayu Lestari'] },
  { name: 'Email & Collaboration', code: 'eml', crit: 'Moderate', group: 'EUC', pics: ['Rizky Maulana'] },
  { name: 'Endpoint Protection', code: 'epp', crit: 'Moderate', group: 'SECOPS', pics: ['Sinta Permata'] },
  { name: 'Security Event Monitoring', code: 'sem', crit: 'Critical', group: 'SECOPS', pics: ['Sinta Permata'] },
  { name: 'Network Access Control', code: 'nac', crit: 'Moderate', group: 'SECOPS', pics: ['Teguh Wibowo'] },
  { name: 'HR Information System', code: 'hrs', crit: 'Non Critical', group: 'APPS', pics: ['Wulan Sari'] },
  { name: 'Document Management', code: 'dms', crit: 'Non Critical', group: 'APPS', pics: ['Wulan Sari', 'Kartika Putri'] },
  { name: 'ATM Monitoring', code: 'atm', crit: 'Moderate', group: 'SECOPS', pics: ['Galih Pratama'] },
  { name: 'Branch Delivery System', code: 'bds', crit: 'Moderate', group: 'APPS', pics: ['Indra Wijaya'] },
  { name: 'Procurement Portal', code: 'prc', crit: 'Non Critical', group: 'APPS', pics: ['Rizky Maulana'] },
];

/*
 * Product lifecycle dates (public approximations). The team's report lists only OS / DB / Hardware
 * that reach EOS within the next 24 months (REPORT_HORIZON_MONTHS.EOS, Rafi 2026-11-26), so the
 * catalogues hold products whose EOS falls in that window; reportCatalog() keeps the ones inside it.
 */
const OS_CATALOG: [string, string, number][] = [
  ['Windows Server 2016', '2027-01-12', 16],
  ['SUSE Linux Enterprise Server 15 SP4', '2026-12-31', 3],
  ['SUSE Linux Enterprise Server 12 SP5', '2027-10-31', 3],
  ['SUSE Linux Enterprise Server 15 SP5', '2027-12-31', 3],
  ['Red Hat Enterprise Linux 9.6', '2027-05-31', 6],
  ['Red Hat Enterprise Linux 7.9', '2028-06-30', 10],
  ['Oracle Linux 7.9', '2028-06-30', 4],
  ['Ubuntu 22.04 LTS', '2027-04-30', 5],
  ['CentOS Stream 9', '2027-05-31', 3],
  ['AIX 7.3 TL2', '2027-11-30', 3],
  ['Debian 12', '2028-06-10', 2],
  ['Backup Appliance OS 9.4.2', '2027-01-14', 6],
  ['VMware ESXi 8.0', '2027-10-11', 6],
];

const DB_CATALOG: [string, string, number][] = [
  ['Microsoft SQL 2017', '2027-10-12', 8],
  ['Oracle 21c', '2027-07-31', 3],
  ['PostgreSQL 15.10', '2027-11-11', 5],
  ['PostgreSQL 16.6', '2028-11-09', 3],
  ['MongoDB 7.0', '2027-08-31', 2],
  ['MariaDB 10.11', '2028-02-16', 3],
  ['IBM Db2 11.5', '2027-04-30', 2],
];

const HW_CATALOG: [string, string, string, number][] = [
  ['Dell Inc.', 'PowerEdge R740xd', '2027-03-04', 9],
  ['Dell Inc.', 'PowerEdge R740', '2027-03-04', 6],
  ['Dell Inc.', 'PowerEdge R640', '2027-01-31', 6],
  ['Dell Inc.', 'PowerEdge MX740c', '2028-06-30', 5],
  ['Dell Inc.', 'PowerEdge R750', '2028-10-31', 3],
  ['HPE', 'ProLiant BL460c Gen10', '2027-06-30', 5],
  ['HPE', 'ProLiant DL380 Gen10', '2028-01-31', 6],
  ['HPE', 'Synergy 480 Gen10', '2028-07-31', 5],
  ['HPE', 'ProLiant DL360 Gen10', '2026-12-31', 3],
  ['IBM', '9009-42A', '2027-03-13', 6],
  ['Huawei', 'FusionServer Pro CH121 V5', '2028-09-30', 4],
  ['Huawei', 'FusionServer 2288H V5', '2027-08-31', 4],
  ['Check Point', 'Smart-1 5150', '2027-09-30', 3],
  ['Cisco', 'UCS B200 M5', '2028-05-31', 3],
];

const REMARKS = {
  UPGRADE: [
    'Sudah masuk inisiatif project tahun 2026 dan akan create server baru',
    'Akan dilakukan upgrade cluster pada awal Januari 2027',
    'Menunggu kesiapan aplikasi untuk versi terbaru',
    'Upgrade in-place dijadwalkan pada window maintenance Q1',
    'Dalam proses pengadaan lisensi versi terbaru',
    'Migrasi ke platform baru bersamaan dengan refresh hardware',
  ],
  TERMINATE: [
    'Aplikasi akan dimatikan setelah migrasi data selesai',
    'Server sudah tidak digunakan, menunggu proses decommission',
    'Replace dengan perangkat baru, menunggu takeout CMDB',
    'Dependensi dengan project migrasi core system',
  ],
  MANAGE: [
    'Sedang menyusun dokumen eksepsi untuk persetujuan Direksi',
    'Akan dilakukan perpanjangan kontrak ATS',
    'Mempertimbangkan opsi extended support dari vendor',
    'ESU sudah dibeli sampai akhir tahun berjalan',
  ],
  UNDECIDED: [
    'Dalam proses konfirmasi dengan SME terkait',
    'Belum ada action plan dari SME',
    'Masih dalam proses koordinasi internal',
  ],
};

const today = todayUtc();
const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
/** Last day of a report horizon: the end of the month N-1 months after this one (the heatmap's last column). */
const horizonEnd = (months: number) => addDaysUtc(addMonthsUtc(monthStart, months), -1);
const EOS_HORIZON_END = horizonEnd(REPORT_HORIZON_MONTHS.EOS);

/**
 * Catalogue entries whose EOS date falls between today and the end of the 24-month report horizon.
 * When the fixed dates have aged out (the seed run years later), the products are spread over the
 * window instead, so the demo always looks like the team's report.
 */
function reportCatalog<T extends readonly unknown[]>(items: readonly T[], dateIndex: number): T[] {
  const inside = items.filter((t) => {
    const eos = d(t[dateIndex] as string);
    return eos >= today && eos <= EOS_HORIZON_END;
  });
  if (inside.length >= 3) return inside;
  const span = Math.round((EOS_HORIZON_END.getTime() - today.getTime()) / 86_400_000);
  return items.map((t, i) => {
    const copy = [...t] as unknown as T & unknown[];
    copy[dateIndex] = toIsoDate(addDaysUtc(today, Math.round(((i + 1) * span) / (items.length + 1))));
    return copy as T;
  });
}
const OS_REPORT = reportCatalog(OS_CATALOG, 1);
const DB_REPORT = reportCatalog(DB_CATALOG, 1);
const HW_REPORT = reportCatalog(HW_CATALOG, 2);

const SNAPSHOT_HEADER = 'Backup Summary Status per 170626';
const SNAPSHOT_DATE = d('2026-06-17');

function tahunEosLabel(year: number): string {
  if (year <= 2025) return '1. Sudah EOES';
  if (year === 2026) return '2. EOES 2026';
  if (year === 2027) return '3. EOES 2027';
  if (year === 2028) return '4. EOES 2028';
  return '5. EOES >= 2029';
}

function nearLabel(eos: Date): string {
  if (eos < today) return 'EOES';
  return eos.getUTCFullYear() <= today.getUTCFullYear() + 1 ? 'Mendekati' : 'Belum Mendekati';
}


let ipCounter = 0;
function nextIp(): { original: string; normalized: string } {
  ipCounter++;
  const second = pick([110, 120, 130]);
  const third = 100 + (ipCounter % 150);
  const fourth = 100 + ((ipCounter * 7) % 150);
  const normalized = `10.${second}.${third}.${fourth}`;
  // A few originals mimic Excel's thousands-separator conversion seen in the workbook
  // ("10,120,160,137"); the normalised column keeps the dotted form.
  const original = chance(0.05) ? `10,${second},${third},${fourth}` : normalized;
  return { original, normalized };
}

interface FollowUp {
  tindakLanjut: string | null;
  mitigation: keyof typeof REMARKS;
  timeline: Date | null;
  status: string | null;
  backup: string | null;
  escalation: string | null;
  remark: string | null;
}

function followUp(eos: Date, crit: string, category: EosCategory): FollowUp {
  const mitigation = weighted<keyof typeof REMARKS>([
    ['UPGRADE', category === 'HW' ? 40 : 50],
    ['TERMINATE', 18],
    ['MANAGE', category === 'HW' ? 24 : 14],
    ['UNDECIDED', crit === 'Critical' ? 12 : 20],
  ]);
  const tindakLanjut = mitigation === 'UNDECIDED' ? null : mitigation === 'MANAGE' ? 'Manage' : mitigation === 'TERMINATE' ? 'Terminate' : 'Upgrade';
  const timeline = mitigation !== 'UNDECIDED' && chance(0.88) ? addDaysUtc(eos, int(-200, 75)) : null;
  const past = timeline !== null && timeline < today;
  const eosPast = eos < today;

  let status: string | null;
  if (mitigation === 'UNDECIDED') status = weighted([[null, 45], ['#N/A', 20], ['1. In Progress', 25], ['Waiting Vendor', 10]] as const);
  else if (past || eosPast)
    status = weighted([
      [mitigation === 'TERMINATE' ? 'Done Terminate' : '2. Done', 50], ['1. In Progress', 20], ['In Progress Completion', 14],
      ['3. Pending', 6], ['4. On Hold', 4], ['#N/A', 4], ['Done', 2],
    ] as const);
  else
    status = weighted([
      ['1. In Progress', 38], ['In Progress Completion', 20], [null, 16], ['3. Pending', 8], ['4. On Hold', 4], ['2. Done', 8], ['Waiting Vendor', 3], ['#N/A', 3],
    ] as const);

  const backup = chance(0.85)
    ? status === '2. Done' || status === 'Done Terminate' || status === 'Done'
      ? weighted([['1. In Progress', 60], ['2. Done', 40]] as const)
      : status ?? '1. In Progress'
    : null;

  const escalation =
    mitigation === 'UNDECIDED'
      ? weighted([['No Action Plan', 60], ['Project Dependency', 15], [null, 25]] as const)
      : weighted([['In Progress Completion', 55], ['Project Dependency', 20], ['Vendor Dependency', 9], ['Budget Approval', 8], [null, 8]] as const);

  return { tindakLanjut, mitigation, timeline, status, backup, escalation, remark: chance(0.92) ? pick(REMARKS[mitigation]) : null };
}

function finish(category: EosCategory, values: RecordInput['values'], fu: FollowUp, row: number): RecordInput {
  values.tindakLanjut = fu.tindakLanjut;
  values.timeline = fu.timeline;
  values.remark = fu.remark;
  values.escalationTrigger = fu.escalation;
  values.waktuPelaporanTindakLanjut = weighted([['Laporan Awal tahun 2026', 60], ['Laporan Jun 2026', 25], ['Laporan Akhir tahun 2026', 15]] as const);
  values.summaryStatus = fu.status;

  // Simulated source row with the canonical workbook headers, so the
  // "original source values" view works for seeded records too.
  const sourceValues: NonNullable<RecordInput['sourceValues']> = [];
  let col = 1;
  for (const [key, v] of Object.entries(values)) {
    const f = FIELD_BY_KEY.get(key);
    if (!f) continue;
    sourceValues.push({
      columnIndex: col++,
      sourceColumn: sourceHeaderFor(f, category),
      rawValue: v instanceof Date ? v.toISOString().slice(0, 10) : (v ?? null),
    });
  }
  if (fu.backup !== null) sourceValues.push({ columnIndex: col++, sourceColumn: SNAPSHOT_HEADER, rawValue: fu.backup });

  return {
    category,
    values,
    snapshots: fu.backup !== null ? [{ sourceColumn: SNAPSHOT_HEADER, snapshotDate: SNAPSHOT_DATE, statusValue: fu.backup }] : [],
    sourceValues,
    provenance: { origin: 'SEED', sourceSheet: `${category}-Isi Disini (dummy)`, sourceRowNumber: row },
  };
}

const osHosts: { name: string; ip: { original: string; normalized: string }; app: AppDef; location: string }[] = [];

function buildOs(i: number): RecordInput {
  const app = pick(APPS);
  const [os, eosIso] = weighted(OS_REPORT.map((o) => [o, o[2]] as const));
  const eos = d(eosIso);
  const appliance = os.startsWith('Backup Appliance');
  const hypervisor = os.startsWith('VMware ESXi');
  const physical = appliance || hypervisor || os.startsWith('AIX') || chance(0.25);
  const ip = nextIp();
  const location = weighted([['DC North', 55], ['DC South', 45]] as const);
  const role = pick(['app', 'db', 'web', 'api', 'batch']);
  const env = weighted([['Production', 76], ['Non Operational', 9], ['Development', 8], ['UAT', 7]] as const);
  const prefix = env === 'Production' ? 'p' : env === 'UAT' ? 'u' : env === 'Development' ? 'd' : 'n';
  const name = appliance
    ? `bkpnode${String(int(10, 99))}s${String(int(1000, 9999))}`
    : hypervisor
      ? `esx${location === 'DC North' ? 'n' : 's'}${String(i).padStart(3, '0')}.corp.example.local`
      : `${prefix}${app.code}${role}${String(int(1, 24)).padStart(2, '0')}.corp.example.local`;
  if (!appliance && !hypervisor) osHosts.push({ name, ip, app, location });

  const hw = pick(HW_CATALOG);
  const fu = followUp(eos, app.crit, 'OS');
  const eosAction =
    fu.mitigation === 'UPGRADE' ? pick(['Upgrade', 'Upgrade Create New Server', 'Upgrade In Place']) : fu.mitigation === 'TERMINATE' ? 'Terminate' : null;

  const values: RecordInput['values'] = {
    assetName: name,
    ipAddress: ip.original,
    ipAddressNormalized: ip.normalized,
    systemEnvironment: env,
    application: appliance ? 'Backup Platform' : hypervisor ? 'Virtualization Cluster' : app.name,
    criticality: appliance || hypervisor ? 'Critical' : app.crit,
    supportGroup: appliance || hypervisor ? 'INFRA' : app.group,
    pic: pick(appliance ? ['Lukman Hakim'] : hypervisor ? ['Joko Santoso', 'Teguh Wibowo'] : app.pics),
    osNormalized: os,
    eosDate: eos,
    tahunEos: tahunEosLabel(eos.getUTCFullYear()),
    kategoriNotaTahun: nearLabel(eos),
    eosNearStatus: nearLabel(eos),
    serialNumber: physical ? `${pick(['7N', '8C', 'J3', 'MX'])}${randomUUID().slice(0, 5).toUpperCase()}` : randomUUID(),
    environment: physical ? 'Physic' : 'Virtual',
    hardwareVendor: physical ? (appliance ? 'Unknown' : hw[0]) : pick(['oVirt', 'VMware, Inc.']),
    hardwareModel: physical ? (appliance ? null : hw[1]) : pick(['RHEL', 'VMware Virtual Platform']),
    serverLocation: location,
    networkType: physical ? 'Physic' : pick(['Konven', 'Konven-OLVM', 'VPC', 'VPC-OLVM']),
    eosAction,
    eosActionTargetDate: fu.timeline ? new Date(addDaysUtc(fu.timeline, -int(5, 40)).getTime() + pick([7, 14]) * 3_600_000) : null,
    eosRemarks: fu.remark,
  };
  return finish('OS', values, fu, 2 + i);
}

function buildDb(i: number): RecordInput {
  const [dbName, eosIso] = weighted(DB_REPORT.map((x) => [x, x[2]] as const));
  const eos = d(eosIso);
  // About a third of databases run on a server that also has an OS record, so the
  // two records share one infrastructure asset.
  const host = chance(0.35) && osHosts.length ? pick(osHosts) : null;
  const app = host?.app ?? pick(APPS);
  const ip = host?.ip ?? nextIp();
  const fu = followUp(eos, app.crit, 'DB');
  const values: RecordInput['values'] = {
    assetName: host?.name ?? (chance(0.8) ? `p${app.code}db${String(int(1, 30)).padStart(2, '0')}.corp.example.local` : null),
    ipAddress: ip.original,
    ipAddressNormalized: ip.normalized,
    application: app.name,
    criticality: app.crit,
    supportGroup: app.group === 'APPS' ? pick(['APPS', 'DATA']) : app.group,
    pic: pick(app.pics),
    dbName,
    eosDate: eos,
    tahunEos: tahunEosLabel(eos.getUTCFullYear()),
    kategoriNotaTahun: nearLabel(eos),
    eosNearStatus: nearLabel(eos),
    serverLocation: host?.location ?? weighted([['DC North', 55], ['DC South', 45]] as const),
  };
  return finish('DB', values, fu, 2 + i);
}

function buildHw(i: number, frameSerials: string[]): RecordInput {
  const [vendor, model, eosIso] = weighted(HW_REPORT.map((x) => [x, x[3]] as const));
  const eos = d(eosIso);
  const app = pick(APPS);
  const ip = nextIp();
  // IBM Power frames host several partitions: one serial number, several IPs.
  const serial = vendor === 'IBM' && frameSerials.length && chance(0.6) ? pick(frameSerials) : `${pick(['7N', '8C', 'J3', 'CZ', '99'])}${randomUUID().slice(0, 5).toUpperCase()}`;
  if (vendor === 'IBM' && !frameSerials.includes(serial)) frameSerials.push(serial);
  const fu = followUp(eos, app.crit, 'HW');
  const values: RecordInput['values'] = {
    assetName: chance(0.6) ? `hw-${app.code}-${String(i).padStart(3, '0')}.corp.example.local` : null,
    ipAddress: ip.original,
    ipAddressNormalized: ip.normalized,
    application: app.name,
    criticality: chance(0.7) ? app.crit : null,
    supportGroup: app.group === 'APPS' ? 'INFRA' : app.group,
    pic: pick(app.pics),
    serialNumber: serial,
    hardwareVendor: vendor,
    hardwareModel: model,
    environment: 'Physic',
    eosDate: eos,
    tahunEos: tahunEosLabel(eos.getUTCFullYear()),
    kategoriNotaTahun: nearLabel(eos),
    eosNearStatus: nearLabel(eos),
    serverLocation: weighted([['DC North', 55], ['DC South', 45]] as const),
  };
  return finish('HW', values, fu, 2 + i);
}

async function seedAccessControl() {
  for (const [code, description] of Object.entries(PERMISSION_DESCRIPTIONS)) {
    await prisma.permission.upsert({ where: { code }, update: { description }, create: { code, description } });
  }
  for (const [code, def] of Object.entries(ROLE_DEFINITIONS) as [RoleCode, (typeof ROLE_DEFINITIONS)[RoleCode]][]) {
    const role = await prisma.role.upsert({
      where: { code },
      update: { name: def.name, description: def.description },
      create: { code, name: def.name, description: def.description },
    });
    const existing = await prisma.rolePermission.count({ where: { roleId: role.id } });
    // Only set defaults for a new role; later changes made by admins are kept.
    if (existing === 0) {
      await prisma.rolePermission.createMany({ data: def.permissions.map((p) => ({ roleId: role.id, permissionCode: p })) });
    }
  }
  for (const t of TEAMS) await prisma.team.upsert({ where: { name: t.name }, update: {}, create: t });

  if (CONFIG_ONLY) return;
  const roles = Object.fromEntries((await prisma.role.findMany()).map((r) => [r.code, r.id]));
  const teams = Object.fromEntries((await prisma.team.findMany()).map((t) => [t.name, t.id]));
  // Viewer · Patching has its own seed password since 2026-11-30, falling back to the EOS viewer one.
  const patchingViewerPw = process.env.SEED_VIEWER_PATCHING_PASSWORD || process.env.SEED_VIEWER_PASSWORD;
  const users = [
    { username: 'admin', fullName: 'System Administrator', email: 'admin@example.local', role: 'ADMIN', team: 'Capacity Management', pw: process.env.SEED_ADMIN_PASSWORD },
    { username: 'cm.rina', fullName: 'Rina Kusumawardani', email: 'rina.k@example.local', role: 'CAPACITY', team: 'Capacity Management', pw: process.env.SEED_CAPACITY_PASSWORD },
    { username: 'cm.bayu', fullName: 'Bayu Nugroho', email: 'bayu.n@example.local', role: 'CAPACITY', team: 'Capacity Management', pw: process.env.SEED_CAPACITY_PASSWORD },
    { username: 'viewer.ops', fullName: 'Andi Saputra', email: 'andi.s@example.local', role: 'VIEWER', team: 'Infrastructure Operations', pw: process.env.SEED_VIEWER_PASSWORD },
    { username: 'viewer.audit', fullName: 'Maya Lestari', email: 'maya.l@example.local', role: 'VIEWER', team: 'Internal Audit', pw: process.env.SEED_VIEWER_PASSWORD },
    // Patching-only viewer (the Viewer role was split on 2026-11-27).
    { username: 'viewer.patch', fullName: 'Dimas Pratama', email: 'dimas.p@example.local', role: 'VIEWER_PATCHING', team: 'Infrastructure Operations', pw: patchingViewerPw },
    { username: 'viewer.secops', fullName: 'Nadia Rahmawati', email: 'nadia.r@example.local', role: 'VIEWER_PATCHING', team: 'Information Security', pw: patchingViewerPw },
    { username: 'viewer.apps', fullName: 'Hendra Wijaya', email: 'hendra.w@example.local', role: 'VIEWER_PATCHING', team: 'Application Support', pw: patchingViewerPw },
  ];
  for (const u of users) {
    if (await prisma.user.findUnique({ where: { username: u.username } })) continue;
    if (!u.pw) throw new Error(`Missing seed password for ${u.username}; set SEED_*_PASSWORD in server/.env`);
    await prisma.user.create({
      data: { username: u.username, fullName: u.fullName, email: u.email, roleId: roles[u.role], teamId: teams[u.team], passwordHash: await hashPassword(u.pw) },
    });
  }
}

async function seedConfiguration() {
  for (const [category, t] of Object.entries(DEFAULT_THRESHOLDS) as [EosCategory, (typeof DEFAULT_THRESHOLDS)['OS']][]) {
    await prisma.recommendationThreshold.upsert({ where: { category }, update: {}, create: { category, ...t } });
  }
  for (const s of DEFAULT_SETTINGS) await prisma.appSetting.upsert({ where: { key: s.key }, update: {}, create: s });
  for (const m of DEFAULT_VALUE_MAPPINGS) {
    await prisma.valueMapping.upsert({
      where: { mappingType_sourceValue: { mappingType: m.mappingType, sourceValue: m.sourceValue } },
      update: {},
      create: m,
    });
  }
  invalidateValueMaps();
}

async function seedRecords() {
  if (FRESH) {
    // --fresh deletes every record; refuse when real (imported or hand-entered) data exists.
    const real = await prisma.eosRecord.count({ where: { origin: { in: ['IMPORT', 'MANUAL'] } } });
    if (real > 0 && !process.argv.includes('--force')) {
      throw new Error(`${real} EOS records were imported or entered by hand; --fresh would delete them. Use scripts/clear-data.ps1 (it backs up first) or add --force.`);
    }
    await prisma.eosRecord.deleteMany();
    await prisma.infrastructureAsset.deleteMany();
    await prisma.application.deleteMany();
  }
  if ((await prisma.eosRecord.count()) > 0) {
    console.log('EOS records already exist — skipping dummy records (use --fresh to reseed).');
    // The three past-EOS demo records (2026-11-26) are added to a demo database only.
    const real = await prisma.eosRecord.count({ where: { origin: { in: ['IMPORT', 'MANUAL'] } } });
    if (real === 0) {
      const added = await seedPastEosRecords(prisma, today);
      if (added) console.log(`Added ${added} past-EOS demo record(s).`);
    }
    return;
  }
  const inputs: RecordInput[] = [];
  const factor = SCALE / 460;
  for (let i = 0; i < Math.round(260 * factor); i++) inputs.push(buildOs(i));
  for (let i = 0; i < Math.round(90 * factor); i++) inputs.push(buildDb(i));
  const frames: string[] = [];
  for (let i = 0; i < Math.round(110 * factor); i++) inputs.push(buildHw(i, frames));

  const maps = await getValueMaps(prisma);
  const cache = new WriterCache();
  const ids: number[] = [];
  for (let i = 0; i < inputs.length; i += 40) {
    const chunk = inputs.slice(i, i + 40);
    await prisma.$transaction(
      async (tx) => {
        for (const input of chunk) ids.push(await createRecord(tx, input, { userId: null, maps, cache }));
      },
      { timeout: 60_000 },
    );
  }
  // Plus one record per category whose EOS date has passed, so "Already past EOS" is not empty (2026-11-26).
  const past = await seedPastEosRecords(prisma, today);
  console.log(`Created ${ids.length + past} dummy EOS records (${past} already past EOS).`);

  // A little follow-up activity so history and notes are not empty.
  const rina = await prisma.user.findUniqueOrThrow({ where: { username: 'cm.rina' } });
  const sample = await prisma.eosAction.findMany({ where: { isPrimary: true, status: 'IN_PROGRESS' }, take: 12, orderBy: { id: 'asc' } });
  for (const a of sample) {
    await prisma.eosAction.update({ where: { id: a.id }, data: { progressPercent: int(20, 80), updatedById: rina.id } });
    await prisma.eosActionHistory.create({
      data: { actionId: a.id, changeSetId: randomUUID(), changeType: 'UPDATED', fieldName: 'progressPercent', oldValue: '0', newValue: String(int(20, 80)), changedById: rina.id, note: 'Progress updated after weekly follow-up meeting' },
    });
    await prisma.eosRecordNote.create({ data: { eosRecordId: a.eosRecordId, authorId: rina.id, body: 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.' } });
  }
  const extra = await prisma.eosRecord.findMany({ where: { category: 'OS', criticality: 'Critical' }, take: 6, orderBy: { id: 'asc' } });
  for (const r of extra) {
    await prisma.eosAction.create({
      data: {
        eosRecordId: r.id, isPrimary: false, title: 'Application compatibility test', mitigationType: 'UPGRADE',
        targetDate: addDaysUtc(today, int(-30, 90)), status: 'IN_PROGRESS', progressPercent: 40, responsiblePic: pick(PEOPLE),
        responsibleTeam: 'Application Support', remark: 'Testing on the new OS version in UAT', createdById: rina.id, updatedById: rina.id,
      },
    });
  }
}

// --- Inventory (fictional, derived from the dummy EOS records) ---------------------
const OS_VENDOR = (os: string) =>
  /^windows/i.test(os) ? 'Windows' : /^aix/i.test(os) ? 'AIX' : /^vmware/i.test(os) ? 'VMware' : /appliance/i.test(os) ? 'Appliance' : 'Linux';
const INVENTORY_ENV: Record<string, string> = { Production: 'Production', 'Non Operational': 'To be Production', Development: 'Non Production', UAT: 'Non Production' };
const shortName = (fqdn: string) => fqdn.split('.')[0];

async function seedInventory() {
  if (FRESH) {
    const real = await prisma.inventoryItem.count({ where: { origin: { in: ['IMPORT', 'MANUAL'] } } });
    if (real > 0 && !process.argv.includes('--force')) {
      throw new Error(`${real} inventory rows were imported or entered by hand; --fresh would delete them. Use scripts/clear-data.ps1 (it backs up first) or add --force.`);
    }
    await prisma.inventoryItem.deleteMany();
  }
  if ((await prisma.inventoryItem.count()) > 0) {
    console.log('Inventory rows already exist — skipping dummy inventory (use --fresh to reseed).');
    return;
  }
  const r = mulberry32(20261121);
  const ch = (p: number) => r() < p;
  const pk = <T>(items: readonly T[]): T => items[Math.floor(r() * items.length)];
  const records = await prisma.eosRecord.findMany({
    where: { origin: 'SEED' },
    include: { asset: true, application: true, osDetail: true, dbDetail: true },
    orderBy: { id: 'asc' },
  });
  const dbByAsset = new Map<number, typeof records>();
  for (const rec of records) if (rec.category === 'DB') dbByAsset.set(rec.assetId, [...(dbByAsset.get(rec.assetId) ?? []), rec]);
  const osAssets = new Set(records.filter((x) => x.category === 'OS').map((x) => x.assetId));
  const linuxOrWindows = OS_CATALOG.filter(([os]) => /^(windows|red hat|oracle linux|suse|ubuntu)/i.test(os));
  const specs = () => ({ core: pk([2, 4, 8, 16, 32]), ramGb: pk([8, 16, 32, 64, 128]), totalDisk: pk([100, 250, 500, 1000, 2000, 3000]) });
  type Row = Prisma.InventoryItemCreateManyInput;
  const rows: Row[] = [];
  const push = (v: Omit<Row, 'identityKey' | 'origin'>) => {
    const ipAddressNormalized = normalizeIpv4(v.ipAddress ?? null).normalized;
    rows.push({ ...v, ipAddressNormalized, identityKey: inventoryKey({ ...v, ipAddressNormalized }) ?? '', origin: 'SEED' });
  };
  const hostOf = (name: string | null) => (name ? (ch(0.5) ? shortName(name) : name) : null);

  for (const rec of records) {
    if (rec.category === 'OS') {
      const os = rec.osDetail?.osNormalized ?? 'Red Hat Enterprise Linux 8.10';
      const physical = rec.environment === 'Physic';
      const dbs = dbByAsset.get(rec.assetId) ?? [];
      const role = /db\d/.test(rec.asset.assetName ?? '') || dbs.length ? 'Database' : /web\d/.test(rec.asset.assetName ?? '') ? 'Web' : 'Application';
      const base = {
        ipAddress: rec.asset.ipAddress, hostname: hostOf(rec.asset.assetName),
        klasifikasi: rec.supportGroup === 'INFRA' ? 'Infrastructure' : 'Application',
        systemEnvironment: INVENTORY_ENV[rec.systemEnvironment ?? ''] ?? 'Production',
        application: rec.application?.name ?? null, serverFunction: role, criticality: rec.criticality,
        groupName: rec.supportGroup, pic: rec.pic, ...osFields(os), eosOsDate: rec.eosDate, eosOsDateRaw: rec.eosDate?.toISOString().slice(0, 10) ?? null,
        ...specs(), hardwareModel: rec.hardwareModel, vendorHardware: rec.hardwareVendor, osVendor: OS_VENDOR(os),
        isVirtual: physical ? 'Physic' : 'Virtual', lokasiServer: rec.serverLocation, lokasiVm: physical ? 'Physic' : rec.networkType,
      };
      if (dbs.length) for (const db of dbs) push({ ...base, databaseType: db.dbDetail?.dbTechnology ?? null, databaseVersion: db.dbDetail?.dbVersion ?? null });
      else push({ ...base, databaseType: role === 'Database' ? pk(['Oracle', 'Microsoft SQL', 'PostgreSQL']) : null, databaseVersion: null });
    } else if (rec.category === 'DB' && !osAssets.has(rec.assetId)) {
      // A database server that has no EOS OS record: the inventory still lists it.
      const [os, eosIso] = pk(linuxOrWindows);
      push({
        ipAddress: rec.asset.ipAddress, hostname: hostOf(rec.asset.assetName), klasifikasi: 'Application', systemEnvironment: 'Production',
        application: rec.application?.name ?? null, serverFunction: 'Database', criticality: rec.criticality, groupName: rec.supportGroup, pic: rec.pic,
        ...osFields(os), eosOsDate: d(eosIso), eosOsDateRaw: eosIso, ...specs(), hardwareModel: pk(['RHEL', 'VMware Virtual Platform']),
        vendorHardware: pk(['oVirt', 'VMware, Inc.']), osVendor: OS_VENDOR(os), isVirtual: 'Virtual', lokasiServer: rec.serverLocation,
        lokasiVm: pk(['VPC-OLVM', 'Konven-OLVM', 'VPC']), databaseType: rec.dbDetail?.dbTechnology ?? null, databaseVersion: rec.dbDetail?.dbVersion ?? null,
      });
    } else if (rec.category === 'HW' && rec.asset.ipAddress) {
      // Physical servers from the EOS Hardware sheet.
      const [os, eosIso] = rec.hardwareVendor === 'IBM' ? (pk(OS_CATALOG.filter(([o]) => o.startsWith('AIX'))) as [string, string, number]) : pk(linuxOrWindows);
      push({
        ipAddress: rec.asset.ipAddress, hostname: hostOf(rec.asset.assetName), klasifikasi: 'Infrastructure', systemEnvironment: pk(['Production', 'Production', 'Non Production']),
        application: rec.application?.name ?? null, serverFunction: 'Application', criticality: rec.criticality, groupName: rec.supportGroup, pic: rec.pic,
        ...osFields(os), eosOsDate: d(eosIso), eosOsDateRaw: eosIso, ...specs(), hardwareModel: rec.hardwareModel, vendorHardware: rec.hardwareVendor,
        osVendor: OS_VENDOR(os), isVirtual: 'Physic', lokasiServer: rec.serverLocation, lokasiVm: 'Physic', databaseType: null, databaseVersion: null,
      });
    }
  }
  // A few servers that have no EOS record at all (their EOS DB / Hardware show "—").
  for (let i = 1; i <= Math.max(3, Math.round((15 * SCALE) / 460)); i++) {
    const [os, eosIso] = pk(linuxOrWindows);
    const app = pk(APPS);
    push({
      ipAddress: `10.140.${100 + i}.${150 + i}`, hostname: `n${app.code}web${String(i).padStart(2, '0')}`, klasifikasi: 'Application', systemEnvironment: 'Non Production',
      application: app.name, serverFunction: 'Web', criticality: 'Non Critical', groupName: app.group, pic: pk(app.pics), ...osFields(os),
      eosOsDate: ch(0.85) ? d(eosIso) : null, eosOsDateRaw: eosIso, ...specs(), hardwareModel: 'RHEL', vendorHardware: 'oVirt', osVendor: OS_VENDOR(os),
      isVirtual: 'Virtual', lokasiServer: pk(['DC North', 'DC South']), lokasiVm: 'VPC-OLVM', databaseType: null, databaseVersion: null,
    });
  }
  const unique = [...new Map(rows.map((x) => [x.identityKey, x])).values()];
  for (let i = 0; i < unique.length; i += 500) await prisma.inventoryItem.createMany({ data: unique.slice(i, i + 500) });
  console.log(`Created ${unique.length} dummy inventory rows.`);
}

// --- Patching (fictional findings on their own hosts; not linked to inventory or EOS) --
// Vulnerability names are public scanner plugin titles; hosts, PICs and remarks are invented.
const WINDOWS_PLUGINS: [string, string][] = [
  ['KB5053603: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (March 2025)', 'Apply Security Update 5053603'],
  ['KB5055526: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (April 2025)', 'Apply Security Update 5055526'],
  ['MS15-051: Vulnerabilities in Windows Kernel-Mode Drivers Could Allow Elevation of Privilege', 'Microsoft has released a set of patches for Windows Server 2008, 2008 R2, 2012 and 2012 R2.'],
  ['Microsoft Edge (Chromium) < 103.0.1264.49 Vulnerability', 'Upgrade to Microsoft Edge version 103.0.1264.49 or later.'],
  ['Security Updates for Microsoft Office Products (April 2017)', 'Microsoft has released a set of patches for Microsoft Office.'],
  ['Oracle Java SE Multiple Vulnerabilities (February 2013 CPU)', 'Update to JDK / JRE 7 Update 13 or 6 Update 39 or later.'],
];
const LINUX_PLUGINS: [string, string][] = [
  ['RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.'],
  ['RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.'],
  ['RHEL 8 : openssh (RHSA-2024:4312)', 'Update the RHEL openssh packages based on the guidance in RHSA-2024:4312.'],
  ['OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.'],
  ['Apache Tomcat 9.0.0.M1 < 9.0.83 Multiple Vulnerabilities', 'Upgrade to Apache Tomcat version 9.0.83 or later.'],
];
const PATCH_REMARKS = [
  'Rencana patch pada window maintenance berikutnya',
  'Menunggu approval CAB',
  'Akan dilakukan patching setelah backup selesai',
  'Patch offline dari site DR (perlu konfirmasi tim security)',
];

async function seedPatching() {
  if (FRESH) {
    const real = await prisma.patchingItem.count({ where: { origin: { in: ['IMPORT', 'MANUAL'] } } });
    if (real > 0 && !process.argv.includes('--force')) {
      throw new Error(`${real} patching findings were imported or entered by hand; --fresh would delete them. Use scripts/clear-data.ps1 (it backs up first) or add --force.`);
    }
    await prisma.patchingItem.deleteMany();
  }
  if ((await prisma.patchingItem.count()) > 0) {
    console.log('Patching findings already exist — skipping dummy patching (use --fresh to reseed).');
    // The three SLA-passed demo findings (2026-11-26) are added to a demo database only.
    const real = await prisma.patchingItem.count({ where: { origin: { in: ['IMPORT', 'MANUAL'] } } });
    if (real === 0) {
      const added = await seedSlaPassedFindings(prisma, today);
      if (added) console.log(`Added ${added} SLA-passed demo patching finding(s).`);
    }
    return;
  }
  const r = mulberry32(20261124);
  const pk = <T>(items: readonly T[]): T => items[Math.floor(r() * items.length)];
  const patchWindowDays = Math.round((horizonEnd(REPORT_HORIZON_MONTHS.PATCHING).getTime() - today.getTime()) / 86_400_000);
  const picked = Array.from({ length: Math.max(4, Math.round((12 * SCALE) / 46)) }, (_, i) => {
    const app = APPS[(i * 5) % APPS.length];
    const ip = `10.160.${10 + i}.${20 + ((i * 37) % 200)}`;
    return { ipAddress: ip, ipAddressNormalized: ip, application: app.name, pic: pk(app.pics), groupName: app.group, windows: r() < 0.5 };
  });
  const email = (name: string | null) => (name ? `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.local` : null);
  const rows: Prisma.PatchingItemCreateManyInput[] = [];

  for (const h of picked) {
    const catalog = h.windows ? WINDOWS_PLUGINS : LINUX_PLUGINS;
    const count = 1 + Math.floor(r() * 4);
    const plugins = [...catalog].sort(() => r() - 0.5).slice(0, count);
    for (const [pluginName, solution] of plugins) {
      // The team's patching report covers 6 months (REPORT_HORIZON_MONTHS.PATCHING, Rafi 2026-11-26):
      // every SLA due date (First Seen + sla_ciso) falls between today and the end of that horizon.
      const sla = 180;
      const slaDue = addDaysUtc(today, Math.floor(r() * (patchWindowDays + 1)));
      const firstSeen = new Date(addDaysUtc(slaDue, -sla).getTime() + Math.floor(r() * 86_400) * 1000);
      const overdue = addDaysUtc(firstSeen, sla) < today;
      const tindakLanjut = pk(['Patch', 'Patch', 'Patch', 'Terminate', 'Assessment', null]);
      const planned = tindakLanjut === 'Patch' && r() < 0.6 ? addDaysUtc(today, Math.floor(-40 + r() * 60)) : null;
      const done = planned !== null && planned < today && r() < 0.4;
      rows.push({
        ipAddress: h.ipAddress,
        ipAddressNormalized: h.ipAddressNormalized,
        appName: h.application,
        pluginName,
        solution,
        firstSeen,
        firstSeenRaw: null,
        pic: email(h.pic),
        department: h.groupName,
        agingStatus: overdue ? 'Overdue' : 'On Track',
        slaCiso: sla,
        vulnStatus: done ? 'CLOSED' : 'OPEN',
        priorityCiso: pk(['Priority 1 (High)', 'Priority 1 (High)', 'Priority 2 (Medium)']),
        tindakLanjut,
        timeline: planned,
        timelineRaw: null,
        status: planned ? (done ? 'Done' : 'Not Done') : null,
        dac: planned && r() < 0.5 ? 'Done' : null,
        remark:
          tindakLanjut === 'Terminate'
            ? 'Tindak lanjut dengan pemenuhan dokumen security control'
            : tindakLanjut === 'Assessment'
              ? 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor'
              : tindakLanjut === 'Patch'
                ? pk(PATCH_REMARKS)
                : null,
        note: planned && r() < 0.25 ? 'Jadwal patch diubah setelah approval kepala divisi' : null,
        // Done = 100% (like the EOS follow-up); a planned patch shows some progress.
        progressPercent: done ? 100 : planned ? Math.round((20 + r() * 60) / 5) * 5 : 0,
        identityKey: patchingKey({ ipAddressNormalized: h.ipAddressNormalized, pluginName }) ?? '',
        origin: 'SEED',
      });
    }
  }
  await prisma.patchingItem.createMany({ data: rows });
  // Plus three findings whose SLA due has passed, so "SLA passed" is not empty (2026-11-26).
  const added = await seedSlaPassedFindings(prisma, today);
  console.log(`Created ${rows.length + added} dummy patching findings (${added} past their SLA due).`);
}

/**
 * Hardware model reference (EOS per model, 2026-11-26), from the same catalogue as the HW records.
 * Two models are left out so the "models without reference" list has something to show.
 */
const HW_MODELS_NOT_IN_REFERENCE = ['ProLiant DL380 Gen10', 'PowerEdge R750'];
/** Demo categories by form factor (data, not app logic: the app offers whatever categories are in use). */
const HW_MODEL_CATEGORY: Record<string, string> = {
  '9009-42A': 'Rack Server',
  'FusionServer 2288H V5': 'Rack Server',
  'PowerEdge R640': 'Rack Server',
  'PowerEdge R740': 'Rack Server',
  'PowerEdge R740xd': 'Rack Server',
  'PowerEdge R750': 'Rack Server',
  'ProLiant DL360 Gen10': 'Rack Server',
  'ProLiant DL380 Gen10': 'Rack Server',
  'FusionServer Pro CH121 V5': 'Blade Server',
  'PowerEdge MX740c': 'Blade Server',
  'ProLiant BL460c Gen10': 'Blade Server',
  'Synergy 480 Gen10': 'Blade Server',
  'UCS B200 M5': 'Blade Server',
  'Smart-1 5150': 'Security Appliance',
};
async function seedHardwareModels() {
  if (FRESH) await prisma.hardwareModelEos.deleteMany({ where: { origin: 'SEED' } });
  const rows = HW_REPORT.filter(([, model]) => !HW_MODELS_NOT_IN_REFERENCE.includes(model)).map(([vendor, model, eosIso]) => ({
    vendor,
    model,
    category: HW_MODEL_CATEGORY[model] ?? null,
    modelKey: hwModelKey(model)!,
    eosDate: d(eosIso),
    notes: 'Demo entry (public lifecycle date, approximate)',
    origin: 'SEED' as const,
  }));
  const { count } = await prisma.hardwareModelEos.createMany({ data: rows, skipDuplicates: true });
  console.log(`Hardware model reference: ${count} demo model(s) added.`);
}

async function main() {
  await seedAccessControl();
  await seedConfiguration();
  if (CONFIG_ONLY) {
    console.log('Configuration seeded (roles, permissions, teams, default settings). No demo users or records were created.');
    return;
  }
  await seedHardwareModels();
  await seedRecords();
  await seedInventory();
  await seedPatching();
  const n = await recomputeRecommendations(undefined, prisma);
  await prisma.auditLog.create({ data: { username: 'system', action: 'SEED', entityType: 'database', summary: `Development seed executed (${n} recommendations computed)` } });
  console.log(`Recommendations computed for ${n} records.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
