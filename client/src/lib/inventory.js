/** The 22 stored columns of the inventory sheet; the Hostname column of the team sheet is shown as Fullname. */
export const INVENTORY_FIELDS = [
  { key: 'hostname', header: 'Fullname', type: 'text', maxLength: 255 },
  { key: 'ipAddress', header: 'IP Address', type: 'ip', maxLength: 100 },
  { key: 'klasifikasi', header: 'Klasifikasi', type: 'text', maxLength: 100 },
  { key: 'systemEnvironment', header: 'System Environment', type: 'text', maxLength: 100 },
  { key: 'application', header: 'Application', type: 'text', maxLength: 200 },
  { key: 'serverFunction', header: 'Function', type: 'text', maxLength: 100 },
  { key: 'criticality', header: 'Criticality', type: 'text', maxLength: 50 },
  { key: 'groupName', header: 'Group', type: 'text', maxLength: 100 },
  { key: 'pic', header: 'PIC', type: 'text', maxLength: 150 },
  { key: 'osName', header: 'OS', type: 'text', maxLength: 100 },
  { key: 'osVersion', header: 'OS Version', type: 'text', maxLength: 100 },
  { key: 'eosOsDate', header: 'EOS OS Date', type: 'date' },
  { key: 'core', header: 'Core', type: 'int' },
  { key: 'ramGb', header: 'RAM (GB)', type: 'number' },
  { key: 'totalDisk', header: 'Total Disk', type: 'number' },
  { key: 'hardwareModel', header: 'Model', type: 'text', maxLength: 150 },
  { key: 'vendorHardware', header: 'Vendor Hardware', type: 'text', maxLength: 150 },
  { key: 'osVendor', header: 'OS Vendor', type: 'text', maxLength: 100 },
  { key: 'isVirtual', header: 'Is Virtual', type: 'text', maxLength: 20 },
  { key: 'lokasiServer', header: 'Lokasi Server', type: 'text', maxLength: 100 },
  { key: 'lokasiVm', header: 'Lokasi VM', type: 'text', maxLength: 100 },
  { key: 'databaseType', header: 'Database Type', type: 'text', maxLength: 150 },
  { key: 'databaseVersion', header: 'Version', type: 'text', maxLength: 100 },
];

/** Columns as shown, exported and templated (A–W): Fullname, the derived Hostname, then the rest. */
export const INVENTORY_SHEET = [
  INVENTORY_FIELDS[0],
  { key: 'shortHostname', header: 'Hostname', type: 'text', derived: true },
  ...INVENTORY_FIELDS.slice(1),
];

/** Short host name: Fullname up to its first dot (an IP address stays whole); same as the server's shortHostname. */
export function shortHostname(name) {
  const t = name?.trim();
  if (!t) return '';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(t)) return t;
  return t.split('.')[0] || t;
}

export const VIEW_PATH = { server: '/inventory/os', db: '/inventory/db', hardware: '/inventory/hardware' };
export const VIEW_TITLE = { server: 'Operating System', db: 'Database', hardware: 'Hardware' };
export const VIEW_NAV = { server: 'Operating System', db: 'DB', hardware: 'Hardware' };
export const VIEW_DESCRIPTION = {
  server: 'Operating system (every server), with the EOS date of the operating system.',
  db: 'Database (Function = Database, or a Database Type is filled), with the EOS date of the database.',
  hardware: 'Hardware (Is Virtual = Physic), with the EOS date of the hardware.',
};
/** Which EOS date the view is about, and how to say it. */
export const VIEW_EOS = {
  server: { column: 'eosOs', label: 'OS EOS' },
  db: { column: 'eosDb', label: 'database EOS' },
  hardware: { column: 'eosHw', label: 'hardware EOS' },
};

