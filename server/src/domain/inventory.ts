import { normalizeIpv4 } from '../lib/ip';
import { clean, normKey } from '../lib/text';

/**
 * Inventory: one row per host, with the columns of the inventory sheet
 * (reference-data/inventori, columns A–V). Header text is kept exactly as in the sheet.
 *
 * Views (decided with the project owner, 2026-11-21):
 *   all       every row, all 22 columns (+ EOS DB, EOS Hardware, nearest EOS)
 *   server    every host (each row runs an OS) – EOS from EOS_EOES_OS
 *   db        Function = Database, or Database Type filled – EOS from the EOS DB records
 *   hardware  IsVirtual = Physic – EOS from the EOS Hardware records
 * EOS DB / EOS Hardware dates are looked up from the EOS records by IP address, plus host
 * name when both sides have one (modules/inventory/query.ts).
 */

export type InventoryFieldType = 'text' | 'ip' | 'date' | 'int' | 'number';

export interface InventoryColumn {
  key: string;
  header: string;
  type: InventoryFieldType;
  maxLength?: number;
  aliases?: string[];
}

export const INVENTORY_COLUMNS: InventoryColumn[] = [
  { key: 'ipAddress', header: 'IP_Address', type: 'ip', maxLength: 100, aliases: ['IP Address', 'IP'] },
  { key: 'hostname', header: 'Hostname', type: 'text', maxLength: 255, aliases: ['Host Name', 'Host', 'Server Name', 'Name'] },
  { key: 'klasifikasi', header: 'Klasifikasi', type: 'text', maxLength: 100, aliases: ['Classification'] },
  { key: 'systemEnvironment', header: 'System Environment', type: 'text', maxLength: 100, aliases: ['SystemEnvironment', 'Environment'] },
  { key: 'application', header: 'Application', type: 'text', maxLength: 200, aliases: ['Aplikasi'] },
  { key: 'serverFunction', header: 'Function', type: 'text', maxLength: 100, aliases: ['Fungsi', 'Server Function'] },
  { key: 'criticality', header: 'Criticality', type: 'text', maxLength: 50, aliases: ['Critical', 'Kritikalitas'] },
  { key: 'groupName', header: 'Group', type: 'text', maxLength: 100, aliases: ['Support Group'] },
  { key: 'pic', header: 'PIC', type: 'text', maxLength: 150 },
  { key: 'operatingSystem', header: 'OperatingSystem', type: 'text', maxLength: 150, aliases: ['Operating System', 'OS', 'OS_Normalized'] },
  { key: 'eosOsDate', header: 'EOS_EOES_OS', type: 'date', aliases: ['EOS EOES OS', 'EOS_OS', 'EOS OS'] },
  { key: 'core', header: 'Core', type: 'int', aliases: ['Cores', 'CPU', 'vCPU'] },
  { key: 'ramGb', header: 'RAM (GB)', type: 'number', aliases: ['RAM', 'RAM GB', 'RAM(GB)'] },
  { key: 'totalDisk', header: 'Total Disk', type: 'number', aliases: ['Disk', 'Total Disk (GB)'] },
  { key: 'hardwareModel', header: 'Model', type: 'text', maxLength: 150, aliases: ['Hardware Model'] },
  { key: 'vendorHardware', header: 'Vendor Hardware', type: 'text', maxLength: 150, aliases: ['Hardware Vendor', 'Vendor'] },
  { key: 'osVendor', header: 'OSVendor', type: 'text', maxLength: 100, aliases: ['OS Vendor'] },
  { key: 'isVirtual', header: 'IsVirtual', type: 'text', maxLength: 20, aliases: ['Is Virtual', 'Virtual/Physic'] },
  { key: 'lokasiServer', header: 'Lokasi_Server_', type: 'text', maxLength: 100, aliases: ['Lokasi_Server', 'Lokasi Server'] },
  { key: 'lokasiVm', header: 'Lokasi_VM_', type: 'text', maxLength: 100, aliases: ['Lokasi_VM', 'Lokasi VM'] },
  { key: 'databaseType', header: 'Database Type', type: 'text', maxLength: 150, aliases: ['DB Type', 'DatabaseType'] },
  { key: 'databaseVersion', header: 'Version', type: 'text', maxLength: 100, aliases: ['Database Version', 'DB Version'] },
];

