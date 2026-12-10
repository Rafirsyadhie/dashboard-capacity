import path from 'node:path';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { canSeeRecommendations, currentUser, requirePermission, withoutKeys } from '../../auth/middleware.js';
import { PERMISSIONS } from '../../auth/permissions.js';
import { env } from '../../config/env.js';
import {
  PATCHING_ACTION_STATUS_LABEL,
  PATCHING_COLUMN,
  PATCHING_COLUMNS,
  PATCHING_FILE_COLUMNS,
  PATCHING_FOLLOW_UP_KEYS,
  PATCHING_LAYOUT,
  PATCHING_PRIORITY_LABEL,
  PATCHING_PROGRESS,
  patchingFieldLabel,
  RAW_OF,
} from '../../domain/patching.js';
import { doneWithoutTindakLanjut } from '../../domain/dropdowns.js';
import { patchingScoring } from '../../domain/patching-scoring.js';
import { auditContext, writeAudit } from '../../lib/audit.js';
import { cached, invalidateCache } from '../../lib/cache.js';
import { byNumber, facetOptions, filterKey } from '../../lib/facets.js';
import { todayUtc, toIsoDate } from '../../lib/dates.js';
import { badRequest, conflict, notFound, parse } from '../../lib/http.js';
import { bulkIdsSchema, runBulkDelete } from '../../lib/bulk-delete.js';
import { prisma } from '../../lib/prisma.js';
import { describeFilters, MAX_EXPORT_ROWS } from '../exports/exports.routes.js';
import { addInfoSheet, addTableSheet, fileStamp, styleHeader, toCsv } from '../exports/tabular.js';
import { parseCsv, parseXlsx } from '../imports/parser.js';
import { buildPreview, commitPreview, diffPatching, dropPreview, getPreview, labelOf, parsePatchingValue, summarizePreview, toData, withDerived } from './patching.service.js';
import { actionStatusSql, buildWhere, filterSchema, FROM_SQL, listQuerySchema, mapRow, orderBySql, PATCHING_TABS, prioritySql, resolvedSql, selectSql, SLA_DUE_SQL, SLA_STATUSES, slaStatusSql, tabConditionSql, VALUE_FILTERS } from './query.js';
import { recommendFinding, recommendHosts } from './recommendations.js';

export const patchingRouter = Router();

const view = requirePermission(PERMISSIONS.PATCHING_VIEW);
/** Patching recommendations need recommendations.view as well; viewers do not have it (2026-11-30). */
const viewRecommendations = requirePermission(PERMISSIONS.PATCHING_VIEW, PERMISSIONS.RECOMMENDATIONS_VIEW);
/** Recommendation fields of a finding, left out for users without recommendations.view. */
const ADVICE_KEYS = ['suggestedStart', 'recommendedFinish'];
const edit = requirePermission(PERMISSIONS.RECORDS_EDIT);
const actionsEdit = requirePermission(PERMISSIONS.ACTIONS_EDIT);
/** Audit field that carries the follow-up change note (Team notes are a separate table). */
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

