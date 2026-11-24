import type { EosCategory } from '@prisma/client';
import { FIELD_BY_KEY, SNAPSHOT_TARGET } from './fields';

/**
 * Column layout of the EOS workbook sheets (OS-Isi Disini, DB-Isi Disini, HW-Isi Disini):
 * the visible columns, in the workbook's order and with its header text, as in the
 * screenshots in reference-data/. Hidden workbook columns are intentionally left out.
 *
 * One source for the monitoring tables, the filtered exports and the import templates,
 * so a sheet exported from the app can be imported again unchanged.
 */

/** How a value is shown, mirroring the workbook's own formatting. */
export type SheetFormat =
  | 'text'
  | 'longtext'
  | 'date' //       12 Jan 2027
  | 'date-short' // 23-Nov-26
  | 'datetime'; //  2026-12-18 14:00:00.000

export interface SheetColumn {
  header: string;
  /**
   * Field catalog key, a derived display value ('ipDisplay': normalised IP, else original;
   * 'hostname': the Name up to its first dot) or 'snapshot'.
   */
  field: string;
  format: SheetFormat;
  /** Sort key accepted by GET /records (modules/records/query.ts SORTS). */
  sortKey?: string;
}

const col = (header: string, field: string, format: SheetFormat = 'text', sortKey?: string): SheetColumn => ({ header, field, format, sortKey });
const fromCatalog = (key: string, format: SheetFormat = 'text', sortKey?: string) => col(FIELD_BY_KEY.get(key)!.source, key, format, sortKey);

const TINDAK_LANJUT = 'Tindak Lanjut (Upgrade, Terminate atau Manage)';
const NEAR = 'EOES/Nearly?';
const KATEGORI = 'Kategori Nota tahun';
const SNAPSHOT_PLACEHOLDER = 'Backup Summary Status per DDMMYY';

/** The six Ya/Tidak decision columns between Timeline and Remark (OS sheet). */
const DECISION_FLAGS = ['esuExceptionFlag', 'terminateFlag', 'waitingProjectFlag', 'upgradeFlag', 'manageFlag', 'noClarityFlag'].map((k) => fromCatalog(k));

export const SHEET_LAYOUT: Record<EosCategory, SheetColumn[]> = {
  // OS-Isi Disini, columns A–AO
  OS: [
    // The workbook's "Name" (an FQDN), its short host name, and one IP column.
    col('Fullname', 'assetName', 'text', 'assetName'),
    col('Hostname', 'hostname', 'text', 'assetName'),
    col('IP_Address', 'ipDisplay', 'text', 'ipAddress'),
    col('SystemEnvironment', 'systemEnvironment', 'text', 'systemEnvironment'),
    col('Application', 'application', 'text', 'application'),
    col('Critical', 'criticality', 'text', 'criticality'),
    col('Support Group', 'supportGroup', 'text', 'supportGroup'),
    col('PIC', 'pic', 'text', 'pic'),
    col('OS_Normalized', 'osNormalized', 'text', 'osNormalized'),
    col('EOS_EOES', 'eosDate', 'date', 'eosDate'),
    col('EOS_EOS', 'eosEos'),
    col('Q Penyelesaian', 'qPenyelesaian'),
    col('Tahun EOS', 'tahunEos', 'text', 'tahunEos'),
    col(KATEGORI, 'kategoriNotaTahun', 'text', 'kategoriNotaTahun'),
    col(NEAR, 'eosNearStatus', 'text', 'eosNearStatus'),
    col('SerialNumber', 'serialNumber', 'text', 'serialNumber'),
    col('Environment', 'environment', 'text', 'environment'),
    col('Hardware Vendor', 'hardwareVendor', 'text', 'hardwareVendor'),
    col('Model', 'hardwareModel', 'text', 'hardwareModel'),
    col('Lokasi Server', 'serverLocation', 'text', 'serverLocation'),
    col('Jenis Jaringan', 'networkType', 'text', 'networkType'),
    col('EOS_Action', 'eosAction', 'text', 'eosAction'),
    col('EOSActionTargetDate', 'eosActionTargetDate', 'datetime'),
    col('EOS_Remarks', 'eosRemarks', 'longtext'),
    col(TINDAK_LANJUT, 'tindakLanjut', 'text', 'mitigationType'),
    col('Timeline', 'timeline', 'date-short', 'targetDate'),
    ...DECISION_FLAGS,
    col('Remark', 'remark', 'longtext'),
    col('Escalation Trigger', 'escalationTrigger', 'text', 'escalationTrigger'),
    col('Waktu Pelaporan Tindak Lanjut', 'waktuPelaporanTindakLanjut'),
    col("OS Januari '26", 'osJanuari26'),
    col('Cek OS M vs Jan26', 'cekOsMVsJan26'),
    col('Summary Status', 'summaryStatus', 'text', 'sourceStatus'),
    col(SNAPSHOT_PLACEHOLDER, SNAPSHOT_TARGET),
    col('LKTI OJK', 'lktiOjk'),
    col('XX', 'xx'),
  ],
  // DB-Isi Disini, visible columns D–AI
  DB: [
    col('IP_Address', 'ipDisplay', 'text', 'ipAddress'),
    col('Application', 'application', 'text', 'application'),
    col('Critical', 'criticality', 'text', 'criticality'),
    col('Support Group', 'supportGroup', 'text', 'supportGroup'),
    col('PIC', 'pic', 'text', 'pic'),
    col('DB Name', 'dbName', 'text', 'dbName'),
    col('EOES of DB', 'eosDate', 'date', 'eosDate'),
    col(TINDAK_LANJUT, 'tindakLanjut', 'text', 'mitigationType'),
    col('Timeline', 'timeline', 'date', 'targetDate'),
    col('Remark', 'remark', 'longtext'),
    col('Escalation Trigger', 'escalationTrigger', 'text', 'escalationTrigger'),
    col('Waktu Pelaporan Tindak Lanjut', 'waktuPelaporanTindakLanjut'),
    col('Summary Status', 'summaryStatus', 'text', 'sourceStatus'),
  ],
  // HW-Isi Disini, visible columns C–AI
  HW: [
    col('IP_Address', 'ipDisplay', 'text', 'ipAddress'),
    col('Application', 'application', 'text', 'application'),
    col('Support Group', 'supportGroup', 'text', 'supportGroup'),
    col('PIC', 'pic', 'text', 'pic'),
    col('SerialNumber', 'serialNumber', 'text', 'serialNumber'),
    col('Hardware Vendor', 'hardwareVendor', 'text', 'hardwareVendor'),
    col('Model', 'hardwareModel', 'text', 'hardwareModel'),
    // Partly hidden behind the filter button in the screenshot; confirm the exact text.
    col('EOSEOES_WIB', 'eosDate', 'date', 'eosDate'),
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

export interface ResolvedSheetColumn extends SheetColumn {
  /** Unique id used to look values up: the field key, or `snapshot:<header>`. */
  id: string;
}

/**
 * Expands the snapshot placeholder into one column per dated snapshot header found in
 * the data (oldest first). Without snapshot data the placeholder is dropped, unless
 * `keepPlaceholder` is set (import templates).
 */
export function resolveLayout(category: EosCategory, snapshotHeaders: string[], keepPlaceholder = false): ResolvedSheetColumn[] {
  const out: ResolvedSheetColumn[] = [];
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
