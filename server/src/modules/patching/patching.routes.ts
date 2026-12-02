import path from 'node:path';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router, type Request } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { canSeeRecommendations, currentUser, requirePermission, withoutKeys } from '../../auth/middleware';
import { PERMISSIONS } from '../../auth/permissions';
import { env } from '../../config/env';
import {
  PATCHING_ACTION_STATUS_LABEL,
  PATCHING_COLUMN,
  PATCHING_COLUMNS,
  PATCHING_FOLLOW_UP_KEYS,
  PATCHING_LAYOUT,
  PATCHING_PRIORITY_LABEL,
  PATCHING_PROGRESS,
  patchingFieldLabel,
  RAW_OF,
  type PatchingPriority,
} from '../../domain/patching';
import { patchingScoring } from '../../domain/patching-scoring';
import { auditContext, writeAudit } from '../../lib/audit';
import { cached, invalidateCache } from '../../lib/cache';
import { todayUtc, toIsoDate } from '../../lib/dates';
import { badRequest, conflict, notFound, parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { describeFilters, MAX_EXPORT_ROWS } from '../exports/exports.routes';
import { addInfoSheet, addTableSheet, fileStamp, styleHeader, toCsv, type TabularColumn } from '../exports/tabular';
import { parseCsv, parseXlsx, type ParsedFile } from '../imports/parser';
import { buildPreview, commitPreview, diffPatching, dropPreview, getPreview, labelOf, parsePatchingValue, summarizePreview, toData, withDerived, type PatchingPreview, type PatchingValues } from './patching.service';
import { actionStatusSql, buildWhere, filterSchema, FROM_SQL, listQuerySchema, mapRow, orderBySql, PATCHING_TABS, prioritySql, RESOLVED_SQL, selectSql, SLA_DUE_SQL, SLA_STATUSES, slaStatusSql, tabConditionSql, VALUE_FILTERS, type PatchingFilters, type PatchingRow } from './query';
import { recommendFinding, recommendHosts, type FindingRecommendation } from './recommendations';

export const patchingRouter = Router();

const view = requirePermission(PERMISSIONS.PATCHING_VIEW);
/** Patching recommendations need recommendations.view as well; viewers do not have it (2026-11-30). */
const viewRecommendations = requirePermission(PERMISSIONS.PATCHING_VIEW, PERMISSIONS.RECOMMENDATIONS_VIEW);
/** Recommendation fields of a finding, left out for users without recommendations.view. */
const ADVICE_KEYS = ['suggestedStart', 'recommendedFinish'] as const;
const edit = requirePermission(PERMISSIONS.RECORDS_EDIT);
const actionsEdit = requirePermission(PERMISSIONS.ACTIONS_EDIT);
/** Audit field that carries the follow-up change note; the sheet's own Note column is `note`. */
const CHANGE_NOTE_FIELD = 'changeNote';
const exportPerm = requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.PATCHING_VIEW);
const importPerm = requirePermission(PERMISSIONS.IMPORT_RUN);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.IMPORT_MAX_FILE_MB * 1024 * 1024, files: 1 } });
const CACHE_KEY = 'patching-filters';

// ---------------------------------------------------------------------------
// Layout, list, summary, filter options
// ---------------------------------------------------------------------------
patchingRouter.get('/layout', view, (_req, res) => {
  res.json({ columns: PATCHING_LAYOUT });
});

type Count = { value: string; count: number };

