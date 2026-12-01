import { randomUUID } from 'node:crypto';
import type { PatchingItem, Prisma } from '@prisma/client';
import { parseNumberCell } from '../../domain/inventory';
import { isDoneStatus, mapPatchingHeaders, PATCHING_COLUMN, PATCHING_PROGRESS, PATCHING_STORED_COLUMNS, patchingKey, RAW_OF, type PatchingColumn } from '../../domain/patching';
import { stringifyValue, type FieldChange } from '../../lib/audit';
import { isExcelError, parseDateCell } from '../../lib/dates';
import { normalizeIpv4 } from '../../lib/ip';
import { prisma } from '../../lib/prisma';
import { clean, cleanMultiline } from '../../lib/text';
import { columnLetter, guessHeaderRow, headersOf, type ParsedFile, type SheetGrid } from '../imports/parser';

/** Values of one patching row as stored (keys of PATCHING_STORED_COLUMNS plus derived fields). */
export type PatchingValues = Partial<Record<string, string | number | Date | null>>;

export type Problem = 'excel-error' | 'too-long' | 'invalid-ip' | 'invalid-date' | 'invalid-number' | 'not-integer';

export interface ParsedValue {
  value: string | number | Date | null;
  /** Original text of a date cell (kept even when it is not a valid date). */
  raw?: string | null;
  problem?: Problem;
  message?: string;
}

/** Convert one cell / form value into the stored value for a column. */
export function parsePatchingValue(col: PatchingColumn, input: unknown, text?: string | null): ParsedValue {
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
      let problem: Problem | undefined;
      let message: string | undefined;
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
      return { value: v, problem, message };
    }
  }
}

/** Derived fields: normalised IP and the duplicate-detection key. */
export function withDerived(values: PatchingValues, base?: Partial<PatchingItem>): PatchingValues {
  const out = { ...values };
  if ('ipAddress' in values) out.ipAddressNormalized = normalizeIpv4((values.ipAddress as string | null) ?? null).normalized;
  const merged = { ...base, ...out } as Record<string, unknown>;
  // Status becoming Done sets Progress to 100% (unless a progress is given), like the EOS follow-up.
  if ('status' in values && isDoneStatus(values.status) && !isDoneStatus(base?.status) && !(PATCHING_PROGRESS.key in values)) out[PATCHING_PROGRESS.key] = 100;
  out.identityKey =
    patchingKey({
      ipAddress: merged.ipAddress as string | null,
      ipAddressNormalized: merged.ipAddressNormalized as string | null,
      pluginName: merged.pluginName as string | null,
    }) ?? '';
  return out;
}

export const FIELD_KEYS = PATCHING_STORED_COLUMNS.map((c) => c.key);
const RAW_KEYS = Object.values(RAW_OF);
const COMPARE_KEYS = [...FIELD_KEYS, ...RAW_KEYS, PATCHING_PROGRESS.key];

/** Field-by-field changes (only keys present in `next`). */
export function diffPatching(before: Partial<PatchingItem> | Record<string, unknown>, next: PatchingValues): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const key of COMPARE_KEYS) {
    if (!(key in next)) continue;
    const oldValue = stringifyValue((before as Record<string, unknown>)[key]);
    const newValue = stringifyValue(next[key]);
    if (oldValue !== newValue) changes.push({ field: key, oldValue, newValue });
  }
  return changes;
}

export function labelOf(v: { pluginName?: unknown; ipAddress?: unknown }): string {
  const plugin = v.pluginName ? String(v.pluginName) : null;
  const short = plugin && plugin.length > 80 ? `${plugin.slice(0, 77)}…` : plugin;
  return [v.ipAddress ? String(v.ipAddress) : null, short].filter(Boolean).join(' · ') || '(no IP Address or Plugin Name)';
}

/** Prisma data for create/update from parsed values (unknown keys dropped). */
export function toData(values: PatchingValues): Prisma.PatchingItemUncheckedUpdateInput {
  const data: Record<string, unknown> = {};
  for (const key of [...FIELD_KEYS, ...RAW_KEYS, PATCHING_PROGRESS.key, 'ipAddressNormalized', 'identityKey']) if (key in values) data[key] = values[key];
  return data as Prisma.PatchingItemUncheckedUpdateInput;
}

// ---------------------------------------------------------------------------
// Import preview
// ---------------------------------------------------------------------------

export type RowOutcome = 'NEW' | 'UPDATE' | 'UNCHANGED' | 'SKIPPED' | 'FAILED' | 'DUPLICATE';

export interface PreviewMessage {
  level: 'error' | 'warning';
  text: string;
}

