import { SKIP_COLUMN } from '../../domain/fields.js';
import { INVENTORY_COLUMN, INVENTORY_COLUMNS, INVENTORY_OS_COMBINED, inventoryKey, isPlaceholderEmpty, mapInventoryHeaders, parseNumberCell, SHORT_HOSTNAME } from '../../domain/inventory.js';
import { stringifyValue } from '../../lib/audit.js';
import { isExcelError, parseDateCell } from '../../lib/dates.js';
import { normalizeIpv4 } from '../../lib/ip.js';
import { prisma } from '../../lib/prisma.js';
import { clean, normKey } from '../../lib/text.js';
import { joinOs, parseOs } from '../../domain/normalize.js';
import { plannedOutcome, saveImportResults, skipReason } from '../imports/import.service.js';
import { columnLetter, headersOf } from '../imports/parser.js';
import { BLANK_CELLS_KEEP, cellMessage, changedMessage, chosenColumns, suggestWithSaved, validateSheetMapping } from '../imports/sheet-import.js';

/** Convert one cell / form value into the stored value for a column. */
export function parseInventoryValue(col, input, text) {
  const shown = text ?? (input === null || input === undefined ? null : String(input));
  if (input === null || input === undefined || input === '' || (typeof input === 'string' && input.trim() === '')) return { value: null };
  if (typeof input === 'string' && (isExcelError(input) || isPlaceholderEmpty(input))) {
    return isExcelError(input) ? { value: null, problem: 'excel-error', message: `${col.header}: Excel error value "${input.trim()}" was left empty.` } : { value: null };
  }

  switch (col.type) {
    case 'date': {
      const p = parseDateCell(input);
      const raw = clean(shown, 100);
      if (p.status === 'ok') return { value: p.date, raw };
      return { value: null, raw, problem: 'invalid-date', message: `${col.header}: "${shown}" is not a valid date (kept as text, not used for EOS).` };
    }
    case 'int':
    case 'number': {
      const n = parseNumberCell(input);
      if (n === undefined) return { value: null, problem: 'invalid-number', message: `${col.header}: "${shown}" is not a number (left empty).` };
      if (n === null) return { value: null };
      if (col.type === 'int' && !Number.isInteger(n)) return { value: Math.round(n), problem: 'not-integer', message: `${col.header}: "${shown}" is not a whole number (rounded to ${Math.round(n)}).` };
      if (Math.abs(n) > 1e12) return { value: null, problem: 'invalid-number', message: `${col.header}: "${shown}" is too large (left empty).` };
      return { value: n };
    }
    default: {
      const s = typeof input === 'string' ? input : (shown ?? String(input));
      let v = clean(s);
      if (v === null) return { value: null };
      let problem;
      let message;
      if (col.maxLength && v.length > col.maxLength) {
        problem = 'too-long';
        message = `${col.header}: longer than ${col.maxLength} characters (shortened; the original stays in the source values).`;
        v = v.slice(0, col.maxLength);
      }
      if (col.type === 'ip' && !problem) {
        // A recoverable IP ("10,120,114,198", " 010.120.4.171") is stored in its dotted form.
        const ip = normalizeIpv4(v).normalized;
        if (ip) v = ip;
        else {
          problem = 'invalid-ip';
          message = `${col.header}: "${v}" is not a valid IPv4 address (kept as text; EOS DB and Hardware cannot be looked up).`;
        }
      }
      return { value: v, problem, message };
    }
  }
}

/**
 * OS: a combined Operating System value (the inventory sheet, or an old form) is split into
 * OS + OS Version; when OS / OS Version are given, the combined value is rebuilt from them.
 */
function deriveOs(out, values, base) {
  if ('osName' in values || 'osVersion' in values) {
    const name = 'osName' in values ? values.osName : (base?.osName ?? null);
    const version = 'osVersion' in values ? values.osVersion : (base?.osVersion ?? null);
    out.operatingSystem = joinOs(name, version);
  } else if ('operatingSystem' in values) {
    const { osName, osVersion } = parseOs(values.operatingSystem);
    out.osName = osName ? osName.slice(0, 100) : null;
    out.osVersion = osVersion ? osVersion.slice(0, 100) : null;
    out.operatingSystem = joinOs(osName, osVersion);
  }
}

/** Derived fields: OS / OS Version / combined OS, normalised IP and the duplicate-detection key. */
export function withDerived(values, base) {
  const out = { ...values };
  deriveOs(out, values, base);
  if ('ipAddress' in values) out.ipAddressNormalized = normalizeIpv4(values.ipAddress ?? null).normalized;
  const merged = { ...base, ...out };
  out.identityKey =
    inventoryKey({
      ipAddress: merged.ipAddress,
      ipAddressNormalized: merged.ipAddressNormalized,
      hostname: merged.hostname,
      databaseType: merged.databaseType,
    }) ?? '';
  return out;
}