async function summaryFor(filters: PatchingFilters, today: Date) {
  const by = async (column: 'aging_status' | 'vuln_status', skip: 'agingStatus' | 'vulnStatus'): Promise<Count[]> => {
    const rows = await prisma.$queryRaw<{ v: string | null; n: bigint }[]>`
      SELECT p.${Prisma.raw(column)} AS v, COUNT(*) AS n ${FROM_SQL} ${buildWhere(filters, today, { skip })} GROUP BY v ORDER BY n DESC`;
    return rows.filter((r) => r.v !== null && r.v !== '').map((r) => ({ value: String(r.v), count: Number(r.n) }));
  };
  const tabParts = PATCHING_TABS.filter((t) => t !== 'all').map((t) => Prisma.sql`COUNT(*) FILTER (WHERE ${tabConditionSql(t, today)}) AS ${Prisma.raw(`"${t}"`)}`);
  // Summary charts (action status, priority, SLA due): every filter except the tab, like the tab counts.
  const chartWhere = buildWhere(filters, today, { skip: 'tab' });
  const countBy = async (expr: Prisma.Sql) => {
    const rows = await prisma.$queryRaw<{ s: string | null; n: bigint }[]>`SELECT ${expr} AS s, COUNT(*) AS n ${FROM_SQL} ${chartWhere} GROUP BY s`;
    return Object.fromEntries(rows.filter((r) => r.s).map((r) => [r.s, Number(r.n)])) as Record<string, number>;
  };
  const chartsPromise = Promise.all([countBy(actionStatusSql(today)), countBy(prioritySql(today)), countBy(slaStatusSql(today))]);
  const [totals, agingStatus, vulnStatus, sla, tabRows] = await Promise.all([
    prisma.$queryRaw<{ n: bigint; hosts: bigint }[]>`SELECT COUNT(*) AS n, COUNT(DISTINCT COALESCE(p.ip_address_normalized, p.ip_address)) AS hosts ${FROM_SQL} ${buildWhere(filters, today)}`,
    by('aging_status', 'agingStatus'),
    by('vuln_status', 'vulnStatus'),
    prisma.$queryRaw<{ s: string; n: bigint }[]>`SELECT ${slaStatusSql(today)} AS s, COUNT(*) AS n ${FROM_SQL} ${buildWhere(filters, today, { skip: 'slaStatus' })} GROUP BY s`,
    // Tab counts: every filter except the tab itself.
    prisma.$queryRaw<Record<string, bigint | null>[]>`SELECT COUNT(*) AS "all", ${Prisma.join(tabParts)} ${FROM_SQL} ${buildWhere(filters, today, { skip: 'tab' })}`,
  ]);
  const tabs = Object.fromEntries(Object.entries(tabRows[0] ?? {}).map(([k, v]) => [k, Number(v ?? 0)])) as Record<(typeof PATCHING_TABS)[number], number>;
  const slaStatus = Object.fromEntries(SLA_STATUSES.map((s) => [s, 0])) as Record<(typeof SLA_STATUSES)[number], number>;
  for (const r of sla) slaStatus[r.s as keyof typeof slaStatus] = Number(r.n);
  const [chartAction, chartPriority, chartSla] = await chartsPromise;
  return { total: Number(totals[0]?.n ?? 0), hosts: Number(totals[0]?.hosts ?? 0), agingStatus, vulnStatus, slaStatus, tabs, charts: { actionStatus: chartAction, priority: chartPriority, sla: chartSla } };
}

patchingRouter.get('/', view, async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const { page, pageSize, sort, dir } = parse(listQuerySchema, req.query);
  const today = todayUtc();
  const where = buildWhere(filters, today);
  const [rows, countRows, summary] = await Promise.all([
    prisma.$queryRaw<Record<string, unknown>[]>`${selectSql(today)} ${FROM_SQL} ${where} ${orderBySql(sort, dir, today)} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n ${FROM_SQL} ${where}`,
    summaryFor(filters, today),
  ]);
  const items = rows.map(mapRow);
  res.json({ items: canSeeRecommendations(req) ? items : items.map((r) => withoutKeys(r, ADVICE_KEYS)), total: Number(countRows[0]?.n ?? 0), page, pageSize, sort: sort ?? null, dir: dir ?? null, summary });
});

type Opt = { value: string; label: string; count: number };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2027-01" -> "Jan 2027". */
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;

