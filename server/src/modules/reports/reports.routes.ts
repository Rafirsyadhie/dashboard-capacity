import type { ReportFormat } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router, type Response } from 'express';
import PdfPrinter from 'pdfmake';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { z } from 'zod';
import { currentUser, requirePermission } from '../../auth/middleware';
import { PERMISSIONS } from '../../auth/permissions';
import { auditContext, writeAudit } from '../../lib/audit';
import { formatDisplayDate, todayUtc } from '../../lib/dates';
import { badRequest, parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { columnsFor, describeFilters, MAX_EXPORT_ROWS } from '../exports/exports.routes';
import { addInfoSheet, addTableSheet, fileStamp, styleHeader, toCsv } from '../exports/tabular';
import { attachSnapshots, buildWhere, filterSchema, FROM_SQL, mapListRow, orderBySql, selectListSql, type ListRow, type RecordFilters } from '../records/query';
import { dashboardReport } from './dashboard-report';
import { horizontalBarsSvg, stackedColumnsSvg } from './svg';

export const reportsRouter = Router();

type Cat = 'OS' | 'DB' | 'HW';

/** One report per EOS category, generated from that category's page. */
interface ReportDef {
  key: string;
  title: string;
  description: string;
  category: Cat;
}

const REPORTS: ReportDef[] = [
  { key: 'os', title: 'EOS Operating System Report', description: 'All operating-system EOS records matching the filters.', category: 'OS' },
  { key: 'db', title: 'EOS DB Report', description: 'All database EOS records matching the filters.', category: 'DB' },
  { key: 'hw', title: 'EOS Hardware Report', description: 'All hardware EOS records matching the filters.', category: 'HW' },
];

reportsRouter.get('/types', requirePermission(PERMISSIONS.REPORTS_EXPORT), (_req, res) => {
  res.json(REPORTS.map(({ key, title, description, category }) => ({ key, title, description, category })));
});

reportsRouter.get('/history', requirePermission(PERMISSIONS.REPORTS_EXPORT), async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Number(req.query.pageSize) || 20);
  const def = REPORTS.find((r) => r.category === req.query.category);
  const where = def ? { reportType: def.key } : {};
  const [items, total] = await Promise.all([
    prisma.reportHistory.findMany({ where, orderBy: { generatedAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, include: { generatedBy: { select: { fullName: true } } } }),
    prisma.reportHistory.count({ where }),
  ]);
  res.json({ total, page, pageSize, items: items.map((i) => ({ ...i, generatedBy: i.generatedBy.fullName, title: REPORTS.find((r) => r.key === i.reportType)?.title ?? (i.reportType === 'dashboard' ? 'EOS Dashboard Report' : i.reportType) })) });
});

async function recordRows(filters: RecordFilters, today: Date): Promise<ListRow[]> {
  const where = buildWhere(filters, today);
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`${selectListSql(today)} ${FROM_SQL} ${where} ${orderBySql('eosDate', 'asc', today)} LIMIT ${MAX_EXPORT_ROWS + 1}`;
  if (rows.length > MAX_EXPORT_ROWS) throw badRequest(`The report is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-US')} records. Narrow the filters.`);
  const list = rows.map(mapListRow);
  await attachSnapshots(list);
  return list;
}