export const EOS_STATUS_LABEL = {
  REACHED: 'EOS reached',
  WITHIN_6: 'Within 6 months',
  WITHIN_12: '6–12 months',
  WITHIN_24: '12–24 months',
  LATER: 'More than 24 months',
  NO_DATE: 'No EOS date',
};
export const EOS_STATUS_ORDER = ['REACHED', 'WITHIN_6', 'WITHIN_12', 'WITHIN_24', 'LATER', 'NO_DATE'];
export const EOS_STATUS_TEXT = {
  REACHED: 'text-sev-critical',
  WITHIN_6: 'text-sev-high',
  WITHIN_12: 'text-sev-medium',
  WITHIN_24: 'text-foreground',
  LATER: 'text-foreground',
  NO_DATE: 'text-muted-foreground',
};
export const EOS_STATUS_DOT = {
  REACHED: 'bg-sev-critical-fill',
  WITHIN_6: 'bg-sev-high-fill',
  WITHIN_12: 'bg-sev-medium-fill',
  WITHIN_24: 'bg-sev-low-fill',
  LATER: 'bg-muted-foreground/40',
  NO_DATE: 'bg-transparent border border-muted-foreground/50',
};

const opts = (rec) => Object.entries(rec).map(([value, label]) => ({ value, label, count: NaN }));

export const INVENTORY_FILTERS = [
  { key: 'eosStatus', label: 'EOS status', group: 'EOS lifecycle', staticOptions: opts(EOS_STATUS_LABEL) },
  { key: 'eosYear', label: 'EOS year', group: 'EOS lifecycle' },
  { key: 'application', label: 'Application', group: 'Ownership', allowEmpty: true },
  { key: 'criticality', label: 'Criticality', group: 'Ownership', allowEmpty: true },
  { key: 'groupName', label: 'Group', group: 'Ownership', allowEmpty: true },
  { key: 'pic', label: 'PIC', group: 'Ownership', allowEmpty: true },
  { key: 'systemEnvironment', label: 'System Environment', group: 'Server', allowEmpty: true },
  { key: 'klasifikasi', label: 'Klasifikasi', group: 'Server', allowEmpty: true },
  { key: 'serverFunction', label: 'Function', group: 'Server', allowEmpty: true },
  { key: 'isVirtual', label: 'Is Virtual', group: 'Server', allowEmpty: true },
  { key: 'lokasiServer', label: 'Lokasi Server', group: 'Server', allowEmpty: true },
  { key: 'lokasiVm', label: 'Lokasi VM', group: 'Server', allowEmpty: true },
  { key: 'osName', label: 'OS', group: 'Operating system', allowEmpty: true },
  { key: 'osVersion', label: 'OS Version', group: 'Operating system', allowEmpty: true },
  { key: 'osVendor', label: 'OS Vendor', group: 'Operating system', allowEmpty: true },
  { key: 'vendorHardware', label: 'Vendor Hardware', group: 'Hardware', allowEmpty: true },
  { key: 'hardwareModel', label: 'Model', group: 'Hardware', allowEmpty: true },
  { key: 'databaseType', label: 'Database Type', group: 'Database', allowEmpty: true },
  { key: 'databaseVersion', label: 'Version', group: 'Database', allowEmpty: true },
];
export const INVENTORY_FILTER_KEYS = INVENTORY_FILTERS.map((f) => f.key);

export const INVENTORY_PRIMARY = {
  server: ['eosStatus', 'application', 'systemEnvironment', 'osVendor', 'osName'],
  db: ['eosStatus', 'application', 'systemEnvironment', 'databaseType'],
  hardware: ['eosStatus', 'application', 'vendorHardware', 'hardwareModel', 'lokasiServer'],
};

export const DEFAULT_SORT = { server: 'eosOs', db: 'eosDb', hardware: 'eosHw' };

export function eosValue(row, column) {
  if (column === 'eosOs') return row.eosOs?.date ?? null;
  if (column === 'eosDb') return row.eosDb?.date ?? null;
  if (column === 'eosHw') return row.eosHw?.date ?? null;
  if (column === 'eosNearest') return row.eosNearest;
  return row.eosOsDate;
}

export function rowLabel(r) {
  return r.hostname ?? r.ipAddress ?? `Server #${r.id}`;
}

/** Whole days from today (local calendar) to an ISO date. */
export function daysUntil(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const now = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}
