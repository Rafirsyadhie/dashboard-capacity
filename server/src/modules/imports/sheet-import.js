import { SKIP_COLUMN } from '../../domain/fields.js';
import { normKey } from '../../lib/text.js';
import { columnChoiceMessages } from './import.service.js';
import { columnLetter, guessHeaderRow, headersOf } from './parser.js';

/**
 * Shared by the Patching and Inventory imports, which use the same wizard as the EOS sheets since
 * 2026-12-10: each column list recognises its own headers, and the team can change every column's
 * Store as choice (a field, Keep as original value only, or Don't import) before the rows are read.
 */

/**
 * Suggested mapping: a saved choice first, then the header the column list recognises.
 * `auto` is the column list's own reading of the headers, in the same order
 * ([{ columnIndex, header, key, duplicate }]). `special(auto)` may return
 * { targetField, matchedBy } for a column the app fills itself.
 */
export function suggestWithSaved(headers, saved, auto, { isField, special }) {
  const savedByKey = new Map(saved.map((s) => [`${normKey(s.sourceHeader)}#${s.occurrence}`, s.targetField]));
  const seen = new Map();
  const taken = new Set();
  const out = headers.map(({ columnIndex, header }) => {
    const key = normKey(header);
    const occurrence = (seen.get(key) ?? 0) + 1;
    seen.set(key, occurrence);
    return { columnIndex, header, occurrence, targetField: null, matchedBy: null, decided: !header.trim() };
  });
  for (const o of out) {
    if (o.decided) continue;
    const s = savedByKey.get(`${normKey(o.header)}#${o.occurrence}`);
    if (s === undefined) continue;
    // A saved choice for a field that no longer exists is ignored.
    if (s === '' || s === SKIP_COLUMN) Object.assign(o, { targetField: s || null, matchedBy: 'saved', decided: true });
    else if (isField(s) && !taken.has(s)) {
      taken.add(s);
      Object.assign(o, { targetField: s, matchedBy: 'saved', decided: true });
    }
  }
  out.forEach((o, i) => {
    if (o.decided) return;
    const a = auto[i];
    const sp = special?.(a);
    if (sp) Object.assign(o, sp);
    else if (a?.key && isField(a.key) && !taken.has(a.key)) {
      taken.add(a.key);
      Object.assign(o, { targetField: a.key, matchedBy: 'alias' });
    }
  });
  return out.map(({ decided: _d, ...o }) => o);
}

/** The header row with the most recognised columns: the guessed row or one of the first five. */
export function bestHeaderRow(sheet, countRecognised) {
  const rows = [...new Set([guessHeaderRow(sheet), 1, 2, 3, 4, 5])].filter((r) => r <= Math.max(1, sheet.rowCount));
  let best = { headerRow: rows[0] ?? 1, recognised: -1 };
  for (const r of rows) {
    const n = countRecognised(headersOf(sheet, r));
    if (n > best.recognised) best = { headerRow: r, recognised: n };
  }
  return { headerRow: best.headerRow, recognised: Math.max(0, best.recognised) };
}

/** Each header column with its choice: a field key, null (kept as original value only) or skip. */
export function chosenColumns(headers, columns, isField) {
  const choice = new Map(columns.map((c) => [c.columnIndex, c.targetField ?? null]));
  return headers.map((h) => {
    const t = choice.get(h.columnIndex) ?? null;
    return {
      columnIndex: h.columnIndex,
      header: h.header,
      label: `${columnLetter(h.columnIndex)} ${h.header}`.trim(),
      skip: t === SKIP_COLUMN,
      key: t && t !== SKIP_COLUMN && isField(t) ? t : null,
    };
  });
}

/** Checks of a mapping: known fields, each used by one column, at least one identifier column. */
export function validateSheetMapping(columns, { isField, labelOf, identifiers, identifierError }) {
  const errors = [];
  const seen = new Map();
  for (const c of columns) {
    if (!c.targetField || c.targetField === SKIP_COLUMN) continue;
    if (!isField(c.targetField)) {
      errors.push(`Column ${columnLetter(c.columnIndex)} "${c.header}" is mapped to an unknown field "${c.targetField}".`);
      continue;
    }
    if (seen.has(c.targetField)) errors.push(`"${labelOf(c.targetField)}" is mapped twice (columns "${seen.get(c.targetField)}" and "${c.header}").`);
    seen.set(c.targetField, c.header);
  }
  if (!columns.some((c) => identifiers.includes(c.targetField))) errors.push(identifierError);
  return { errors, warnings: columnChoiceMessages(columns) };
}

export const BLANK_CELLS_KEEP = { level: 'INFO', code: 'BLANK_CELLS_KEEP', column: null, message: 'Blank or unreadable cells keep the existing values on updated records.' };

const PROBLEM_CODE = {
  'excel-error': 'EXCEL_ERROR_VALUE',
  'invalid-date': 'INVALID_DATE',
  'invalid-number': 'INVALID_NUMBER',
  'not-integer': 'NOT_A_WHOLE_NUMBER',
  'too-long': 'VALUE_TOO_LONG',
  'invalid-ip': 'INVALID_IP',
  'not-in-list': 'NOT_IN_LIST',
};

/** A cell problem from a column parser as an import message; the parser's "Header: " prefix becomes the column. */
export function cellMessage(fieldHeader, column, parsed, rawValue) {
  const text = parsed.message.startsWith(`${fieldHeader}: `) ? parsed.message.slice(fieldHeader.length + 2) : parsed.message;
  return { level: 'WARNING', code: PROBLEM_CODE[parsed.problem] ?? 'INVALID_VALUE', column, message: text.charAt(0).toUpperCase() + text.slice(1), rawValue: rawValue ?? null };
}

/** The row outcome text of an update. */
export const changedMessage = (diffs, labelOf) => `${diffs.length} field(s) changed: ${diffs.map((d) => labelOf(d.field)).join(', ')}`.slice(0, 1000);
