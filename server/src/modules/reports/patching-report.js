import ExcelJS from 'exceljs';
import { z } from 'zod';
import { currentUser } from '../../auth/middleware.js';
import { auditContext, writeAudit } from '../../lib/audit.js';
import { formatDisplayDate, todayUtc } from '../../lib/dates.js';
import { badRequest, parse } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { describeFilters, MAX_EXPORT_ROWS } from '../exports/exports.routes.js';
import { addInfoSheet, addTableSheet, fileStamp, styleHeader, toCsv } from '../exports/tabular.js';
import { patchingDashboardData } from '../patching/patching-dashboard.routes.js';
import { exportColumns } from '../patching/patching.routes.js';
import { buildWhere, filterSchema, FROM_SQL, mapRow, orderBySql, selectSql } from '../patching/query.js';
import { pdfTable, PDF_ROW_LIMIT, writePdf } from './pdf.js';
import { monthHeatmapSvg, stackedBarsHSvg, stateBarsSvg } from './svg.js';
import { patchingTeamNotes, teamNotesPdf, withTeamNotesColumn } from './team-notes.js';

/**
 * Patching report (added 2026-11-27 at the project owner's request), generated from the Patching
 * page with its filters and tab, like the reports of the EOS pages. The PDF opens with the Patching
 * dashboard's important parts: the key figures; SLA status, action status and priority; the open
 * findings per SLA due month and priority over the 6-month patching report (§8); the top 5
 * applications (App Name) and groups; then every matching finding. Every figure comes from the
 * Patching dashboard's own queries (patching-dashboard.routes.js).
 */

const NAVY = '#12325b';
const INK = '#5a6a7f';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Labels and colours as on the Patching dashboard (client/src/pages/PatchingDashboardPage.jsx). */
const SLA = [
  { key: 'PASSED', label: 'SLA overdue', color: '#9f1239' },
  { key: 'WITHIN_30', label: 'Due within 30 days', color: '#ea580c' },
  { key: 'LATER', label: 'More than 30 days', color: '#2f6f62' },
  { key: 'NO_DATE', label: 'No SLA date', color: '#9aa5b4' },
  { key: 'RESOLVED', label: 'Completed', color: '#1d7a4b' },
];
const ACTION = [
  { key: 'SLA_OVERDUE', label: 'SLA overdue', color: '#9f1239' },
  { key: 'OVERDUE', label: 'Target date missed', color: '#ea580c' },
  { key: 'NOT_STARTED', label: 'Not started', color: '#55657a' },
  { key: 'IN_PROGRESS', label: 'In progress', color: '#1d5fa8' },
  { key: 'UNMAPPED', label: 'Unmapped status', color: '#7b5a93' },
  { key: 'COMPLETED', label: 'Completed', color: '#1d7a4b' },
];
const PRIORITY = [
  { key: 'CRITICAL', label: 'Critical', color: '#9f1239' },
  { key: 'HIGH', label: 'High', color: '#ea580c' },
  { key: 'MEDIUM', label: 'Medium', color: '#ca8a04' },
  { key: 'LOW', label: 'Low', color: '#2f6f62' },
];
const OPEN_RESOLVED = { open: '#2f5d9e', resolved: '#b8c4d4' };

const sectionTitle = (text, sub) => ({
  stack: [{ text, fontSize: 9.5, bold: true, color: NAVY }, ...(sub ? [{ text: sub, fontSize: 7, color: INK, margin: [0, 1, 0, 0] }] : [])],
  margin: [0, 0, 0, 5],
});

/** Colour keys drawn on a canvas (the PDF font has no square glyph); fixed widths, as 'auto' columns stretch. */
const legend = (items) => ({
  columns: items.flatMap((i) => [
    { width: 9, canvas: [{ type: 'rect', x: 0, y: 1.5, w: 6, h: 6, color: i.color }] },
    { width: i.label.length * 3.6 + 12, text: i.label, fontSize: 7, color: INK },
  ]),
  columnGap: 0,
  margin: [0, 0, 0, 4],
});

