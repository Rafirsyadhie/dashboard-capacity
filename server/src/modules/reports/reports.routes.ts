import { Prisma, type ReportFormat } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router, type Response } from 'express';
import PdfPrinter from 'pdfmake';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { z } from 'zod';
import { currentUser, requirePermission } from '../../auth/middleware';
import { PERMISSIONS } from '../../auth/permissions';
import { MITIGATION_LABEL } from '../../domain/defaults';
import { getValueMaps, mapCriticality } from '../../domain/mappings';
import { parseFlag } from '../../domain/normalize';
import { computeRecommendation, type RecommendationInput } from '../../domain/recommendation/engine';
import { assessRisk, GENERAL_RISKS } from '../../domain/recommendation/risk';
import { loadRecommendationConfig } from '../../domain/recommendation/service';
import { auditContext, writeAudit } from '../../lib/audit';
import { addMonthsUtc, formatDisplayDate, todayUtc, toIsoDate } from '../../lib/dates';
import { badRequest, parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { columnsFor, describeFilters, MAX_EXPORT_ROWS } from '../exports/exports.routes';
import { addInfoSheet, addTableSheet, fileStamp, styleHeader, toCsv, type TabularColumn } from '../exports/tabular';
import { attachSnapshots, buildWhere, displayStatusSql, filterSchema, FROM_SQL, mapListRow, orderBySql, selectListSql, type ListRow, type RecordFilters } from '../records/query';
import { horizontalBarsSvg, stackedColumnsSvg } from './svg';

export const reportsRouter = Router();

type Cat = 'OS' | 'DB' | 'HW';

interface ReportDef {
  key: string;
  title: string;
  description: string;
  kind: 'records' | 'risk' | 'followup';
  fixedCategory?: Cat;
  /** Extra SQL condition beyond the user's filters. */
  extra?: (today: Date) => Promise<Prisma.Sql | null> | Prisma.Sql | null;
  sort?: string;
  sortDir?: 'asc' | 'desc';
}

const REPORTS: ReportDef[] = [
  { key: 'summary', title: 'Overall EOS Summary Report', description: 'Exposure across OS, DB and Hardware with priority, phase and follow-up breakdowns, plus the full record list.', kind: 'records' },
  { key: 'os', title: 'EOS OS Report', description: 'All operating-system EOS records matching the filters.', kind: 'records', fixedCategory: 'OS', sort: 'eosDate', sortDir: 'asc' },
  { key: 'db', title: 'EOS DB Report', description: 'All database EOS records matching the filters.', kind: 'records', fixedCategory: 'DB', sort: 'eosDate', sortDir: 'asc' },
  { key: 'hw', title: 'EOS Hardware Report', description: 'All hardware EOS records matching the filters.', kind: 'records', fixedCategory: 'HW', sort: 'eosDate', sortDir: 'asc' },
  {
    key: 'upcoming',
    title: 'Upcoming EOS Report',
    description: 'Records whose EOS date falls in the next 12 months (or the date range chosen in the filters).',
    kind: 'records',
    sort: 'eosDate',
    sortDir: 'asc',
    extra: (today) => Prisma.sql`r.eos_date >= ${today} AND r.eos_date <= ${addMonthsUtc(today, 12)}`,
  },
  {
    key: 'overdue',
    title: 'Overdue EOS Report',
    description: 'Open records already past their EOS date, or whose follow-up target date has passed.',
    kind: 'records',
    sort: 'eosDate',
    sortDir: 'asc',
    extra: (today) => Prisma.sql`(pa.status IS NULL OR pa.status <> 'COMPLETED') AND (r.eos_date < ${today} OR ${displayStatusSql(today)} = 'OVERDUE')`,
  },
  {
    key: 'critical',
    title: 'Critical Infrastructure EOS Report',
    description: 'Records whose criticality maps to the highest level (e.g. "Critical").',
    kind: 'records',
    extra: async () => {
      const highs = (await prisma.valueMapping.findMany({ where: { mappingType: 'CRITICALITY', standardValue: 'HIGH' } })).map((m) => m.sourceValue);
      return highs.length ? Prisma.sql`r.criticality IN (${Prisma.join(highs)})` : Prisma.sql`1 = 0`;
    },
  },
  { key: 'progress', title: 'Mitigation Action Progress Report', description: 'Follow-up status, progress and target dates for every record, with status breakdowns.', kind: 'records', sort: 'actionStatus', sortDir: 'asc' },
  { key: 'risk', title: 'EOS Risk Assessment Report', description: 'Open records with priority, the rules behind it, record facts and general risks if no action is taken.', kind: 'risk', extra: () => Prisma.sql`(pa.status IS NULL OR pa.status <> 'COMPLETED')` },
  { key: 'followup', title: 'Follow-up and Escalation Report', description: 'Every follow-up action with owner, target date, status, escalation trigger and reporting period.', kind: 'followup' },
];

reportsRouter.get('/types', requirePermission(PERMISSIONS.REPORTS_EXPORT), (_req, res) => {
  res.json(REPORTS.map(({ key, title, description, fixedCategory }) => ({ key, title, description, fixedCategory: fixedCategory ?? null })));
});

reportsRouter.get('/history', requirePermission(PERMISSIONS.REPORTS_EXPORT), async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Number(req.query.pageSize) || 20);
  const [items, total] = await Promise.all([
    prisma.reportHistory.findMany({ orderBy: { generatedAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, include: { generatedBy: { select: { fullName: true } } } }),
    prisma.reportHistory.count(),
  ]);
  res.json({ total, page, pageSize, items: items.map((i) => ({ ...i, generatedBy: i.generatedBy.fullName, title: REPORTS.find((r) => r.key === i.reportType)?.title ?? i.reportType })) });
});