// ---------------------------------------------------------------------------
// Summary statistics
// ---------------------------------------------------------------------------
function recordStats(rows: ListRow[]) {
  const count = (pred: (r: ListRow) => boolean) => rows.filter(pred).length;
  const by = <K extends string>(key: (r: ListRow) => K | null) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const k = key(r) ?? 'Not recorded';
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  };
  return {
    tiles: [
      ['Records', rows.length],
      ['Past EOS', count((r) => r.daysToEos !== null && r.daysToEos < 0)],
      ['EOS in 12 months', count((r) => r.daysToEos !== null && r.daysToEos >= 0 && r.daysToEos <= 365)],
      ['Critical / High open', count((r) => (r.priority === 'CRITICAL' || r.priority === 'HIGH') && r.displayStatus !== 'COMPLETED')],
      ['Overdue follow-ups', count((r) => r.displayStatus === 'OVERDUE')],
      ['Completed', count((r) => r.displayStatus === 'COMPLETED')],
    ] as [string, number][],
    byCategory: by((r) => r.category),
    byStatus: by((r) => r.displayStatus),
    byPriority: by((r) => r.priority),
    byPhase: by((r) => r.phase),
    byMitigation: by((r) => r.mitigationType),
    byYear: (() => {
      const m = new Map<number, Record<string, number>>();
      for (const r of rows) {
        if (!r.eosYear) continue;
        const v = m.get(r.eosYear) ?? {};
        v[r.category] = (v[r.category] ?? 0) + 1;
        m.set(r.eosYear, v);
      }
      const ys = [...m.keys()];
      const out: [number, Record<string, number>][] = [];
      if (ys.length) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) out.push([y, m.get(y) ?? {}]);
      return out;
    })(),
  };
}