patchingRouter.get('/filter-options', view, async (_req, res) => {
  const data = await cached(CACHE_KEY, 60_000, async () => {
    const out: Record<string, Opt[]> = {};
    await Promise.all(
      Object.entries(VALUE_FILTERS).map(async ([key, column]) => {
        const rows = await prisma.$queryRaw<{ v: unknown; n: bigint }[]>`
          SELECT ${Prisma.raw(column)} AS v, COUNT(*) AS n FROM patching_items p GROUP BY v ORDER BY v NULLS LAST`;
        out[key] = rows.filter((r) => r.v !== null && r.v !== '').map((r) => ({ value: String(r.v), label: String(r.v), count: Number(r.n) }));
      }),
    );
    const ips = await prisma.$queryRaw<{ v: string | null; n: bigint }[]>`
      SELECT COALESCE(p.ip_address_normalized, p.ip_address) AS v, COUNT(*) AS n FROM patching_items p GROUP BY v ORDER BY inet_aton(COALESCE(p.ip_address_normalized, p.ip_address)) NULLS LAST, v LIMIT 2000`;
    out.ip = ips.filter((r) => r.v).map((r) => ({ value: String(r.v), label: String(r.v), count: Number(r.n) }));
    const years = await prisma.$queryRaw<{ y: number | null; n: bigint }[]>`SELECT EXTRACT(YEAR FROM p.first_seen)::int AS y, COUNT(*) AS n FROM patching_items p GROUP BY y ORDER BY y`;
    out.firstSeenYear = years.filter((r) => r.y !== null).map((r) => ({ value: String(r.y), label: String(r.y), count: Number(r.n) }));
    const slaMonths = await prisma.$queryRaw<{ m: string | null; n: bigint }[]>`SELECT to_char(${SLA_DUE_SQL}, 'YYYY-MM') AS m, COUNT(*) AS n FROM patching_items p GROUP BY m ORDER BY m`;
    out.slaDueMonth = slaMonths.filter((r) => r.m).map((r) => ({ value: r.m!, label: monthLabel(r.m!), count: Number(r.n) }));
    return out;
  });
  res.json(data);
});

// ---------------------------------------------------------------------------
// Template and export
// ---------------------------------------------------------------------------

const TEMPLATE_HINTS: Record<string, string> = {
  ipAddress: 'IPv4 address of the host, e.g. 10.20.30.40',
  appName: 'Application name',
  pluginName: 'Vulnerability (plugin) name, e.g. "KB5053603: Windows Server 2022 ..."',
  solution: 'Solution given by the scanner',
  firstSeen: 'Date and time, e.g. Oct 29, 2026 @ 05:20:17.000 (or an Excel date)',
  pic: 'PIC e-mail address',
  agingStatus: 'e.g. On Track / Overdue',
  slaCiso: 'Number of days, e.g. 180',
  vulnStatus: 'e.g. OPEN',
  priorityCiso: 'e.g. Priority 1 (High)',
  tindakLanjut: 'e.g. Patch / Terminate / Assessment',
  timeline: 'Date, e.g. 22-Oct-26',
  countDays: 'Computed by the app: the number of days between Timeline and today (=IF(ISBLANK(Timeline),"",ABS(Timeline-TODAY()))). A value here is not imported.',
  status: 'e.g. Done / Not Done',
  dac: 'e.g. Done',
  note: 'Free-text note',
};

patchingRouter.get('/template', view, async (_req, res) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EOS Monitoring System';
  const ws = wb.addWorksheet('Patching', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = PATCHING_COLUMNS.map((c) => ({ header: c.header, width: c.type === 'longtext' || c.key === 'pluginName' ? 40 : Math.max(12, c.header.length + 4) }));
  styleHeader(ws.getRow(1));
  const notes = wb.addWorksheet('How to fill');
  notes.columns = [{ header: 'Column', width: 18 }, { header: 'Values', width: 70 }];
  styleHeader(notes.getRow(1));
  for (const c of PATCHING_COLUMNS) notes.addRow([c.header, TEMPLATE_HINTS[c.key] ?? 'Text']);
  notes.addRow([]);
  notes.addRow(['Rows', 'One row per finding: a vulnerability (Plugin Name) on a host (IP Address). A row needs an IP Address or a Plugin Name; IP Address + Plugin Name identify the finding on the next import.']);
  res.setHeader('Content-Disposition', 'attachment; filename="Patching-template.xlsx"');
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});

const d = (iso: string | null | undefined) => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);
const dt = (iso: string | null | undefined) => (iso ? new Date(`${iso}.000Z`) : null);

