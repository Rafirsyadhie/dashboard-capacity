import { FIELD_BY_KEY, SKIP_COLUMN } from '../../domain/fields.js';
import { doneConflict, resolveValue } from '../../domain/dropdowns.js';
import { getValueMaps } from '../../domain/mappings.js';
import { createRecord, diffRecord, FULL_RECORD_INCLUDE, prepareOsInput, updateRecord, WriterCache } from '../../domain/records/writer.js';
import { computeRecordKey } from '../../domain/records/writer.js';
import { parseDateCell } from '../../lib/dates.js';
import { normalizeIpv4 } from '../../lib/ip.js';
import { prisma } from '../../lib/prisma.js';
import { clean, cleanMultiline } from '../../lib/text.js';
import { columnLetter, headersOf } from './parser.js';

/** Previews of every import kind (EOS, Patching, Inventory), by import batch. */
const previews = new Map();
const TTL = 60 * 60_000;

export function storePreview(p) {
  for (const [k, v] of previews) if (Date.now() - v.createdAt > TTL) previews.delete(k);
  previews.set(p.batchId, p);
}
export const getPreview = (batchId) => previews.get(batchId);
export const dropPreview = (batchId) => previews.delete(batchId);

/** Validate the chosen mapping before reading rows. */
export function validateMapping(category, columns) {
  const errors = [];
  const warnings = [];
  const seen = new Map();
  for (const c of columns) {
    if (!c.targetField || c.targetField === SKIP_COLUMN) continue;
    const f = FIELD_BY_KEY.get(c.targetField);
    if (!f || !f.categories.includes(category)) {
      errors.push(`Column ${columnLetter(c.columnIndex)} "${c.header}" is mapped to an unknown field "${c.targetField}".`);
      continue;
    }
    if (seen.has(c.targetField)) errors.push(`"${f.label}" is mapped twice (columns "${seen.get(c.targetField)}" and "${c.header}").`);
    seen.set(c.targetField, c.header);
  }
  const mapped = new Set(columns.map((c) => c.targetField));
  if (!mapped.has('assetName') && !mapped.has('ipAddress') && !mapped.has('ipAddressNormalized') && !mapped.has('serialNumber')) {
    errors.push('Map at least one identifier column: Name, IP Address or Serial Number.');
  }
  if (!mapped.has('eosDate')) warnings.push({ level: 'WARNING', code: 'EOS_DATE_NOT_MAPPED', column: null, message: 'No column is mapped to the EOS date. Records will be imported without EOS dates.' });
  // OS and OS Version are separate in the app (decided 2026-11-25); the workbook's combined column is split.
  if (category === 'OS' && mapped.has('osNormalized')) {
    if (mapped.has('osName') || mapped.has('osVersion')) {
      warnings.push({ level: 'WARNING', code: 'OS_COLUMNS_BOTH', column: null, message: 'The file has both OS Normalized and OS / OS Version. OS and OS Version are used; OS Normalized is ignored (its cells are kept as original values).' });
    } else {
      warnings.push({ level: 'INFO', code: 'OS_SPLIT', column: null, message: 'OS Normalized (e.g. "Red Hat Enterprise Linux 7.9") is split automatically into OS and OS Version. A value equal to the stored one keeps any manual correction.' });
    }
  }
  if (category === 'DB' && !mapped.has('dbName')) warnings.push({ level: 'WARNING', code: 'DB_NAME_NOT_MAPPED', column: null, message: 'No column is mapped to DB Name; databases on the same server cannot be told apart.' });
  warnings.push(...columnChoiceMessages(columns));
  return { errors, warnings };
}

