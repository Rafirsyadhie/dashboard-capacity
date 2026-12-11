import { parseNumberCell } from '../../domain/inventory.js';
import { doneConflict, resolveValue, statusOf, statusValue } from '../../domain/dropdowns.js';
import { SKIP_COLUMN } from '../../domain/fields.js';
import { mapPatchingHeaders, PATCHING_COLUMN, PATCHING_COLUMNS, PATCHING_PROGRESS, PATCHING_STORED_COLUMNS, patchingFieldLabel, patchingKey, RAW_OF, REMOVED_PATCHING_HEADERS } from '../../domain/patching.js';
import { stringifyValue } from '../../lib/audit.js';
import { isExcelError, parseDateCell } from '../../lib/dates.js';
import { normalizeIpv4 } from '../../lib/ip.js';
import { prisma } from '../../lib/prisma.js';
import { clean, cleanMultiline, normKey } from '../../lib/text.js';
import { plannedOutcome, saveImportResults, skipReason } from '../imports/import.service.js';
import { columnLetter, headersOf } from '../imports/parser.js';
import { BLANK_CELLS_KEEP, cellMessage, changedMessage, chosenColumns, suggestWithSaved, validateSheetMapping } from '../imports/sheet-import.js';

/** Convert one cell / form value into the stored value for a column. */
export function parsePatchingValue(col, input, text) {
  const shown = text ?? (input === null || input === undefined ? null : input instanceof Date ? null : String(input));
  if (input === null || input === undefined || input === '' || (typeof input === 'string' && input.trim() === '')) return { value: null };
  if (typeof input === 'string' && isExcelError(input)) return { value: null, problem: 'excel-error', message: `${col.header}: Excel error value "${input.trim()}" was left empty.` };

  switch (col.type) {
    case 'date':
    case 'datetime': {
      const p = parseDateCell(input, col.type === 'datetime');
      const raw = clean(shown ?? p.raw, 100);
      if (p.status === 'ok' && p.date) return { value: p.date, raw };
      return { value: null, raw, problem: 'invalid-date', message: `${col.header}: "${raw}" is not a valid date (kept as text).` };
    }
    case 'int': {
      const n = parseNumberCell(input);
      if (n === undefined) return { value: null, problem: 'invalid-number', message: `${col.header}: "${shown}" is not a number (left empty).` };
      if (n === null) return { value: null };
      if (Math.abs(n) > 2_000_000_000) return { value: null, problem: 'invalid-number', message: `${col.header}: "${shown}" is too large (left empty).` };
      if (!Number.isInteger(n)) return { value: Math.round(n), problem: 'not-integer', message: `${col.header}: "${shown}" is not a whole number (rounded to ${Math.round(n)}).` };
      return { value: n };
    }
    default: {
      const s = typeof input === 'string' ? input : (shown ?? String(input));
      let v = col.type === 'longtext' ? cleanMultiline(s) : clean(s);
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
          message = `${col.header}: "${v}" is not a valid IPv4 address (kept as text).`;
        }
      }
      // Status and Tindak Lanjut are stored as their dropdown choice's name ("Not Done" → In Progress,
      // 2026-12-09); a value not in the list is kept as written and flagged.
      const listKey = LIST_OF[col.key];
      if (listKey && !problem) {
        const r = resolveValue(listKey, v);
        if (r.kind === 'unknown') {
          problem = 'not-in-list';
          message = col.key === 'status'
            ? `${col.header}: "${v}" is not in the list (kept as written; it shows as Unmapped status until it is fixed in Settings → Dropdown lists).`
            : `${col.header}: "${v}" is not in the list (kept as written; it counts as undecided until it is fixed in Settings → Dropdown lists).`;
        }
        v = r.value;
      }
      return { value: v, problem, message };
    }
  }
}

const LIST_OF = { status: 'PATCHING_STATUS', tindakLanjut: 'PATCHING_TINDAK_LANJUT' };
const isDone = (status) => statusOf('PATCHING_STATUS', status) === 'COMPLETED';

/** Derived fields: Done + Tindak Lanjut, normalised IP and the duplicate-detection key. */
export function withDerived(values, base) {
  const out = { ...values };
  if ('ipAddress' in values) out.ipAddressNormalized = normalizeIpv4(values.ipAddress ?? null).normalized;
  // Done follows the Tindak Lanjut ("Done Patch", 2026-12-10), so a new Tindak Lanjut also changes a stored Done.
  if ('status' in values || 'tindakLanjut' in values) {
    const status = 'status' in values ? values.status : (base?.status ?? null);
    const composed = statusValue('PATCHING_STATUS', status, 'tindakLanjut' in values ? values.tindakLanjut : (base?.tindakLanjut ?? null));
    if ('status' in values || composed !== status) out.status = composed;
  }
  const merged = { ...base, ...out };
  // Status becoming Done sets Progress to 100% (unless a progress is given), like the EOS follow-up.
  if ('status' in out && isDone(out.status) && !isDone(base?.status) && !(PATCHING_PROGRESS.key in values)) out[PATCHING_PROGRESS.key] = 100;
  out.identityKey =
    patchingKey({
      ipAddress: merged.ipAddress,
      ipAddressNormalized: merged.ipAddressNormalized,
      pluginName: merged.pluginName,
    }) ?? '';
  return out;
}

