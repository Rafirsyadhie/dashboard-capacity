import type { FilterDef } from './filters';

export type InventoryView = 'all' | 'server' | 'db' | 'hardware';
export type EosStatus = 'REACHED' | 'WITHIN_6' | 'WITHIN_12' | 'WITHIN_24' | 'LATER' | 'NO_DATE';
export type EosColumn = 'eosOsDate' | 'eosOs' | 'eosDb' | 'eosHw' | 'eosNearest';

export interface EosLink {
  recordId: number;
  date: string | null;
  label: string | null;
}

export interface InventoryRow {
  id: number;
  ipAddress: string | null;
  ipAddressNormalized: string | null;
  /** Full server name (the Hostname column of the team sheet), shown as Fullname. */
  hostname: string | null;
  /** Fullname up to its first dot; derived by the server, never stored. */
  shortHostname: string | null;
  klasifikasi: string | null;
  systemEnvironment: string | null;
  application: string | null;
  serverFunction: string | null;
  criticality: string | null;
  groupName: string | null;
  pic: string | null;
  /** OS + space + version (kept for search); shown as osName / osVersion. */
  operatingSystem: string | null;
  osName: string | null;
  osVersion: string | null;
  eosOsDate: string | null;
  eosOsDateRaw: string | null;
  core: number | null;
  ramGb: number | null;
  totalDisk: number | null;
  hardwareModel: string | null;
  vendorHardware: string | null;
  osVendor: string | null;
  isVirtual: string | null;
  lokasiServer: string | null;
  lokasiVm: string | null;
  databaseType: string | null;
  databaseVersion: string | null;
  origin: 'IMPORT' | 'MANUAL' | 'SEED';
  updatedAt: string | null;
  /** The OS sheet's EOS_EOES_OS (recordId set), else the inventory's own; null when neither has a date. */
  eosOs: { recordId: number | null; date: string | null; label: string | null; source: 'os-sheet' | 'inventory' } | null;
  /** The OS sheet and the inventory both have a date for this server, and they differ. */
  eosOsDiffers: boolean;
  eosDb: EosLink | null;
  eosHw: EosLink | null;
  eosNearest: string | null;
  status: Record<EosColumn, EosStatus>;
}

export type InventorySummary = Record<EosStatus, number> & { total: number };

export interface InventoryList {
  items: InventoryRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: InventorySummary;
}

export interface InventoryColumnDef {
  id: string;
  header: string;
  type: 'text' | 'ip' | 'date' | 'int' | 'number' | 'eos';
  sortKey: string;
  app?: boolean;
}

export interface InventoryDetail extends InventoryRow {
  linked: { id: number; category: 'OS' | 'DB' | 'HW'; label: string | null; assetName: string | null; ip: string | null; eosDate: string | null; priority: string | null; usedFor: string | null }[];
  sourceValues: { columnIndex: number; sourceColumn: string; rawValue: string | null }[];
  provenance: { origin: string; sourceRowNumber: number | null; createdAt: string; updatedAt: string; createdBy: string | null; updatedBy: string | null };
  history: { id: number; action: string; summary: string; username: string | null; createdAt: string; changes: { field: string; oldValue: string | null; newValue: string | null }[] }[];
}

type InventoryField = { key: keyof InventoryRow; header: string; type: 'text' | 'ip' | 'date' | 'int' | 'number'; maxLength?: number };

