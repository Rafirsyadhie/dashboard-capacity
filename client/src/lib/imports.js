import { CATEGORY_LABEL, CATEGORY_PAGE, CATEGORY_PATH } from '@/lib/format';

/**
 * What a file is imported into. The EOS sheets, Patching and Inventory share the import wizard,
 * Import history and downloadable results since 2026-12-10; this is what differs per kind.
 * The inventory import is called "CMDB" and has its own menu, Inventory → Import CMDB (2026-12-11).
 */
export const IMPORT_KINDS = ['OS', 'DB', 'HW', 'PATCHING', 'INVENTORY'];

const EOS_MATCH = { OS: 'name + IP', DB: 'name + IP + DB name', HW: 'name + IP + serial number' };

const eos = (c) => ({
  label: `EOS ${c === 'HW' ? 'Hardware' : c}`,
  tab: CATEGORY_PAGE[c],
  dialogTitle: `Import ${CATEGORY_PAGE[c]}`,
  uploadTitle: `Upload the ${CATEGORY_LABEL[c]} sheet`,
  rowsOf: CATEGORY_PAGE[c],
  page: CATEGORY_PAGE[c],
  path: CATEGORY_PATH[c],
  sheetPrefix: c,
  template: { url: `/imports/template?category=${c}`, file: `EOS-${c}-import-template.xlsx`, label: c },
  identifiers: ['assetName', 'ipAddress', 'ipAddressNormalized', 'serialNumber'],
  identifierHint: 'Map at least one of Name, IP Address or Serial Number.',
  matchHint: `Records are matched within ${CATEGORY_LABEL[c]} by ${EOS_MATCH[c]}. An IP address alone is never used to match.`,
  confirmTitle: 'Import into the EOS database?',
  noun: { one: 'record', many: 'records' },
  rowIdField: 'eosRecordId',
  recordPath: (id) => `/records/${id}`,
  permission: 'records.view',
});

/**
 * Import history follows the page it is opened from (2026-12-11): the EOS pages show the three EOS
 * sheets (with an All tab), the Patching page Patching only, the CMDB the CMDB only.
 * `id` is also the list's category for all kinds of the area.
 */
export const IMPORT_AREAS = [
  { id: 'EOS', label: 'EOS', kinds: ['OS', 'DB', 'HW'] },
  { id: 'PATCHING', label: 'Patching', kinds: ['PATCHING'] },
  { id: 'CMDB', label: 'CMDB', kinds: ['INVENTORY'] },
];

export const IMPORT_KIND = {
  OS: eos('OS'),
  DB: eos('DB'),
  HW: eos('HW'),
  PATCHING: {
    label: 'Patching',
    tab: 'Patching',
    dialogTitle: 'Import patching',
    uploadTitle: 'Upload the patching file',
    rowsOf: 'patching',
    page: 'Patching',
    path: '/monitoring/patching',
    template: { url: '/patching/template', file: 'Patching-template.xlsx', label: 'Patching' },
    identifiers: ['ipAddress', 'pluginName'],
    identifierHint: 'Map at least one of IP Address or Plugin Name.',
    matchHint: 'A finding is matched by IP Address + Plugin Name.',
    confirmTitle: 'Import into Patching?',
    noun: { one: 'finding', many: 'findings' },
    rowIdField: 'patchingItemId',
    recordPath: (id) => `/monitoring/patching/${id}`,
    permission: 'patching.view',
  },
  INVENTORY: {
    label: 'CMDB',
    tab: 'CMDB',
    dialogTitle: 'Import CMDB',
    uploadTitle: 'Upload the CMDB file',
    rowsOf: 'CMDB',
    page: 'Import CMDB',
    path: '/inventory/import',
    template: { url: '/inventory/template', file: 'CMDB-template.xlsx', label: 'CMDB' },
    identifiers: ['hostname', 'ipAddress'],
    identifierHint: 'Map at least one of Fullname or IP Address.',
    matchHint: 'A server is matched by Fullname + IP Address + Database Type.',
    confirmTitle: 'Import into the inventory?',
    noun: { one: 'row', many: 'rows' },
    rowIdField: 'inventoryItemId',
    recordPath: (id) => `/inventory/${id}`,
    permission: 'records.view',
  },
};