export const FIELD_KEYS = INVENTORY_COLUMNS.map((c) => c.key);
const COMPARE_KEYS = [...FIELD_KEYS, 'eosOsDateRaw'];
/** Stored but not compared (rebuilt from OS + OS Version). */
const STORED_EXTRA = ['operatingSystem'];

/** Field-by-field changes (only keys present in `next`). */
export function diffInventory(before, next) {
  const changes = [];
  for (const key of COMPARE_KEYS) {
    if (!(key in next)) continue;
    const oldValue = stringifyValue(before [key]);
    const newValue = stringifyValue(next[key]);
    if (oldValue !== newValue) changes.push({ field: key, oldValue, newValue });
  }
  return changes;
}

export function labelOf(v) {
  return String(v.hostname ?? v.ipAddress ?? '(no name)');
}

/** Prisma data for create/update from parsed values (unknown keys dropped). */
export function toData(values) {
  const data = {};
  for (const key of [...FIELD_KEYS, ...STORED_EXTRA, 'eosOsDateRaw', 'ipAddressNormalized', 'identityKey']) if (key in values) data[key] = values[key];
  return data;
}

// ---------------------------------------------------------------------------
// Import: the same wizard as the EOS sheets since 2026-12-10 (modules/imports)
// ---------------------------------------------------------------------------

const isImportField = (key) => INVENTORY_COLUMN.has(key);
const columnHeader = (key) => INVENTORY_COLUMN.get(key)?.header ?? key;

/** Fields offered in the column mapping, in the sheet's order; the combined Operating System follows OS Version. */
export function inventoryImportFields() {
  const out = [];
  const field = (c, label = c.header) => ({ key: c.key, label, sourceHeader: c.header, group: 'inventory', type: c.type });
  for (const c of INVENTORY_COLUMNS) {
    out.push(field(c));
    if (c.key === 'osVersion') out.push(field(INVENTORY_OS_COMBINED, 'Operating System (split into OS + OS Version)'));
  }
  return out;
}

/** Name of a value an import changes. */
export function inventoryImportLabel(key) {
  return key === 'eosOsDateRaw' ? `${columnHeader('eosOsDate')} (as written)` : columnHeader(key);
}

export const countInventoryHeaders = (headers) => mapInventoryHeaders(headers).filter((h) => h.key).length;

/** Suggested mapping: saved choices, then the inventory headers and their aliases. */
export function suggestInventoryMapping(headers, saved) {
  return suggestWithSaved(headers, saved, mapInventoryHeaders(headers), {
    isField: isImportField,
    // The short Hostname next to Fullname is filled by the app from Fullname: not imported at all.
    special: (a) => (a?.duplicate && normKey(a.header) === normKey(SHORT_HOSTNAME.header) ? { targetField: SKIP_COLUMN, matchedBy: 'derived' } : null),
  });
}

export function validateInventoryMapping(columns) {
  const r = validateSheetMapping(columns, {
    isField: isImportField,
    labelOf: columnHeader,
    identifiers: ['hostname', 'ipAddress'],
    identifierError: 'Map at least one identifier column: Fullname or IP Address.',
  });
  const has = (key) => columns.some((c) => c.targetField === key);
  if (has(INVENTORY_OS_COMBINED.key)) {
    r.warnings.unshift(
      has('osName') || has('osVersion')
        ? { level: 'WARNING', code: 'OS_COLUMNS_BOTH', column: null, message: 'The file has both Operating System and OS / OS Version. OS and OS Version are used; Operating System is ignored (its cells are kept as original values).' }
        : { level: 'INFO', code: 'OS_SPLIT', column: null, message: 'Operating System (e.g. "Red Hat Enterprise Linux 7.9") is split automatically into OS and OS Version. A value equal to the stored one keeps any manual correction.' },
    );
  }
  return r;
}

const hostKey = (v) =>
  `${String(v.ipAddressNormalized ?? v.ipAddress ?? '').toLowerCase()}|${String(v.hostname ?? '').toLowerCase()}`;