export function exportColumns(): TabularColumn<PatchingRow>[] {
  return PATCHING_LAYOUT.map((c): TabularColumn<PatchingRow> => {
    const header = c.app ? `${c.header} (app)` : c.header;
    if (c.id === 'slaDue') return { header, value: (r) => d(r.slaDue), numFmt: 'd mmm yyyy', width: 14 };
    if (c.id === 'priority') return { header, value: (r) => PATCHING_PRIORITY_LABEL[r.priority], width: 14 };
    if (c.id === 'actionStatus') return { header, value: (r) => PATCHING_ACTION_STATUS_LABEL[r.actionStatus], width: 20 };
    if (c.id === 'firstSeen') return { header, value: (r) => dt(r.firstSeen) ?? r.firstSeenRaw, numFmt: 'mmm d, yyyy hh:mm:ss', width: 22 };
    if (c.id === 'timeline') return { header, value: (r) => d(r.timeline) ?? r.timelineRaw, numFmt: 'd-mmm-yy', width: 12 };
    const key = c.id as keyof PatchingRow;
    const wide = c.type === 'longtext' || c.id === 'pluginName';
    return { header, value: (r) => r[key] as string | number | null, width: wide ? 45 : Math.min(40, Math.max(12, c.header.length + 4)) };
  });
}

const exportQuery = z.object({ format: z.enum(['xlsx', 'csv']).default('xlsx'), sort: z.string().optional(), dir: z.enum(['asc', 'desc']).optional() });

patchingRouter.get('/export', exportPerm, async (req, res) => {
  const user = currentUser(req);
  const filters = parse(filterSchema, req.query);
  const { format, dir } = parse(exportQuery, req.query);
  const { sort } = parse(listQuerySchema, req.query);
  const today = todayUtc();
  const rows = (await prisma.$queryRaw<Record<string, unknown>[]>`${selectSql(today)} ${FROM_SQL} ${buildWhere(filters, today)} ${orderBySql(sort, dir, today)} LIMIT ${MAX_EXPORT_ROWS + 1}`).map(mapRow);
  if (rows.length > MAX_EXPORT_ROWS) throw badRequest(`The export is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-US')} rows. Narrow the filters and try again.`);
  const columns = exportColumns();
  const filterText = describeFilters(filters);
  const name = `Patching-${fileStamp()}.${format}`;
  await writeAudit(prisma, auditContext(req), { action: 'EXPORT', entityType: 'patching_item', summary: `Exported ${rows.length} patching findings as ${format.toUpperCase()} (${filterText})`.slice(0, 500) });

  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  if (format === 'csv') {
    res.type('text/csv; charset=utf-8').send(toCsv(columns, rows));
    return;
  }
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EOS Monitoring System';
  wb.created = new Date();
  addTableSheet(wb, { name: 'Patching', columns, rows });
  addInfoSheet(wb, 'Patching export', [
    ['Generated', new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC'],
    ['Generated by', `${user.fullName} (${user.username})`],
    ['Rows', String(rows.length)],
    ['Filters', filterText],
    ['Note', 'Computed by the app on the export date: Count Days = days between Timeline and today (the sheet formula), SLA due (app) = First Seen + SLA CISO days, Priority (app) and Action status (app) from SLA due, Priority CISO, Tindak Lanjut, Timeline, Status and Vuln Status.'],
  ]);
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});

// ---------------------------------------------------------------------------
// Import: upload -> preview -> commit
// ---------------------------------------------------------------------------
const importOptions = z.object({
  mode: z.enum(['UPSERT', 'INSERT_ONLY']).default('UPSERT'),
  sheetName: z.string().trim().max(200).optional().transform((v) => v || undefined),
});

function previewResponse(p: PatchingPreview) {
  const problemRows = p.rows.filter((r) => r.messages.length || r.outcome === 'FAILED' || r.outcome === 'DUPLICATE');
  const shown = [...problemRows, ...p.rows.filter((r) => !problemRows.includes(r) && r.outcome !== 'UNCHANGED')].slice(0, 500);
  shown.sort((a, b) => a.rowNumber - b.rowNumber);
  return {
    token: p.token,
    fileName: p.fileName,
    sheetName: p.sheetName,
    headerRow: p.headerRow,
    options: p.options,
    columns: p.columns,
    summary: summarizePreview(p),
    rows: shown.map((r) => ({ rowNumber: r.rowNumber, outcome: r.outcome, label: r.label, existingId: r.existingId, changes: r.changes, messages: r.messages })),
    rowsShown: shown.length,
  };
}

patchingRouter.post('/import/preview', importPerm, upload.single('file'), async (req, res) => {
  const user = currentUser(req);
  const options = parse(importOptions, req.body ?? {});
  const file = req.file;
  if (!file) throw badRequest('Choose an Excel (.xlsx) or CSV file to upload.');
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext === '.xls') throw badRequest('Legacy .xls files are not supported. Open the file in Excel and save it as .xlsx.');
  if (!['.xlsx', '.xlsm', '.csv'].includes(ext)) throw badRequest('Only .xlsx and .csv files can be imported.');
  let parsed: ParsedFile;
  try {
    parsed = ext === '.csv' ? parseCsv(file.buffer, file.originalname) : await parseXlsx(file.buffer);
  } catch {
    throw badRequest('The file could not be read. Check that it is a valid, unprotected Excel or CSV file.');
  }
  if (parsed.sheets.every((s) => s.rowCount === 0)) throw badRequest('The file does not contain any data.');
  const { sheetName, ...opts } = options;
  const result = await buildPreview({ file: parsed, fileName: file.originalname.slice(0, 255), userId: user.id, sheetName, options: opts });
  if ('error' in result) throw badRequest(result.error);
  res.json({ ...previewResponse(result), sheets: parsed.sheets.filter((s) => s.rowCount > 0).map((s) => s.name) });
});