/** The 22 stored columns of the inventory sheet; the Hostname column of the team sheet is shown as Fullname. */
export const INVENTORY_FIELDS: InventoryField[] = [
  { key: 'hostname', header: 'Fullname', type: 'text', maxLength: 255 },
  { key: 'ipAddress', header: 'IP_Address', type: 'ip', maxLength: 100 },
  { key: 'klasifikasi', header: 'Klasifikasi', type: 'text', maxLength: 100 },
  { key: 'systemEnvironment', header: 'System Environment', type: 'text', maxLength: 100 },
  { key: 'application', header: 'Application', type: 'text', maxLength: 200 },
  { key: 'serverFunction', header: 'Function', type: 'text', maxLength: 100 },
  { key: 'criticality', header: 'Criticality', type: 'text', maxLength: 50 },
  { key: 'groupName', header: 'Group', type: 'text', maxLength: 100 },
  { key: 'pic', header: 'PIC', type: 'text', maxLength: 150 },
  { key: 'osName', header: 'OS', type: 'text', maxLength: 100 },
  { key: 'osVersion', header: 'OS Version', type: 'text', maxLength: 100 },
  { key: 'eosOsDate', header: 'EOS_EOES_OS', type: 'date' },
  { key: 'core', header: 'Core', type: 'int' },
  { key: 'ramGb', header: 'RAM (GB)', type: 'number' },
  { key: 'totalDisk', header: 'Total Disk', type: 'number' },
  { key: 'hardwareModel', header: 'Model', type: 'text', maxLength: 150 },
  { key: 'vendorHardware', header: 'Vendor Hardware', type: 'text', maxLength: 150 },
  { key: 'osVendor', header: 'OSVendor', type: 'text', maxLength: 100 },
  { key: 'isVirtual', header: 'IsVirtual', type: 'text', maxLength: 20 },
  { key: 'lokasiServer', header: 'Lokasi_Server_', type: 'text', maxLength: 100 },
  { key: 'lokasiVm', header: 'Lokasi_VM_', type: 'text', maxLength: 100 },
  { key: 'databaseType', header: 'Database Type', type: 'text', maxLength: 150 },
  { key: 'databaseVersion', header: 'Version', type: 'text', maxLength: 100 },
];

/** Columns as shown, exported and templated (A–W): Fullname, the derived Hostname, then the rest. */
export const INVENTORY_SHEET: (InventoryField & { derived?: boolean })[] = [
  INVENTORY_FIELDS[0],
  { key: 'shortHostname', header: 'Hostname', type: 'text', derived: true },
  ...INVENTORY_FIELDS.slice(1),
];

/** Sheet column letter of the i-th inventory column (0 → A). */
export const columnLetter = (i: number) => String.fromCharCode(65 + i);

export const VIEW_PATH: Record<InventoryView, string> = { all: '/inventory', server: '/inventory/os', db: '/inventory/db', hardware: '/inventory/hardware' };
export const VIEW_TITLE: Record<InventoryView, string> = { all: 'All inventory', server: 'Operating System', db: 'Database', hardware: 'Hardware' };
export const VIEW_NAV: Record<InventoryView, string> = { all: 'All', server: 'Operating System', db: 'DB', hardware: 'Hardware' };
export const VIEW_DESCRIPTION: Record<InventoryView, string> = {
  all: 'Every server in the inventory sheet with all its columns, plus the EOS dates of its database and hardware.',
  server: 'Every server with its operating system and the OS End of Support date: EOS_EOES_OS from the OS sheet, or the inventory one when the server is not in the OS sheet.',
  db: 'Servers that run a database (Function = Database, or a Database Type is filled), with the EOS date of the database.',
  hardware: 'Physical servers (IsVirtual = Physic) with the EOS date of the hardware.',
};
/** Which EOS date the view is about, and how to say it. */
export const VIEW_EOS: Record<InventoryView, { column: EosColumn; label: string }> = {
  all: { column: 'eosNearest', label: 'nearest EOS (OS, DB or Hardware)' },
  server: { column: 'eosOs', label: 'OS EOS' },
  db: { column: 'eosDb', label: 'database EOS' },
  hardware: { column: 'eosHw', label: 'hardware EOS' },
};

export const EOS_STATUS_LABEL: Record<EosStatus, string> = {
  REACHED: 'EOS reached',
  WITHIN_6: 'Within 6 months',
  WITHIN_12: '6–12 months',
  WITHIN_24: '12–24 months',
  LATER: 'More than 24 months',
  NO_DATE: 'No EOS date',
};
export const EOS_STATUS_ORDER: EosStatus[] = ['REACHED', 'WITHIN_6', 'WITHIN_12', 'WITHIN_24', 'LATER', 'NO_DATE'];
export const EOS_STATUS_TEXT: Record<EosStatus, string> = {
  REACHED: 'text-sev-critical',
  WITHIN_6: 'text-sev-high',
  WITHIN_12: 'text-sev-medium',
  WITHIN_24: 'text-foreground',
  LATER: 'text-foreground',
  NO_DATE: 'text-muted-foreground',
};
export const EOS_STATUS_DOT: Record<EosStatus, string> = {
  REACHED: 'bg-sev-critical',
  WITHIN_6: 'bg-sev-high',
  WITHIN_12: 'bg-sev-medium',
  WITHIN_24: 'bg-sev-low',
  LATER: 'bg-muted-foreground/40',
  NO_DATE: 'bg-transparent border border-muted-foreground/50',
};

