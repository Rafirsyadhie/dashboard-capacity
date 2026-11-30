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

export type FieldType = 'text' | 'longtext' | 'date' | 'datetime' | 'ip';
export type FieldStore = 'asset' | 'record' | 'os' | 'db' | 'action' | 'application';
export type FieldGroup = 'identification' | 'specification' | 'eos' | 'classification' | 'mitigation' | 'monitoring' | 'os' | 'db';

export interface FieldDef {
  key: string;
  label: string;
  /** Label per category when it differs (the EOS date reads "EOS OS Date" on an OS record). */
  labelByCategory?: Partial<Record<EosCategory, string>>;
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
  /** Read from import files only; not shown or edited in the app (the app shows the split fields). */
  importOnly?: boolean;
  description?: string;
}

const ALL: EosCategory[] = ['OS', 'DB', 'HW'];

export const SNAPSHOT_TARGET = 'snapshot';

export const FIELDS: FieldDef[] = [
  // Headers tidied 2026-11-30 (IP_Address -> IP Address, SystemEnvironment -> System Environment,
  // SerialNumber -> Serial Number, EOS_Action -> EOS Action, ...); the workbook's own headers stay
  // in the aliases, so its files still import unchanged.
  // --- Identification -------------------------------------------------------
  { key: 'assetName', label: 'Asset name', source: 'Name', categories: ALL, store: 'asset', column: 'assetName', type: 'text', maxLength: 255, group: 'identification',
    aliases: ['Name', 'Fullname', 'Full Name', 'Server Name', 'Hostname', 'Host Name', 'Nama Server', 'Asset Name'] },
  { key: 'ipAddress', label: 'IP address (original)', source: 'IP Address', categories: ALL, store: 'asset', column: 'ipAddress', type: 'text', maxLength: 100, group: 'identification',
    aliases: ['IP_Address', 'IP Address', 'IP'], description: 'Original value as written in the workbook, kept even when it is not a valid IPv4 address.' },
  { key: 'ipAddressNormalized', label: 'IP address (normalized)', source: 'IP Address (Normalized)', categories: ALL, store: 'asset', column: 'ipAddressNormalized', type: 'ip', maxLength: 45, group: 'identification',
    aliases: ['IP_Address (Normalized)', 'IP_Address_Normalized', 'IP Address (Normalized)', 'IP Address Normalized', 'IP Normalized'],
    description: 'Second "IP Address" column of the workbook (IP_Address in the team\'s sheet). When absent, derived from the original IP if it can be rebuilt unambiguously.' },
  { key: 'application', label: 'Application', source: 'Application', categories: ALL, store: 'application', column: 'applicationId', type: 'text', maxLength: 200, group: 'identification',
    aliases: ['Application', 'Aplikasi', 'App'] },
  { key: 'criticality', label: 'Criticality', source: 'Critical', categories: ALL, store: 'record', column: 'criticality', type: 'text', maxLength: 50, group: 'identification',
    aliases: ['Critical', 'Criticality', 'Kritikalitas'] },
  { key: 'supportGroup', label: 'Support group', source: 'Support Group', categories: ALL, store: 'record', column: 'supportGroup', type: 'text', maxLength: 100, group: 'identification',
    aliases: ['Support Group', 'SupportGroup'] },
  { key: 'pic', label: 'PIC', source: 'PIC', categories: ALL, store: 'record', column: 'pic', type: 'text', maxLength: 150, group: 'identification',
    aliases: ['PIC', 'Person In Charge'] },
  { key: 'systemEnvironment', label: 'System environment', source: 'System Environment', categories: ALL, store: 'record', column: 'systemEnvironment', type: 'text', maxLength: 100, group: 'identification',
    aliases: ['SystemEnvironment', 'System Environment'] },

  // --- Infrastructure specification ----------------------------------------
  { key: 'serialNumber', label: 'Serial number', source: 'Serial Number', categories: ALL, store: 'record', column: 'serialNumber', type: 'text', maxLength: 150, group: 'specification',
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
  // Renamed 2026-11-30 from the workbook's EOS_EOES_OS / EOES of DB / EOS_EOES_HW; the old
  // headers are still recognised on import.
  { key: 'eosDate', label: 'EOS date', labelByCategory: { OS: 'EOS OS Date', DB: 'EOS DB Date', HW: 'EOS HW Date' },
    source: 'EOS date', sourceByCategory: { OS: 'EOS OS Date', DB: 'EOS DB Date', HW: 'EOS HW Date' }, categories: ALL, store: 'record', column: 'eosDate', type: 'date', group: 'eos',
    aliasesByCategory: {
      OS: ['EOS_EOES_OS', 'EOS EOES OS', 'EOS_EOES', 'EOS EOES', 'EOS_OS_Date', 'EOS OS'],
      DB: ['EOES of DB', 'EOS of DB', 'EOS DB', 'EOS_DB', 'EOS_DB_Date'],
      HW: ['EOS_EOES_HW', 'EOS EOES HW', 'EOS Date', 'EOS_Date', 'EOSEOES_WIB', 'EOSEOES', 'EOS_HW_Date', 'EOS HW'],
    },
    description: 'Date used for EOS countdowns, year/quarter grouping and recommendations.' },
  { key: 'tahunEos', label: 'Tahun EOS', source: 'Tahun EOS', categories: ALL, store: 'record', column: 'tahunEos', type: 'text', maxLength: 50, group: 'classification',
    aliases: ['Tahun EOS', 'Tahun EOES'], description: 'Workbook label such as "3. EOES 2027", kept as written.' },
  { key: 'kategoriNotaTahun', label: 'Kategori Nota Tahun', source: 'Kategori Nota tahun', categories: ALL, store: 'record', column: 'kategoriNotaTahun', type: 'text', maxLength: 50, group: 'classification',
    aliases: ['Kategori Nota Tahun'], description: 'Category based on EOS year (e.g. "Mendekati", "EOES").' },
  { key: 'eosNearStatus', label: 'EOES/Near status', source: 'EOES/Nearly?', categories: ALL, store: 'record', column: 'eosNearStatus', type: 'text', maxLength: 50, group: 'classification',
    aliases: ['EOES/Near?', 'EOES/Near', 'EOES/Nearly?', 'EOES/Nearly', 'EOS/Near', 'EOS/Near?', 'EOS/Nearly?'] },

  // --- OS-only columns ---------------------------------------------------------
  // OS and its version are separate columns in the app (decided 2026-11-25). The workbook's
  // OS Normalized ("Red Hat Enterprise Linux 7.9") is still accepted on import and split
  // automatically (writer.ts prepareOsInput); it is kept as OS + version for search and matching.
  { key: 'osName', label: 'OS', source: 'OS', categories: ['OS'], store: 'os', column: 'osName', type: 'text', maxLength: 100, group: 'os',
    aliases: ['OS', 'OS Name', 'OS_Name', 'OSName'],
    description: 'Operating system without its version, e.g. "Red Hat Enterprise Linux". Split automatically when a file has only OS Normalized.' },
  { key: 'osVersion', label: 'OS Version', source: 'OS Version', categories: ['OS'], store: 'os', column: 'osVersion', type: 'text', maxLength: 100, group: 'os',
    aliases: ['OS Version', 'OS_Version', 'OSVersion'],
    description: 'Version of the operating system, e.g. "7.9" or "2012 R2".' },
  { key: 'osNormalized', label: 'OS Normalized (OS + version)', source: 'OS Normalized', categories: ['OS'], store: 'os', column: 'osNormalized', type: 'text', maxLength: 150, group: 'os',
    aliases: ['OS_Normalized', 'OS Normalized', 'Operating System'], importOnly: true,
    description: 'The workbook\'s combined column, e.g. "Red Hat Enterprise Linux 7.9": split into OS and OS Version on import. Ignored when the file also has OS and OS Version.' },
  // Q EOES and Q Penyelesaian are workbook formulas (decided 2026-11-25): the quarter of
  // EOS OS Date and of Timeline. The app computes them (sheet-layout.ts) and does not import them.
  { key: 'eosAction', label: 'EOS Action', source: 'EOS Action', categories: ['OS'], store: 'os', column: 'eosAction', type: 'text', maxLength: 100, group: 'os',
    aliases: ['EOS_Action', 'EOS Action'] },
  { key: 'eosActionTargetDate', label: 'EOS Action Target Date', source: 'EOS Action Target Date', categories: ['OS'], store: 'os', column: 'eosActionTargetDate', type: 'datetime', group: 'os',
    aliases: ['EOSActionTargetDate', 'EOS Action Target Date'] },
  { key: 'eosRemarks', label: 'EOS Remarks', source: 'EOS Remarks', categories: ['OS'], store: 'os', column: 'eosRemarks', type: 'longtext', group: 'os',
    aliases: ['EOS_Remarks', 'EOS Remarks'] },

  // --- DB-only columns -----------------------------------------------------------
  { key: 'dbName', label: 'DB name', source: 'DB Name', categories: ['DB'], store: 'db', column: 'dbName', type: 'text', maxLength: 200, group: 'db',
    aliases: ['DB Name', 'Database Name', 'DB_Name', 'DBName'], description: 'Database product and version as written, e.g. "Oracle 11g Release 2".' },

  // --- Mitigation / follow-up ------------------------------------------------------
  { key: 'tindakLanjut', label: 'Tindak Lanjut', source: 'Tindak Lanjut (Upgrade, Terminate atau Manage)', categories: ALL, store: 'action', column: 'tindakLanjutRaw', type: 'text', maxLength: 100, group: 'mitigation',
    aliases: ['Tindak Lanjut (Upgrade, Terminate, atau Manage)', 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Tindak Lanjut'], prefixAliases: ['tindak lanjut('] },
  { key: 'timeline', label: 'Timeline', source: 'Timeline', categories: ALL, store: 'action', column: 'targetDate', type: 'date', group: 'mitigation',
    aliases: ['Timeline'] },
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

export function labelFor(field: FieldDef, category: EosCategory): string {
  return field.labelByCategory?.[category] ?? field.label;
}

/**
 * Workbook columns that are only notes for the people filling in the sheet, not data:
 * the import skips them entirely (no field, no preserved source value).
 */
const WORKBOOK_NOTE_HEADERS = new Set(["OS Januari '26", 'OS Januari 26', 'OS Jan 26', 'Cek OS M vs Jan26', 'Cek OS M vs Jan 26', 'LKTI OJK', 'XX'].map(normKey));
/** The six Ya/Tidak decision columns, matched by their opening question. */
const WORKBOOK_NOTE_PREFIXES = ['ada esu/eksepsi?', 'terminate?', 'menunggu proyek?', 'upgrade?', 'manage?', 'tidak ada kejelasan?'];

export function isWorkbookNoteHeader(header: string): boolean {
  const key = normKey(header);
  return WORKBOOK_NOTE_HEADERS.has(key) || WORKBOOK_NOTE_PREFIXES.some((p) => key.startsWith(p));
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

    if (isWorkbookNoteHeader(header)) return { columnIndex, header, occurrence, targetField: null, matchedBy: null };

    const fromSaved = savedByKey.get(`${key}#${occurrence}`);
    // A saved choice for a field that no longer exists is ignored.
    if (fromSaved !== undefined && (fromSaved === '' || fromSaved === SNAPSHOT_TARGET || fields.some((f) => f.key === fromSaved))) {
      const r = fromSaved === '' ? { columnIndex, header, occurrence, targetField: null, matchedBy: 'saved' as const } : pick(fromSaved, 'saved');
      if (r) return r;
    }
    if (isSnapshotHeader(header)) return { columnIndex, header, occurrence, targetField: SNAPSHOT_TARGET, matchedBy: 'snapshot' };

    const aliasField = aliasIndex.get(key);
    // The workbook repeats "IP Address": the second occurrence is the normalised IP.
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
