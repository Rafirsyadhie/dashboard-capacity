import type { Response } from 'express';
import PdfPrinter from 'pdfmake';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';

/** Shared PDF layout of the reports (EOS pages and Patching). */
export const printer = new PdfPrinter({ Helvetica: { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' } });
export const NAVY = '#12325b';
export const PDF_ROW_LIMIT = 1500;
const A4_LANDSCAPE_HEIGHT = 595.28;

export function pdfTable(headers: string[], body: (string | number | null)[][], widths: (number | string)[]): Content {
  return {
    table: {
      headerRows: 1,
      widths,
      body: [
        headers.map((h) => ({ text: h, bold: true, color: '#ffffff', fillColor: NAVY, fontSize: 7 }) as TableCell),
        ...body.map((row, i) => row.map((c) => ({ text: c === null || c === undefined ? '—' : String(c), fontSize: 6.8, fillColor: i % 2 ? '#f5f7fa' : null }) as TableCell)),
      ],
    },
    layout: { hLineWidth: () => 0.3, vLineWidth: () => 0, hLineColor: () => '#dbe1e9', paddingTop: () => 2.5, paddingBottom: () => 2.5, paddingLeft: () => 3, paddingRight: () => 3 },
  };
}

export function writePdf(res: Response, opts: { title: string; meta: [string, string][]; summary: Content[]; detailTitle: string; table: Content; truncated: number | null; fileName: string; after?: Content[] }) {
  const doc: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [28, 54, 28, 34],
    defaultStyle: { font: 'Helvetica', fontSize: 8, color: '#13213a' },
    info: { title: opts.title, author: 'EOS Monitoring System', subject: 'End of Support report' },
    // A heading (headlineLevel) with no other content below it on its page starts the next page. The list
    // pdfmake passes is not in page order, so only nodes placed below the heading (above the footer) count.
    pageBreakBefore: (node, following) =>
      !!node.headlineLevel &&
      !following.some((n) => !n.headlineLevel && n.startPosition.pageNumber === node.startPosition.pageNumber && n.startPosition.top > node.startPosition.top && n.startPosition.top < A4_LANDSCAPE_HEIGHT - 34),
    header: (page) =>
      page === 1
        ? { text: '' }
        : { margin: [28, 18, 28, 0], columns: [{ text: opts.title, fontSize: 8, bold: true, color: NAVY }, { text: 'EOS Monitoring System', fontSize: 8, color: '#5a6a7f', alignment: 'right' }] },
    footer: (current, total) => ({
      margin: [28, 8, 28, 0],
      columns: [
        { text: 'Internal — generated from the EOS Monitoring System. Derived values reflect the rules on the generation date.', fontSize: 6.5, color: '#5a6a7f' },
        { text: `Page ${current} of ${total}`, fontSize: 6.5, color: '#5a6a7f', alignment: 'right' },
      ],
    }),
    content: [
      { canvas: [{ type: 'rect', x: 0, y: 0, w: 786, h: 4, color: NAVY }], margin: [0, -24, 0, 10] },
      { text: opts.title, fontSize: 17, bold: true, color: NAVY },
      { text: 'EOS Monitoring System · Capacity Management', fontSize: 8.5, color: '#5a6a7f', margin: [0, 2, 0, 10] },
      {
        table: { widths: [110, '*'], body: opts.meta.map(([k, v]) => [{ text: k, bold: true, fontSize: 7.5 }, { text: v, fontSize: 7.5 }]) },
        layout: 'noBorders',
        margin: [0, 0, 0, 10],
      },
      // Dashboard-style summary for this category (2026-11-26), then every record, straight after it
      // (no forced page break, so the page with the top 5 lists is not left half empty).
      ...opts.summary,
      { text: opts.detailTitle, fontSize: 10, bold: true, color: NAVY, margin: [0, 10, 0, 4] },
      ...(opts.truncated ? [{ text: `Showing the first ${PDF_ROW_LIMIT.toLocaleString('en-US')} of ${opts.truncated.toLocaleString('en-US')} records. Use the Excel or CSV format for the complete list.`, fontSize: 7, italics: true, color: '#a16207', margin: [0, 0, 0, 4] } as Content] : []),
      opts.table,
      // Sections after the detail table, e.g. the team notes (2026-12-01).
      ...(opts.after ?? []),
    ],
  };
  const pdf = printer.createPdfKitDocument(doc);
  res.setHeader('Content-Disposition', `attachment; filename="${opts.fileName}"`);
  res.type('application/pdf');
  pdf.pipe(res);
  pdf.end();
}