export interface PreviewRow {
  rowNumber: number;
  outcome: RowOutcome;
  label: string;
  existingId: number | null;
  values: PatchingValues;
  sourceValues: { columnIndex: number; sourceColumn: string; rawValue: string | null }[];
  changes: FieldChange[];
  messages: PreviewMessage[];
}

export interface ImportOptions {
  mode: 'UPSERT' | 'INSERT_ONLY';
}

export interface PatchingPreview {
  token: string;
  userId: number;
  createdAt: number;
  fileName: string;
  sheetName: string;
  headerRow: number;
  options: ImportOptions;
  columns: { columnIndex: number; letter: string; header: string; key: string | null; label: string | null }[];
  rows: PreviewRow[];
}

const TTL = 30 * 60_000;
const previews = new Map<string, PatchingPreview>();

export function storePreview(p: PatchingPreview) {
  for (const [k, v] of previews) if (Date.now() - v.createdAt > TTL || v.userId === p.userId) previews.delete(k);
  previews.set(p.token, p);
}
export function getPreview(token: string, userId: number): PatchingPreview | null {
  const p = previews.get(token);
  if (!p || p.userId !== userId || Date.now() - p.createdAt > TTL) return null;
  return p;
}
export const dropPreview = (token: string) => previews.delete(token);

/** The sheet whose header row recognises the most patching columns. */
export function pickSheet(file: ParsedFile, sheetName?: string): { sheet: SheetGrid; headerRow: number; recognised: number } | null {
  const candidates = file.sheets.filter((s) => s.rowCount > 0 && (!sheetName || s.name === sheetName));
  let best: { sheet: SheetGrid; headerRow: number; recognised: number } | null = null;
  for (const sheet of candidates) {
    const rowsToTry = [...new Set([guessHeaderRow(sheet), 1, 2, 3, 4, 5])].filter((r) => r <= sheet.rowCount);
    for (const headerRow of rowsToTry) {
      const recognised = mapPatchingHeaders(headersOf(sheet, headerRow)).filter((h) => h.key).length;
      if (!best || recognised > best.recognised) best = { sheet, headerRow, recognised };
    }
  }
  return best;
}

export async function buildPreview(args: { file: ParsedFile; fileName: string; userId: number; sheetName?: string; options: ImportOptions }): Promise<PatchingPreview | { error: string }> {
  const picked = pickSheet(args.file, args.sheetName);
  if (!picked || picked.recognised === 0) {
    return { error: 'No patching columns were recognised. The header row must contain columns such as IP Address, App Name, Plugin Name, Solution and First Seen (download the template).' };
  }
  const { sheet, headerRow } = picked;
  const mapped = mapPatchingHeaders(headersOf(sheet, headerRow));
  if (!mapped.some((m) => m.key === 'ipAddress' || m.key === 'pluginName')) {
    return { error: 'The sheet needs an IP Address or a Plugin Name column to identify each finding.' };
  }

  const existing = await prisma.patchingItem.findMany({ orderBy: { id: 'asc' } });
  const byKey = new Map<string, PatchingItem>();
  for (const e of existing) if (!byKey.has(e.identityKey)) byKey.set(e.identityKey, e);

  // Pass 1: parse every row.
  const parsedRows: PreviewRow[] = [];
  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const cells = sheet.rows.get(r);
    if (!cells || [...cells.values()].every((c) => !c.text || !c.text.trim())) continue;
    const values: PatchingValues = {};
    const messages: PreviewMessage[] = [];
    const sourceValues: PreviewRow['sourceValues'] = [];
    for (const m of mapped) {
      const cell = cells.get(m.columnIndex);
      if (cell?.text) sourceValues.push({ columnIndex: m.columnIndex, sourceColumn: (m.header || columnLetter(m.columnIndex)).slice(0, 255), rawValue: cell.text });
      if (!m.key) continue;
      const col = PATCHING_COLUMN.get(m.key)!;
      // Computed by the app (Count Days): the cell is only kept as an original value.
      if (col.computed) continue;
      const p = cell ? parsePatchingValue(col, cell.error ? cell.text : cell.value, cell.text) : { value: null };
      if (p.message) messages.push({ level: 'warning', text: p.message });
      values[m.key] = p.value;
      if (RAW_OF[m.key]) values[RAW_OF[m.key]] = p.raw ?? null;
      // Blank cells keep existing values (decided on compare).
      if (p.value === null && !p.raw) values[`__blank_${m.key}`] = 1;
    }
    const row: PreviewRow = { rowNumber: r, outcome: 'NEW', label: labelOf(values), existingId: null, values: withDerived(values), sourceValues, changes: [], messages };
    if (!values.ipAddress && !values.pluginName) {
      row.outcome = 'FAILED';
      row.messages.unshift({ level: 'error', text: 'Missing IP Address and Plugin Name: the finding cannot be identified and was not imported.' });
    } else if (!values.ipAddress || !values.pluginName) {
      row.messages.unshift({ level: 'warning', text: values.ipAddress ? 'Plugin Name is empty.' : 'IP Address is empty.' });
    }
    parsedRows.push(row);
  }

  // Pass 2: duplicates within the file and comparison with existing rows.
  const seen = new Map<string, number>();
  for (const row of parsedRows) {
    if (row.outcome === 'FAILED') continue;
    const key = String(row.values.identityKey);
    const first = seen.get(key);
    if (first !== undefined) {
      row.outcome = 'DUPLICATE';
      row.messages.unshift({ level: 'warning', text: `Same IP Address and Plugin Name as row ${first}; only the first occurrence is imported.` });
      continue;
    }
    seen.set(key, row.rowNumber);

    const target = byKey.get(key);
    if (!target) {
      row.outcome = 'NEW';
      stripBlankMarkers(row.values);
      continue;
    }
    row.existingId = target.id;
    if (args.options.mode === 'INSERT_ONLY') {
      row.outcome = 'SKIPPED';
      stripBlankMarkers(row.values);
      continue;
    }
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
      if (field in row.values && stringifyValue((target as Record<string, unknown>)[field]) === stringifyValue(row.values[field])) delete row.values[rawKey];
    }
    row.changes = diffPatching(target, row.values);
    if (row.values.identityKey === target.identityKey) delete row.values.identityKey;
    row.outcome = row.changes.length ? 'UPDATE' : 'UNCHANGED';
  }

  const preview: PatchingPreview = {
    token: randomUUID(),
    userId: args.userId,
    createdAt: Date.now(),
    fileName: args.fileName,
    sheetName: sheet.name,
    headerRow,
    options: args.options,
    columns: mapped.map((m) => ({ columnIndex: m.columnIndex, letter: columnLetter(m.columnIndex), header: m.header, key: m.key, label: m.key ? PATCHING_COLUMN.get(m.key)!.header : null })),
    rows: parsedRows,
  };
  storePreview(preview);
  return preview;
}

