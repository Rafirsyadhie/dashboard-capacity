import ExcelJS from 'exceljs';
import { Router } from 'express';
import { z } from 'zod';
import { canSeeRecommendations, currentUser, requirePermission } from '../../auth/middleware.js';
import { PERMISSIONS } from '../../auth/permissions.js';
import { auditContext, writeAudit } from '../../lib/audit.js';
import { formatDisplayDate, todayUtc } from '../../lib/dates.js';
import { badRequest, parse } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { columnsFor, describeFilters, MAX_EXPORT_ROWS } from '../exports/exports.routes.js';
import { addInfoSheet, addTableSheet, fileStamp, styleHeader, toCsv } from '../exports/tabular.js';
import { buildWhere, filterSchema, FROM_SQL, mapListRow, orderBySql, selectListSql } from '../records/query.js';
import { dashboardSummary } from './dashboard-summary.js';
import { eosRecordReport, patchingFindingReport } from './detail-report.js';
import { pdfTable, PDF_ROW_LIMIT, writePdf } from './pdf.js';
import { patchingReport } from './patching-report.js';
import { eosTeamNotes, teamNotesPdf, withTeamNotesColumn } from './team-notes.js';

export const reportsRouter = Router();

const REPORTS = [
  { key: 'os', title: 'EOS Operating System Report', description: 'All operating-system EOS records matching the filters.', category: 'OS' },
  { key: 'db', title: 'EOS DB Report', description: 'All database EOS records matching the filters.', category: 'DB' },
  { key: 'hw', title: 'EOS Hardware Report', description: 'All hardware EOS records matching the filters.', category: 'HW' },
];

reportsRouter.get('/types', requirePermission(PERMISSIONS.REPORTS_EXPORT), (_req, res) => {
  res.json(REPORTS.map(({ key, title, description, category }) => ({ key, title, description, category })));
});

reportsRouter.get('/history', requirePermission(PERMISSIONS.REPORTS_EXPORT), async (req, res) => {
  // Each viewer role only sees the history of the reports it can open (Viewer split, 2026-11-27).
  const perms = currentUser(req).permissions;
  const allowed = [...(perms.includes(PERMISSIONS.RECORDS_VIEW) ? REPORTS.map((r) => r.key) : []), ...(perms.includes(PERMISSIONS.PATCHING_VIEW) ? ['patching'] : [])];
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Number(req.query.pageSize) || 20);
  const def = REPORTS.find((r) => r.category === req.query.category);
  // ?type=patching lists the Patching reports (2026-11-27).
  const wanted = req.query.type === 'patching' ? 'patching' : def ? def.key : null;
  const where = { reportType: wanted ? (allowed.includes(wanted) ? wanted : '__none__') : { in: allowed } };
  const [items, total] = await Promise.all([
    prisma.reportHistory.findMany({ where, orderBy: { generatedAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, include: { generatedBy: { select: { fullName: true } } } }),
    prisma.reportHistory.count({ where }),
  ]);
  res.json({ total, page, pageSize, items: items.map((i) => ({ ...i, generatedBy: i.generatedBy.fullName, title: REPORTS.find((r) => r.key === i.reportType)?.title ?? (i.reportType === 'patching' ? 'Patching Report' : i.reportType) })) });
});

async function recordRows(filters, today) {
  const where = buildWhere(filters, today);
  const rows = await prisma.$queryRaw`${selectListSql(today)} ${FROM_SQL} ${where} ${orderBySql('eosDate', 'asc', today)} LIMIT ${MAX_EXPORT_ROWS + 1}`;
  if (rows.length > MAX_EXPORT_ROWS) throw badRequest(`The report is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-US')} records. Narrow the filters.`);
  return rows.map(mapListRow);
}

