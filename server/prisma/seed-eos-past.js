import { FIELD_BY_KEY, sourceHeaderFor } from '../src/domain/fields.js';
import { getValueMaps } from '../src/domain/mappings.js';
import { recomputeRecommendations } from '../src/domain/recommendation/service.js';
import { computeRecordKey, createRecord, WriterCache } from '../src/domain/records/writer.js';
import { addDaysUtc, utcDate } from '../src/lib/dates.js';

/**
 * One demo record per category whose EOS date has already passed (added 2026-11-26 at the project
 * owner's request), so "Already past EOS" is not empty in the demo. The other demo records stay
 * inside the 24-month report window (§8). Products and dates are public lifecycle dates
 * (approximate); hosts, people and remarks are invented.
 *
 *   OS  Windows Server 2012 R2  (EOS 10 Oct 2023)  Upgrade, Timeline passed      → Overdue
 *   DB  Microsoft SQL 2014      (EOS 9 Jul 2024)   Manage (ESU), Timeline ahead  → In progress
 *   HW  HPE ProLiant DL380 Gen9 (EOS 31 Jul 2025)  no Tindak Lanjut yet          → Requires attention
 *
 * The HW model is not in the hardware model reference, so the record keeps its own EOS date.
 * Idempotent: a record whose identity (category + name / IP) already exists is skipped.
 */
const d = (y, m, day) => utcDate(y, m - 1, day);

export function pastEosInputs(today) {
  const input = (category, values, row) => {
    // Simulated source row with the workbook headers, as for the other demo records.
    const sourceValues = Object.entries(values)
      .map(([key, v]) => ({ f: FIELD_BY_KEY.get(key), v }))
      .filter((x) => !!x.f)
      .map(({ f, v }, i) => ({ columnIndex: i + 1, sourceColumn: sourceHeaderFor(f, category), rawValue: v instanceof Date ? v.toISOString().slice(0, 10) : (v ?? null) }));
    return { category, values, sourceValues, provenance: { origin: 'SEED', sourceSheet: `${category}-Isi Disini (dummy)`, sourceRowNumber: row } };
  };

  return [
    input(
      'OS',
      {
        assetName: 'ptrsapp07.corp.example.local',
        ipAddress: '10.110.240.17',
        ipAddressNormalized: '10.110.240.17',
        systemEnvironment: 'Production',
        application: 'Treasury Management',
        criticality: 'Critical',
        supportGroup: 'APPS',
        pic: 'Indra Wijaya',
        osName: 'Windows Server',
        osVersion: '2012 R2',
        eosDate: d(2023, 10, 10),
        tahunEos: '1. Sudah EOES',
        kategoriNotaTahun: 'EOES',
        eosNearStatus: 'EOES',
        serialNumber: '4a1c9e2b-7d35-4f0a-9b6e-2f8d1c3e5a70',
        environment: 'Virtual',
        hardwareVendor: 'VMware, Inc.',
        hardwareModel: 'VMware Virtual Platform',
        serverLocation: 'DC North',
        networkType: 'Konven',
        eosAction: 'Upgrade Create New Server',
        eosRemarks: 'Aplikasi treasury belum kompatibel dengan Windows Server 2022',
        tindakLanjut: 'Upgrade',
        timeline: addDaysUtc(today, -45),
        remark: 'Migrasi ke server baru tertunda, menunggu kesiapan vendor aplikasi',
        escalationTrigger: 'Vendor Dependency',
        waktuPelaporanTindakLanjut: 'Laporan Jun 2026',
        summaryStatus: '1. In Progress',
      },
      9001,
    ),
    input(
      'DB',
      {
        assetName: 'pcdhdb31.corp.example.local',
        ipAddress: '10.120.241.31',
        ipAddressNormalized: '10.120.241.31',
        application: 'Customer Data Hub',
        criticality: 'Moderate',
        supportGroup: 'DATA',
        pic: 'Nadia Rahmawati',
        dbName: 'Microsoft SQL 2014',
        eosDate: d(2024, 7, 9),
        tahunEos: '1. Sudah EOES',
        kategoriNotaTahun: 'EOES',
        eosNearStatus: 'EOES',
        serverLocation: 'DC South',
        tindakLanjut: 'Manage',
        timeline: addDaysUtc(today, 60),
        remark: 'ESU sudah dibeli sampai akhir tahun berjalan',
        escalationTrigger: 'Budget Approval',
        waktuPelaporanTindakLanjut: 'Laporan Akhir tahun 2026',
        summaryStatus: '1. In Progress',
      },
      9002,
    ),
    input(
      'HW',
      {
        assetName: 'hw-bkp-901.corp.example.local',
        ipAddress: '10.130.242.9',
        ipAddressNormalized: '10.130.242.9',
        application: 'Backup Platform',
        criticality: 'Critical',
        supportGroup: 'INFRA',
        pic: 'Lukman Hakim',
        serialNumber: 'CZ2DL9G9A1',
        hardwareVendor: 'HPE',
        hardwareModel: 'ProLiant DL380 Gen9',
        environment: 'Physic',
        eosDate: d(2025, 7, 31),
        tahunEos: '1. Sudah EOES',
        kategoriNotaTahun: 'EOES',
        eosNearStatus: 'EOES',
        serverLocation: 'DC North',
        tindakLanjut: null,
        timeline: null,
        remark: 'Belum ada action plan dari SME',
        escalationTrigger: 'No Action Plan',
        waktuPelaporanTindakLanjut: 'Laporan Awal tahun 2026',
        summaryStatus: null,
      },
      9003,
    ),
  ];
}

/** Adds the three records when they are not there yet (and computes their recommendation); returns how many were added. */
export async function seedPastEosRecords(prisma, today) {
  const inputs = pastEosInputs(today);
  const maps = await getValueMaps(prisma);
  const cache = new WriterCache();
  const ids = [];
  for (const input of inputs) {
    const key = computeRecordKey(input);
    if (key && (await prisma.eosRecord.findFirst({ where: { category: input.category, recordKey: key }, select: { id: true } }))) continue;
    ids.push(await prisma.$transaction((tx) => createRecord(tx, input, { userId: null, maps, cache })));
  }
  if (ids.length) await recomputeRecommendations(ids, prisma);
  return ids.length;
}