export const FIELD_KEYS = PATCHING_STORED_COLUMNS.map((c) => c.key);
const RAW_KEYS = Object.values(RAW_OF);
const COMPARE_KEYS = [...FIELD_KEYS, ...RAW_KEYS, PATCHING_PROGRESS.key];

/** Field-by-field changes (only keys present in `next`). */
export function diffPatching(before, next) {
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
  const plugin = v.pluginName ? String(v.pluginName) : null;
  const short = plugin && plugin.length > 80 ? `${plugin.slice(0, 77)}…` : plugin;
  return [v.ipAddress ? String(v.ipAddress) : null, short].filter(Boolean).join(' · ') || '(no IP Address or Plugin Name)';
}

/** Prisma data for create/update from parsed values (unknown keys dropped). */
export function toData(values) {
  const data = {};
  for (const key of [...FIELD_KEYS, ...RAW_KEYS, PATCHING_PROGRESS.key, 'ipAddressNormalized', 'identityKey']) if (key in values) data[key] = values[key];
  return data;
}

// ---------------------------------------------------------------------------
// Import: the same wizard as the EOS sheets since 2026-12-10 (modules/imports)
// ---------------------------------------------------------------------------

const isImportField = (key) => PATCHING_COLUMN.has(key);
const columnHeader = (key) => PATCHING_COLUMN.get(key)?.header ?? key;

/** Fields offered in the column mapping: the file columns A–O, then the follow-up. */
export function patchingImportFields() {
  return PATCHING_COLUMNS.map((c) => ({ key: c.key, label: c.header, sourceHeader: c.header, group: c.followUp ? 'patchingFollowUp' : 'patchingFile', type: c.type }));
}

/** Name of a value an import changes, as in the change history; the original date text is named after its column. */
export function patchingImportLabel(key) {
  const dateKey = Object.keys(RAW_OF).find((k) => RAW_OF[k] === key);
  return dateKey ? `${patchingFieldLabel(dateKey)} (as written)` : patchingFieldLabel(key);
}

export const countPatchingHeaders = (headers) => mapPatchingHeaders(headers).filter((h) => h.key).length;

/** Suggested mapping: saved choices, then the patching headers and their aliases. */
export function suggestPatchingMapping(headers, saved) {
  return suggestWithSaved(headers, saved, mapPatchingHeaders(headers), {
    isField: isImportField,
    // Count Days was removed on 2026-12-11: its column is suggested as Don't import.
    special: (a) => (a && REMOVED_PATCHING_HEADERS.has(normKey(a.header)) ? { targetField: SKIP_COLUMN, matchedBy: 'removed' } : null),
  });
}

export function validatePatchingMapping(columns) {
  const r = validateSheetMapping(columns, {
    isField: isImportField,
    labelOf: columnHeader,
    identifiers: ['ipAddress', 'pluginName'],
    identifierError: 'Map at least one identifier column: IP Address or Plugin Name.',
  });
  if (!columns.some((c) => c.targetField === 'firstSeen')) r.warnings.unshift({ level: 'WARNING', code: 'FIRST_SEEN_NOT_MAPPED', column: null, message: 'No column is mapped to First Seen. New findings will have no SLA due.' });
  return r;
}