function andExtra(where: Prisma.Sql, extra: Prisma.Sql | null): Prisma.Sql {
  if (!extra) return where;
  return where.sql ? Prisma.sql`${where} AND ${extra}` : Prisma.sql`WHERE ${extra}`;
}

async function recordRows(def: ReportDef, filters: RecordFilters, today: Date): Promise<ListRow[]> {
  const where = andExtra(buildWhere(filters, today), def.extra ? await def.extra(today) : null);
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`${selectListSql(today)} ${FROM_SQL} ${where} ${orderBySql(def.sort ?? 'priority', def.sortDir, today)} LIMIT ${MAX_EXPORT_ROWS + 1}`;
  if (rows.length > MAX_EXPORT_ROWS) throw badRequest(`The report is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-US')} records. Narrow the filters.`);
  const list = rows.map(mapListRow);
  await attachSnapshots(list);
  return list;
}

interface FollowRow {
  actionId: number;
  isPrimary: boolean;
  title: string | null;
  recordId: number;
  category: Cat;
  name: string | null;
  subject: string | null;
  application: string | null;
  criticality: string | null;
  eosDate: string | null;
  mitigation: string;
  tindakLanjut: string | null;
  targetDate: string | null;
  status: string;
  sourceStatus: string | null;
  progress: number;
  responsible: string | null;
  escalationTrigger: string | null;
  reportingPeriod: string | null;
  remark: string | null;
  priority: string | null;
}