const commitSchema = z.object({ token: z.string().uuid() });

patchingRouter.post('/import/commit', importPerm, async (req, res) => {
  const user = currentUser(req);
  const { token } = parse(commitSchema, req.body);
  const p = getPreview(token, user.id);
  if (!p) throw conflict('This preview has expired. Upload the file again.');
  dropPreview(token);
  const counts = await commitPreview(p, user.id);
  const s = summarizePreview(p);
  await writeAudit(prisma, auditContext(req), {
    action: 'PATCHING_IMPORT',
    entityType: 'patching_item',
    summary: `Imported patching "${p.fileName}" (sheet ${p.sheetName}): ${counts.created} new, ${counts.updated} updated, ${s.UNCHANGED} unchanged, ${s.SKIPPED} skipped, ${s.FAILED} failed, ${s.DUPLICATE} duplicate`.slice(0, 500),
  });
  invalidateCache(CACHE_KEY);
  res.json({ ...counts, unchanged: s.UNCHANGED, skipped: s.SKIPPED, failed: s.FAILED, duplicate: s.DUPLICATE });
});

// ---------------------------------------------------------------------------
// Recommendations (one per host, §7)
// ---------------------------------------------------------------------------
const recommendationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  includeCompleted: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
});
/** A safety cap: every matching finding is grouped in memory. */
const MAX_RECOMMENDATION_FINDINGS = 50_000;

patchingRouter.get('/recommendations', viewRecommendations, async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const { page, pageSize, includeCompleted } = parse(recommendationQuery, req.query);
  const today = todayUtc();
  // Priority filters the hosts (by their highest finding), not the findings; tabs do not apply here.
  const hostPriorities = filters.priority;
  const where = buildWhere({ ...filters, priority: [], tab: undefined }, today);
  const openOnly = includeCompleted ? Prisma.empty : where === Prisma.empty ? Prisma.sql`WHERE NOT ${RESOLVED_SQL}` : Prisma.sql`AND NOT ${RESOLVED_SQL}`;
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`${selectSql(today)} ${FROM_SQL} ${where} ${openOnly} LIMIT ${MAX_RECOMMENDATION_FINDINGS}`;
  const hosts = recommendHosts(rows.map(mapRow), toIsoDate(today) ?? '');
  const byPriority = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 } as Record<PatchingPriority, number>;
  for (const h of hosts) byPriority[h.priority] += 1;
  const shown = hostPriorities.length ? hosts.filter((h) => hostPriorities.includes(h.priority)) : hosts;
  res.json({
    items: shown.slice((page - 1) * pageSize, page * pageSize),
    total: shown.length,
    page,
    pageSize,
    findings: shown.reduce((n, h) => n + h.counts.total, 0),
    byPriority,
    truncated: rows.length >= MAX_RECOMMENDATION_FINDINGS,
  });
});

