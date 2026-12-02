import { SNAPSHOT_TARGET } from './fields.js';

/**
 * Column layout of the EOS workbook sheets (OS-Isi Disini, DB-Isi Disini, HW-Isi Disini):
 * the visible columns, in the workbook's order and with its header text, as in the
 * screenshots in reference-data/. Hidden workbook columns are intentionally left out.
 *
 * One source for the monitoring tables, the filtered exports and the import templates,
 * so a sheet exported from the app can be imported again unchanged.
 */

 //  2026-12-18 14:00:00.000

const col = (header, field, format = 'text', sortKey) => ({ header, field, format, sortKey });

const TINDAK_LANJUT = 'Tindak Lanjut (Upgrade, Terminate atau Manage)';
const NEAR = 'EOES/Nearly?';
const KATEGORI = 'Kategori Nota tahun';
const SNAPSHOT_PLACEHOLDER = 'Backup Summary Status per DDMMYY';

export const SHEET_LAYOUT = {
  // OS-Isi Disini, columns A–AO
  OS: [
    // The workbook's "Name" (an FQDN), its short host name, and one IP column.
    col('Fullname', 'assetName', 'text', 'assetName'),
    col('Hostname', 'hostname', 'text', 'assetName'),
    col('IP Address', 'ipDisplay', 'text', 'ipAddress'),
    col('System Environment', 'systemEnvironment', 'text', 'systemEnvironment'),
    col('Application', 'application', 'text', 'application'),
    col('Critical', 'criticality', 'text', 'criticality'),
    col('Support Group', 'supportGroup', 'text', 'supportGroup'),
    col('PIC', 'pic', 'text', 'pic'),
    // OS Normalized split into OS + OS Version (decided 2026-11-25).
    col('OS', 'osName', 'text', 'osName'),
    col('OS Version', 'osVersion', 'text', 'osVersion'),
    col('EOS OS Date', 'eosDate', 'date', 'eosDate'), // the workbook's EOS_EOES_OS (renamed 2026-11-30)
    col('Q EOES', 'qEoes', 'text', 'eosDate'),
    col('Q Penyelesaian', 'qPenyelesaian', 'text', 'targetDate'),
    col('Tahun EOS', 'tahunEos', 'text', 'tahunEos'),
    col(KATEGORI, 'kategoriNotaTahun', 'text', 'kategoriNotaTahun'),
    col(NEAR, 'eosNearStatus', 'text', 'eosNearStatus'),
    col('Serial Number', 'serialNumber', 'text', 'serialNumber'),
    col('Environment', 'environment', 'text', 'environment'),
    col('Hardware Vendor', 'hardwareVendor', 'text', 'hardwareVendor'),
    col('Model', 'hardwareModel', 'text', 'hardwareModel'),
    col('Lokasi Server', 'serverLocation', 'text', 'serverLocation'),
    col('Jenis Jaringan', 'networkType', 'text', 'networkType'),
    col('EOS Action', 'eosAction', 'text', 'eosAction'),
    col('EOS Action Target Date', 'eosActionTargetDate', 'datetime'),
    col('EOS Remarks', 'eosRemarks', 'longtext'),
    col(TINDAK_LANJUT, 'tindakLanjut', 'text', 'mitigationType'),
    col('Timeline', 'timeline', 'date-short', 'targetDate'),
    col('Remark', 'remark', 'longtext'),
    col('Escalation Trigger', 'escalationTrigger', 'text', 'escalationTrigger'),
    col('Waktu Pelaporan Tindak Lanjut', 'waktuPelaporanTindakLanjut'),
    col('Summary Status', 'summaryStatus', 'text', 'sourceStatus'),
    col(SNAPSHOT_PLACEHOLDER, SNAPSHOT_TARGET),
  ],
  // DB-Isi Disini, visible columns D–AI
  DB: [
    col('IP Address', 'ipDisplay', 'text', 'ipAddress'),
    col('Application', 'application', 'text', 'application'),
    col('Critical', 'criticality', 'text', 'criticality'),
    col('Support Group', 'supportGroup', 'text', 'supportGroup'),
    col('PIC', 'pic', 'text', 'pic'),
    col('DB Name', 'dbName', 'text', 'dbName'),
    col('EOS DB Date', 'eosDate', 'date', 'eosDate'), // the workbook's EOES of DB (renamed 2026-11-30)
    col(TINDAK_LANJUT, 'tindakLanjut', 'text', 'mitigationType'),
    col('Timeline', 'timeline', 'date', 'targetDate'),
    col('Remark', 'remark', 'longtext'),
    col('Escalation Trigger', 'escalationTrigger', 'text', 'escalationTrigger'),
    col('Waktu Pelaporan Tindak Lanjut', 'waktuPelaporanTindakLanjut'),
    col('Summary Status', 'summaryStatus', 'text', 'sourceStatus'),
  ],
  // HW-Isi Disini, visible columns C–AI
  HW: [
    col('IP Address', 'ipDisplay', 'text', 'ipAddress'),
    col('Application', 'application', 'text', 'application'),
    // Not in the team's HW sheet; added 2026-11-27 so Hardware has a criticality like OS and DB.
    col('Critical', 'criticality', 'text', 'criticality'),
    col('Support Group', 'supportGroup', 'text', 'supportGroup'),
    col('PIC', 'pic', 'text', 'pic'),
    col('Serial Number', 'serialNumber', 'text', 'serialNumber'),
    col('Hardware Vendor', 'hardwareVendor', 'text', 'hardwareVendor'),
    col('Model', 'hardwareModel', 'text', 'hardwareModel'),
    // Column N, the workbook's EOS_EOES_HW (renamed 2026-11-30; EOS_EOES_HW and EOSEOES_WIB are still recognised).
    col('EOS HW Date', 'eosDate', 'date', 'eosDate'),
    col('Tahun EOS', 'tahunEos', 'text', 'tahunEos'),
    col(KATEGORI, 'kategoriNotaTahun', 'text', 'kategoriNotaTahun'),
    col(NEAR, 'eosNearStatus', 'text', 'eosNearStatus'),
    col(TINDAK_LANJUT, 'tindakLanjut', 'text', 'mitigationType'),
    col('Timeline', 'timeline', 'date-short', 'targetDate'),
    col('Remark', 'remark', 'longtext'),
    col('Escalation Trigger', 'escalationTrigger', 'text', 'escalationTrigger'),
    col('Waktu Pelaporan Tindak Lanjut', 'waktuPelaporanTindakLanjut'),
    col('Summary Status', 'summaryStatus', 'text', 'sourceStatus'),
    col(SNAPSHOT_PLACEHOLDER, SNAPSHOT_TARGET),
    col('Lokasi Server', 'serverLocation', 'text', 'serverLocation'),
  ],
};

/**
 * Columns the app works out itself, so the importer leaves them unmapped (their cells are
 * still kept as original values):
 *   hostname       the Name up to its first dot
 *   qEoes          Q EOES, the quarter of EOS OS Date ("27-Q1"), a workbook formula (decided 2026-11-25)
 *   qPenyelesaian  Q Penyelesaian, the quarter of Timeline, a workbook formula (decided 2026-11-25)
 */
export const COMPUTED_SHEET_FIELDS = ['hostname', 'qEoes', 'qPenyelesaian'];

/**
 * Expands the snapshot placeholder into one column per dated snapshot header found in
 * the data (oldest first). Without snapshot data the placeholder is dropped, unless
 * `keepPlaceholder` is set (import templates).
 */
export function resolveLayout(category, snapshotHeaders, keepPlaceholder = false) {
  const out = [];
  for (const c of SHEET_LAYOUT[category]) {
    if (c.field !== SNAPSHOT_TARGET) {
      out.push({ ...c, id: c.field });
      continue;
    }
    if (snapshotHeaders.length) for (const h of snapshotHeaders) out.push({ ...c, header: h, id: `snapshot:${h}` });
    else if (keepPlaceholder) out.push({ ...c, id: `snapshot:${c.header}` });
  }
  return out;
}