/** Reads every row with the chosen mapping and compares it with the stored rows (Fullname + IP Address + Database Type). */
export async function buildInventoryPreview(args) {
  const { batchId, file, sheetName, headerRow, columns, strategy } = args;
  const sheet = file.sheets.find((s) => s.name === sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found`);
  const mapped = chosenColumns(headersOf(sheet, headerRow), columns, isImportField);
  // OS / OS Version win over the combined Operating System, which is then kept as an original value only.
  if (mapped.some((m) => m.key === 'osName' || m.key === 'osVersion')) for (const m of mapped) if (m.key === INVENTORY_OS_COMBINED.key) m.key = null;
  const { warnings } = validateInventoryMapping(columns);

  const existing = await prisma.inventoryItem.findMany({ orderBy: { id: 'asc' } });
  const byKey = new Map();
  const byHost = new Map();
  for (const e of existing) {
    if (!byKey.has(e.identityKey)) byKey.set(e.identityKey, e);
    const hk = hostKey(e);
    byHost.set(hk, [...(byHost.get(hk) ?? []), e]);
  }

  // Pass 1: parse every row.
  const rows = [];
  let emptyRowsIgnored = 0;
  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const cells = sheet.rows.get(r);
    if (!cells || [...cells.values()].every((c) => !c.text || !c.text.trim())) {
      emptyRowsIgnored++;
      continue;
    }
    const values = {};
    const messages = [];
    const sourceValues = [];
    for (const m of mapped) {
      // Don't import: no field and no original value.
      if (m.skip) continue;
      const cell = cells.get(m.columnIndex);
      if (cell?.text) sourceValues.push({ columnIndex: m.columnIndex, sourceColumn: (m.header || `Column ${columnLetter(m.columnIndex)}`).slice(0, 255), rawValue: cell.text });
      if (!m.key) continue;
      const col = INVENTORY_COLUMN.get(m.key);
      const p = cell ? parseInventoryValue(col, cell.error ? cell.text : cell.value, cell.text) : { value: null };
      if (p.message) messages.push(cellMessage(col.header, m.label, p, cell?.text));
      const blank = p.value === null && !p.raw;
      // Blank cells keep existing values (decided on compare).
      values[m.key] = p.value;
      if (m.key === 'eosOsDate') values.eosOsDateRaw = p.raw ?? null;
      if (blank) values[`__blank_${m.key}`] = 1;
    }
    // The sheet's combined Operating System: split into OS + OS Version (a blank cell keeps both).
    if ('operatingSystem' in values) {
      const combined = values.operatingSystem;
      const blank = !!values.__blank_operatingSystem;
      delete values.operatingSystem;
      delete values.__blank_operatingSystem;
      const { osName, osVersion } = parseOs(combined);
      values.osName = osName ? osName.slice(0, 100) : null;
      values.osVersion = osVersion ? osVersion.slice(0, 100) : null;
      if (blank) {
        values.__blank_osName = 1;
        values.__blank_osVersion = 1;
      } else {
        values[OS_COMBINED_MARK] = combined;
      }
    }
    const row = { rowNumber: r, status: 'NEW', label: labelOf(values), messages, diffs: [], matchedRecordIds: [], existingId: null, values: withDerived(values), sourceValues };
    if (!values.ipAddress && !values.hostname) {
      row.status = 'FAILED';
      row.messages.unshift({ level: 'ERROR', code: 'MISSING_IDENTIFIER', column: null, message: 'Missing Fullname and IP Address: the row cannot be identified and was not imported.' });
    }
    rows.push(row);
  }

  // Pass 2: duplicates within the file and comparison with the stored rows.
  const seen = new Map();
  const fileHostCount = new Map();
  for (const row of rows) if (row.status !== 'FAILED') fileHostCount.set(hostKey(row.values), (fileHostCount.get(hostKey(row.values)) ?? 0) + 1);
  const matched = new Set();
  const exactKeys = new Set(rows.filter((r) => r.status !== 'FAILED').map((r) => String(r.values.identityKey)));

  for (const row of rows) {
    if (row.status === 'FAILED') continue;
    const key = String(row.values.identityKey);
    const first = seen.get(key);
    if (first !== undefined) {
      row.status = 'DUPLICATE_IN_FILE';
      row.messages.unshift({ level: 'WARNING', code: 'DUPLICATE_IN_FILE', column: null, message: `Same Fullname, IP Address and Database Type as row ${first}; only the first occurrence is imported.` });
      continue;
    }
    seen.set(key, row.rowNumber);

    let target = byKey.get(key);
    if (!target) {
      // The same host with a different Database Type: update it when it is unambiguous on both sides.
      const hk = hostKey(row.values);
      const candidates = (byHost.get(hk) ?? []).filter((e) => !exactKeys.has(e.identityKey));
      if (candidates.length === 1 && fileHostCount.get(hk) === 1 && (byHost.get(hk) ?? []).length === 1) target = candidates[0];
    }
    if (target && matched.has(target.id)) target = undefined;

    if (!target) {
      stripBlankMarkers(row.values);
      continue;
    }
    matched.add(target.id);
    row.existingId = target.id;
    row.matchedRecordIds = [target.id];
    // A blank cell never clears a stored value; clearing is done in the edit form.
    for (const k of Object.keys(row.values)) {
      if (!k.startsWith('__blank_')) continue;
      const field = k.slice('__blank_'.length);
      delete row.values[field];
      if (field === 'eosOsDate') delete row.values.eosOsDateRaw;
    }
    // Same Operating System as stored: keep OS / OS Version as they are (a manual correction survives).
    const combined = row.values[OS_COMBINED_MARK];
    if (combined !== undefined && normKey(target.operatingSystem ?? '') === normKey(combined ?? '')) {
      delete row.values.osName;
      delete row.values.osVersion;
      delete row.values.operatingSystem;
    }
    stripBlankMarkers(row.values);
    delete row.values.ipAddressNormalized;
    delete row.values.identityKey;
    row.values = withDerived(row.values, target);
    // Same EOS OS Date as stored: keep the stored original text, so a file exported from the
    // app (its own date format) does not count as a change (as for Patching, 2026-11-30).
    if ('eosOsDate' in row.values && stringifyValue(target.eosOsDate) === stringifyValue(row.values.eosOsDate)) delete row.values.eosOsDateRaw;
    row.diffs = diffInventory(target, row.values);
    if (row.values.identityKey === target.identityKey) delete row.values.identityKey;
    row.status = row.diffs.length ? 'UPDATE' : 'UNCHANGED';
  }

  return { batchId, category: 'INVENTORY', sheetName, headerRow, strategy, columns, batchMessages: [...warnings, BLANK_CELLS_KEEP], rows, emptyRowsIgnored, createdAt: Date.now() };
}

/** Marker of the original combined Operating System of an imported row (compared with the stored one). */
const OS_COMBINED_MARK = '__os_combined';

function stripBlankMarkers(values) {
  for (const k of Object.keys(values)) if (k.startsWith('__blank_') || k === OS_COMBINED_MARK) delete values[k];
}

/** Writes the planned rows in one transaction, with each row's outcome and every message. */
export async function commitInventoryPreview(p, decisions, userId) {
  const result = { inserted: 0, updated: 0, unchanged: 0, skipped: 0, failed: 0, affectedIds: [] };
  const rowResults = [];
  await prisma.$transaction(
    async (tx) => {
      const sourceRows = [];
      const replaceSourcesFor = [];
      for (const row of p.rows) {
        const decision = decisions[row.rowNumber];
        const plan = plannedOutcome(row, p.strategy, decision);
        if (plan === 'FAIL') {
          result.failed++;
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'FAILED', message: row.messages.find((m) => m.level === 'ERROR')?.message ?? null });
        } else if (plan === 'SKIP') {
          result.skipped++;
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'SKIPPED', inventoryItemId: row.existingId, message: skipReason(row, decision) });
        } else if (plan === 'UNCHANGED') {
          result.unchanged++;
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'UNCHANGED', inventoryItemId: row.existingId, message: null });
        } else if (plan === 'INSERT') {
          const created = await tx.inventoryItem.create({
            data: { ...toData(row.values), identityKey: String(row.values.identityKey ?? ''), origin: 'IMPORT', sourceRowNumber: row.rowNumber, createdById: userId, updatedById: userId },
            select: { id: true },
          });
          result.inserted++;
          result.affectedIds.push(created.id);
          for (const s of row.sourceValues) sourceRows.push({ inventoryItemId: created.id, ...s });
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'INSERTED', inventoryItemId: created.id, message: null });
        } else {
          await tx.inventoryItem.update({ where: { id: row.existingId }, data: { ...toData(row.values), origin: 'IMPORT', sourceRowNumber: row.rowNumber, updatedById: userId } });
          result.updated++;
          result.affectedIds.push(row.existingId);
          replaceSourcesFor.push(row.existingId);
          for (const s of row.sourceValues) sourceRows.push({ inventoryItemId: row.existingId, ...s });
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'UPDATED', inventoryItemId: row.existingId, message: changedMessage(row.diffs, inventoryImportLabel) });
        }
      }
      for (let i = 0; i < replaceSourcesFor.length; i += 1000) await tx.inventorySourceValue.deleteMany({ where: { inventoryItemId: { in: replaceSourcesFor.slice(i, i + 1000) } } });
      for (let i = 0; i < sourceRows.length; i += 2000) await tx.inventorySourceValue.createMany({ data: sourceRows.slice(i, i + 2000) });
      await saveImportResults(tx, p, rowResults);
    },
    { timeout: 15 * 60_000, maxWait: 30_000 },
  );
  return result;
}
