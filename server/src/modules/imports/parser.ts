import ExcelJS from 'exceljs';
import { toIsoDate, toIsoDateTime } from '../../lib/dates';

/**
 * Reads XLSX (via ExcelJS) and CSV files into a neutral grid. Formula cells resolve to
 * their cached result, rich text is flattened, Excel error values (#N/A, #REF!…) are
 * kept as text so they can be reported, and hidden columns/sheets are read like any
 * other data — nothing is dropped at this stage.
 */

export interface Cell {
  /** Typed value (Date, number, string, boolean) or null. */
  value: unknown;
  /** Original text as it should be preserved. */
  text: string | null;
  error?: string;
}

export interface SheetGrid {
  name: string;
  hidden: boolean;
  rows: Map<number, Map<number, Cell>>;
  rowCount: number;
  columnCount: number;
}

export interface ParsedFile {
  kind: 'xlsx' | 'csv';
  sheets: SheetGrid[];
}

function excelCell(cell: ExcelJS.Cell): Cell {
  let v: unknown = cell.value;
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    const o = v as Record<string, unknown>;
    if ('formula' in o || 'sharedFormula' in o || 'result' in o) v = o.result ?? null;
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      const r = v as Record<string, unknown>;
      if ('error' in r) return { value: null, text: String(r.error), error: String(r.error) };
      if (Array.isArray(r.richText)) v = (r.richText as { text: string }[]).map((t) => t.text).join('');
      else if ('text' in r) v = r.text;
      else if ('hyperlink' in r) v = r.hyperlink;
    }
  }
  if (v === null || v === undefined || v === '') return { value: null, text: null };
  if (v instanceof Date) {
    const hasTime = v.getUTCHours() + v.getUTCMinutes() + v.getUTCSeconds() > 0;
    return { value: v, text: hasTime ? toIsoDateTime(v) : toIsoDate(v) };
  }
  if (typeof v === 'number') return { value: v, text: Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(15))) };
  if (typeof v === 'boolean') return { value: v, text: v ? 'TRUE' : 'FALSE' };
  const s = String(v);
  if (/^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NULL!|NUM!|SPILL!|CALC!)$/i.test(s.trim())) return { value: null, text: s, error: s.trim() };
  return { value: s, text: s };
}

export async function parseXlsx(buffer: Buffer): Promise<ParsedFile> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheets: SheetGrid[] = [];
  wb.eachSheet((ws) => {
    const rows = new Map<number, Map<number, Cell>>();
    let columnCount = 0;
    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const cells = new Map<number, Cell>();
      row.eachCell({ includeEmpty: false }, (cell, col) => {
        const c = excelCell(cell);
        if (c.text !== null) {
          cells.set(col, c);
          if (col > columnCount) columnCount = col;
        }
      });
      if (cells.size) rows.set(rowNumber, cells);
    });
    sheets.push({ name: ws.name, hidden: ws.state !== 'visible', rows, rowCount: rows.size ? Math.max(...rows.keys()) : 0, columnCount });
  });
  return { kind: 'xlsx', sheets };
}

/** RFC 4180 CSV parser with delimiter detection (comma or semicolon). */
export function parseCsv(buffer: Buffer, name = 'CSV'): ParsedFile {
  let text = buffer.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows = new Map<number, Map<number, Cell>>();
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let rowNumber = 1;
  let columnCount = 0;
  const pushRow = () => {
    row.push(field);
    const cells = new Map<number, Cell>();
    row.forEach((v, i) => {
      if (v !== '') cells.set(i + 1, { value: v, text: v });
    });
    if (cells.size) {
      rows.set(rowNumber, cells);
      columnCount = Math.max(columnCount, row.length);
    }
    row = [];
    field = '';
    rowNumber++;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      pushRow();
    } else field += ch;
  }
  if (field !== '' || row.length) pushRow();
  return { kind: 'csv', sheets: [{ name, hidden: false, rows, rowCount: rows.size ? Math.max(...rows.keys()) : 0, columnCount }] };
}

/** The header row is the one (among the first 15) with the most non-empty text cells. */
export function guessHeaderRow(sheet: SheetGrid): number {
  let best = 1;
  let bestCount = -1;
  for (let r = 1; r <= Math.min(15, sheet.rowCount); r++) {
    const cells = sheet.rows.get(r);
    const n = cells ? [...cells.values()].filter((c) => typeof c.value === 'string' && c.text && c.text.trim().length > 0).length : 0;
    if (n > bestCount) {
      bestCount = n;
      best = r;
    }
  }
  return best;
}

export function headersOf(sheet: SheetGrid, headerRow: number): { columnIndex: number; header: string }[] {
  const cells = sheet.rows.get(headerRow) ?? new Map();
  const out: { columnIndex: number; header: string }[] = [];
  for (let c = 1; c <= sheet.columnCount; c++) {
    const text = cells.get(c)?.text?.replace(/\s+/g, ' ').trim() ?? '';
    out.push({ columnIndex: c, header: text });
  }
  // Trailing columns without a header and without data are not real columns.
  while (out.length && !out[out.length - 1].header && ![...sheet.rows.entries()].some(([r, row]) => r > headerRow && row.has(out[out.length - 1].columnIndex))) out.pop();
  return out;
}

export function columnLetter(n: number): string {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