async function summaryFor(filters, today) {
  const by = async (column, skip) => {
    const rows = await prisma.$queryRaw`
      SELECT p.${Prisma.raw(column)} AS v, COUNT(*) AS n ${FROM_SQL} ${buildWhere(filters, today, { skip })} GROUP BY v ORDER BY n DESC`;
    return rows.filter((r) => r.v !== null && r.v !== '').map((r) => ({ value: String(r.v), count: Number(r.n) }));
  };
  const tabParts = PATCHING_TABS.filter((t) => t !== 'all').map((t) => Prisma.sql`COUNT(*) FILTER (WHERE ${tabConditionSql(t, today)}) AS ${Prisma.raw(`"${t}"`)}`);
  // Summary charts (action status, priority, SLA due): every filter except the tab, like the tab counts.
  const chartWhere = buildWhere(filters, today, { skip: 'tab' });
  const countBy = async (expr) => {
    const rows = await prisma.$queryRaw`SELECT ${expr} AS s, COUNT(*) AS n ${FROM_SQL} ${chartWhere} GROUP BY s`;
    return Object.fromEntries(rows.filter((r) => r.s).map((r) => [r.s, Number(r.n)]));
  };
  const chartsPromise = Promise.all([countBy(actionStatusSql(today)), countBy(prioritySql(today)), countBy(slaStatusSql(today))]);
  const [totals, vulnStatus, sla, tabRows] = await Promise.all([
    prisma.$queryRaw`SELECT COUNT(*) AS n, COUNT(DISTINCT COALESCE(p.ip_address_normalized, p.ip_address)) AS hosts ${FROM_SQL} ${buildWhere(filters, today)}`,
    by('vuln_status', 'vulnStatus'),
    prisma.$queryRaw`SELECT ${slaStatusSql(today)} AS s, COUNT(*) AS n ${FROM_SQL} ${buildWhere(filters, today, { skip: 'slaStatus' })} GROUP BY s`,
    // Tab counts: every filter except the tab itself.
    prisma.$queryRaw`SELECT COUNT(*) AS "all", ${Prisma.join(tabParts)} ${FROM_SQL} ${buildWhere(filters, today, { skip: 'tab' })}`,
  ]);
  const tabs = Object.fromEntries(Object.entries(tabRows[0] ?? {}).map(([k, v]) => [k, Number(v ?? 0)]));
  const slaStatus = Object.fromEntries(SLA_STATUSES.map((s) => [s, 0]));
  for (const r of sla) slaStatus[r.s] = Number(r.n);
  const [chartAction, chartPriority, chartSla] = await chartsPromise;
  return { total: Number(totals[0]?.n ?? 0), hosts: Number(totals[0]?.hosts ?? 0), vulnStatus, slaStatus, tabs, charts: { actionStatus: chartAction, priority: chartPriority, sla: chartSla } };
}

