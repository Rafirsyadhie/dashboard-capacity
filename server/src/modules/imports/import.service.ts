import type { EosCategory, ImportLogLevel, ImportStrategy } from '@prisma/client';
import { FIELD_BY_KEY, isWorkbookNoteHeader, SNAPSHOT_TARGET, type FieldDef } from '../../domain/fields';
import { getValueMaps, isStatusMapped, mapMitigation, type ValueMaps } from '../../domain/mappings';
import { createRecord, diffRecord, FULL_RECORD_INCLUDE, prepareOsInput, updateRecord, WriterCache, type FieldDiff, type FullRecord, type RecordInput } from '../../domain/records/writer';
import { computeRecordKey } from '../../domain/records/writer';
import { applyHwModelRef, loadHwModelRefs, type HwModelRefs } from '../../domain/hardware-models';
import { parseDateCell, parseSnapshotHeader, toIsoDate } from '../../lib/dates';
import { normalizeIpv4 } from '../../lib/ip';
import { prisma } from '../../lib/prisma';
import { clean, cleanMultiline } from '../../lib/text';
import { columnLetter, headersOf, type ParsedFile } from './parser';

export interface ColumnChoice {
  columnIndex: number;
  header: string;
  targetField: string | null;
}

export interface RowMessage {
  level: ImportLogLevel;
  code: string;
  column: string | null;
  message: string;
  rawValue?: string | null;
}

export type RowStatus = 'NEW' | 'UPDATE' | 'UNCHANGED' | 'CONFLICT' | 'DUPLICATE_IN_FILE' | 'FAILED';

export interface PreviewRow {
  rowNumber: number;
  status: RowStatus;
  label: string;
  messages: RowMessage[];
  diffs: FieldDiff[];
  matchedRecordIds: number[];
  input: RecordInput | null;
  /** Fields whose cell was blank or unreadable (they always keep existing values on update). */
  keepExisting: string[];
}

export interface Preview {
  batchId: number;
  category: EosCategory;
  sheetName: string;
  headerRow: number;
  strategy: ImportStrategy;
  columns: ColumnChoice[];
  batchMessages: RowMessage[];
  rows: PreviewRow[];
  emptyRowsIgnored: number;
  createdAt: number;
}

const previews = new Map<number, Preview>();
const TTL = 60 * 60_000;

export function storePreview(p: Preview) {
  for (const [k, v] of previews) if (Date.now() - v.createdAt > TTL) previews.delete(k);
  previews.set(p.batchId, p);
}
export const getPreview = (batchId: number) => previews.get(batchId);
export const dropPreview = (batchId: number) => previews.delete(batchId);