/** File-level messages about the columns set to Don't import, kept as original values only, or without a header. */
export function columnChoiceMessages(columns) {
  const out = [];
  const name = (c) => `"${c.header || `Column ${columnLetter(c.columnIndex)}`}"`;
  const skipped = columns.filter((c) => c.targetField === SKIP_COLUMN);
  if (skipped.length) out.push({ level: 'INFO', code: 'COLUMNS_NOT_IMPORTED', column: null, message: `${skipped.length} column(s) are not imported: ${skipped.map(name).join(', ')}.` });
  const unmapped = columns.filter((c) => !c.targetField && c.header);
  if (unmapped.length) {
    out.push({
      level: 'INFO',
      code: 'COLUMNS_PRESERVED_ONLY',
      column: null,
      message: `${unmapped.length} column(s) are not mapped to a field and will be preserved as original source values: ${unmapped.map(name).join(', ')}.`,
    });
  }
  const noHeader = columns.filter((c) => !c.header && c.targetField !== SKIP_COLUMN);
  if (noHeader.length) out.push({ level: 'WARNING', code: 'COLUMN_WITHOUT_HEADER', column: null, message: `${noHeader.length} column(s) have data but no header; their values are preserved under the column letter.` });
  return out;
}

function convert(f, cell, colLabel, msgs) {
  if (!cell || cell.text === null) return { value: null, raw: null };
  const raw = cell.text;
  if (cell.error && f.type !== 'text' && f.type !== 'longtext') {
    msgs.push({ level: 'WARNING', code: 'EXCEL_ERROR_VALUE', column: colLabel, message: `Excel error value ${cell.error} in ${f.label}; stored as empty, original kept.`, rawValue: raw });
    return { value: null, raw };
  }
  switch (f.type) {
    case 'date':
    case 'datetime': {
      const p = parseDateCell(cell.value ?? raw, f.type === 'datetime');
      if (p.status === 'ok') return { value: p.date, raw };
      if (p.status === 'empty') return { value: null, raw: null };
      msgs.push({ level: 'WARNING', code: 'INVALID_DATE', column: colLabel, message: `"${raw}" is not a recognised date for ${f.label}; stored as empty, original kept.`, rawValue: raw });
      return { value: null, raw };
    }
    case 'ip': {
      const n = normalizeIpv4(raw);
      if (n.normalized) return { value: n.normalized, raw };
      msgs.push({ level: 'WARNING', code: 'INVALID_IP', column: colLabel, message: `"${raw}" is not a valid IPv4 address for ${f.label}.`, rawValue: raw });
      return { value: null, raw };
    }
    case 'longtext':
      return { value: cleanMultiline(raw, 10_000), raw };
    default: {
      const v = clean(raw);
      if (v && f.maxLength && v.length > f.maxLength) {
        msgs.push({ level: 'WARNING', code: 'VALUE_TOO_LONG', column: colLabel, message: `${f.label} is longer than ${f.maxLength} characters and was shortened; the full text is kept in the source values.`, rawValue: raw });
        return { value: v.slice(0, f.maxLength), raw };
      }
      if (cell.error) msgs.push({ level: 'INFO', code: 'EXCEL_ERROR_VALUE', column: colLabel, message: `${f.label} contains the Excel error value ${cell.error}; kept as written.`, rawValue: raw });
      return { value: v, raw };
    }
  }
}

function rowLabel(input) {
  const v = input.values;
  const parts = [v.assetName, v.ipAddressNormalized ?? v.ipAddress, v.dbName, v.serialNumber].filter((x) => typeof x === 'string' && x);
  return parts.slice(0, 2).join(' · ') || '(no identifier)';
}

