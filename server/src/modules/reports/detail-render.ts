import type { Response } from 'express';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { NAVY, printer } from './pdf';

/**
 * The report of one EOS record or one patching finding (added 2026-12-01): what its detail page
 * shows, laid out as sections and written as a PDF (A4 portrait). PDF only (2026-12-01).
 */

export type Cell = string | null;

export type Block =
  /** "Label : Value" rows, as the panels on the detail page. */
  | { kind: 'kv'; label?: string; items: [string, Cell][] }
  | { kind: 'text'; label?: string; text: Cell; empty?: string; muted?: boolean }
  | { kind: 'bullets'; label?: string; items: string[]; empty?: string }
  | { kind: 'table'; label?: string; headers: string[]; rows: Cell[][]; widths: (number | '*')[]; empty: string };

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