// ---------------------------------------------------------------------------
// Summary statistics
// ---------------------------------------------------------------------------
function recordStats(rows) {
  const count = (pred) => rows.filter(pred).length;
  const todayIso = todayUtc().toISOString().slice(0, 10);
  const by = (key) => {
    const m = new Map();
    for (const r of rows) {
      const k = key(r) ?? 'Not recorded';
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  };
  return {
    tiles: [
      ['Records', rows.length],
      ['EOS overdue', count((r) => r.displayStatus === 'EOS_OVERDUE')],
      ['EOS in 12 months', count((r) => r.daysToEos !== null && r.daysToEos >= 0 && r.daysToEos <= 365)],
      ['Critical / High open', count((r) => (r.priority === 'CRITICAL' || r.priority === 'HIGH') && r.displayStatus !== 'COMPLETED')],
      ['Target date missed', count((r) => r.displayStatus !== 'COMPLETED' && r.targetDate && r.targetDate < todayIso)],
      ['Completed', count((r) => r.displayStatus === 'COMPLETED')],
    ],
    byStatus: by((r) => r.displayStatus),
    byPriority: by((r) => r.priority),
    byPhase: by((r) => r.phase),
    byMitigation: by((r) => r.mitigationType),
  };
}

const STATUS_TEXT = { NOT_STARTED: 'Not started', IN_PROGRESS: 'In progress', PENDING: 'Pending', ON_HOLD: 'On hold', COMPLETED: 'Completed', EOS_OVERDUE: 'EOS overdue', OVERDUE: 'Target date missed', REQUIRES_ATTENTION: 'Requires attention' };
const CATEGORY_TEXT = { OS: 'Operating System', DB: 'Database', HW: 'Hardware' };
const title = (k) => STATUS_TEXT[k] ?? CATEGORY_TEXT[k] ?? (k.charAt(0) + k.slice(1).toLowerCase()).replace(/_/g, ' ');

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------
/** The Patching page's report (2026-11-27); registered before /:key. */
reportsRouter.get('/patching', requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.PATCHING_VIEW), patchingReport);

/** The report of one EOS record / one patching finding, from its detail page (2026-12-01). */
reportsRouter.get('/eos-record/:id', requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.RECORDS_VIEW), eosRecordReport);
reportsRouter.get('/patching-finding/:id', requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.PATCHING_VIEW), patchingFindingReport);

const formatSchema = z.object({ format: z.enum(['xlsx', 'csv', 'pdf']).default('xlsx') });

reportsRouter.get('/:key', requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.RECORDS_VIEW), async (req, res) => {
  const user = currentUser(req);
  const def = REPORTS.find((r) => r.key === req.params.key);
  if (!def) throw badRequest('Unknown report type');
  const { format } = parse(formatSchema, req.query);
  const filters = parse(filterSchema, req.query);
  filters.category = [def.category];
  const today = todayUtc();
  const filterText = describeFilters(filters);
  const generated = new Date();
  const meta = [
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
    // Team notes next to the sheet's Remark (2026-12-01).
    const notes = await eosTeamNotes(rows.map((r) => r.id));
    const cols = withTeamNotesColumn(await columnsFor(filters.category, canSeeRecommendations(req)), notes, 'Remark');
    const breakdowns = [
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
      const fmtD = (iso) => (iso ? formatDisplayDate(new Date(`${iso}T00:00:00Z`)) : null);
      const subject = (r) => (r.category === 'OS' ? r.osNormalized : r.category === 'DB' ? r.dbName : [r.hardwareVendor, r.hardwareModel].filter(Boolean).join(' '));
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
      const summary = await dashboardSummary(filters, today);
      writePdf(res, {
        title: def.title,
        meta,
        summary: summary.content,
        detailTitle: 'Records',
        table,
        truncated: rows.length > PDF_ROW_LIMIT ? rows.length : null,
        fileName: `${base}.pdf`,
        after: teamNotesPdf(rows.slice(0, PDF_ROW_LIMIT), notes, ['Record', 'Application'], (r) => [r.assetName ?? r.ipAddressNormalized ?? r.ipAddress, r.application], [110, 85]),
      });
    }
  }

  await prisma.reportHistory.create({ data: { reportType: def.key, format: format.toUpperCase(), filters: filterText, rowCount, generatedById: user.id } });
  await writeAudit(prisma, auditContext(req), { action: 'REPORT_GENERATE', entityType: 'report', entityId: def.key, summary: `${def.title} (${format.toUpperCase()}, ${rowCount} rows) — ${filterText}`.slice(0, 500) });
});

async function sendWorkbook(res, fileName, reportTitle, meta, tiles, breakdowns, addDetail) {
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
    ['Source', 'PostgreSQL database of the EOS Monitoring System.'],
    ['Derived values', 'Action status (Target date missed, Requires attention), priority, phase and recommendations are computed with the rules in force on the generation date.'],
    ['Original values', 'Workbook values such as Summary Status and Tindak Lanjut are exported as written.'],
    ['Team notes (app)', 'Every note the team wrote on the record in the app, newest first ("date · name: note"), next to Remark.'],
  ]);
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
}