export async function buildPreview(args) {
  const { category, file, sheetName, headerRow, columns, strategy } = args;
  const sheet = file.sheets.find((s) => s.name === sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found`);
  const headers = headersOf(sheet, headerRow);
  const byIndex = new Map(columns.map((c) => [c.columnIndex, c]));
  const { warnings } = validateMapping(category, columns);
  const maps = await getValueMaps();

  const rows = [];
  let emptyRowsIgnored = 0;
  const seenKeys = new Map();

  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const cells = sheet.rows.get(r);
    if (!cells || cells.size === 0) {
      emptyRowsIgnored++;
      continue;
    }
    const msgs = [];
    const values = {};
    const raws = {};
    const sourceValues = [];
    const keepExisting = [];

    for (const h of headers) {
      const cell = cells.get(h.columnIndex);
      const colLabel = `${columnLetter(h.columnIndex)} ${h.header}`.trim();
      const choice = byIndex.get(h.columnIndex);
      // Don't import: no field and no original value.
      if (choice?.targetField === SKIP_COLUMN) continue;
      if (cell?.text) sourceValues.push({ columnIndex: h.columnIndex, sourceColumn: (h.header || `Column ${columnLetter(h.columnIndex)}`).slice(0, 255), rawValue: cell.text });
      if (!choice?.targetField) continue;
      const f = FIELD_BY_KEY.get(choice.targetField);
      if (!f) continue;
      const { value, raw } = convert(f, cell, colLabel, msgs);
      values[f.key] = value;
      if (value === null) keepExisting.push(f.key);
      if (f.type === 'date' || f.type === 'datetime') raws[f.key] = raw;
    }

    // Original vs normalised IP: derive the normalised value only when it is unambiguous.
    const original = typeof values.ipAddress === 'string' ? values.ipAddress : null;
    if (original) {
      const n = normalizeIpv4(original);
      if (n.method === 'invalid') msgs.push({ level: 'WARNING', code: 'INVALID_IP', column: 'IP Address', message: `Original IP "${original}" is not a valid IPv4 address (kept as written).`, rawValue: original });
      if (!values.ipAddressNormalized && n.normalized) {
        values.ipAddressNormalized = n.normalized;
        if (n.method === 'thousands-separated') msgs.push({ level: 'INFO', code: 'IP_DERIVED', column: 'IP Address', message: `Normalized IP ${n.normalized} derived from the Excel-converted value "${original}".` });
      }
    }
    if (columns.some((c) => c.targetField === 'eosDate') && !values.eosDate && !raws.eosDate) {
      msgs.push({ level: 'WARNING', code: 'MISSING_EOS_DATE', column: 'EOS date', message: 'EOS date is empty.' });
    }
    // Status and Tindak Lanjut not in the dropdown lists are kept as written and flagged (2026-12-09).
    if (typeof values.summaryStatus === 'string' && resolveValue('EOS_STATUS', values.summaryStatus, maps.dropdowns).kind === 'unknown') {
      msgs.push({ level: 'WARNING', code: 'UNMAPPED_STATUS', column: 'Summary Status', message: `Status "${values.summaryStatus}" is not in the list; it shows as "Unmapped status" until it is fixed in Settings → Dropdown lists.`, rawValue: values.summaryStatus });
    }
    if (typeof values.tindakLanjut === 'string' && resolveValue('EOS_TINDAK_LANJUT', values.tindakLanjut, maps.dropdowns).kind === 'unknown') {
      msgs.push({ level: 'WARNING', code: 'UNKNOWN_TINDAK_LANJUT', column: 'Tindak Lanjut', message: `Tindak Lanjut "${values.tindakLanjut}" is not in the list; it counts as undecided until it is fixed in Settings → Dropdown lists.`, rawValue: values.tindakLanjut });
    }
    // Done follows the Tindak Lanjut (2026-12-10): "Done Terminate" with Upgrade is saved as "Done Upgrade".
    const conflict = typeof values.summaryStatus === 'string' ? doneConflict('EOS_STATUS', values.summaryStatus, values.tindakLanjut, maps.dropdowns) : null;
    if (conflict) {
      msgs.push({ level: 'WARNING', code: 'DONE_TINDAK_LANJUT_MISMATCH', column: 'Summary Status', message: `"${conflict.written}" does not match Tindak Lanjut "${values.tindakLanjut}"; saved as "${conflict.saved}".`, rawValue: values.summaryStatus });
    }

    const input = {
      category,
      values,
      raws,
      sourceValues,
      provenance: { origin: 'IMPORT', sourceSheet: args.sourceSheet, sourceRowNumber: r, importBatchId: args.batchId },
    };
    const key = computeRecordKey(input);
    if (!key) {
      msgs.push({ level: 'ERROR', code: 'MISSING_IDENTIFIER', column: null, message: 'Row has no Name, IP address or serial number, so it cannot be identified.' });
      rows.push({ rowNumber: r, status: 'FAILED', label: '(no identifier)', messages: msgs, diffs: [], matchedRecordIds: [], input: null, keepExisting });
      continue;
    }
    const firstRow = seenKeys.get(key);
    if (firstRow !== undefined) {
      msgs.push({ level: 'WARNING', code: 'DUPLICATE_IN_FILE', column: null, message: `Same identifiers as row ${firstRow}; this row is skipped so the first occurrence wins.` });
      rows.push({ rowNumber: r, status: 'DUPLICATE_IN_FILE', label: rowLabel(input), messages: msgs, diffs: [], matchedRecordIds: [], input, keepExisting });
      continue;
    }
    seenKeys.set(key, r);
    rows.push({ rowNumber: r, status: 'NEW', label: rowLabel(input), messages: msgs, diffs: [], matchedRecordIds: [], input, keepExisting });
  }

  // Match against existing records of the same category.
  const keys = [...seenKeys.keys()];
  const existing = new Map();
  for (let i = 0; i < keys.length; i += 1000) {
    const found = await prisma.eosRecord.findMany({ where: { category, recordKey: { in: keys.slice(i, i + 1000) } }, select: { id: true, recordKey: true } });
    for (const f of found) existing.set(f.recordKey, [...(existing.get(f.recordKey) ?? []), f.id]);
  }
  const singleIds = [...existing.values()].filter((ids) => ids.length === 1).map((ids) => ids[0]);
  const full = new Map();
  for (let i = 0; i < singleIds.length; i += 500) {
    const recs = await prisma.eosRecord.findMany({ where: { id: { in: singleIds.slice(i, i + 500) } }, include: FULL_RECORD_INCLUDE });
    for (const rec of recs) full.set(rec.id, rec);
  }
  for (const row of rows) {
    if (row.status !== 'NEW' || !row.input) continue;
    const key = computeRecordKey(row.input);
    const ids = existing.get(key);
    if (!ids) continue;
    row.matchedRecordIds = ids;
    if (ids.length > 1) {
      row.status = 'CONFLICT';
      row.messages.push({ level: 'WARNING', code: 'MULTIPLE_MATCHES', column: null, message: `${ids.length} existing records share these identifiers (#${ids.join(', #')}). Review before importing.` });
      continue;
    }
    if (row.keepExisting.length) {
      // Blank or unreadable cells must not erase data that already exists.
      const values = { ...row.input.values };
      for (const k of row.keepExisting) delete values[k];
      row.input = { ...row.input, values };
    }
    row.input = prepareOsInput(row.input, full.get(ids[0]));
    const diffs = diffRecord(full.get(ids[0]), row.input);
    row.diffs = diffs;
    row.status = diffs.length ? 'UPDATE' : 'UNCHANGED';
  }

  return {
    batchId: args.batchId,
    category,
    sheetName,
    headerRow,
    strategy,
    columns,
    batchMessages: [...warnings, { level: 'INFO', code: 'BLANK_CELLS_KEEP', column: null, message: 'Blank or unreadable cells keep the existing values on updated records.' }],
    rows,
    emptyRowsIgnored,
    createdAt: Date.now(),
  };
}

