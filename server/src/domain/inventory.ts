import { normalizeIpv4 } from '../lib/ip';
import { clean, normKey } from '../lib/text';

/**
 * Inventory: one row per host, with the columns of the inventory sheet
 * (reference-data/inventori, columns A–V). Header text is kept as in the sheet, except that
 * the sheet's "Hostname" (a full name such as srv01.corp.example.local) is shown as
 * "Fullname", followed by the short "Hostname" the app derives from it (INVENTORY_SHEET).
 *
 * Views (decided with the project owner, 2026-11-21):
 *   all       every row, all sheet columns (+ EOS DB, EOS Hardware, nearest EOS)
 *   server    every host (each row runs an OS) – EOS OS: the OS sheet's EOS OS Date, else the row's own
 *   db        Function = Database, or Database Type filled – EOS from the EOS DB records
 *   hardware  Is Virtual = Physic – EOS from the EOS Hardware records
 * EOS OS / DB / Hardware dates are looked up from the EOS records with the same IP address and
 * the same Application, both filled (decided 2026-12-01; modules/inventory/query.ts).
 */

export type InventoryFieldType = 'text' | 'ip' | 'date' | 'int' | 'number';

export interface InventoryColumn {
  key: string;
  header: string;
  type: InventoryFieldType;
  maxLength?: number;
  aliases?: string[];
}

// Headers tidied 2026-11-30 (IP_Address -> IP Address, OSVendor -> OS Vendor, IsVirtual -> Is Virtual,
// Lokasi_Server_ -> Lokasi Server, Lokasi_VM_ -> Lokasi VM); the sheet's own headers still import.
export const INVENTORY_COLUMNS: InventoryColumn[] = [
  // Stored as `hostname`; the inventory sheet calls this column "Hostname" (still accepted).
  { key: 'hostname', header: 'Fullname', type: 'text', maxLength: 255, aliases: ['Full Name', 'Hostname', 'Host Name', 'Host', 'Server Name', 'Name'] },
  { key: 'ipAddress', header: 'IP Address', type: 'ip', maxLength: 100, aliases: ['IP_Address', 'IP'] },
  { key: 'klasifikasi', header: 'Klasifikasi', type: 'text', maxLength: 100, aliases: ['Classification'] },
  { key: 'systemEnvironment', header: 'System Environment', type: 'text', maxLength: 100, aliases: ['SystemEnvironment', 'Environment'] },
  { key: 'application', header: 'Application', type: 'text', maxLength: 200, aliases: ['Aplikasi'] },
  { key: 'serverFunction', header: 'Function', type: 'text', maxLength: 100, aliases: ['Fungsi', 'Server Function'] },
  { key: 'criticality', header: 'Criticality', type: 'text', maxLength: 50, aliases: ['Critical', 'Kritikalitas'] },
  { key: 'groupName', header: 'Group', type: 'text', maxLength: 100, aliases: ['Support Group'] },
  { key: 'pic', header: 'PIC', type: 'text', maxLength: 150 },
  // OS and its version in two columns (decided 2026-11-25); the sheet's Operating System is still
  // accepted on import and split automatically (INVENTORY_OS_COMBINED).
  { key: 'osName', header: 'OS', type: 'text', maxLength: 100, aliases: ['OS Name', 'OS_Name', 'OSName'] },
  { key: 'osVersion', header: 'OS Version', type: 'text', maxLength: 100, aliases: ['OS_Version', 'OSVersion'] },
  // The sheet's EOS_EOES_OS, renamed 2026-11-30 (the old header still imports).
  { key: 'eosOsDate', header: 'EOS OS Date', type: 'date', aliases: ['EOS_EOES_OS', 'EOS EOES OS', 'EOS_OS_Date', 'EOS_OS', 'EOS OS'] },
  { key: 'core', header: 'Core', type: 'int', aliases: ['Cores', 'CPU', 'vCPU'] },
  { key: 'ramGb', header: 'RAM (GB)', type: 'number', aliases: ['RAM', 'RAM GB', 'RAM(GB)'] },
  { key: 'totalDisk', header: 'Total Disk', type: 'number', aliases: ['Disk', 'Total Disk (GB)'] },
  { key: 'hardwareModel', header: 'Model', type: 'text', maxLength: 150, aliases: ['Hardware Model'] },
  { key: 'vendorHardware', header: 'Vendor Hardware', type: 'text', maxLength: 150, aliases: ['Hardware Vendor', 'Vendor'] },
  { key: 'osVendor', header: 'OS Vendor', type: 'text', maxLength: 100, aliases: ['OSVendor'] },
  { key: 'isVirtual', header: 'Is Virtual', type: 'text', maxLength: 20, aliases: ['IsVirtual', 'Virtual/Physic'] },
  { key: 'lokasiServer', header: 'Lokasi Server', type: 'text', maxLength: 100, aliases: ['Lokasi_Server_', 'Lokasi_Server'] },
  { key: 'lokasiVm', header: 'Lokasi VM', type: 'text', maxLength: 100, aliases: ['Lokasi_VM_', 'Lokasi_VM'] },
  { key: 'databaseType', header: 'Database Type', type: 'text', maxLength: 150, aliases: ['DB Type', 'DatabaseType'] },
  { key: 'databaseVersion', header: 'Version', type: 'text', maxLength: 100, aliases: ['Database Version', 'DB Version'] },
];

