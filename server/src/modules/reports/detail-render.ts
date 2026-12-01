import ExcelJS from 'exceljs';
import type { Response } from 'express';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { styleHeader } from '../exports/tabular';
import { NAVY, printer } from './pdf';

/**
 * The report of one EOS record or one patching finding (added 2026-12-01): what its detail page
 * shows, laid out as sections. The same model is written as a PDF (A4 portrait) or an Excel workbook.
 */

export type Cell = string | null;

export type Block =
  /** "Label : Value" rows, as the panels on the detail page. */
  | { kind: 'kv'; label?: string; items: [string, Cell][] }
  | { kind: 'text'; label?: string; text: Cell; empty?: string; muted?: boolean }
  | { kind: 'bullets'; label?: string; items: string[]; empty?: string }
  | { kind: 'table'; label?: string; sheet: string; headers: string[]; rows: Cell[][]; widths: (number | '*')[]; empty: string };

export interface Section {
  title: string;
  description?: string;
  blocks: Block[];
}

export interface Tile {
  label: string;
  value: Cell;
  sub?: Cell;
  danger?: boolean;
}

export interface DetailReport {
  /** "EOS Operating System record report", "Patching finding report". */
  kind: string;
  /** The record's or finding's name, as the page's heading. */
  title: string;
  /** The line under the heading (IP address, application…). */
  subtitle: string[];
  meta: [string, string][];
  tiles: Tile[];
  sections: Section[];
  fileBase: string;
}

const MUTED = '#5a6a7f';
const RED = '#b42318';
const LINE = '#dbe1e9';
const DASH = '—';
const A4_PORTRAIT_HEIGHT = 841.89;
const BOTTOM_MARGIN = 40;

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------
/** The PDF's standard Helvetica has no arrow glyph. */
const pdfText = (v: string) => v.replace(/→/g, '->');
const show = (v: Cell) => (v === null || v === undefined || v === '' ? DASH : pdfText(v));

function smallLabel(text: string): Content {
  return { text, fontSize: 7.5, bold: true, color: MUTED, margin: [0, 6, 0, 2] };
}

function tilesPdf(tiles: Tile[]): Content {
  const perRow = 3;
  const rows: TableCell[][] = [];
  for (let i = 0; i < tiles.length; i += perRow) {
    const row: TableCell[] = tiles.slice(i, i + perRow).map((t) => ({
      stack: [
        { text: t.label, fontSize: 7, color: MUTED },
        { text: show(t.value), fontSize: 10.5, bold: true, color: t.danger ? RED : '#13213a', margin: [0, 2, 0, 0] },
        ...(t.sub ? [{ text: t.sub, fontSize: 7, color: t.danger ? RED : MUTED, margin: [0, 1, 0, 0] } as Content] : []),
      ],
    }));
    while (row.length < perRow) row.push({ text: '' });
    rows.push(row);
  }
  return {
    table: { widths: Array(perRow).fill('*'), body: rows },
    layout: { hLineWidth: () => 0.6, vLineWidth: () => 0.6, hLineColor: () => LINE, vLineColor: () => LINE, paddingTop: () => 6, paddingBottom: () => 6, paddingLeft: () => 7, paddingRight: () => 7 },
    margin: [0, 0, 0, 6],
  };
}

function kvPdf(items: [string, Cell][]): Content {
  return {
    table: {
      widths: [140, '*'],
      body: items.map(([k, v]) => [
        { text: k, fontSize: 7.8, color: MUTED },
        { text: show(v), fontSize: 8, color: v === null || v === '' ? MUTED : '#13213a' },
      ]),
    },
    layout: { hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0 : 0.3), vLineWidth: () => 0, hLineColor: () => LINE, paddingTop: () => 2.5, paddingBottom: () => 2.5, paddingLeft: () => 0, paddingRight: () => 4 },
  };
}

function tablePdf(headers: string[], rows: Cell[][], widths: (number | '*')[]): Content {
  return {
    table: {
      headerRows: 1,
      widths,
      body: [
        headers.map((h) => ({ text: h, bold: true, color: '#ffffff', fillColor: NAVY, fontSize: 7.2 }) as TableCell),
        ...rows.map((row, i) => row.map((c) => ({ text: show(c), fontSize: 7.2, fillColor: i % 2 ? '#f5f7fa' : null }) as TableCell)),
      ],
    },
    layout: { hLineWidth: () => 0.3, vLineWidth: () => 0, hLineColor: () => LINE, paddingTop: () => 2.5, paddingBottom: () => 2.5, paddingLeft: () => 3, paddingRight: () => 3 },
  };
}