function stripBlankMarkers(values: PatchingValues) {
  for (const k of Object.keys(values)) if (k.startsWith('__blank_')) delete values[k];
}

export function summarizePreview(p: PatchingPreview) {
  const counts: Record<RowOutcome, number> = { NEW: 0, UPDATE: 0, UNCHANGED: 0, SKIPPED: 0, FAILED: 0, DUPLICATE: 0 };
  let warnings = 0;
  for (const r of p.rows) {
    counts[r.outcome]++;
    warnings += r.messages.filter((m) => m.level === 'warning').length;
  }
  return { rows: p.rows.length, ...counts, warnings };
}

/** Writes a preview in one transaction. Returns the counts that were applied. */
export async function commitPreview(p: PatchingPreview, userId: number) {
  const counts = { created: 0, updated: 0 };
  await prisma.$transaction(
    async (tx) => {
      const sourceRows: Prisma.PatchingSourceValueCreateManyInput[] = [];
      const replaceSourcesFor: number[] = [];
      for (const row of p.rows) {
        if (row.outcome === 'NEW') {
          const created = await tx.patchingItem.create({
            data: { ...(toData(row.values) as Prisma.PatchingItemUncheckedCreateInput), identityKey: String(row.values.identityKey ?? ''), origin: 'IMPORT', sourceRowNumber: row.rowNumber, createdById: userId, updatedById: userId },
            select: { id: true },
          });
          counts.created++;
          for (const s of row.sourceValues) sourceRows.push({ patchingItemId: created.id, ...s });
        } else if (row.outcome === 'UPDATE' && row.existingId) {
          await tx.patchingItem.update({ where: { id: row.existingId }, data: { ...toData(row.values), origin: 'IMPORT', sourceRowNumber: row.rowNumber, updatedById: userId } });
          counts.updated++;
          replaceSourcesFor.push(row.existingId);
          for (const s of row.sourceValues) sourceRows.push({ patchingItemId: row.existingId, ...s });
        }
      }
      for (let i = 0; i < replaceSourcesFor.length; i += 1000) await tx.patchingSourceValue.deleteMany({ where: { patchingItemId: { in: replaceSourcesFor.slice(i, i + 1000) } } });
      for (let i = 0; i < sourceRows.length; i += 2000) await tx.patchingSourceValue.createMany({ data: sourceRows.slice(i, i + 2000) });
    },
    { timeout: 15 * 60_000, maxWait: 30_000 },
  );
  return counts;
}