/** A row with a warning or an error: the review step's "Rows with warnings or errors". */
export const hasIssue = (r) => r.messages.some((m) => m.level !== 'INFO');

export function summarize(p) {
  const count = (s) => p.rows.filter((r) => r.status === s).length;
  return {
    totalRows: p.rows.length,
    emptyRowsIgnored: p.emptyRowsIgnored,
    new: count('NEW'),
    update: count('UPDATE'),
    unchanged: count('UNCHANGED'),
    conflict: count('CONFLICT'),
    duplicateInFile: count('DUPLICATE_IN_FILE'),
    failed: count('FAILED'),
    rowsWithWarnings: p.rows.filter((r) => r.messages.some((m) => m.level === 'WARNING')).length,
    rowsWithIssues: p.rows.filter(hasIssue).length,
    errors: p.rows.reduce((n, r) => n + r.messages.filter((m) => m.level === 'ERROR').length, 0),
    warnings: p.rows.reduce((n, r) => n + r.messages.filter((m) => m.level === 'WARNING').length, 0),
  };
}

/** What will happen to a row given the strategy and any per-row decision. */
export function plannedOutcome(row, strategy, decision) {
  switch (row.status) {
    case 'FAILED':
      return 'FAIL';
    case 'DUPLICATE_IN_FILE':
      return 'SKIP';
    case 'NEW':
      return decision === 'skip' ? 'SKIP' : 'INSERT';
    case 'UNCHANGED':
      return 'UNCHANGED';
    case 'UPDATE':
      if (decision === 'skip') return 'SKIP';
      if (decision === 'apply') return 'UPDATE';
      return strategy === 'UPSERT' ? 'UPDATE' : 'SKIP';
    case 'CONFLICT':
      return decision === 'insert' ? 'INSERT' : 'SKIP';
  }
}