/** The rules behind the Patching priority, for "How priorities are calculated". */
patchingRouter.get('/recommendations/rules', viewRecommendations, (_req, res) => {
  res.json(patchingScoring());
});

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------
const idParam = z.object({ id: z.coerce.number().int().positive() });

patchingRouter.get('/:id', view, async (req, res) => {
  const { id } = parse(idParam, req.params);
  res.json(await loadPatchingDetail(id, canSeeRecommendations(req)));
});

export type PatchingDetail = Awaited<ReturnType<typeof loadPatchingDetail>>;

/**
 * Everything the finding's detail page shows; also the content of the finding's own report
 * (2026-12-01). `seeAdvice`: the user has recommendations.view.
 */
export async function loadPatchingDetail(id: number, seeAdvice: boolean) {
  const today = todayUtc();
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`${selectSql(today)} ${FROM_SQL} WHERE p.id = ${id}`;
  if (!rows.length) throw notFound('Patching finding not found');
  const row = mapRow(rows[0]);
  const item = await prisma.patchingItem.findUniqueOrThrow({
    where: { id },
    include: { sourceValues: { orderBy: { columnIndex: 'asc' } }, createdBy: { select: { fullName: true } }, updatedBy: { select: { fullName: true } } },
  });

  // Other findings on the same host. Patching is not linked to the inventory or the EOS records (decided 2026-11-24).
  const [sameHost, history, notes] = await Promise.all([
    item.ipAddressNormalized
      ? prisma.$queryRaw<Record<string, unknown>[]>`${selectSql(today)} ${FROM_SQL} WHERE p.ip_address_normalized = ${item.ipAddressNormalized} AND p.id <> ${id} ${orderBySql(undefined, undefined, today)} LIMIT 100`
      : Promise.resolve([]),
    prisma.auditLog.findMany({
      // Team notes have their own panel, so their audit entries are left out of the history.
      where: { entityType: 'patching_item', entityId: String(id), action: { not: NOTE_ACTION } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 50,
      include: { changes: true },
    }),
    prisma.patchingItemNote.findMany({ where: { patchingItemId: id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { author: { select: { fullName: true } } } }),
  ]);

  return {
    ...((seeAdvice ? { ...row, recommendation: recommendFinding(row, toIsoDate(today) ?? '') } : { ...withoutKeys(row, ADVICE_KEYS), recommendation: null }) as Omit<PatchingRow, (typeof ADVICE_KEYS)[number]> &
      Partial<Pick<PatchingRow, (typeof ADVICE_KEYS)[number]>> & { recommendation: FindingRecommendation | null }),
    sameHost: sameHost.map(mapRow).map((r) => ({ id: r.id, pluginName: r.pluginName, tindakLanjut: r.tindakLanjut, agingStatus: r.agingStatus, vulnStatus: r.vulnStatus, firstSeen: r.firstSeen, slaDue: r.slaDue, slaStatus: r.slaStatus, priority: r.priority, actionStatus: r.actionStatus })),
    sourceValues: item.sourceValues.map((s) => ({ columnIndex: s.columnIndex, sourceColumn: s.sourceColumn, rawValue: s.rawValue })),
    provenance: {
      origin: item.origin,
      sourceRowNumber: item.sourceRowNumber,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      createdBy: item.createdBy?.fullName ?? null,
      updatedBy: item.updatedBy?.fullName ?? null,
    },
    // Progress was taken out of the screens on 2026-11-30: its changes are not shown, and an
    // entry that changed nothing else is left out.
    history: history.flatMap((h) => {
      const shown = h.changes.filter((c) => c.fieldName !== PATCHING_PROGRESS.key);
      if (h.changes.length > 0 && shown.length === 0) return [];
      return [{ id: h.id, action: h.action, summary: h.summary, username: h.username, createdAt: h.createdAt, changes: shown.map((c) => ({ field: c.fieldName, oldValue: c.oldValue, newValue: c.newValue })) }];
    }),
    notes: notes.map((n) => ({ id: n.id, body: n.body, createdAt: n.createdAt, author: n.author?.fullName ?? 'System', priority: n.priority, status: n.status })),
  };
}

// ---------------------------------------------------------------------------
// Team notes (2026-11-27): same as the notes on an EOS record, same permission (records.edit).
// ---------------------------------------------------------------------------
const NOTE_ACTION = 'PATCHING_NOTE_ADD';
const noteSchema = z.object({ body: z.string().trim().min(1).max(4000) });

patchingRouter.post('/:id/notes', edit, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const { body } = parse(noteSchema, req.body);
  const item = await prisma.patchingItem.findUnique({ where: { id } });
  if (!item) throw notFound('Patching finding not found');
  // The note keeps the Priority · app and Action status · app shown on the page right now (2026-11-27).
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`${selectSql(todayUtc())} ${FROM_SQL} WHERE p.id = ${id}`;
  const now = rows.length ? mapRow(rows[0]) : null;
  const note = await prisma.$transaction(async (tx) => {
    const created = await tx.patchingItemNote.create({ data: { patchingItemId: id, authorId: user.id, body, priority: now?.priority ?? null, status: now?.actionStatus ?? null } });
    await writeAudit(tx, auditContext(req), {
      action: NOTE_ACTION,
      entityType: 'patching_item',
      entityId: id,
      summary: `Added a note to patching finding "${labelOf(item)}"`.slice(0, 500),
      changes: [{ field: 'note', oldValue: null, newValue: body }],
    });
    return created;
  });
  res.status(201).json({ id: note.id });
});

// ---------------------------------------------------------------------------
// Create / edit / delete
// ---------------------------------------------------------------------------
const FORM_ERRORS = new Set(['too-long', 'invalid-date', 'invalid-number', 'not-integer']);

function formValues(raw: Record<string, unknown>): PatchingValues {
  const values: PatchingValues = {};
  const errors: { path: string; message: string }[] = [];
  for (const [key, input] of Object.entries(raw)) {
    if (key === PATCHING_PROGRESS.key) {
      const n = typeof input === 'number' ? input : typeof input === 'string' && input.trim() !== '' ? Number(input) : NaN;
      if (!Number.isInteger(n) || n < 0 || n > 100) errors.push({ path: key, message: 'Progress must be a whole number from 0 to 100' });
      else values[key] = n;
      continue;
    }
    const col = PATCHING_COLUMN.get(key);
    if (!col) {
      errors.push({ path: key, message: 'Unknown field' });
      continue;
    }
    if (col.computed) {
      errors.push({ path: key, message: `${col.header} is computed from Timeline and cannot be edited` });
      continue;
    }
    if (input !== null && typeof input !== 'string' && typeof input !== 'number') {
      errors.push({ path: key, message: 'Must be text' });
      continue;
    }
    const p = parsePatchingValue(col, input);
    if (p.problem && FORM_ERRORS.has(p.problem)) {
      errors.push({ path: key, message: p.message ?? 'Invalid value' });
      continue;
    }
    values[key] = p.value;
    if (RAW_OF[key]) values[RAW_OF[key]] = p.raw ?? null;
  }
  if (errors.length) throw badRequest('Validation failed', errors);
  return values;
}

async function ensureUnique(identityKey: string, exceptId?: number) {
  const dup = await prisma.patchingItem.findFirst({ where: { identityKey, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
  if (dup) throw conflict(`A finding with the same IP Address and Plugin Name already exists (#${dup.id}).`, { existingId: dup.id });
}

const bodySchema = z.object({ values: z.record(z.string(), z.unknown()) });
/** IP Address and Plugin Name identify a finding, so both are required (decided 2026-11-30). */
function assertIdentifiers(v: { ipAddress?: unknown; pluginName?: unknown }) {
  const missing = (['ipAddress', 'pluginName'] as const).filter((key) => !v[key]);
  if (missing.length) throw badRequest('Validation failed', missing.map((path) => ({ path, message: `${path === 'ipAddress' ? 'IP Address' : path === 'pluginName' ? 'Plugin Name' : path} is required` })));
}

patchingRouter.post('/', edit, async (req, res) => {
  const user = currentUser(req);
  const { values: raw } = parse(bodySchema, req.body);
  const values = withDerived(formValues(raw));
  assertIdentifiers(values);
  await ensureUnique(String(values.identityKey));
  const created = await prisma.$transaction(async (tx) => {
    const item = await tx.patchingItem.create({
      data: { ...(toData(values) as Prisma.PatchingItemUncheckedCreateInput), identityKey: String(values.identityKey), origin: 'MANUAL', createdById: user.id, updatedById: user.id },
    });
    await writeAudit(tx, auditContext(req), {
      action: 'PATCHING_CREATE',
      entityType: 'patching_item',
      entityId: item.id,
      summary: `Added patching finding "${labelOf(item)}"`.slice(0, 500),
      changes: diffPatching({}, values),
    });
    return item;
  });
  invalidateCache(CACHE_KEY);
  res.status(201).json({ id: created.id });
});

const followUpSchema = z.object({ values: z.record(z.string(), z.unknown()), changeNote: z.string().trim().max(2000).optional() });

/**
 * Follow-up only, like "Update follow-up" on the EOS records: actions.edit, only the
 * PATCHING_FOLLOW_UP_KEYS columns, an optional change note kept with the history entry.
 */
patchingRouter.patch('/:id/follow-up', actionsEdit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const { values: raw, changeNote } = parse(followUpSchema, req.body);
  const allowed = new Set<string>(PATCHING_FOLLOW_UP_KEYS);
  const outside = Object.keys(raw).filter((k) => !allowed.has(k));
  if (outside.length) throw badRequest('Validation failed', outside.map((path) => ({ path, message: 'Not a follow-up field' })));
  res.json(await updateItem(req, id, raw, 'follow-up', changeNote || undefined));
});

patchingRouter.patch('/:id', edit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const { values: raw } = parse(bodySchema, req.body);
  res.json(await updateItem(req, id, raw, 'edit'));
});

async function updateItem(req: Request, id: number, raw: Record<string, unknown>, kind: 'edit' | 'follow-up', changeNote?: string) {
  const user = currentUser(req);
  const existing = await prisma.patchingItem.findUnique({ where: { id } });
  if (!existing) throw notFound('Patching finding not found');
  const values = withDerived(formValues(raw), existing);
  const merged = { ...existing, ...values };
  // The follow-up cannot change ip or pluginName, so only the full edit checks them.
  if (kind === 'edit') assertIdentifiers(merged);
  if (values.identityKey !== existing.identityKey) await ensureUnique(String(values.identityKey), id);
  const changes = diffPatching(existing, values);
  // A change note alone is still recorded, as on the EOS follow-up.
  if (changes.length || changeNote) {
    await prisma.$transaction(async (tx) => {
      if (changes.length) await tx.patchingItem.update({ where: { id }, data: { ...toData(values), updatedById: user.id } });
      const fields = changes.map((c) => patchingFieldLabel(c.field)).join(', ');
      await writeAudit(tx, auditContext(req), {
        action: kind === 'follow-up' ? 'PATCHING_FOLLOW_UP' : 'PATCHING_UPDATE',
        entityType: 'patching_item',
        entityId: id,
        summary: `${kind === 'follow-up' ? 'Updated follow-up of' : 'Updated'} patching finding "${labelOf(merged)}"${fields ? ` (${fields})` : ' (change note)'}`.slice(0, 500),
        changes: changeNote ? [...changes, { field: CHANGE_NOTE_FIELD, oldValue: null, newValue: changeNote }] : changes,
      });
    });
    if (changes.length) invalidateCache(CACHE_KEY);
  }
  return { id, changed: changes };
}

patchingRouter.delete('/:id', edit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const existing = await prisma.patchingItem.findUnique({ where: { id } });
  if (!existing) throw notFound('Patching finding not found');
  await prisma.$transaction(async (tx) => {
    await tx.patchingItem.delete({ where: { id } });
    await writeAudit(tx, auditContext(req), {
      action: 'PATCHING_DELETE',
      entityType: 'patching_item',
      entityId: id,
      summary: `Deleted patching finding "${labelOf(existing)}"`.slice(0, 500),
      changes: diffPatching(existing, Object.fromEntries(PATCHING_COLUMNS.map((c) => [c.key, null]))),
    });
  });
  invalidateCache(CACHE_KEY);
  res.status(204).end();
});