function blockPdf(b: Block): Content[] {
  const label = b.label ? [smallLabel(b.label)] : [];
  switch (b.kind) {
    case 'kv':
      return [...label, kvPdf(b.items)];
    case 'text':
      return [...label, b.text ? { text: pdfText(b.text), fontSize: 8.2, color: b.muted ? MUTED : '#13213a', italics: !!b.muted, lineHeight: 1.2, margin: [0, b.label ? 0 : 4, 0, 4] } : { text: b.empty ?? DASH, fontSize: 8, color: MUTED }];
    case 'bullets':
      return [...label, b.items.length ? { ul: b.items.map((t) => ({ text: pdfText(t), fontSize: 8.2, margin: [0, 0, 0, 1.5] })), markerColor: MUTED } : { text: b.empty ?? DASH, fontSize: 8, color: MUTED }];
    case 'table':
      return [...label, b.rows.length ? tablePdf(b.headers, b.rows, b.widths) : { text: b.empty, fontSize: 8, color: MUTED }];
  }
}

function sectionPdf(s: Section): Content[] {
  return [
    // headlineLevel: a heading left alone at the foot of a page moves to the next page (pageBreakBefore below).
    { text: s.title, fontSize: 11, bold: true, color: NAVY, margin: [0, 14, 0, 1], headlineLevel: 1 },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 523, y2: 0, lineWidth: 0.6, lineColor: LINE }], margin: [0, 1, 0, 3], headlineLevel: 2 },
    ...(s.description ? [{ text: s.description, fontSize: 7.2, color: MUTED, margin: [0, 0, 0, 2], headlineLevel: 2 } as Content] : []),
    ...s.blocks.flatMap(blockPdf),
  ];
}

export function writeDetailPdf(res: Response, r: DetailReport) {
  const doc: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [36, 50, 36, BOTTOM_MARGIN],
    defaultStyle: { font: 'Helvetica', fontSize: 8, color: '#13213a' },
    info: { title: `${r.kind} — ${r.title}`, author: 'EOS Monitoring System', subject: r.kind },
    pageBreakBefore: (node, following) =>
      !!node.headlineLevel &&
      !following.some((n) => !n.headlineLevel && n.startPosition.pageNumber === node.startPosition.pageNumber && n.startPosition.top > node.startPosition.top && n.startPosition.top < A4_PORTRAIT_HEIGHT - BOTTOM_MARGIN),
    header: (page) =>
      page === 1
        ? { text: '' }
        : { margin: [36, 18, 36, 0], columns: [{ text: r.title, fontSize: 7.5, bold: true, color: NAVY }, { text: r.kind, fontSize: 7.5, color: MUTED, alignment: 'right', width: 'auto' }] },
    footer: (current, total) => ({
      margin: [36, 12, 36, 0],
      columns: [
        { text: 'Internal — generated from the EOS Monitoring System. Derived values reflect the rules on the generation date.', fontSize: 6.5, color: MUTED },
        { text: `Page ${current} of ${total}`, fontSize: 6.5, color: MUTED, alignment: 'right', width: 'auto' },
      ],
    }),
    content: [
      { canvas: [{ type: 'rect', x: 0, y: 0, w: 523, h: 4, color: NAVY }], margin: [0, -22, 0, 10] },
      { text: r.kind.toUpperCase(), fontSize: 7.5, bold: true, color: MUTED, characterSpacing: 0.6 },
      { text: r.title, fontSize: 16, bold: true, color: NAVY, margin: [0, 2, 0, 2] },
      ...(r.subtitle.length ? [{ text: r.subtitle.join('  ·  '), fontSize: 8.5, color: MUTED, margin: [0, 0, 0, 8] } as Content] : []),
      {
        table: { widths: [90, '*'], body: r.meta.map(([k, v]) => [{ text: k, bold: true, fontSize: 7.5 }, { text: v, fontSize: 7.5 }]) },
        layout: 'noBorders',
        margin: [0, 0, 0, 8],
      },
      tilesPdf(r.tiles),
      ...r.sections.flatMap(sectionPdf),
    ],
  };
  const pdf = printer.createPdfKitDocument(doc);
  res.setHeader('Content-Disposition', `attachment; filename="${r.fileBase}.pdf"`);
  res.type('application/pdf');
  pdf.pipe(res);
  pdf.end();
}

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------
const NAVY_ARGB = 'FF12325B';
const MUTED_ARGB = 'FF5A6A7F';