async function followRows(filters: RecordFilters, today: Date): Promise<FollowRow[]> {
  const where = buildWhere({ ...filters, mitigationType: [], actionStatus: [], escalationTrigger: [] }, today);
  const extra: Prisma.Sql[] = [];
  if (filters.mitigationType.length) extra.push(Prisma.sql`act.mitigation_type IN (${Prisma.join(filters.mitigationType)})`);
  if (filters.actionStatus.length) extra.push(Prisma.sql`${displayStatusSql(today, 'act')} IN (${Prisma.join(filters.actionStatus)})`);
  if (filters.escalationTrigger.length) extra.push(Prisma.sql`act.escalation_trigger IN (${Prisma.join(filters.escalationTrigger)})`);
  const full = extra.length ? andExtra(where, Prisma.join(extra, ' AND ')) : where;
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`
    SELECT act.id, act.is_primary, act.title, act.mitigation_type, act.tindak_lanjut_raw, act.target_date, act.source_status, act.progress_percent,
      COALESCE(act.responsible_pic, r.pic) AS responsible, act.escalation_trigger, act.waktu_pelaporan_tindak_lanjut, act.remark,
      ${displayStatusSql(today, 'act')} AS ds, r.id AS record_id, r.category, COALESCE(a.asset_name, a.ip_address_normalized, a.ip_address) AS name,
      COALESCE(od.os_normalized, dd.db_name, CONCAT_WS(' ', r.hardware_vendor, r.hardware_model)) AS subject, app.name AS application, r.criticality, r.eos_date, rec.priority
    FROM eos_actions act
    JOIN eos_records r ON r.id = act.eos_record_id
    JOIN infrastructure_assets a ON a.id = r.asset_id
    LEFT JOIN applications app ON app.id = r.application_id
    LEFT JOIN os_details od ON od.eos_record_id = r.id
    LEFT JOIN database_details dd ON dd.eos_record_id = r.id
    LEFT JOIN eos_actions pa ON pa.eos_record_id = r.id AND pa.is_primary = 1
    LEFT JOIN eos_recommendations rec ON rec.eos_record_id = r.id
    ${full}
    ORDER BY (act.target_date IS NULL), act.target_date ASC, act.id ASC
    LIMIT ${MAX_EXPORT_ROWS + 1}`;
  if (rows.length > MAX_EXPORT_ROWS) throw badRequest('The report is too large. Narrow the filters.');
  return rows.map((r) => ({
    actionId: Number(r.id),
    isPrimary: Boolean(Number(r.is_primary)),
    title: r.title as string | null,
    recordId: Number(r.record_id),
    category: r.category as Cat,
    name: r.name as string | null,
    subject: r.subject as string | null,
    application: r.application as string | null,
    criticality: r.criticality as string | null,
    eosDate: r.eos_date instanceof Date ? toIsoDate(r.eos_date) : null,
    mitigation: MITIGATION_LABEL[r.mitigation_type as keyof typeof MITIGATION_LABEL] ?? String(r.mitigation_type),
    tindakLanjut: r.tindak_lanjut_raw as string | null,
    targetDate: r.target_date instanceof Date ? toIsoDate(r.target_date) : null,
    status: String(r.ds),
    sourceStatus: r.source_status as string | null,
    progress: Number(r.progress_percent ?? 0),
    responsible: r.responsible as string | null,
    escalationTrigger: r.escalation_trigger as string | null,
    reportingPeriod: r.waktu_pelaporan_tindak_lanjut as string | null,
    remark: r.remark as string | null,
    priority: r.priority as string | null,
  }));
}