export async function commitPreview(p, decisions, userId) {
  const maps = await getValueMaps();
  const cache = new WriterCache();
  const result = { inserted: 0, updated: 0, unchanged: 0, skipped: 0, failed: 0, affectedRecordIds: [] };
  const rowResults = [];

  await prisma.$transaction(
    async (tx) => {
      for (const row of p.rows) {
        const plan = plannedOutcome(row, p.strategy, decisions[row.rowNumber]);
        const firstError = row.messages.find((m) => m.level === 'ERROR')?.message ?? null;
        if (plan === 'FAIL') {
          result.failed++;
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'FAILED', eosRecordId: null, message: firstError });
        } else if (plan === 'SKIP') {
          result.skipped++;
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'SKIPPED', eosRecordId: row.matchedRecordIds[0] ?? null, message: skipReason(row, decisions[row.rowNumber]) });
        } else if (plan === 'UNCHANGED') {
          result.unchanged++;
          await tx.eosRecord.update({ where: { id: row.matchedRecordIds[0] }, data: { lastImportBatchId: p.batchId } });
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'UNCHANGED', eosRecordId: row.matchedRecordIds[0], message: null });
        } else if (plan === 'INSERT') {
          const id = await createRecord(tx, row.input, { userId, maps, cache });
          result.inserted++;
          result.affectedRecordIds.push(id);
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'INSERTED', eosRecordId: id, message: null });
        } else {
          const existing = await tx.eosRecord.findUniqueOrThrow({ where: { id: row.matchedRecordIds[0] }, include: FULL_RECORD_INCLUDE });
          const diffs = await updateRecord(tx, existing, row.input, { userId, maps, cache });
          result.updated++;
          result.affectedRecordIds.push(existing.id);
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'UPDATED', eosRecordId: existing.id, message: `${diffs.length} field(s) changed: ${diffs.map((d) => d.field).join(', ')}`.slice(0, 1000) });
        }
      }

      await saveImportResults(tx, p, rowResults);
    },
    { timeout: 15 * 60_000, maxWait: 30_000 },
  );
  return result;
}

/** Why a row was skipped, for its row outcome (every import kind). */
export function skipReason(row, decision) {
  if (row.status === 'DUPLICATE_IN_FILE') return 'Duplicate of an earlier row in the file';
  if (row.status === 'CONFLICT') return 'Several existing records match; skipped for review';
  if (decision === 'skip') return 'Skipped by reviewer';
  return 'Existing record kept (strategy: insert new records only / review)';
}

/** Stores each row's outcome and every message of the preview with the import batch. */
export async function saveImportResults(tx, p, rowResults) {
  for (let i = 0; i < rowResults.length; i += 1000) await tx.importRowResult.createMany({ data: rowResults.slice(i, i + 1000).map((r) => ({ ...r, batchId: p.batchId })) });
  const logs = [
    ...p.batchMessages.map((m) => ({ batchId: p.batchId, rowNumber: null, level: m.level, code: m.code, columnName: m.column, message: m.message.slice(0, 1000), rawValue: m.rawValue ?? null })),
    ...p.rows.flatMap((r) =>
      r.messages.map((m) => ({ batchId: p.batchId, rowNumber: r.rowNumber, level: m.level, code: m.code, columnName: m.column?.slice(0, 255) ?? null, message: m.message.slice(0, 1000), rawValue: m.rawValue ?? null })),
    ),
  ];
  for (let i = 0; i < logs.length; i += 1000) await tx.importLog.createMany({ data: logs.slice(i, i + 1000) });
}