/**
 * The inventory sheet's combined Operating System column ("Red Hat Enterprise Linux 7.9"): read on
 * import only and split into OS + OS Version; ignored when the file also has OS / OS Version.
 * Stored as OS + space + version for search.
 */
export const INVENTORY_OS_COMBINED: InventoryColumn = { key: 'operatingSystem', header: 'Operating System', type: 'text', maxLength: 150, aliases: ['OperatingSystem', 'OS_Normalized', 'OS Normalized'] };

export const INVENTORY_COLUMN = new Map([...INVENTORY_COLUMNS, INVENTORY_OS_COMBINED].map((c) => [c.key, c]));

/** The short host name shown next to Fullname; derived, never stored or imported. */
export const SHORT_HOSTNAME = { key: 'shortHostname', header: 'Hostname' } as const;

/** Columns of the inventory sheet as the app shows, exports and templates them. */
export const INVENTORY_SHEET: { key: string; header: string; derived?: boolean }[] = [
  ...INVENTORY_COLUMNS.slice(0, 1),
  { ...SHORT_HOSTNAME, derived: true },
  ...INVENTORY_COLUMNS.slice(1),
].map((c) => ({ key: c.key, header: c.header, ...('derived' in c ? { derived: true } : {}) }));

export type InventoryView = 'all' | 'server' | 'db' | 'hardware';
export const INVENTORY_VIEWS: InventoryView[] = ['all', 'server', 'db', 'hardware'];

/** Columns the app adds: EOS dates looked up from the EOS records. */
export const APP_COLUMNS = {
  eosOs: 'EOS OS',
  eosDb: 'EOS DB',
  eosHw: 'EOS Hardware',
  eosNearest: 'Nearest EOS',
} as const;

export interface ViewColumn {
  id: string;
  header: string;
  type: InventoryFieldType | 'eos';
  sortKey: string;
  /** Computed by the app, not a sheet column. */
  app?: boolean;
}

const sheetCol = (key: string): ViewColumn => {
  if (key === SHORT_HOSTNAME.key) return { id: key, header: SHORT_HOSTNAME.header, type: 'text', sortKey: 'hostname' };
  const c = INVENTORY_COLUMN.get(key)!;
  return { id: key, header: c.header, type: key === 'eosOsDate' ? 'eos' : c.type, sortKey: key };
};
const appCol = (id: keyof typeof APP_COLUMNS): ViewColumn => ({ id, header: APP_COLUMNS[id], type: 'eos', sortKey: id, app: true });

/**
 * Every view shows the sheet columns as in the inventory sheet (decided with the
 * project owner, 2026-11-22); only the rows differ. The EOS dates the app looks up follow at
 * the far right, marked "app".
 */