const opts = (rec: Record<string, string>) => Object.entries(rec).map(([value, label]) => ({ value, label, count: NaN }));

export const INVENTORY_FILTERS: FilterDef[] = [
  { key: 'eosStatus', label: 'EOS status', group: 'EOS lifecycle', staticOptions: opts(EOS_STATUS_LABEL) },
  { key: 'eosYear', label: 'EOS year', group: 'EOS lifecycle' },
  { key: 'application', label: 'Application', group: 'Ownership', allowEmpty: true },
  { key: 'criticality', label: 'Criticality', group: 'Ownership', allowEmpty: true },
  { key: 'groupName', label: 'Group', group: 'Ownership', allowEmpty: true },
  { key: 'pic', label: 'PIC', group: 'Ownership', allowEmpty: true },
  { key: 'systemEnvironment', label: 'System Environment', group: 'Server', allowEmpty: true },
  { key: 'klasifikasi', label: 'Klasifikasi', group: 'Server', allowEmpty: true },
  { key: 'serverFunction', label: 'Function', group: 'Server', allowEmpty: true },
  { key: 'isVirtual', label: 'IsVirtual', group: 'Server', allowEmpty: true },
  { key: 'lokasiServer', label: 'Lokasi_Server_', group: 'Server', allowEmpty: true },
  { key: 'lokasiVm', label: 'Lokasi_VM_', group: 'Server', allowEmpty: true },
  { key: 'osName', label: 'OS', group: 'Operating system', allowEmpty: true },
  { key: 'osVersion', label: 'OS Version', group: 'Operating system', allowEmpty: true },
  { key: 'osVendor', label: 'OSVendor', group: 'Operating system', allowEmpty: true },
  { key: 'vendorHardware', label: 'Vendor Hardware', group: 'Hardware', allowEmpty: true },
  { key: 'hardwareModel', label: 'Model', group: 'Hardware', allowEmpty: true },
  { key: 'databaseType', label: 'Database Type', group: 'Database', allowEmpty: true },
  { key: 'databaseVersion', label: 'Version', group: 'Database', allowEmpty: true },
];
export const INVENTORY_FILTER_KEYS = INVENTORY_FILTERS.map((f) => f.key);

export const INVENTORY_PRIMARY: Record<InventoryView, string[]> = {
  all: ['eosStatus', 'application', 'systemEnvironment', 'serverFunction', 'isVirtual'],
  server: ['eosStatus', 'application', 'systemEnvironment', 'osVendor', 'osName'],
  db: ['eosStatus', 'application', 'systemEnvironment', 'databaseType'],
  hardware: ['eosStatus', 'application', 'vendorHardware', 'hardwareModel', 'lokasiServer'],
};

export const DEFAULT_SORT: Record<InventoryView, string> = { all: 'eosNearest', server: 'eosOs', db: 'eosDb', hardware: 'eosHw' };

export function eosValue(row: InventoryRow, column: EosColumn): string | null {
  if (column === 'eosOs') return row.eosOs?.date ?? null;
  if (column === 'eosDb') return row.eosDb?.date ?? null;
  if (column === 'eosHw') return row.eosHw?.date ?? null;
  if (column === 'eosNearest') return row.eosNearest;
  return row.eosOsDate;
}

export function rowLabel(r: Pick<InventoryRow, 'hostname' | 'ipAddress' | 'id'>): string {
  return r.hostname ?? r.ipAddress ?? `Server #${r.id}`;
}

/** Whole days from today (local calendar) to an ISO date. */
export function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const now = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}