patchingRouter.get('/', view, async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const { page, pageSize, sort, dir } = parse(listQuerySchema, req.query);
  const today = todayUtc();
  const where = buildWhere(filters, today);
  const [rows, countRows, summary] = await Promise.all([
    prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} ${where} ${orderBySql(sort, dir, today)} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw`SELECT COUNT(*) AS n ${FROM_SQL} ${where}`,
    summaryFor(filters, today),
  ]);
  const items = rows.map(mapRow);
  res.json({ items: canSeeRecommendations(req) ? items : items.map((r) => withoutKeys(r, ADVICE_KEYS)), total: Number(countRows[0]?.n ?? 0), page, pageSize, sort: sort ?? null, dir: dir ?? null, summary });
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2027-01" -> "Jan 2027". */
const monthLabel = (ym) => `${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;

/**
 * Filter options (2026-12-09: they follow the other filters). Each list holds the values of the
 * findings matching every other active filter of the page (not the tab), with their counts.
 */
patchingRouter.get('/filter-options', view, async (req, res) => {
  const { tab: _tab, ...f } = parse(filterSchema, req.query);
  const data = await cached(`${CACHE_KEY}:${filterKey(f)}`, 60_000, async () => {
    const today = todayUtc();
    /** WHERE of every active filter except `key` itself. */
    const others = (key) => buildWhere({ ...f, [key]: [] }, today);
    const out = {};
    await Promise.all([
      ...Object.entries(VALUE_FILTERS).map(async ([key, column]) => {
        const rows = await prisma.$queryRaw`
          SELECT ${Prisma.raw(column)} AS v, COUNT(*) AS n ${FROM_SQL} ${others(key)} GROUP BY v ORDER BY v NULLS LAST`;
        out[key] = facetOptions(rows, f[key]);
      }),
      (async () => {
        const ip = Prisma.sql`COALESCE(p.ip_address_normalized, p.ip_address)`;
        const rows = await prisma.$queryRaw`
          SELECT ${ip} AS v, COUNT(*) AS n ${FROM_SQL} ${others('ip')} GROUP BY v ORDER BY inet_aton(${ip}) NULLS LAST, v LIMIT 2000`;
        out.ip = facetOptions(rows, f.ip);
      })(),
      (async () => {
        const rows = await prisma.$queryRaw`
          SELECT EXTRACT(YEAR FROM p.first_seen)::int AS v, COUNT(*) AS n ${FROM_SQL} ${others('firstSeenYear')} GROUP BY v ORDER BY v`;
        out.firstSeenYear = byNumber(facetOptions(rows, f.firstSeenYear));
      })(),
      (async () => {
        const rows = await prisma.$queryRaw`
          SELECT to_char(${SLA_DUE_SQL}, 'YYYY-MM') AS v, COUNT(*) AS n ${FROM_SQL} ${others('slaDueMonth')} GROUP BY v ORDER BY v`;
        out.slaDueMonth = facetOptions(
          rows.map((r) => ({ ...r, label: r.v ? monthLabel(r.v) : null })),
          f.slaDueMonth,
          monthLabel,
        ).sort((x, y) => x.value.localeCompare(y.value));
      })(),
    ]);
    return out;
  });
  res.json(data);
});

// ---------------------------------------------------------------------------
// Template and export
// ---------------------------------------------------------------------------

const TEMPLATE_HINTS = {
  ipAddress: 'IPv4 address of the host, e.g. 10.20.30.40',
  appName: 'Application name',
  pluginName: 'Vulnerability (plugin) name, e.g. "KB5053603: Windows Server 2022 ..."',
  pluginText: 'Plugin output given by the scanner',
  solution: 'Solution given by the scanner',
  pic: 'PIC e-mail address',
  groupName: 'Group of the PIC, e.g. Infrastructure',
  vulnStatus: 'e.g. OPEN',
  firstSeen: 'Date and time, e.g. Oct 29, 2026 @ 05:20:17.000 (or an Excel date)',
  agingDays: 'Number of days, kept as written',
  cve: 'CVE numbers, e.g. CVE-2025-21311',
  exploitAvailable: 'Kept as written, e.g. true / false',
  responseSme: 'Response of the SME',
  remark: 'Free text',
  validasiTimVa: 'Validation by the VA team',
};

patchingRouter.get('/template', view, async (_req, res) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EOS Monitoring System';
  const ws = wb.addWorksheet('Patching', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = PATCHING_FILE_COLUMNS.map((c) => ({ header: c.header, width: c.type === 'longtext' || c.key === 'pluginName' ? 40 : Math.max(12, c.header.length + 4) }));
  styleHeader(ws.getRow(1));
  const notes = wb.addWorksheet('How to fill');
  notes.columns = [{ header: 'Column', width: 18 }, { header: 'Values', width: 70 }];
  styleHeader(notes.getRow(1));
  for (const c of PATCHING_FILE_COLUMNS) notes.addRow([c.header, TEMPLATE_HINTS[c.key] ?? 'Text']);
  notes.addRow([]);
  notes.addRow(['Follow-up', 'Tindak Lanjut, Timeline and Status are filled in the app. A file that has them still imports them.']);
  notes.addRow(['SLA', 'SLA CISO is always 180 days: the SLA due is First Seen + 180 days.']);
  notes.addRow(['Rows', 'One row per finding: a vulnerability (Plugin Name) on a host (IP Address). A row needs an IP Address or a Plugin Name; IP Address + Plugin Name identify the finding on the next import.']);
  res.setHeader('Content-Disposition', 'attachment; filename="Patching-template.xlsx"');
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});

const d = (iso) => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);
const dt = (iso) => (iso ? new Date(`${iso}.000Z`) : null);

export function exportColumns() {
  return PATCHING_LAYOUT.map((c) => {
    const header = c.app ? `${c.header} (app)` : c.header;
    if (c.id === 'slaDue') return { header, value: (r) => d(r.slaDue), numFmt: 'd mmm yyyy', width: 14 };
    if (c.id === 'priority') return { header, value: (r) => PATCHING_PRIORITY_LABEL[r.priority], width: 14 };
    if (c.id === 'actionStatus') return { header, value: (r) => PATCHING_ACTION_STATUS_LABEL[r.actionStatus], width: 20 };
    if (c.id === 'firstSeen') return { header, value: (r) => dt(r.firstSeen) ?? r.firstSeenRaw, numFmt: 'mmm d, yyyy hh:mm:ss', width: 22 };
    if (c.id === 'timeline') return { header, value: (r) => d(r.timeline) ?? r.timelineRaw, numFmt: 'd-mmm-yy', width: 12 };
    const key = c.id;
    const wide = c.type === 'longtext' || c.id === 'pluginName';
    return { header, value: (r) => r[key], width: wide ? 45 : Math.min(40, Math.max(12, c.header.length + 4)) };
  });
}

const exportQuery = z.object({ format: z.enum(['xlsx', 'csv']).default('xlsx'), sort: z.string().optional(), dir: z.enum(['asc', 'desc']).optional() });

patchingRouter.get('/export', exportPerm, async (req, res) => {
  const user = currentUser(req);
  const filters = parse(filterSchema, req.query);
  const { format, dir } = parse(exportQuery, req.query);
  const { sort } = parse(listQuerySchema, req.query);
  const today = todayUtc();
  const rows = (await prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} ${buildWhere(filters, today)} ${orderBySql(sort, dir, today)} LIMIT ${MAX_EXPORT_ROWS + 1}`).map(mapRow);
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
    ['Note', 'Computed by the app on the export date: Count Days = days between Timeline and today (the sheet formula), SLA due (app) = First Seen + 180 days (SLA CISO), Priority (app) and Action status (app) from SLA due, Tindak Lanjut, Timeline and Status.'],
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