export const INVENTORY_COLUMN = new Map(INVENTORY_COLUMNS.map((c) => [c.key, c]));

export type InventoryView = 'all' | 'server' | 'db' | 'hardware';
export const INVENTORY_VIEWS: InventoryView[] = ['all', 'server', 'db', 'hardware'];

/** Columns the app adds: EOS dates looked up from the EOS records. */
export const APP_COLUMNS = {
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
  const c = INVENTORY_COLUMN.get(key)!;
  return { id: key, header: c.header, type: key === 'eosOsDate' ? 'eos' : c.type, sortKey: key };
};
const appCol = (id: keyof typeof APP_COLUMNS): ViewColumn => ({ id, header: APP_COLUMNS[id], type: 'eos', sortKey: id, app: true });

export const VIEW_LAYOUT: Record<InventoryView, ViewColumn[]> = {
  all: [...INVENTORY_COLUMNS.map((c) => sheetCol(c.key)), appCol('eosDb'), appCol('eosHw'), appCol('eosNearest')],
  server: ['ipAddress', 'hostname', 'application', 'serverFunction', 'systemEnvironment', 'criticality', 'groupName', 'pic', 'operatingSystem', 'osVendor', 'eosOsDate', 'isVirtual', 'lokasiServer', 'lokasiVm', 'core', 'ramGb', 'totalDisk'].map(sheetCol),
  db: [
    ...['ipAddress', 'hostname', 'application', 'databaseType', 'databaseVersion'].map(sheetCol),
    appCol('eosDb'),
    ...['operatingSystem', 'eosOsDate', 'systemEnvironment', 'criticality', 'groupName', 'pic', 'lokasiServer'].map(sheetCol),
  ],
  hardware: [
    ...['ipAddress', 'hostname', 'application', 'vendorHardware', 'hardwareModel'].map(sheetCol),
    appCol('eosHw'),
    ...['core', 'ramGb', 'totalDisk', 'operatingSystem', 'eosOsDate', 'lokasiServer', 'criticality', 'groupName', 'pic'].map(sheetCol),
  ],
};

/** The EOS date each view is about (default sort and EOS status filter); All uses the nearest of OS, DB and Hardware. */
export const VIEW_EOS: Record<InventoryView, 'eosOsDate' | 'eosDb' | 'eosHw' | 'eosNearest'> = { all: 'eosNearest', server: 'eosOsDate', db: 'eosDb', hardware: 'eosHw' };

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

/** Header -> column key for an inventory sheet; unknown headers map to null. */
export function mapInventoryHeaders(headers: { columnIndex: number; header: string }[]): { columnIndex: number; header: string; key: string | null }[] {
  const index = new Map<string, string>();
  for (const c of INVENTORY_COLUMNS) for (const n of [c.header, ...(c.aliases ?? [])]) if (!index.has(normKey(n))) index.set(normKey(n), c.key);
  const taken = new Set<string>();
  return headers.map(({ columnIndex, header }) => {
    const key = header.trim() ? (index.get(normKey(header)) ?? null) : null;
    if (!key || taken.has(key)) return { columnIndex, header, key: null };
    taken.add(key);
    return { columnIndex, header, key };
  });
}

/** Duplicate detection: IP + hostname + database type (a host may run several databases). */
export function inventoryKey(v: { ipAddress?: string | null; ipAddressNormalized?: string | null; hostname?: string | null; databaseType?: string | null }): string | null {
  const ip = (v.ipAddressNormalized ?? normalizeIpv4(v.ipAddress).normalized ?? v.ipAddress ?? '').trim().toLowerCase();
  const host = (v.hostname ?? '').trim().toLowerCase();
  if (!ip && !host) return null;
  return `ip:${ip}|h:${host}|db:${(v.databaseType ?? '').trim().toLowerCase()}`;
}
