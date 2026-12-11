import { PERMISSIONS } from '../../auth/permissions.js';
import { FIELD_BY_KEY, fieldsForCategory, labelFor, SKIP_COLUMN, sourceHeaderFor, suggestMapping } from '../../domain/fields.js';
import { afterRecordsChanged } from '../../domain/records/changes.js';
import { invalidateCache } from '../../lib/cache.js';
import {
  buildInventoryPreview,
  commitInventoryPreview,
  countInventoryHeaders,
  inventoryImportFields,
  inventoryImportLabel,
  suggestInventoryMapping,
  validateInventoryMapping,
} from '../inventory/inventory.service.js';
import {
  buildPatchingPreview,
  commitPatchingPreview,
  countPatchingHeaders,
  patchingImportFields,
  patchingImportLabel,
  suggestPatchingMapping,
  validatePatchingMapping,
} from '../patching/patching.service.js';
import { buildPreview, commitPreview, validateMapping } from './import.service.js';
import { guessHeaderRow, headersOf } from './parser.js';
import { bestHeaderRow } from './sheet-import.js';

/**
 * What a file can be imported into. The EOS sheets (OS, DB, HW), Patching and Inventory all use the
 * same wizard, history and results since 2026-12-10; each kind brings its own fields, header
 * recognition, row checks and writes.
 */
export const IMPORT_KINDS = ['OS', 'DB', 'HW', 'PATCHING', 'INVENTORY'];
export const EOS_KINDS = ['OS', 'DB', 'HW'];
/** The inventory import is called CMDB since 2026-12-11 (its menu is Inventory → Import CMDB). */
export const KIND_LABEL = { OS: 'EOS OS', DB: 'EOS DB', HW: 'EOS Hardware', PATCHING: 'Patching', INVENTORY: 'CMDB' };

function eosKind(category) {
  return {
    viewPermission: PERMISSIONS.RECORDS_VIEW,
    auditAction: 'IMPORT_COMMIT',
    rowIdField: 'eosRecordId',
    rowIdHeader: 'EOS record ID',
    fields: () => fieldsForCategory(category).map((f) => ({ key: f.key, label: labelFor(f, category), sourceHeader: sourceHeaderFor(f, category), group: f.group, type: f.type })),
    fieldLabel: (key) => (FIELD_BY_KEY.has(key) ? labelFor(FIELD_BY_KEY.get(key), category) : key),
    suggest: (headers, saved) => suggestMapping(category, headers, saved),
    sheetGuess: (sheet) => {
      const headerRow = guessHeaderRow(sheet);
      const recognised = suggestMapping(category, headersOf(sheet, headerRow), []).filter((c) => c.targetField && c.targetField !== SKIP_COLUMN).length;
      return { headerRow, recognised };
    },
    validateMapping: (columns) => validateMapping(category, columns),
    buildPreview: (args) => buildPreview({ ...args, category, sourceSheet: args.sheetName }),
    commit: async (p, decisions, userId) => {
      const r = await commitPreview(p, decisions, userId);
      return { ...r, affectedIds: r.affectedRecordIds };
    },
    afterCommit: async (result) => {
      if (result.affectedIds.length) await afterRecordsChanged(result.affectedIds);
    },
  };
}

const KINDS = {
  OS: eosKind('OS'),
  DB: eosKind('DB'),
  HW: eosKind('HW'),
  PATCHING: {
    viewPermission: PERMISSIONS.PATCHING_VIEW,
    auditAction: 'PATCHING_IMPORT',
    rowIdField: 'patchingItemId',
    rowIdHeader: 'Finding ID',
    fields: patchingImportFields,
    fieldLabel: patchingImportLabel,
    suggest: suggestPatchingMapping,
    sheetGuess: (sheet) => bestHeaderRow(sheet, countPatchingHeaders),
    validateMapping: validatePatchingMapping,
    buildPreview: buildPatchingPreview,
    commit: commitPatchingPreview,
    afterCommit: async () => invalidateCache('patching-filters'),
  },
  INVENTORY: {
    viewPermission: PERMISSIONS.RECORDS_VIEW,
    auditAction: 'INVENTORY_IMPORT',
    rowIdField: 'inventoryItemId',
    rowIdHeader: 'Inventory row ID',
    fields: inventoryImportFields,
    fieldLabel: inventoryImportLabel,
    suggest: suggestInventoryMapping,
    sheetGuess: (sheet) => bestHeaderRow(sheet, countInventoryHeaders),
    validateMapping: validateInventoryMapping,
    buildPreview: buildInventoryPreview,
    commit: commitInventoryPreview,
    afterCommit: async () => invalidateCache('inventory-filters'),
  },
};

export const kindOf = (kind) => KINDS[kind];

/** The kinds whose import history the user may see: import history plus the area's own view permission. */
export function visibleKinds(user) {
  if (!user.permissions.includes(PERMISSIONS.IMPORT_VIEW)) return [];
  return IMPORT_KINDS.filter((k) => user.permissions.includes(KINDS[k].viewPermission));
}

/** Label of a saved or used mapping target: a field, Don't import, or kept as an original value only. */
export function targetLabel(kind, targetField) {
  if (targetField === SKIP_COLUMN) return "Don't import";
  if (!targetField) return 'Keep as original value only';
  return KINDS[kind]?.fieldLabel(targetField) ?? targetField;
}