function sheetName(wanted: string, used: Set<string>): string {
  const base = wanted.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31).trim() || 'Sheet';
  let name = base;
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base.slice(0, 27)} (${i})`;
  used.add(name.toLowerCase());
  return name;
}

export async function writeDetailWorkbook(res: Response, r: DetailReport) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EOS Monitoring System';
  const used = new Set<string>();
  const ws = wb.addWorksheet(sheetName('Report', used));
  ws.columns = [{ width: 34 }, { width: 100 }];
  const pair = (k: string, v: Cell, opts: { boldKey?: boolean; muted?: boolean } = {}) => {
    const row = ws.addRow([k, v ?? '']);
    row.getCell(1).font = { bold: opts.boldKey ?? false, color: { argb: opts.boldKey ? 'FF13213A' : MUTED_ARGB } };
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
    row.getCell(1).alignment = { wrapText: true, vertical: 'top' };
    if (opts.muted) row.getCell(2).font = { italic: true, color: { argb: MUTED_ARGB } };
    return row;
  };
  const heading = (text: string) => {
    const row = ws.addRow([text, '']);
    styleHeader(row);
    ws.mergeCells(row.number, 1, row.number, 2);
  };

  ws.addRow([r.kind]).font = { color: { argb: MUTED_ARGB }, bold: true };
  ws.addRow([r.title]).font = { bold: true, size: 15, color: { argb: NAVY_ARGB } };
  ws.mergeCells(ws.rowCount, 1, ws.rowCount, 2);
  if (r.subtitle.length) ws.addRow([r.subtitle.join('  ·  ')]).font = { color: { argb: MUTED_ARGB } };
  ws.addRow([]);
  for (const [k, v] of r.meta) pair(k, v, { boldKey: true });
  ws.addRow([]);
  heading('Summary');
  for (const t of r.tiles) pair(t.label, [t.value ?? '', t.sub].filter(Boolean).join(' · ') || null);

  for (const s of r.sections) {
    ws.addRow([]);
    heading(s.title);
    if (s.description) pair('', s.description, { muted: true });
    for (const b of s.blocks) {
      if (b.kind === 'kv') {
        if (b.label) pair(b.label, null, { boldKey: true });
        for (const [k, v] of b.items) pair(k, v);
      } else if (b.kind === 'text') {
        pair(b.label ?? '', b.text ?? b.empty ?? null, { muted: b.muted || !b.text });
      } else if (b.kind === 'bullets') {
        if (!b.items.length) pair(b.label ?? '', b.empty ?? null, { muted: true });
        b.items.forEach((t, i) => pair(i === 0 ? (b.label ?? '') : '', `• ${t}`));
      } else {
        // Each table gets its own sheet; the Report sheet points to it.
        if (!b.rows.length) {
          pair(b.label ?? '', b.empty, { muted: true });
          continue;
        }
        const name = sheetName(b.sheet, used);
        pair(b.label ?? '', `${b.rows.length} ${b.rows.length === 1 ? 'row' : 'rows'}: see the "${name}" sheet.`, { muted: true });
        const t = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
        t.columns = b.headers.map((h, i) => {
          const longest = Math.max(h.length, ...b.rows.map((row) => Math.max(...String(row[i] ?? '').split('\n').map((l) => l.length))));
          return { width: Math.min(70, Math.max(10, longest + 2)) };
        });
        styleHeader(t.addRow(b.headers));
        for (const row of b.rows) t.addRow(row.map((c) => c ?? '')).alignment = { wrapText: true, vertical: 'top' };
      }
    }
  }

  res.setHeader('Content-Disposition', `attachment; filename="${r.fileBase}.xlsx"`);
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
}