/** Record facts and general risks for the risk report (same engine as the record page). */
async function riskFacts(rows: ListRow[]) {
  const [maps, config] = await Promise.all([getValueMaps(), loadRecommendationConfig()]);
  const today = todayUtc();
  const d = (s: string | null) => (s ? new Date(`${s}T00:00:00.000Z`) : null);
  return new Map(
    rows.map((r) => {
      const input: RecommendationInput = {
        category: r.category,
        eosDate: d(r.eosDate),
        criticalityLevel: mapCriticality(maps, r.criticality),
        criticalityRaw: r.criticality,
        systemEnvironment: r.systemEnvironment,
        mitigationType: (r.mitigationType ?? 'UNDECIDED') as RecommendationInput['mitigationType'],
        tindakLanjutRaw: r.tindakLanjutRaw,
        actionStatus: (r.actionStatus ?? null) as RecommendationInput['actionStatus'],
        sourceStatus: r.sourceStatus,
        targetDate: d(r.targetDate),
        escalationTrigger: r.escalationTrigger,
        flags: {
          esuException: parseFlag(r.flags.esuException),
          terminate: parseFlag(r.flags.terminate),
          waitingProject: parseFlag(r.flags.waitingProject),
          upgrade: parseFlag(r.flags.upgrade),
          manage: parseFlag(r.flags.manage),
          noClarity: parseFlag(r.flags.noClarity),
        },
      };
      const risk = assessRisk(input, computeRecommendation(input, config, today));
      return [r.id, risk.facts.map((f) => f.text).join(' ')];
    }),
  );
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
const formatSchema = z.object({ format: z.enum(['xlsx', 'csv', 'pdf']).default('xlsx') });

reportsRouter.get('/:key', requirePermission(PERMISSIONS.REPORTS_EXPORT), async (req, res) => {
  const user = currentUser(req);
  const def = REPORTS.find((r) => r.key === req.params.key);
  if (!def) throw badRequest('Unknown report type');
  const { format } = parse(formatSchema, req.query);
  const filters = parse(filterSchema, req.query);
  if (def.fixedCategory) filters.category = [def.fixedCategory];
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

  if (def.kind === 'followup') {
    const rows = await followRows(filters, today);
    rowCount = rows.length;
    const cols: TabularColumn<FollowRow>[] = [
      { header: 'Record ID', value: (r) => r.recordId, width: 10 },
      { header: 'Category', value: (r) => r.category, width: 9 },
      { header: 'Name / IP', value: (r) => r.name, width: 32 },
      { header: 'OS / DB / Model', value: (r) => r.subject, width: 26 },
      { header: 'Application', value: (r) => r.application, width: 24 },
      { header: 'Action', value: (r) => (r.isPrimary ? 'EOS follow-up (workbook)' : r.title), width: 24 },
      { header: 'Mitigation', value: (r) => r.mitigation, width: 14 },
      { header: 'Tindak Lanjut', value: (r) => r.tindakLanjut, width: 14 },
      { header: 'Target date (Timeline)', value: (r) => (r.targetDate ? new Date(`${r.targetDate}T00:00:00Z`) : null), numFmt: 'd mmm yyyy', width: 14 },
      { header: 'Action status', value: (r) => title(r.status), width: 16 },
      { header: 'Summary Status (original)', value: (r) => r.sourceStatus, width: 20 },
      { header: 'Progress %', value: (r) => r.progress, width: 10 },
      { header: 'Responsible', value: (r) => r.responsible, width: 22 },
      { header: 'Escalation Trigger', value: (r) => r.escalationTrigger, width: 22 },
      { header: 'Waktu Pelaporan Tindak Lanjut', value: (r) => r.reportingPeriod, width: 22 },
      { header: 'EOS date', value: (r) => (r.eosDate ? new Date(`${r.eosDate}T00:00:00Z`) : null), numFmt: 'd mmm yyyy', width: 13 },
      { header: 'Priority', value: (r) => r.priority, width: 10 },
      { header: 'Remark', value: (r) => r.remark, width: 60 },
    ];
    const byStatus = new Map<string, number>();
    const byTrigger = new Map<string, number>();
    for (const r of rows) {
      byStatus.set(r.status, (byStatus.get(r.status) ?? 0) + 1);
      byTrigger.set(r.escalationTrigger ?? 'No trigger', (byTrigger.get(r.escalationTrigger ?? 'No trigger') ?? 0) + 1);
    }
    const tiles: [string, number][] = [
      ['Follow-up actions', rows.length],
      ['Overdue', byStatus.get('OVERDUE') ?? 0],
      ['Requires attention', byStatus.get('REQUIRES_ATTENTION') ?? 0],
      ['With escalation trigger', rows.filter((r) => r.escalationTrigger && r.status !== 'COMPLETED').length],
      ['Completed', byStatus.get('COMPLETED') ?? 0],
    ];
    if (format === 'csv') {
      res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`);
      res.type('text/csv; charset=utf-8').send(toCsv(cols, rows));
    } else if (format === 'xlsx') {
      await sendWorkbook(res, `${base}.xlsx`, def.title, meta, tiles, [['By action status', byStatus], ['By escalation trigger', byTrigger]], (wb) => addTableSheet(wb, { name: 'Follow-up actions', columns: cols, rows }));
    } else {
      writePdf(res, {
        title: def.title,
        meta,
        tiles,
        charts: [
          { stack: [{ text: 'Follow-ups by status', bold: true, fontSize: 8, margin: [0, 0, 0, 4] }, { svg: horizontalBarsSvg([...byStatus.entries()].map(([k, v]) => ({ label: title(k), value: v }))), width: 360 }] },
          { stack: [{ text: 'By escalation trigger', bold: true, fontSize: 8, margin: [0, 0, 0, 4] }, { svg: horizontalBarsSvg([...byTrigger.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k.slice(0, 26), value: v })), '#5a6a7f'), width: 360 }] },
        ],
        breakdowns: [],
        detailTitle: 'Follow-up actions',
        table: pdfTable(
          ['Record', 'Cat.', 'Action', 'Target', 'Status', 'Workbook status', 'Responsible', 'Escalation trigger', 'Reporting period'],
          rows.slice(0, PDF_ROW_LIMIT).map((r) => [r.name, r.category, r.isPrimary ? `EOS follow-up · ${r.mitigation}` : `${r.title} · ${r.mitigation}`, r.targetDate ? formatDisplayDate(new Date(`${r.targetDate}T00:00:00Z`)) : null, title(r.status), r.sourceStatus, r.responsible, r.escalationTrigger, r.reportingPeriod]),
          [120, 24, 110, 52, 62, 70, 85, 90, '*'],
        ),
        truncated: rows.length > PDF_ROW_LIMIT ? rows.length : null,
        fileName: `${base}.pdf`,
      });
    }
  } else {
    const rows = await recordRows(def, filters, today);
    rowCount = rows.length;
    const stats = recordStats(rows);
    const facts = def.kind === 'risk' ? await riskFacts(rows) : null;
    const cols = await columnsFor(filters.category);
    if (facts) {
      cols.push(
        { header: 'Why this priority (rules)', value: (r) => r.reasons.join(' | '), width: 80 },
        { header: 'Record facts (from recorded data)', value: (r) => facts.get(r.id) ?? '', width: 80 },
        { header: 'General risks if no action (category level, not verified for this asset)', value: (r) => GENERAL_RISKS[r.category].join(' '), width: 80 },
      );
    }
    const breakdowns: [string, Map<string, number>][] = [
      ['By category', stats.byCategory],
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
      const table =
        def.kind === 'risk'
          ? pdfTable(
              ['Record', 'Cat.', 'EOS date', 'Priority', 'Next step', 'Why this priority', 'Record facts'],
              rows.slice(0, PDF_ROW_LIMIT).map((r) => [`${r.assetName ?? r.ipAddressNormalized ?? r.ipAddress}\n${subject(r) ?? ''}`, r.category, fmtD(r.eosDate), `${title(r.priority ?? '')} (${r.score ?? 0})`, r.nextStep, r.reasons.slice(0, 4).join('; '), facts!.get(r.id) ?? '']),
              [100, 22, 48, 50, 150, 170, '*'],
            )
          : pdfTable(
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
        breakdowns:
          def.kind === 'risk'
            ? cats.map((c) => ({
                stack: [
                  { text: `General risks if no action is taken — ${CATEGORY_TEXT[c]}`, bold: true, fontSize: 8, margin: [0, 0, 0, 3] },
                  { ul: GENERAL_RISKS[c], fontSize: 7, color: '#13213a' },
                  { text: 'Category-level risks; not a verified finding about any specific asset. Record facts in the table come from recorded data only.', fontSize: 6.5, italics: true, color: '#5a6a7f', margin: [0, 4, 0, 0] },
                ],
              }) as Content)
            : [breakdownTable('By category', stats.byCategory, ['OS', 'DB', 'HW']), breakdownTable('By phase', stats.byPhase, ['REACHED', 'IMMEDIATE', 'MEDIUM_TERM', 'LONG_TERM', 'MONITOR', 'NO_DATE']), breakdownTable('By mitigation', stats.byMitigation, ['UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED'])],
        detailTitle: def.kind === 'risk' ? 'Risk assessment by record' : 'Records',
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
