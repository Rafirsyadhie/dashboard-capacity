/**
 * Writes FICTIONAL sample workbooks to database/samples/ for testing the import
 * wizard. They imitate the structure of the real EOS workbook (duplicate IP Address
 * header, long Ya/Tidak question headers, "#N/A" formula results, IPs converted to
 * numbers by Excel, a dated snapshot column, a hidden column, an unknown column) and
 * contain deliberate problems so every validation path can be exercised.
 *
 * A few rows reuse identifiers of seeded records so that they show up as updates.
 *   Run: npm run samples -w server
 */
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import '../config/env';
import { isWorkbookNoteHeader } from '../domain/fields';
import { prisma } from '../lib/prisma';

const OUT = path.resolve(__dirname, '../../../database/samples');

/** Positions as in the OS workbook (row values below are keyed by these column numbers). */
const WORKBOOK_OS_HEADERS = [
  'Name', 'IP Address', 'IP Address', 'System Environment', 'Application', 'Critical', 'Support Group', 'PIC', 'OS Normalized',
  'EOS OS Date', 'Q EOES', 'Q Penyelesaian', 'Tahun EOS', 'Kategori Nota tahun', 'EOES/Nearly?', 'Serial Number', 'Environment',
  'Hardware Vendor', 'Model', 'Lokasi Server', 'Jenis Jaringan', 'EOS Action', 'EOS Action Target Date', 'EOS Remarks',
  'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Timeline',
  'Ada ESU/Eksepsi? Apakah sudah beli ESU atau ada dokumen izin 2 Direktur?Ya/Tidak',
  'Terminate? Apakah akan/sudah terminate?Ya/Tidak',
  'Menunggu Proyek? Apakah tertahan karena menunggu aplikasi/HW baru siap?Ya/Tidak',
  'Upgrade? Apakah akan menaikkan versi OS?Ya/Tidak',
  'Manage? Menyusun Eksepsi untuk aset EoES?Ya/Tidak',
  'Tidak ada kejelasan? Belum ada action plan sama sekali dari SME?Ya/Tidak',
  'Remark', 'Escalation Trigger', 'Waktu Pelaporan Tindak Lanjut', "OS Januari '26", 'Cek OS M vs Jan26', 'Summary Status',
  'Backup Summary Status per 170626', 'LKTI OJK', 'XX', 'Catatan Internal',
];
/** The workbook's note columns are not data, so the sample leaves them out. */
const KEEP = WORKBOOK_OS_HEADERS.map((h, i) => (isWorkbookNoteHeader(h) ? -1 : i)).filter((i) => i >= 0);
const OS_HEADERS = KEEP.map((i) => WORKBOOK_OS_HEADERS[i]);