function previewResponse(p) {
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
  let parsed;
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
  const openOnly = includeCompleted ? Prisma.empty : where === Prisma.empty ? Prisma.sql`WHERE NOT ${resolvedSql()}` : Prisma.sql`AND NOT ${resolvedSql()}`;
  const rows = await prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} ${where} ${openOnly} LIMIT ${MAX_RECOMMENDATION_FINDINGS}`;
  const hosts = recommendHosts(rows.map(mapRow), toIsoDate(today) ?? '');
  const byPriority = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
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

/**
 * Everything the finding's detail page shows; also the content of the finding's own report
 * (2026-12-01). `seeAdvice`: the user has recommendations.view.
 */
export async function loadPatchingDetail(id, seeAdvice) {
  const today = todayUtc();
  const rows = await prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} WHERE p.id = ${id}`;
  if (!rows.length) throw notFound('Patching finding not found');
  const row = mapRow(rows[0]);
  const item = await prisma.patchingItem.findUniqueOrThrow({
    where: { id },
    include: { sourceValues: { orderBy: { columnIndex: 'asc' } }, createdBy: { select: { fullName: true } }, updatedBy: { select: { fullName: true } } },
  });

  // Other findings on the same host. Patching is not linked to the inventory or the EOS records (decided 2026-11-24).
  const [sameHost, history, notes] = await Promise.all([
    item.ipAddressNormalized
      ? prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} WHERE p.ip_address_normalized = ${item.ipAddressNormalized} AND p.id <> ${id} ${orderBySql(undefined, undefined, today)} LIMIT 100`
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
    ...(seeAdvice ? { ...row, recommendation: recommendFinding(row, toIsoDate(today) ?? '') } : { ...withoutKeys(row, ADVICE_KEYS), recommendation: null }),
    sameHost: sameHost.map(mapRow).map((r) => ({ id: r.id, pluginName: r.pluginName, tindakLanjut: r.tindakLanjut, vulnStatus: r.vulnStatus, firstSeen: r.firstSeen, slaDue: r.slaDue, slaStatus: r.slaStatus, priority: r.priority, actionStatus: r.actionStatus })),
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
  const rows = await prisma.$queryRaw`${selectSql(todayUtc())} ${FROM_SQL} WHERE p.id = ${id}`;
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

function formValues(raw) {
  const values = {};
  const errors = [];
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
      errors.push({ path: key, message: `${col.header} is computed from the target completion date and cannot be edited` });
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

async function ensureUnique(identityKey, exceptId) {
  const dup = await prisma.patchingItem.findFirst({ where: { identityKey, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
  if (dup) throw conflict(`A finding with the same IP Address and Plugin Name already exists (#${dup.id}).`, { existingId: dup.id });
}

const bodySchema = z.object({ values: z.record(z.string(), z.unknown()) });
/** IP Address and Plugin Name identify a finding, so both are required (decided 2026-11-30). */
function assertIdentifiers(v) {
  const missing = ['ipAddress', 'pluginName'].filter((key) => !v[key]);
  if (missing.length) throw badRequest('Validation failed', missing.map((path) => ({ path, message: `${path === 'ipAddress' ? 'IP Address' : path === 'pluginName' ? 'Plugin Name' : path} is required` })));
}

/** In the app, Done is chosen only once a Tindak Lanjut is set (2026-12-10). */
function assertDoneHasTindakLanjut(values, existing) {
  const pick = (k) => (k in values ? values[k] : (existing?.[k] ?? null));
  const before = existing && { status: existing.status, tindakLanjut: existing.tindakLanjut };
  const flag = doneWithoutTindakLanjut('PATCHING_STATUS', { status: pick('status'), tindakLanjut: pick('tindakLanjut') }, before);
  if (!flag) return;
  throw badRequest('Done needs a Tindak Lanjut', [flag === 'status' ? { path: 'status', message: 'Choose a Tindak Lanjut first' } : { path: 'tindakLanjut', message: 'Done needs a Tindak Lanjut' }]);
}

patchingRouter.post('/', edit, async (req, res) => {
  const user = currentUser(req);
  const { values: raw } = parse(bodySchema, req.body);
  const values = withDerived(formValues(raw));
  assertIdentifiers(values);
  assertDoneHasTindakLanjut(values, null);
  await ensureUnique(String(values.identityKey));
  const created = await prisma.$transaction(async (tx) => {
    const item = await tx.patchingItem.create({
      data: { ...toData(values), identityKey: String(values.identityKey), origin: 'MANUAL', createdById: user.id, updatedById: user.id },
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
  const allowed = new Set(PATCHING_FOLLOW_UP_KEYS);
  const outside = Object.keys(raw).filter((k) => !allowed.has(k));
  if (outside.length) throw badRequest('Validation failed', outside.map((path) => ({ path, message: 'Not a follow-up field' })));
  res.json(await updateItem(req, id, raw, 'follow-up', changeNote || undefined));
});

patchingRouter.patch('/:id', edit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const { values: raw } = parse(bodySchema, req.body);
  res.json(await updateItem(req, id, raw, 'edit'));
});

async function updateItem(req, id, raw, kind, changeNote) {
  const user = currentUser(req);
  const existing = await prisma.patchingItem.findUnique({ where: { id } });
  if (!existing) throw notFound('Patching finding not found');
  const values = withDerived(formValues(raw), existing);
  assertDoneHasTindakLanjut(values, existing);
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

/** Deletes one finding inside a transaction; used by the single and the bulk delete. */
async function deleteFindingTx(tx, existing, ctx, suffix = '') {
  await tx.patchingItem.delete({ where: { id: existing.id } });
  await writeAudit(tx, ctx, {
    action: 'PATCHING_DELETE',
    entityType: 'patching_item',
    entityId: existing.id,
    summary: `Deleted patching finding "${labelOf(existing)}"${suffix}`.slice(0, 500),
    changes: diffPatching(existing, Object.fromEntries(PATCHING_COLUMNS.map((c) => [c.key, null]))),
  });
}

patchingRouter.delete('/:id', edit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const existing = await prisma.patchingItem.findUnique({ where: { id } });
  if (!existing) throw notFound('Patching finding not found');
  await prisma.$transaction((tx) => deleteFindingTx(tx, existing, auditContext(req)));
  invalidateCache(CACHE_KEY);
  res.status(204).end();
});

/** Deletes the findings ticked in the Patching table (2026-12-09), after a database backup. */
patchingRouter.post('/bulk-delete', edit, async (req, res) => {
  const { ids } = parse(bulkIdsSchema, req.body);
  const rows = await prisma.patchingItem.findMany({ where: { id: { in: ids } }, orderBy: { id: 'asc' } });
  if (!rows.length) throw notFound('None of the selected findings exist any more.');
  const ctx = auditContext(req);
  const backupFile = await runBulkDelete(rows, (tx, row, suffix) => deleteFindingTx(tx, row, ctx, suffix));
  invalidateCache(CACHE_KEY);
  res.json({ deleted: rows.length, backupFile });
});