const STATUS_TEXT: Record<string, string> = { NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', PENDING: 'Pending', ON_HOLD: 'On hold', COMPLETED: 'Completed', OVERDUE: 'Overdue', REQUIRES_ATTENTION: 'Requires attention' };
const PRIORITY_ORDER = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const CATEGORY_TEXT: Record<string, string> = { OS: 'Operating System', DB: 'Database', HW: 'Hardware' };
const title = (k: string) => STATUS_TEXT[k] ?? CATEGORY_TEXT[k] ?? (k.charAt(0) + k.slice(1).toLowerCase()).replace(/_/g, ' ');

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------
const printer = new PdfPrinter({ Helvetica: { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' } });
const NAVY = '#12325b';
const PDF_ROW_LIMIT = 1500;

function pdfTable(headers: string[], body: (string | number | null)[][], widths: (number | string)[]): Content {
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

function writePdf(res: Response, opts: { title: string; meta: [string, string][]; tiles: [string, number][]; charts: Content[]; breakdowns: Content[]; detailTitle: string; table: Content; truncated: number | null; fileName: string }) {
  const doc: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [28, 54, 28, 34],
    defaultStyle: { font: 'Helvetica', fontSize: 8, color: '#13213a' },
    info: { title: opts.title, author: 'EOS Monitoring System', subject: 'End of Support report' },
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
      {
        table: {
          widths: opts.tiles.map(() => '*'),
          body: [opts.tiles.map(([k, v]) => ({ stack: [{ text: k, fontSize: 7, color: '#5a6a7f' }, { text: v.toLocaleString('en-US'), fontSize: 15, bold: true, margin: [0, 2, 0, 0] }], margin: [6, 5, 6, 5] }) as TableCell)],
        },
        layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#dbe1e9', vLineColor: () => '#dbe1e9' },
        margin: [0, 0, 0, 12],
      },
      ...(opts.charts.length ? [{ columns: opts.charts, columnGap: 18, margin: [0, 0, 0, 10] } as Content] : []),
      ...(opts.breakdowns.length ? [{ columns: opts.breakdowns, columnGap: 18, margin: [0, 0, 0, 12] } as Content] : []),
      { text: opts.detailTitle, fontSize: 10, bold: true, color: NAVY, margin: [0, 4, 0, 4], pageBreak: opts.charts.length ? 'before' : undefined },
      ...(opts.truncated ? [{ text: `Showing the first ${PDF_ROW_LIMIT.toLocaleString('en-US')} of ${opts.truncated.toLocaleString('en-US')} records. Use the Excel or CSV format for the complete list.`, fontSize: 7, italics: true, color: '#a16207', margin: [0, 0, 0, 4] } as Content] : []),
      opts.table,
    ],
  };
  const pdf = printer.createPdfKitDocument(doc);
  res.setHeader('Content-Disposition', `attachment; filename="${opts.fileName}"`);
  res.type('application/pdf');
  pdf.pipe(res);
  pdf.end();
}

function breakdownTable(caption: string, m: Map<string, number>, order?: string[]): Content {
  const keys = order ? [...order.filter((k) => m.has(k)), ...[...m.keys()].filter((k) => !order.includes(k))] : [...m.keys()];
  return {
    stack: [
      { text: caption, bold: true, fontSize: 8, margin: [0, 0, 0, 3] },
      pdfTable(['', 'Records'], keys.map((k) => [title(k), m.get(k) ?? 0]), ['*', 50]),
    ],
  };
}

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------
/** The EOS dashboard as a one-page PDF (2026-11-26); registered before /:key. */
reportsRouter.get('/dashboard', requirePermission(PERMISSIONS.REPORTS_EXPORT), dashboardReport);

const formatSchema = z.object({ format: z.enum(['xlsx', 'csv', 'pdf']).default('xlsx') });

reportsRouter.get('/:key', requirePermission(PERMISSIONS.REPORTS_EXPORT), async (req, res) => {
  const user = currentUser(req);
  const def = REPORTS.find((r) => r.key === req.params.key);
  if (!def) throw badRequest('Unknown report type');
  const { format } = parse(formatSchema, req.query);
  const filters = parse(filterSchema, req.query);
  filters.category = [def.category];
  const today = todayUtc();
  const filterText = describeFilters(filters);
  const generated = new Date();
  const meta: [string, string][] = [
    ['Generated', `${formatDisplayDate(today)} ${generated.toISOString().slice(11, 16)} UTC`],
    ['Generated by', `${user.fullName} (${user.roleName})`],
    ['Applied filters', filterText],
    ['Scope', def.description],
  ];
  const base = `${def.title.replace(/[^A-Za-z0-9]+/g, '-').replace(/-+$/, '')}-${fileStamp()}`;
  let rowCount = 0;

  {
    const rows = await recordRows(filters, today);
    rowCount = rows.length;
    const stats = recordStats(rows);
    const cols = await columnsFor(filters.category);
    const breakdowns: [string, Map<string, number>][] = [
      ['By action status', stats.byStatus],
      ['By priority', stats.byPriority],
      ['By phase', stats.byPhase],
      ['By mitigation', stats.byMitigation],
    ];
    if (format === 'csv') {
      res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`);
      res.type('text/csv; charset=utf-8').send(toCsv(cols, rows));
    } else if (format === 'xlsx') {
      await sendWorkbook(res, `${base}.xlsx`, def.title, meta, stats.tiles, breakdowns, (wb) => addTableSheet(wb, { name: 'Records', columns: cols, rows }));
    } else {
      const years = stats.byYear.slice(-12);
      const cats = (['OS', 'DB', 'HW'] as const).filter((c) => stats.byCategory.has(c));
      const fmtD = (iso: string | null) => (iso ? formatDisplayDate(new Date(`${iso}T00:00:00Z`)) : null);
      const subject = (r: ListRow) => (r.category === 'OS' ? r.osNormalized : r.category === 'DB' ? r.dbName : [r.hardwareVendor, r.hardwareModel].filter(Boolean).join(' '));
      const table = pdfTable(
              ['Record', 'Cat.', 'OS / DB / Model', 'Application', 'Critical', 'EOS date', 'Remaining', 'Priority', 'Status', 'Mitigation', 'Target', 'PIC'],
              rows.slice(0, PDF_ROW_LIMIT).map((r) => [
                r.assetName ?? r.ipAddressNormalized ?? r.ipAddress,
                r.category,
                subject(r),
                r.application,
                r.criticality,
                fmtD(r.eosDate),
                r.daysToEos === null ? null : r.daysToEos < 0 ? `${-r.daysToEos} d ago` : `${r.daysToEos} d`,
                title(r.priority ?? ''),
                title(r.displayStatus),
                r.tindakLanjutRaw ?? title(r.mitigationType ?? 'UNDECIDED'),
                fmtD(r.targetDate),
                r.pic,
              ]),
              [110, 22, 90, 85, 42, 50, 44, 40, 62, 52, 50, '*'],
      );
      writePdf(res, {
        title: def.title,
        meta,
        tiles: stats.tiles,
        charts: [
          { stack: [{ text: 'EOS dates by year', bold: true, fontSize: 8, margin: [0, 0, 0, 2] }, { svg: stackedColumnsSvg(years.map(([y, v]) => ({ label: String(y), values: v })), cats), width: 380 }] },
          { stack: [{ text: 'Open records by priority', bold: true, fontSize: 8, margin: [0, 0, 0, 4] }, { svg: horizontalBarsSvg(PRIORITY_ORDER.map((p) => ({ label: title(p), value: rows.filter((r) => r.priority === p && r.displayStatus !== 'COMPLETED').length }))), width: 360 }, { text: 'Action status', bold: true, fontSize: 8, margin: [0, 8, 0, 4] }, { svg: horizontalBarsSvg([...stats.byStatus.entries()].map(([k, v]) => ({ label: title(k), value: v })), '#5a6a7f'), width: 360 }] },
        ],
        breakdowns: [breakdownTable('By phase', stats.byPhase, ['REACHED', 'IMMEDIATE', 'MEDIUM_TERM', 'LONG_TERM', 'MONITOR', 'NO_DATE']), breakdownTable('By mitigation', stats.byMitigation, ['UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED'])],
        detailTitle: 'Records',
        table,
        truncated: rows.length > PDF_ROW_LIMIT ? rows.length : null,
        fileName: `${base}.pdf`,
      });
    }
  }

  await prisma.reportHistory.create({ data: { reportType: def.key, format: format.toUpperCase() as ReportFormat, filters: filterText, rowCount, generatedById: user.id } });
  await writeAudit(prisma, auditContext(req), { action: 'REPORT_GENERATE', entityType: 'report', entityId: def.key, summary: `${def.title} (${format.toUpperCase()}, ${rowCount} rows) — ${filterText}`.slice(0, 500) });
});

async function sendWorkbook(res: Response, fileName: string, reportTitle: string, meta: [string, string][], tiles: [string, number][], breakdowns: [string, Map<string, number>][], addDetail: (wb: ExcelJS.Workbook) => void) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EOS Monitoring System';
  const ws = wb.addWorksheet('Summary');
  ws.columns = [{ width: 34 }, { width: 18 }, { width: 4 }, { width: 34 }, { width: 18 }];
  ws.addRow([reportTitle]).font = { bold: true, size: 15, color: { argb: 'FF12325B' } };
  ws.addRow(['EOS Monitoring System · Capacity Management']).font = { color: { argb: 'FF5A6A7F' } };
  ws.addRow([]);
  for (const [k, v] of meta) {
    const r = ws.addRow([k, v]);
    r.getCell(1).font = { bold: true };
    ws.mergeCells(r.number, 2, r.number, 5);
    r.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  }
  ws.addRow([]);
  styleHeader(ws.addRow(['Summary statistic', 'Value']));
  for (const [k, v] of tiles) ws.addRow([k, v]);
  ws.addRow([]);
  for (const [caption, m] of breakdowns) {
    styleHeader(ws.addRow([caption, 'Records']));
    for (const [k, v] of m) ws.addRow([title(k), v]);
    ws.addRow([]);
  }
  addDetail(wb);
  addInfoSheet(wb, 'About this report', [
    ['Source', 'MySQL database of the EOS Monitoring System.'],
    ['Derived values', 'Action status (Overdue, Requires attention), priority, phase and recommendations are computed with the rules in force on the generation date.'],
    ['Original values', 'Workbook values such as Summary Status and Tindak Lanjut are exported as written.'],
  ]);
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
}
