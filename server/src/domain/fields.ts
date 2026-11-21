import type { EosCategory } from '@prisma/client';
import { normKey } from '../lib/text';

/**
 * Field catalog: the single source of truth that links original workbook headers to
 * typed database columns. It drives import auto-mapping, record display and the
 * data dictionary (docs/DATA_MODEL.md).
 *
 * Header names come from the EOS workbook screenshots and the project brief. When a
 * real file uses a different header, the import wizard lets the user map it and the
 * choice is saved to source_column_mappings.
 */

export type FieldType = 'text' | 'longtext' | 'date' | 'datetime' | 'ip' | 'flag';
export type FieldStore = 'asset' | 'record' | 'os' | 'db' | 'action' | 'application';
export type FieldGroup = 'identification' | 'specification' | 'eos' | 'classification' | 'mitigation' | 'monitoring' | 'os' | 'db';

export interface FieldDef {
  key: string;
  label: string;
  /** Canonical workbook header (per category when it differs). */
  source: string;
  sourceByCategory?: Partial<Record<EosCategory, string>>;
  categories: EosCategory[];
  store: FieldStore;
  column: string;
  type: FieldType;
  maxLength?: number;
  group: FieldGroup;
  aliases?: string[];
  aliasesByCategory?: Partial<Record<EosCategory, string[]>>;
  /** Long question headers are matched by their opening words. */
  prefixAliases?: string[];
  description?: string;
}

const ALL: EosCategory[] = ['OS', 'DB', 'HW'];

export const SNAPSHOT_TARGET = 'snapshot';