/** Reads every row with the chosen mapping and compares it with the stored findings (IP Address + Plugin Name). */
export async function buildPatchingPreview(args) {
  const { batchId, file, sheetName, headerRow, columns, strategy } = args;
  const sheet = file.sheets.find((s) => s.name === sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found`);
  const mapped = chosenColumns(headersOf(sheet, headerRow), columns, isImportField);
  const { warnings } = validatePatchingMapping(columns);

  const existing = await prisma.patchingItem.findMany({ orderBy: { id: 'asc' } });
  const byKey = new Map();
  for (const e of existing) if (!byKey.has(e.identityKey)) byKey.set(e.identityKey, e);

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
      const col = PATCHING_COLUMN.get(m.key);
      const p = cell ? parsePatchingValue(col, cell.error ? cell.text : cell.value, cell.text) : { value: null };
      if (p.message) {
        const msg = cellMessage(col.header, m.label, p, cell?.text);
        if (p.problem === 'not-in-list') msg.code = m.key === 'status' ? 'UNMAPPED_STATUS' : 'UNKNOWN_TINDAK_LANJUT';
        messages.push(msg);
      }
      values[m.key] = p.value;
      if (RAW_OF[m.key]) values[RAW_OF[m.key]] = p.raw ?? null;
      // Blank cells keep existing values (decided on compare).
      if (p.value === null && !p.raw) values[`__blank_${m.key}`] = 1;
    }
    const conflict = doneConflict('PATCHING_STATUS', values.status, values.tindakLanjut);
    if (conflict) messages.push({ level: 'WARNING', code: 'DONE_TINDAK_LANJUT_MISMATCH', column: 'Status', message: `"${conflict.written}" does not match Tindak Lanjut "${values.tindakLanjut}"; saved as "${conflict.saved}".`, rawValue: conflict.written });
    const row = { rowNumber: r, status: 'NEW', label: labelOf(values), messages, diffs: [], matchedRecordIds: [], existingId: null, values: withDerived(values), sourceValues };
    if (!values.ipAddress && !values.pluginName) {
      row.status = 'FAILED';
      row.messages.unshift({ level: 'ERROR', code: 'MISSING_IDENTIFIER', column: null, message: 'Missing IP Address and Plugin Name: the finding cannot be identified and was not imported.' });
    } else if (!values.ipAddress || !values.pluginName) {
      row.messages.unshift({ level: 'WARNING', code: values.ipAddress ? 'MISSING_PLUGIN_NAME' : 'MISSING_IP', column: null, message: values.ipAddress ? 'Plugin Name is empty.' : 'IP Address is empty.' });
    }
    rows.push(row);
  }

  // Pass 2: duplicates within the file and comparison with the stored findings.
  const seen = new Map();
  for (const row of rows) {
    if (row.status === 'FAILED') continue;
    const key = String(row.values.identityKey);
    const first = seen.get(key);
    if (first !== undefined) {
      row.status = 'DUPLICATE_IN_FILE';
      row.messages.unshift({ level: 'WARNING', code: 'DUPLICATE_IN_FILE', column: null, message: `Same IP Address and Plugin Name as row ${first}; only the first occurrence is imported.` });
      continue;
    }
    seen.set(key, row.rowNumber);

    const target = byKey.get(key);
    if (!target) {
      stripBlankMarkers(row.values);
      continue;
    }
    row.existingId = target.id;
    row.matchedRecordIds = [target.id];
    // A blank cell never clears a stored value; clearing is done in the edit form.
    for (const k of Object.keys(row.values)) {
      if (!k.startsWith('__blank_')) continue;
      const field = k.slice('__blank_'.length);
      delete row.values[field];
      if (RAW_OF[field]) delete row.values[RAW_OF[field]];
    }
    stripBlankMarkers(row.values);
    delete row.values.ipAddressNormalized;
    delete row.values.identityKey;
    row.values = withDerived(row.values, target);
    // Same date as stored: keep the stored original text. A file exported from the app writes
    // dates in its own format, which made every row an "update" on its first re-import (fixed 2026-11-30).
    for (const [field, rawKey] of Object.entries(RAW_OF)) {
      if (field in row.values && stringifyValue(target [field]) === stringifyValue(row.values[field])) delete row.values[rawKey];
    }
    row.diffs = diffPatching(target, row.values);
    if (row.values.identityKey === target.identityKey) delete row.values.identityKey;
    row.status = row.diffs.length ? 'UPDATE' : 'UNCHANGED';
  }

  return { batchId, category: 'PATCHING', sheetName, headerRow, strategy, columns, batchMessages: [...warnings, BLANK_CELLS_KEEP], rows, emptyRowsIgnored, createdAt: Date.now() };
}

function stripBlankMarkers(values) {
  for (const k of Object.keys(values)) if (k.startsWith('__blank_')) delete values[k];
}

/** Writes the planned rows in one transaction, with each row's outcome and every message. */
export async function commitPatchingPreview(p, decisions, userId) {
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
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'SKIPPED', patchingItemId: row.existingId, message: skipReason(row, decision) });
        } else if (plan === 'UNCHANGED') {
          result.unchanged++;
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'UNCHANGED', patchingItemId: row.existingId, message: null });
        } else if (plan === 'INSERT') {
          const created = await tx.patchingItem.create({
            data: { ...toData(row.values), identityKey: String(row.values.identityKey ?? ''), origin: 'IMPORT', sourceRowNumber: row.rowNumber, createdById: userId, updatedById: userId },
            select: { id: true },
          });
          result.inserted++;
          result.affectedIds.push(created.id);
          for (const s of row.sourceValues) sourceRows.push({ patchingItemId: created.id, ...s });
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'INSERTED', patchingItemId: created.id, message: null });
        } else {
          await tx.patchingItem.update({ where: { id: row.existingId }, data: { ...toData(row.values), origin: 'IMPORT', sourceRowNumber: row.rowNumber, updatedById: userId } });
          result.updated++;
          result.affectedIds.push(row.existingId);
          replaceSourcesFor.push(row.existingId);
          for (const s of row.sourceValues) sourceRows.push({ patchingItemId: row.existingId, ...s });
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'UPDATED', patchingItemId: row.existingId, message: changedMessage(row.diffs, patchingImportLabel) });
        }
      }
      for (let i = 0; i < replaceSourcesFor.length; i += 1000) await tx.patchingSourceValue.deleteMany({ where: { patchingItemId: { in: replaceSourcesFor.slice(i, i + 1000) } } });
      for (let i = 0; i < sourceRows.length; i += 2000) await tx.patchingSourceValue.createMany({ data: sourceRows.slice(i, i + 2000) });
      await saveImportResults(tx, p, rowResults);
    },
    { timeout: 15 * 60_000, maxWait: 30_000 },
  );
  return result;
}