/** Validate the chosen mapping before reading rows. */
export function validateMapping(category: EosCategory, columns: ColumnChoice[]): { errors: string[]; warnings: RowMessage[] } {
  const errors: string[] = [];
  const warnings: RowMessage[] = [];
  const seen = new Map<string, string>();
  for (const c of columns) {
    if (!c.targetField) continue;
    if (c.targetField === SNAPSHOT_TARGET) {
      if (!parseSnapshotHeader(c.header)) errors.push(`Column ${columnLetter(c.columnIndex)} "${c.header}" is mapped as a dated snapshot but its header has no "per DDMMYY" date.`);
      continue;
    }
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
  const notes = columns.filter((c) => !c.targetField && c.header && isWorkbookNoteHeader(c.header));
  if (notes.length) {
    warnings.push({
      level: 'INFO',
      code: 'NOTE_COLUMNS_SKIPPED',
      column: null,
      message: `${notes.length} workbook note column(s) are not imported: ${notes.map((c) => `"${c.header}"`).join(', ')}.`,
    });
  }
  const unmapped = columns.filter((c) => !c.targetField && c.header && !isWorkbookNoteHeader(c.header));
  if (unmapped.length) {
    warnings.push({
      level: 'INFO',
      code: 'COLUMNS_PRESERVED_ONLY',
      column: null,
      message: `${unmapped.length} column(s) are not mapped to a field and will be preserved as original source values: ${unmapped.map((c) => `"${c.header}"`).join(', ')}.`,
    });
  }
  const noHeader = columns.filter((c) => !c.header);
  if (noHeader.length) warnings.push({ level: 'WARNING', code: 'COLUMN_WITHOUT_HEADER', column: null, message: `${noHeader.length} column(s) have data but no header; their values are preserved under the column letter.` });
  return { errors, warnings };
}

function convert(f: FieldDef, cell: { value: unknown; text: string | null; error?: string } | undefined, colLabel: string, msgs: RowMessage[]): { value: string | Date | null; raw: string | null } {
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

function rowLabel(input: RecordInput): string {
  const v = input.values;
  const parts = [v.assetName, v.ipAddressNormalized ?? v.ipAddress, v.dbName, v.serialNumber].filter((x) => typeof x === 'string' && x) as string[];
  return parts.slice(0, 2).join(' · ') || '(no identifier)';
}

export async function buildPreview(args: {
  batchId: number;
  category: EosCategory;
  file: ParsedFile;
  sheetName: string;
  headerRow: number;
  columns: ColumnChoice[];
  strategy: ImportStrategy;
  sourceSheet: string;
}): Promise<Preview> {
  const { category, file, sheetName, headerRow, columns, strategy } = args;
  const sheet = file.sheets.find((s) => s.name === sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found`);
  const headers = headersOf(sheet, headerRow);
  const byIndex = new Map(columns.map((c) => [c.columnIndex, c]));
  const { warnings } = validateMapping(category, columns);
  const maps: ValueMaps = await getValueMaps();

  const rows: PreviewRow[] = [];
  let emptyRowsIgnored = 0;
  const seenKeys = new Map<string, number>();

  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const cells = sheet.rows.get(r);
    if (!cells || cells.size === 0) {
      emptyRowsIgnored++;
      continue;
    }
    const msgs: RowMessage[] = [];
    const values: RecordInput['values'] = {};
    const raws: NonNullable<RecordInput['raws']> = {};
    const snapshots: NonNullable<RecordInput['snapshots']> = [];
    const sourceValues: NonNullable<RecordInput['sourceValues']> = [];
    const keepExisting: string[] = [];

    for (const h of headers) {
      const cell = cells.get(h.columnIndex);
      const colLabel = `${columnLetter(h.columnIndex)} ${h.header}`.trim();
      if (cell?.text && !(h.header && isWorkbookNoteHeader(h.header))) sourceValues.push({ columnIndex: h.columnIndex, sourceColumn: (h.header || `Column ${columnLetter(h.columnIndex)}`).slice(0, 255), rawValue: cell.text });
      const choice = byIndex.get(h.columnIndex);
      if (!choice?.targetField) continue;
      if (choice.targetField === SNAPSHOT_TARGET) {
        const snap = parseSnapshotHeader(h.header);
        const statusValue = clean(cell?.text, 150);
        if (snap && statusValue !== null) snapshots.push({ sourceColumn: h.header.slice(0, 255), snapshotDate: snap.date, statusValue });
        continue;
      }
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
    if (typeof values.summaryStatus === 'string' && !isStatusMapped(maps, values.summaryStatus)) {
      msgs.push({ level: 'WARNING', code: 'UNMAPPED_STATUS', column: 'Summary Status', message: `Status "${values.summaryStatus}" has no mapping yet; it will show as "Unmapped status" until one is added in Settings.`, rawValue: values.summaryStatus });
    }
    if (typeof values.tindakLanjut === 'string' && mapMitigation(maps, values.tindakLanjut) === 'UNDECIDED') {
      msgs.push({ level: 'WARNING', code: 'UNKNOWN_TINDAK_LANJUT', column: 'Tindak Lanjut', message: `Tindak Lanjut "${values.tindakLanjut}" is not Upgrade, Terminate or Manage; treated as undecided until mapped.`, rawValue: values.tindakLanjut });
    }

    const input: RecordInput = {
      category,
      values,
      raws,
      snapshots,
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
  const existing = new Map<string, number[]>();
  for (let i = 0; i < keys.length; i += 1000) {
    const found = await prisma.eosRecord.findMany({ where: { category, recordKey: { in: keys.slice(i, i + 1000) } }, select: { id: true, recordKey: true } });
    for (const f of found) existing.set(f.recordKey, [...(existing.get(f.recordKey) ?? []), f.id]);
  }
  const hwRefs = category === 'HW' ? await loadHwModelRefs(prisma) : null;
  const singleIds = [...existing.values()].filter((ids) => ids.length === 1).map((ids) => ids[0]);
  const full = new Map<number, FullRecord>();
  for (let i = 0; i < singleIds.length; i += 500) {
    const recs = await prisma.eosRecord.findMany({ where: { id: { in: singleIds.slice(i, i + 500) } }, include: FULL_RECORD_INCLUDE });
    for (const rec of recs) full.set(rec.id, rec);
  }
  for (const row of rows) {
    if (row.status !== 'NEW' || !row.input) continue;
    const key = computeRecordKey(row.input)!;
    const ids = existing.get(key);
    if (!ids) {
      if (hwRefs) applyModelReference(row, null, hwRefs);
      continue;
    }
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
    if (hwRefs) applyModelReference(row, full.get(ids[0])!, hwRefs);
    const diffs = diffRecord(full.get(ids[0])!, row.input);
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
    batchMessages: [...warnings, { level: 'INFO' as const, code: 'BLANK_CELLS_KEEP', column: null, message: 'Blank or unreadable cells keep the existing values on updated records.' }],
    rows,
    emptyRowsIgnored,
    createdAt: Date.now(),
  };
}

/**
 * EOS Hardware: a model listed in the hardware model reference determines the EOS date
 * (decided 2026-11-26). The row says so when the file's date is empty or different.
 */
function applyModelReference(row: PreviewRow, existing: FullRecord | null, refs: HwModelRefs) {
  const fileHadDate = row.input!.values.eosDate instanceof Date;
  const { input, ref, replaced } = applyHwModelRef(row.input!, existing, refs);
  if (!ref) return;
  row.input = input;
  const date = toIsoDate(ref.eosDate);
  if (replaced) {
    row.messages.push({ level: 'INFO', code: 'EOS_FROM_MODEL', column: 'EOS date', message: `EOS date ${toIsoDate(replaced)} in the file is replaced by ${date} from the hardware model reference (${ref.model}).` });
  } else if (!fileHadDate) {
    row.messages = row.messages.filter((m) => m.code !== 'MISSING_EOS_DATE');
    if (existing && toIsoDate(existing.eosDate) === date) return;
    row.messages.push({ level: 'INFO', code: 'EOS_FROM_MODEL', column: 'EOS date', message: `EOS date ${date} taken from the hardware model reference (${ref.model}).` });
  }
}

export function summarize(p: Preview) {
  const count = (s: RowStatus) => p.rows.filter((r) => r.status === s).length;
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
    errors: p.rows.reduce((n, r) => n + r.messages.filter((m) => m.level === 'ERROR').length, 0),
    warnings: p.rows.reduce((n, r) => n + r.messages.filter((m) => m.level === 'WARNING').length, 0),
  };
}

export type Decision = 'apply' | 'skip' | 'insert';

/** What will happen to a row given the strategy and any per-row decision. */
export function plannedOutcome(row: PreviewRow, strategy: ImportStrategy, decision?: Decision): 'INSERT' | 'UPDATE' | 'UNCHANGED' | 'SKIP' | 'FAIL' {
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

export interface CommitResult {
  inserted: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failed: number;
  affectedRecordIds: number[];
}

export async function commitPreview(p: Preview, decisions: Record<number, Decision>, userId: number): Promise<CommitResult> {
  const maps = await getValueMaps();
  const cache = new WriterCache();
  const result: CommitResult = { inserted: 0, updated: 0, unchanged: 0, skipped: 0, failed: 0, affectedRecordIds: [] };
  const rowResults: { rowNumber: number; outcome: 'INSERTED' | 'UPDATED' | 'UNCHANGED' | 'SKIPPED' | 'FAILED'; eosRecordId: number | null; message: string | null }[] = [];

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
          const why =
            row.status === 'DUPLICATE_IN_FILE' ? 'Duplicate of an earlier row in the file' : row.status === 'CONFLICT' ? 'Several existing records match; skipped for review' : decisions[row.rowNumber] === 'skip' ? 'Skipped by reviewer' : 'Existing record kept (strategy: insert new records only / review)';
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'SKIPPED', eosRecordId: row.matchedRecordIds[0] ?? null, message: why });
        } else if (plan === 'UNCHANGED') {
          result.unchanged++;
          await tx.eosRecord.update({ where: { id: row.matchedRecordIds[0] }, data: { lastImportBatchId: p.batchId } });
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'UNCHANGED', eosRecordId: row.matchedRecordIds[0], message: null });
        } else if (plan === 'INSERT') {
          const id = await createRecord(tx, row.input!, { userId, maps, cache });
          result.inserted++;
          result.affectedRecordIds.push(id);
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'INSERTED', eosRecordId: id, message: null });
        } else {
          const existing = await tx.eosRecord.findUniqueOrThrow({ where: { id: row.matchedRecordIds[0] }, include: FULL_RECORD_INCLUDE });
          const diffs = await updateRecord(tx, existing, row.input!, { userId, maps, cache });
          result.updated++;
          result.affectedRecordIds.push(existing.id);
          rowResults.push({ rowNumber: row.rowNumber, outcome: 'UPDATED', eosRecordId: existing.id, message: `${diffs.length} field(s) changed: ${diffs.map((d) => d.field).join(', ')}`.slice(0, 1000) });
        }
      }

      await tx.importRowResult.createMany({ data: rowResults.map((r) => ({ ...r, batchId: p.batchId })) });
      const logs = [
        ...p.batchMessages.map((m) => ({ batchId: p.batchId, rowNumber: null, level: m.level, code: m.code, columnName: m.column, message: m.message.slice(0, 1000), rawValue: m.rawValue ?? null })),
        ...p.rows.flatMap((r) =>
          r.messages.map((m) => ({ batchId: p.batchId, rowNumber: r.rowNumber, level: m.level, code: m.code, columnName: m.column?.slice(0, 255) ?? null, message: m.message.slice(0, 1000), rawValue: m.rawValue ?? null })),
        ),
      ];
      for (let i = 0; i < logs.length; i += 1000) await tx.importLog.createMany({ data: logs.slice(i, i + 1000) });
    },
    { timeout: 15 * 60_000, maxWait: 30_000 },
  );
  return result;
}