const monthLabel = (ym) => `${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;
const top5 = (rows) => rows.filter((r) => r.key !== '__OTHER__').slice(0, 5);

/** The dashboard-style first page of the PDF. */
function summaryContent(data) {
  const k = data.kpis;
  const tiles = [
    ['Patching findings', k.total, `on ${k.hosts.toLocaleString('en-US')} ${k.hosts === 1 ? 'host' : 'hosts'}`],
    ['SLA overdue', k.slaPassed, 'SLA due date is overdue, not completed'],
    ['SLA due within 30 days', k.dueSoon, 'SLA falls due in the next 30 days'],
    ['Need immediate attention', k.immediate, 'Critical or High priority, not completed'],
    ['Target date missed', k.overdue, 'Target completion date overdue, Status not Done'],
    ['Not started', k.notStarted, 'No Status yet, target date not overdue yet'],
    ['Completed', k.resolved, 'Status Done'],
  ];
  const tileRow = {
    table: {
      widths: tiles.map(() => '*'),
      body: [
        tiles.map(
          ([label, v, caption]) =>
            ({
              stack: [
                { text: label, fontSize: 7, color: INK },
                { text: v.toLocaleString('en-US'), fontSize: 16, bold: true, margin: [0, 2, 0, 1] },
                { text: caption, fontSize: 6.3, color: INK },
              ],
              margin: [6, 5, 6, 5],
            }),
        ),
      ],
    },
    layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#dbe1e9', vLineColor: () => '#dbe1e9' },
    margin: [0, 0, 0, 14],
  };

  const panel = (title, sub, body) => ({ stack: [sectionTitle(title, sub), body], unbreakable: true });
  const bars = (defs, counts) => ({ svg: stateBarsSvg(defs.map((d) => ({ label: d.label, value: counts[d.key] ?? 0, color: d.color })), 245, 18), width: 245 });
  const statusRow = {
    columns: [
      panel('SLA status', 'Every finding has one SLA status', bars(SLA, data.sla)),
      panel('Action status', 'Completed = Status Done', bars(ACTION, data.actionStatus)),
      panel('Priority', 'Priority (app) of open findings (not yet completed)', bars(PRIORITY, data.priority)),
    ],
    columnGap: 25,
    margin: [0, 0, 0, 14],
  };

  const months = data.slaByMonthPriority.map((m, i) => ({ key: m.month, label: monthLabel(m.month), current: i === 0 }));
  const cell = (priority, month) => Number(data.slaByMonthPriority.find((m) => m.month === month)?.[priority] ?? 0);
  const max = Math.max(1, ...months.flatMap((m) => PRIORITY.map((p) => cell(p.key, m.key))));
  const heatmap = {
    stack: [
      sectionTitle(`SLA due per month · next ${months.length} months`, 'Open findings whose SLA due falls in each month of the patching report, per priority; the current month is in bold.'),
      { svg: monthHeatmapSvg({ months, rows: PRIORITY, value: cell, max }), width: 786 },
    ],
    margin: [0, 0, 0, 12],
    unbreakable: true,
  };

  const top = (title, rows) => ({
    stack: [
      sectionTitle(title, 'Top 5 by open findings; open and completed.'),
      legend([
        { label: 'Open', color: OPEN_RESOLVED.open },
        { label: 'Completed', color: OPEN_RESOLVED.resolved },
      ]),
      rows.length
        ? { svg: stackedBarsHSvg(rows.map((r) => ({ label: r.label, values: { open: r.open, resolved: r.resolved } })), ['open', 'resolved'], 380, 18, 128, OPEN_RESOLVED), width: 380 }
        : { text: 'No findings.', fontSize: 7.5, color: INK },
    ],
    unbreakable: true,
  });

  return [tileRow, statusRow, heatmap, { columns: [top('Top 5 applications', top5(data.byApplication)), top('Top 5 groups', top5(data.byGroup))], columnGap: 26 }];
}

const formatQuery = z.object({ format: z.enum(['xlsx', 'csv', 'pdf']).default('xlsx') });
const fmtDate = (iso) => (iso ? formatDisplayDate(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : null);
const label = (defs, key) => defs.find((d) => d.key === key)?.label ?? key;

export async function patchingReport(req, res) {
  const user = currentUser(req);
  const { format } = parse(formatQuery, req.query);
  const filters = parse(filterSchema, req.query);
  const today = todayUtc();
  const rows = (
    await prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} ${buildWhere(filters, today)} ${orderBySql(undefined, undefined, today)} LIMIT ${MAX_EXPORT_ROWS + 1}`
  ).map(mapRow);
  if (rows.length > MAX_EXPORT_ROWS) throw badRequest(`The report is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-US')} findings. Narrow the filters.`);
  const filterText = describeFilters(filters);
  const title = 'Patching Report';
  const meta = [
    ['Generated', `${formatDisplayDate(today)} ${new Date().toISOString().slice(11, 16)} UTC`],
    ['Generated by', `${user.fullName} (${user.roleName})`],
    ['Applied filters', filterText],
    ['Scope', 'All patching findings matching the filters and the selected tab.'],
  ];
  const base = `Patching-Report-${fileStamp()}`;
  // Team notes after the last stored column, before the app columns (2026-12-01; after Status since the Note column went, 2026-12-10).
  const notes = await patchingTeamNotes(rows.map((r) => r.id));
  const columns = withTeamNotesColumn(exportColumns(), notes, 'Status');

  if (format === 'csv') {
    res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`);
    res.type('text/csv; charset=utf-8').send(toCsv(columns, rows));
  } else {
    const data = await patchingDashboardData(filters, today);
    if (format === 'xlsx') {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'EOS Monitoring System';
      const ws = wb.addWorksheet('Summary');
      ws.columns = [{ width: 36 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }];
      ws.addRow([title]).font = { bold: true, size: 15, color: { argb: 'FF12325B' } };
      ws.addRow(['EOS Monitoring System · Capacity Management']).font = { color: { argb: 'FF5A6A7F' } };
      ws.addRow([]);
      for (const [k, v] of meta) {
        const r = ws.addRow([k, v]);
        r.getCell(1).font = { bold: true };
        ws.mergeCells(r.number, 2, r.number, 6);
        r.getCell(2).alignment = { wrapText: true, vertical: 'top' };
      }
      const block = (header, body) => {
        ws.addRow([]);
        styleHeader(ws.addRow(header));
        for (const r of body) ws.addRow(r);
      };
      const k = data.kpis;
      block(['Key figure', 'Findings'], [
        ['Patching findings', k.total],
        ['Hosts', k.hosts],
        ['SLA overdue', k.slaPassed],
        ['SLA due within 30 days', k.dueSoon],
        ['Need immediate attention', k.immediate],
        ['Target date missed', k.overdue],
        ['Not started', k.notStarted],
        ['Completed', k.resolved],
      ]);
      block(['SLA status', 'Findings'], SLA.map((d) => [d.label, data.sla[d.key] ?? 0]));
      block(['Action status', 'Findings'], ACTION.map((d) => [d.label, data.actionStatus[d.key] ?? 0]));
      block(['Priority (open findings)', 'Findings'], PRIORITY.map((d) => [d.label, data.priority[d.key] ?? 0]));
      // The heatmap as a table: open findings per SLA due month and priority.
      block(
        ['SLA due month (open findings)', ...PRIORITY.map((p) => p.label), 'Total'],
        data.slaByMonthPriority.map((m) => {
          const counts = PRIORITY.map((p) => Number(m [p.key] ?? 0));
          return [monthLabel(m.month), ...counts, counts.reduce((a, b) => a + b, 0)];
        }),
      );
      block(['Top 5 applications', 'Open', 'Completed'], top5(data.byApplication).map((r) => [r.label, r.open, r.resolved]));
      block(['Top 5 groups', 'Open', 'Completed'], top5(data.byGroup).map((r) => [r.label, r.open, r.resolved]));
      addTableSheet(wb, { name: 'Findings', columns, rows });
      addInfoSheet(wb, 'About this report', [
        ['Source', 'PostgreSQL database of the EOS Monitoring System.'],
        ['Computed values', 'SLA due (First Seen + 180 days), SLA status, Priority (app), Action status (app) and Count Days are computed on the generation date, as on the Patching page and dashboard.'],
        ['Original values', 'The file columns (IP Address … Validasi Tim VA) are exported as written.'],
        ['Team notes (app)', 'Every note the team wrote on the finding in the app, newest first ("date · name: note"), next to Status.'],
      ]);
      res.setHeader('Content-Disposition', `attachment; filename="${base}.xlsx"`);
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      await wb.xlsx.write(res);
      res.end();
    } else {
      const table = pdfTable(
        ['IP Address', 'App Name', 'Plugin Name', 'First Seen', 'SLA due', 'Priority', 'Action status', 'Tindak Lanjut', 'Timeline', 'Status', 'PIC'],
        rows.slice(0, PDF_ROW_LIMIT).map((r) => [
          r.ipAddressNormalized ?? r.ipAddress,
          r.appName,
          r.pluginName,
          fmtDate(r.firstSeen),
          fmtDate(r.slaDue),
          label(PRIORITY, r.priority),
          label(ACTION, r.actionStatus),
          r.tindakLanjut,
          fmtDate(r.timeline),
          r.status,
          r.pic,
        ]),
        [62, 72, '*', 50, 50, 40, 66, 52, 50, 44, 100],
      );
      writePdf(res, {
        title,
        meta,
        summary: summaryContent(data),
        detailTitle: 'Findings',
        table,
        truncated: rows.length > PDF_ROW_LIMIT ? rows.length : null,
        fileName: `${base}.pdf`,
        after: teamNotesPdf(rows.slice(0, PDF_ROW_LIMIT), notes, ['IP Address', 'Plugin Name'], (r) => [r.ipAddressNormalized ?? r.ipAddress, r.pluginName], [62, 200]),
      });
    }
  }

  await prisma.reportHistory.create({ data: { reportType: 'patching', format: format === 'xlsx' ? 'XLSX' : format === 'csv' ? 'CSV' : 'PDF', filters: filterText, rowCount: rows.length, generatedById: user.id } });
  await writeAudit(prisma, auditContext(req), { action: 'REPORT_GENERATE', entityType: 'report', entityId: 'patching', summary: `${title} (${format.toUpperCase()}, ${rows.length} rows) — ${filterText}`.slice(0, 500) });
}