export const FIELDS: FieldDef[] = [
  // --- Identification -------------------------------------------------------
  { key: 'assetName', label: 'Asset name', source: 'Name', categories: ALL, store: 'asset', column: 'assetName', type: 'text', maxLength: 255, group: 'identification',
    aliases: ['Name', 'Server Name', 'Hostname', 'Host Name', 'Nama Server', 'Asset Name'] },
  { key: 'ipAddress', label: 'IP address (original)', source: 'IP_Address', categories: ALL, store: 'asset', column: 'ipAddress', type: 'text', maxLength: 100, group: 'identification',
    aliases: ['IP_Address', 'IP Address', 'IP'], description: 'Original value as written in the workbook, kept even when it is not a valid IPv4 address.' },
  { key: 'ipAddressNormalized', label: 'IP address (normalized)', source: 'IP_Address (Normalized)', categories: ALL, store: 'asset', column: 'ipAddressNormalized', type: 'ip', maxLength: 45, group: 'identification',
    aliases: ['IP_Address (Normalized)', 'IP_Address_Normalized', 'IP Address (Normalized)', 'IP Address Normalized', 'IP Normalized'],
    description: 'Second "IP_Address" column of the workbook. When absent, derived from the original IP if it can be rebuilt unambiguously.' },
  { key: 'application', label: 'Application', source: 'Application', categories: ALL, store: 'application', column: 'applicationId', type: 'text', maxLength: 200, group: 'identification',
    aliases: ['Application', 'Aplikasi', 'App'] },
  { key: 'criticality', label: 'Criticality', source: 'Critical', categories: ALL, store: 'record', column: 'criticality', type: 'text', maxLength: 50, group: 'identification',
    aliases: ['Critical', 'Criticality', 'Kritikalitas'] },
  { key: 'supportGroup', label: 'Support group', source: 'Support Group', categories: ALL, store: 'record', column: 'supportGroup', type: 'text', maxLength: 100, group: 'identification',
    aliases: ['Support Group', 'SupportGroup'] },
  { key: 'pic', label: 'PIC', source: 'PIC', categories: ALL, store: 'record', column: 'pic', type: 'text', maxLength: 150, group: 'identification',
    aliases: ['PIC', 'Person In Charge'] },
  { key: 'systemEnvironment', label: 'System environment', source: 'SystemEnvironment', categories: ALL, store: 'record', column: 'systemEnvironment', type: 'text', maxLength: 100, group: 'identification',
    aliases: ['SystemEnvironment', 'System Environment'] },

  // --- Infrastructure specification ----------------------------------------
  { key: 'serialNumber', label: 'Serial number', source: 'SerialNumber', categories: ALL, store: 'record', column: 'serialNumber', type: 'text', maxLength: 150, group: 'specification',
    aliases: ['SerialNumber', 'Serial Number', 'Serial No', 'Serial'] },
  { key: 'environment', label: 'Environment', source: 'Environment', categories: ALL, store: 'record', column: 'environment', type: 'text', maxLength: 50, group: 'specification',
    aliases: ['Environment'] },
  { key: 'hardwareVendor', label: 'Hardware vendor', source: 'Hardware Vendor', categories: ALL, store: 'record', column: 'hardwareVendor', type: 'text', maxLength: 100, group: 'specification',
    aliases: ['Hardware Vendor', 'HW Vendor', 'Vendor'] },
  { key: 'hardwareModel', label: 'Hardware model', source: 'Model', categories: ALL, store: 'record', column: 'hardwareModel', type: 'text', maxLength: 150, group: 'specification',
    aliases: ['Model', 'Hardware Model'] },
  { key: 'serverLocation', label: 'Server location', source: 'Lokasi Server', categories: ALL, store: 'record', column: 'serverLocation', type: 'text', maxLength: 100, group: 'specification',
    aliases: ['Lokasi Server', 'Server Location', 'Lokasi'] },
  { key: 'networkType', label: 'Network type', source: 'Jenis Jaringan', categories: ALL, store: 'record', column: 'networkType', type: 'text', maxLength: 50, group: 'specification',
    aliases: ['Jenis Jaringan', 'Network Type'] },

  // --- EOS information -------------------------------------------------------
  { key: 'eosDate', label: 'EOS date', source: 'EOS date', sourceByCategory: { OS: 'EOS_EOES', DB: 'EOS of DB', HW: 'EOS Date' }, categories: ALL, store: 'record', column: 'eosDate', type: 'date', group: 'eos',
    aliasesByCategory: {
      OS: ['EOS_EOES', 'EOS EOES'],
      DB: ['EOS of DB', 'EOES of DB', 'EOS DB', 'EOS_DB'],
      HW: ['EOS Date', 'EOS_Date', 'EOSEOES_WIB', 'EOSEOES'],
    },
    description: 'Date used for EOS countdowns, year/quarter grouping and recommendations.' },
  { key: 'tahunEos', label: 'Tahun EOS', source: 'Tahun EOS', categories: ALL, store: 'record', column: 'tahunEos', type: 'text', maxLength: 50, group: 'classification',
    aliases: ['Tahun EOS', 'Tahun EOES'], description: 'Workbook label such as "3. EOES 2027", kept as written.' },
  { key: 'kategoriNotaTahun', label: 'Kategori Nota Tahun', source: 'Kategori Nota Tahun', categories: ALL, store: 'record', column: 'kategoriNotaTahun', type: 'text', maxLength: 50, group: 'classification',
    aliases: ['Kategori Nota Tahun'], description: 'Category based on EOS year (e.g. "Mendekati", "EOES").' },
  { key: 'eosNearStatus', label: 'EOES/Near status', source: 'EOES/Near?', sourceByCategory: { OS: 'EOES/Near?', HW: 'EOS/Near', DB: 'EOS/Near' }, categories: ALL, store: 'record', column: 'eosNearStatus', type: 'text', maxLength: 50, group: 'classification',
    aliases: ['EOES/Near?', 'EOES/Near', 'EOES/Nearly?', 'EOES/Nearly', 'EOS/Near', 'EOS/Near?', 'EOS/Nearly?'] },

  // --- OS-only columns ---------------------------------------------------------
  { key: 'osNormalized', label: 'Operating system', source: 'OS_Normalized', categories: ['OS'], store: 'os', column: 'osNormalized', type: 'text', maxLength: 150, group: 'os',
    aliases: ['OS_Normalized', 'OS Normalized', 'Operating System'] },
  { key: 'eosEos', label: 'EOS_EOS', source: 'EOS_EOS', categories: ['OS'], store: 'os', column: 'eosEos', type: 'text', maxLength: 50, group: 'os',
    aliases: ['EOS_EOS', 'Q EOS'], description: 'Observed values look like quarter labels ("27-Q1"); stored as text.' },
  { key: 'qPenyelesaian', label: 'Q Penyelesaian', source: 'Q Penyelesaian', categories: ['OS'], store: 'os', column: 'qPenyelesaian', type: 'text', maxLength: 50, group: 'os',
    aliases: ['Q Penyelesaian'], description: 'Business meaning not yet confirmed; stored exactly as written without extra logic.' },
  { key: 'eosAction', label: 'EOS_Action', source: 'EOS_Action', categories: ['OS'], store: 'os', column: 'eosAction', type: 'text', maxLength: 100, group: 'os',
    aliases: ['EOS_Action', 'EOS Action'] },
  { key: 'eosActionTargetDate', label: 'EOS action target date', source: 'EOSActionTargetDate', categories: ['OS'], store: 'os', column: 'eosActionTargetDate', type: 'datetime', group: 'os',
    aliases: ['EOSActionTargetDate', 'EOS Action Target Date'] },
  { key: 'eosRemarks', label: 'EOS_Remarks', source: 'EOS_Remarks', categories: ['OS'], store: 'os', column: 'eosRemarks', type: 'longtext', group: 'os',
    aliases: ['EOS_Remarks', 'EOS Remarks'] },
  { key: 'osJanuari26', label: "OS Januari '26", source: "OS Januari '26", categories: ['OS'], store: 'os', column: 'osJanuari26', type: 'text', maxLength: 150, group: 'os',
    aliases: ["OS Januari '26", 'OS Januari 26', 'OS Jan 26'], description: 'Operating system recorded in January 2026.' },
  { key: 'cekOsMVsJan26', label: 'Cek OS M vs Jan26', source: 'Cek OS M vs Jan26', categories: ['OS'], store: 'os', column: 'cekOsMVsJan26', type: 'text', maxLength: 50, group: 'os',
    aliases: ['Cek OS M vs Jan26', 'Cek OS M vs Jan 26'], description: 'Comparison result (e.g. "Sama"/"Beda"); the meaning of "M" is not confirmed.' },
  { key: 'lktiOjk', label: 'LKTI OJK', source: 'LKTI OJK', categories: ['OS'], store: 'os', column: 'lktiOjk', type: 'text', maxLength: 100, group: 'os',
    aliases: ['LKTI OJK'] },
  { key: 'xx', label: 'XX', source: 'XX', categories: ['OS'], store: 'os', column: 'xx', type: 'text', maxLength: 255, group: 'os',
    aliases: ['XX'], description: 'Purpose unknown; preserved as written.' },

  // --- DB-only columns -----------------------------------------------------------
  { key: 'dbName', label: 'DB name', source: 'DB Name', categories: ['DB'], store: 'db', column: 'dbName', type: 'text', maxLength: 200, group: 'db',
    aliases: ['DB Name', 'Database Name', 'DB_Name', 'DBName'], description: 'Database product and version as written, e.g. "Oracle 11g Release 2".' },

  // --- Mitigation / follow-up ------------------------------------------------------
  { key: 'tindakLanjut', label: 'Tindak Lanjut', source: 'Tindak Lanjut (Upgrade, Terminate, atau Manage)', categories: ALL, store: 'action', column: 'tindakLanjutRaw', type: 'text', maxLength: 100, group: 'mitigation',
    aliases: ['Tindak Lanjut (Upgrade, Terminate, atau Manage)', 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Tindak Lanjut'], prefixAliases: ['tindak lanjut('] },
  { key: 'timeline', label: 'Timeline (target date)', source: 'Timeline', categories: ALL, store: 'action', column: 'targetDate', type: 'date', group: 'mitigation',
    aliases: ['Timeline'] },
  { key: 'esuExceptionFlag', label: 'Ada ESU/Eksepsi?', source: 'Ada ESU/Eksepsi? Apakah sudah beli ESU atau ada dokumen izin 2 Direktur?Ya/Tidak', categories: ALL, store: 'record', column: 'esuExceptionFlag', type: 'flag', maxLength: 20, group: 'mitigation',
    prefixAliases: ['ada esu/eksepsi?'] },
  { key: 'terminateFlag', label: 'Terminate?', source: 'Terminate? Apakah akan/sudah terminate?Ya/Tidak', categories: ALL, store: 'record', column: 'terminateFlag', type: 'flag', maxLength: 20, group: 'mitigation',
    prefixAliases: ['terminate?'] },
  { key: 'waitingProjectFlag', label: 'Menunggu Proyek?', source: 'Menunggu Proyek? Apakah tertahan karena menunggu aplikasi/HW baru siap?Ya/Tidak', categories: ALL, store: 'record', column: 'waitingProjectFlag', type: 'flag', maxLength: 20, group: 'mitigation',
    prefixAliases: ['menunggu proyek?'] },
  { key: 'upgradeFlag', label: 'Upgrade?', source: 'Upgrade? Apakah akan menaikkan versi OS?Ya/Tidak', categories: ALL, store: 'record', column: 'upgradeFlag', type: 'flag', maxLength: 20, group: 'mitigation',
    prefixAliases: ['upgrade?'] },
  { key: 'manageFlag', label: 'Manage?', source: 'Manage? Menyusun Eksepsi untuk aset EoES?Ya/Tidak', categories: ALL, store: 'record', column: 'manageFlag', type: 'flag', maxLength: 20, group: 'mitigation',
    prefixAliases: ['manage?'] },
  { key: 'noClarityFlag', label: 'Tidak ada kejelasan?', source: 'Tidak ada kejelasan? Belum ada action plan sama sekali dari SME?Ya/Tidak', categories: ALL, store: 'record', column: 'noClarityFlag', type: 'flag', maxLength: 20, group: 'mitigation',
    prefixAliases: ['tidak ada kejelasan?'] },
  { key: 'remark', label: 'Remark', source: 'Remark', categories: ALL, store: 'action', column: 'remark', type: 'longtext', group: 'mitigation',
    aliases: ['Remark', 'Remarks', 'Keterangan'] },

  // --- Monitoring / escalation -------------------------------------------------------
  { key: 'escalationTrigger', label: 'Escalation trigger', source: 'Escalation Trigger', categories: ALL, store: 'action', column: 'escalationTrigger', type: 'text', maxLength: 150, group: 'monitoring',
    aliases: ['Escalation Trigger'] },
  { key: 'waktuPelaporanTindakLanjut', label: 'Waktu Pelaporan Tindak Lanjut', source: 'Waktu Pelaporan Tindak Lanjut', categories: ALL, store: 'action', column: 'waktuPelaporanTindakLanjut', type: 'text', maxLength: 150, group: 'monitoring',
    aliases: ['Waktu Pelaporan Tindak Lanjut'] },
  { key: 'summaryStatus', label: 'Summary status', source: 'Summary Status', categories: ALL, store: 'action', column: 'sourceStatus', type: 'text', maxLength: 100, group: 'monitoring',
    aliases: ['Summary Status'], description: 'Original status text; mapped to a standard status through configurable value mappings.' },
];

export const FIELD_BY_KEY = new Map(FIELDS.map((f) => [f.key, f]));

export function fieldsForCategory(category: EosCategory): FieldDef[] {
  return FIELDS.filter((f) => f.categories.includes(category));
}

export function sourceHeaderFor(field: FieldDef, category: EosCategory): string {
  return field.sourceByCategory?.[category] ?? field.source;
}

/** Matches dated snapshot headers such as "Backup Summary Status per 170626". */
export function isSnapshotHeader(header: string): boolean {
  return /\bper\s+\d{6}$/i.test(header.trim());
}

export interface SavedMapping {
  sourceHeader: string;
  occurrence: number;
  targetField: string;
}

export interface SuggestedColumn {
  columnIndex: number;
  header: string;
  occurrence: number;
  targetField: string | null;
  matchedBy: 'saved' | 'alias' | 'prefix' | 'repeat' | 'snapshot' | null;
}

/**
 * Suggest a target field for each header. Unmatched columns stay unmapped and are
 * still preserved as source values; nothing is merged or dropped automatically.
 */
export function suggestMapping(category: EosCategory, headers: { columnIndex: number; header: string }[], saved: SavedMapping[]): SuggestedColumn[] {
  const fields = fieldsForCategory(category);
  const taken = new Set<string>();
  const seen = new Map<string, number>();
  const savedByKey = new Map(saved.map((s) => [`${normKey(s.sourceHeader)}#${s.occurrence}`, s.targetField]));

  const aliasIndex = new Map<string, string>();
  for (const f of fields) {
    const names = [sourceHeaderFor(f, category), ...(f.aliases ?? []), ...(f.aliasesByCategory?.[category] ?? [])];
    for (const n of names) if (!aliasIndex.has(normKey(n))) aliasIndex.set(normKey(n), f.key);
  }

  return headers.map(({ columnIndex, header }) => {
    const key = normKey(header);
    const occurrence = (seen.get(key) ?? 0) + 1;
    seen.set(key, occurrence);
    const pick = (field: string | undefined | null, matchedBy: SuggestedColumn['matchedBy']): SuggestedColumn | null => {
      if (!field) return null;
      if (field !== SNAPSHOT_TARGET && taken.has(field)) return null;
      if (field !== SNAPSHOT_TARGET) taken.add(field);
      return { columnIndex, header, occurrence, targetField: field, matchedBy };
    };

    if (!header.trim()) return { columnIndex, header, occurrence, targetField: null, matchedBy: null };

    const fromSaved = savedByKey.get(`${key}#${occurrence}`);
    if (fromSaved !== undefined) {
      const r = fromSaved === '' ? { columnIndex, header, occurrence, targetField: null, matchedBy: 'saved' as const } : pick(fromSaved, 'saved');
      if (r) return r;
    }
    if (isSnapshotHeader(header)) return { columnIndex, header, occurrence, targetField: SNAPSHOT_TARGET, matchedBy: 'snapshot' };

    const aliasField = aliasIndex.get(key);
    // The workbook repeats "IP_Address": the second occurrence is the normalised IP.
    if (aliasField === 'ipAddress' && occurrence === 2) {
      const r = pick('ipAddressNormalized', 'repeat');
      if (r) return r;
    }
    if (occurrence === 1) {
      const r = pick(aliasField, 'alias');
      if (r) return r;
    }
    for (const f of fields) {
      if (f.prefixAliases?.some((p) => key.startsWith(p))) {
        const r = pick(f.key, 'prefix');
        if (r) return r;
      }
    }
    return { columnIndex, header, occurrence, targetField: null, matchedBy: null };
  });
}