const SHEET_COLUMNS = INVENTORY_SHEET.map((c) => sheetCol(c.key));
export const VIEW_LAYOUT: Record<InventoryView, ViewColumn[]> = {
  all: [...SHEET_COLUMNS, appCol('eosOs'), appCol('eosDb'), appCol('eosHw'), appCol('eosNearest')],
  server: [...SHEET_COLUMNS, appCol('eosOs')],
  db: [...SHEET_COLUMNS, appCol('eosDb')],
  hardware: [...SHEET_COLUMNS, appCol('eosHw')],
};

/** The EOS date each view is about (default sort and EOS status filter); All uses the nearest of OS, DB and Hardware. */
export const VIEW_EOS: Record<InventoryView, 'eosOs' | 'eosDb' | 'eosHw' | 'eosNearest'> = { all: 'eosNearest', server: 'eosOs', db: 'eosDb', hardware: 'eosHw' };

export const isPhysical = (v: string | null | undefined) => !!v && /^(physic|physical|fisik)$/i.test(v.trim());
export const isDatabaseHost = (fn: string | null | undefined, dbType: string | null | undefined) => (!!fn && /^database$/i.test(fn.trim())) || !!clean(dbType);

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

const PLACEHOLDER_EMPTY = /^\(?\s*kosong\b/i; // "(kosong karena bukan DB)" means empty

/**
 * Number cells: Excel numbers pass through; text accepts "3000", "3.000", "1,5", "1.024,5"
 * (Indonesian) and "1,024.5". Returns undefined when the text is not a number.
 */
export function parseNumberCell(value: unknown): number | null | undefined {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  let s = String(value).replace(/\s|GB|TB/gi, '').trim();
  if (s === '' || s === '-') return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

export function isPlaceholderEmpty(value: string | null | undefined): boolean {
  return !!value && PLACEHOLDER_EMPTY.test(value.trim());
}

/**
 * Header -> column key for an inventory sheet; unknown headers map to null. When two headers
 * match the same column, the canonical header wins (so the app's "Fullname" beats the derived
 * "Hostname" column next to it), otherwise the first one. A column that lost to another
 * header for the same field is flagged `duplicate`.
 */
export function mapInventoryHeaders(headers: { columnIndex: number; header: string }[]): { columnIndex: number; header: string; key: string | null; duplicate?: boolean }[] {
  const index = new Map<string, string>();
  for (const c of [...INVENTORY_COLUMNS, INVENTORY_OS_COMBINED]) for (const n of [c.header, ...(c.aliases ?? [])]) if (!index.has(normKey(n))) index.set(normKey(n), c.key);
  const candidates = headers.map(({ columnIndex, header }) => ({ columnIndex, header, key: header.trim() ? (index.get(normKey(header)) ?? null) : null }));
  // A file with OS / OS Version uses them; its combined Operating System is then ignored like a repeated column.
  if (candidates.some((c) => c.key === 'osName' || c.key === 'osVersion')) {
    for (const c of candidates) if (c.key === INVENTORY_OS_COMBINED.key) Object.assign(c, { key: null, duplicate: true });
  }
  const winner = new Map<string, number>();
  for (const c of candidates) {
    if (!c.key) continue;
    const current = winner.get(c.key);
    const canonical = normKey(c.header) === normKey(INVENTORY_COLUMN.get(c.key)!.header);
    if (current === undefined || (canonical && normKey(candidates.find((x) => x.columnIndex === current)!.header) !== normKey(INVENTORY_COLUMN.get(c.key)!.header))) winner.set(c.key, c.columnIndex);
  }
  return candidates.map((c) => (c.key && winner.get(c.key) !== c.columnIndex ? { columnIndex: c.columnIndex, header: c.header, key: null, duplicate: true } : c));
}

/** Duplicate detection: IP + hostname + database type (a host may run several databases). */
export function inventoryKey(v: { ipAddress?: string | null; ipAddressNormalized?: string | null; hostname?: string | null; databaseType?: string | null }): string | null {
  const ip = (v.ipAddressNormalized ?? normalizeIpv4(v.ipAddress).normalized ?? v.ipAddress ?? '').trim().toLowerCase();
  const host = (v.hostname ?? '').trim().toLowerCase();
  if (!ip && !host) return null;
  return `ip:${ip}|h:${host}|db:${(v.databaseType ?? '').trim().toLowerCase()}`;
}