function styleHeader(ws: ExcelJS.Worksheet) {
  const row = ws.getRow(1);
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2A5B' } };
  row.alignment = { wrapText: true, vertical: 'middle' };
  ws.columns.forEach((c) => (c.width = 18));
}

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function osSample() {
  const existing = await prisma.eosRecord.findMany({ where: { category: 'OS', asset: { assetName: { not: null } } }, include: { asset: true, osDetail: true, application: true }, take: 2, orderBy: { id: 'asc' } });
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('OS-Isi Disini');
  ws.addRow(OS_HEADERS);
  styleHeader(ws);
  const row = (v: Partial<Record<number, unknown>>) => KEEP.map((i) => v[i + 1] ?? null);

  // 1. New, clean row
  ws.addRow(row({ 1: 'pnewapp01.corp.example.local', 2: '10.140.101.11', 3: '10.140.101.11', 4: 'Production', 5: 'Core Banking System', 6: 'Critical', 7: 'APPS', 8: 'Arif Hidayat', 9: 'Windows Server 2016', 10: d('2027-01-12'), 11: '27-Q1', 12: '26-Q4', 13: '3. EOES 2027', 14: 'Mendekati', 15: 'Mendekati', 16: 'a1b2c3d4-0000-4000-8000-000000000001', 17: 'Virtual', 18: 'oVirt', 19: 'RHEL', 20: 'DC North', 21: 'VPC', 22: 'Upgrade Create New Server', 23: '2026-12-18 14:00:00.000', 24: 'Sudah masuk inisiatif project tahun 2026', 25: 'Upgrade', 26: d('2026-11-23'), 27: 'Tidak', 28: 'Tidak', 29: 'Tidak', 30: 'Ya', 31: 'Tidak', 32: 'Tidak', 33: 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', 34: 'In Progress Completion', 35: 'Laporan Awal tahun 2026', 36: 'Windows Server 2016', 37: 'Sama', 38: 'In Progress', 39: '1. In Progress', 40: { formula: 'NA()', result: { error: '#N/A' } }, 42: 'kolom tambahan (tidak dikenal)' }));
  // 2. IP stored as a number by Excel (shown as 10,140,160,137) + text date formats
  const r2 = ws.addRow(row({ 1: 'pnewapp02.corp.example.local', 2: 10140160137, 4: 'Production', 5: 'Internet Banking', 6: 'Moderate', 7: 'APPS', 8: 'Fajar Ramadhan', 9: 'Red Hat Enterprise Linux 7.9', 10: '30 Jun 2024', 13: '1. Sudah EOES', 14: 'EOES', 15: 'EOES', 17: 'Physic', 18: 'Dell Inc.', 19: 'PowerEdge R740', 20: 'DC South', 21: 'Physic', 25: 'Terminate', 26: '3-Mar-27', 33: 'Aplikasi akan dimatikan setelah migrasi data selesai', 34: 'Project Dependency', 38: '2. Done', 39: '1. In Progress' }));
  r2.getCell(2).numFmt = '#,##0';
  // 3. Invalid date + invalid IP + unmapped status + unknown Tindak Lanjut
  ws.addRow(row({ 1: 'pnewapp03.corp.example.local', 2: '10.140.999.3', 3: '10.140.999.3', 5: 'HR Information System', 6: 'Non Critical', 8: 'Wulan Sari', 9: 'Ubuntu 18.04 LTS', 10: 'sometime 2023', 25: 'Migrasi Cloud', 34: 'Budget Approval', 38: 'Menunggu Vendor' }));
  // 4. Exact duplicate of row 1 (same name + IP)
  ws.addRow(row({ 1: 'pnewapp01.corp.example.local', 2: '10.140.101.11', 3: '10.140.101.11', 9: 'Windows Server 2016', 10: d('2027-01-12') }));
  // 5. No identifier at all
  ws.addRow(row({ 5: 'Document Management', 9: 'Windows Server 2012 R2', 10: d('2023-10-10'), 38: '#N/A' }));
  // 6–7. Existing seeded records: status changes -> updates
  for (const rec of existing) {
    ws.addRow(row({ 1: rec.asset.assetName, 2: rec.asset.ipAddress, 3: rec.asset.ipAddressNormalized, 5: rec.application?.name, 6: rec.criticality, 9: rec.osDetail?.osNormalized, 10: rec.eosDate, 25: 'Upgrade', 26: d('2027-06-30'), 33: 'Timeline updated after steering committee', 38: '2. Done', 39: '1. In Progress' }));
  }
  // An empty row in the middle and a hidden column, as in real workbooks.
  ws.addRow([]);
  ws.addRow(row({ 1: 'pnewdb04.corp.example.local', 2: '10.140.101.44', 9: 'Oracle Linux 7.9', 10: d('2024-12-31'), 25: 'Manage', 27: 'Ya', 33: 'ESU sudah dibeli sampai akhir tahun berjalan', 38: '3. Pending' }));
  ws.getColumn(11).hidden = true;
  await wb.xlsx.writeFile(path.join(OUT, 'EOS-OS-sample.xlsx'));
}

async function dbCsvSample() {
  const lines = [
    ['IP Address', 'Application', 'Critical', 'Support Group', 'PIC', 'DB Name', 'EOS DB Date', 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Timeline', 'Remark', 'Escalation Trigger', 'Waktu Pelaporan Tindak Lanjut', 'Summary Status'],
    ['10.150.20.1', 'Treasury Management', 'Critical', 'DATA', 'Indra Wijaya', 'Oracle 19c', '31/12/2029', 'Upgrade', '30/06/2029', 'Upgrade ke 23ai direncanakan', 'In Progress Completion', 'Laporan Awal tahun 2026', '1. In Progress'],
    ['10.150.20.1', 'Treasury Management', 'Critical', 'DATA', 'Indra Wijaya', 'PostgreSQL 13.16', '13/11/2025', 'Terminate', '01/12/2025', 'Diganti dengan cluster baru; "legacy"', 'Project Dependency', 'Laporan Jun 2026', 'Done Terminate'],
    ['10.150.20.2', 'Regulatory Reporting', 'Moderate', 'DATA', 'Putri Ayu Lestari', 'Microsoft SQL 2016', '14 Jul 2026', 'Manage', '', 'Sedang menyusun dokumen eksepsi', '', 'Laporan Akhir tahun 2026', ''],
  ];
  const csv = lines.map((l) => l.map((v) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\r\n');
  fs.writeFileSync(path.join(OUT, 'EOS-DB-sample.csv'), `﻿${csv}\r\n`);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  await osSample();
  await dbCsvSample();
  console.log(`Sample files written to ${OUT}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
