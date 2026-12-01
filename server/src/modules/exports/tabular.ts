import ExcelJS from 'exceljs';

/** Shared XLSX / CSV writers for exports and reports. */

export interface TabularColumn<T> {
  header: string;
  value: (row: T) => string | number | Date | null | undefined;
  width?: number;
  /** Excel number format, e.g. 'd mmm yyyy' for dates. */
  numFmt?: string;
  /** Wrap the text in Excel (multi-line cells such as the team notes). */
  wrap?: boolean;
}

export interface SheetSpec<T> {
  name: string;
  columns: TabularColumn<T>[];
  rows: T[];
}

const NAVY = 'FF12325B';

export function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  row.alignment = { vertical: 'middle', wrapText: true };
  row.height = 22;
}

export function addTableSheet<T>(wb: ExcelJS.Workbook, spec: SheetSpec<T>) {
  const ws = wb.addWorksheet(spec.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = spec.columns.map((c) => ({ header: c.header, width: c.width ?? Math.min(48, Math.max(12, c.header.length + 4)), style: { ...(c.numFmt ? { numFmt: c.numFmt } : {}), ...(c.wrap ? { alignment: { wrapText: true, vertical: 'top' as const } } : {}) } }));
  styleHeader(ws.getRow(1));
  for (const r of spec.rows) ws.addRow(spec.columns.map((c) => c.value(r) ?? null));
  if (spec.rows.length > 0) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: spec.columns.length } };
  return ws;
}

export function addInfoSheet(wb: ExcelJS.Workbook, title: string, lines: [string, string][]) {
  const ws = wb.addWorksheet('Report info');
  ws.columns = [{ width: 28 }, { width: 90 }];
  ws.addRow([title]).font = { bold: true, size: 14, color: { argb: NAVY } };
  ws.addRow([]);
  for (const [k, v] of lines) {
    const row = ws.addRow([k, v]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  }
  return ws;
}

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  // Neutralise spreadsheet formula injection, then quote.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv<T>(columns: TabularColumn<T>[], rows: T[]): string {
  const lines = [columns.map((c) => csvCell(c.header)).join(',')];
  for (const r of rows) lines.push(columns.map((c) => csvCell(c.value(r))).join(','));
  // BOM so Excel opens UTF-8 correctly.
  return `﻿${lines.join('\r\n')}\r\n`;
}

export function fileStamp(d = new Date()): string {
  return d.toISOString().slice(0, 16).replace(/[-:T]/g, '').replace(/^(\d{8})(\d{4})$/, '$1-$2');
}
