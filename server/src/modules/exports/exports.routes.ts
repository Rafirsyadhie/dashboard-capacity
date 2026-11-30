import ExcelJS from 'exceljs';
import { Router } from 'express';
import { z } from 'zod';
import { canSeeRecommendations, currentUser, requirePermission } from '../../auth/middleware';
import { PERMISSIONS } from '../../auth/permissions';
import { auditContext, writeAudit } from '../../lib/audit';
import { todayUtc } from '../../lib/dates';
import { badRequest, parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import type { EosCategory } from '@prisma/client';
import { resolveLayout, type SheetFormat } from '../../domain/sheet-layout';
import { attachSnapshots, buildWhere, filterSchema, FROM_SQL, mapListRow, orderBySql, selectListSql, snapshotHeaders, type ListRow, type RecordFilters } from '../records/query';
import { addInfoSheet, addTableSheet, fileStamp, toCsv, type TabularColumn } from './tabular';

export const exportsRouter = Router();

export const MAX_EXPORT_ROWS = 50_000;

const d = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);
const DATE = 'd mmm yyyy';

/** Column set for record exports: common columns plus the category's own. */
/** Recommendation columns, left out for users without recommendations.view (2026-11-30). */
const RECOMMENDATION_COLUMNS: TabularColumn<ListRow>[] = [
  { header: 'Recommended action', value: (r) => r.recommendedAction, width: 16 },
  { header: 'Suggested start', value: (r) => d(r.suggestedStartDate), numFmt: DATE, width: 14 },
  { header: 'Recommended target', value: (r) => d(r.recommendedTargetDate), numFmt: DATE, width: 16 },
  { header: 'Next step', value: (r) => r.nextStep, width: 60 },
];

export function recordColumns(categories: string[], recommendations = true): TabularColumn<ListRow>[] {
  const only = categories.length === 1 ? categories[0] : null;
  const cols: TabularColumn<ListRow>[] = [
    { header: 'Record ID', value: (r) => r.id, width: 10 },
    { header: 'Category', value: (r) => r.category, width: 10 },
    { header: 'Name', value: (r) => r.assetName, width: 34 },
    { header: 'IP Address', value: (r) => r.ipAddress, width: 18 },
    { header: 'IP Address (Normalized)', value: (r) => r.ipAddressNormalized, width: 18 },
  ];
  if (!only || only === 'OS') cols.push({ header: 'OS', value: (r) => r.osName, width: 26 }, { header: 'OS Version', value: (r) => r.osVersion, width: 12 });
  if (!only || only === 'DB') cols.push({ header: 'DB Name', value: (r) => r.dbName, width: 26 }, { header: 'DB technology (derived)', value: (r) => r.dbTechnology, width: 20 });
  if (!only || only !== 'DB') cols.push({ header: 'Hardware Vendor', value: (r) => r.hardwareVendor, width: 18 }, { header: 'Model', value: (r) => r.hardwareModel, width: 22 }, { header: 'Serial Number', value: (r) => r.serialNumber, width: 22 });
  cols.push(
    { header: 'Application', value: (r) => r.application, width: 28 },
    { header: 'Critical', value: (r) => r.criticality, width: 12 },
    { header: 'Support Group', value: (r) => r.supportGroup, width: 14 },
    { header: 'PIC', value: (r) => r.pic, width: 24 },
    { header: 'Lokasi Server', value: (r) => r.serverLocation, width: 14 },
    { header: 'Environment', value: (r) => r.environment, width: 12 },
    { header: only ? `EOS ${only} Date` : 'EOS date', value: (r) => d(r.eosDate), numFmt: DATE, width: 13 },
    { header: 'Days to EOS', value: (r) => r.daysToEos, width: 11 },
    { header: 'Tahun EOS', value: (r) => r.tahunEos, width: 16 },
    { header: 'Kategori Nota Tahun', value: (r) => r.kategoriNotaTahun, width: 18 },
    { header: 'Tindak Lanjut', value: (r) => r.tindakLanjutRaw, width: 14 },
    { header: 'Mitigation (standard)', value: (r) => r.mitigationType, width: 16 },
    { header: 'Timeline (target)', value: (r) => d(r.targetDate), numFmt: DATE, width: 14 },
    { header: 'Summary Status (original)', value: (r) => r.sourceStatus, width: 22 },
    { header: 'Action status', value: (r) => r.displayStatus, width: 18 },
    { header: 'Escalation Trigger', value: (r) => r.escalationTrigger, width: 22 },
    { header: 'Priority', value: (r) => r.priority, width: 10 },
    { header: 'Priority score', value: (r) => r.score, width: 10 },
    { header: 'Phase', value: (r) => r.phase, width: 14 },
    ...(recommendations ? RECOMMENDATION_COLUMNS : []),
    { header: 'Remark', value: (r) => r.remark, width: 60 },
  );
  return cols;
}

const SHEET_NUMFMT: Partial<Record<SheetFormat, string>> = { date: 'd mmm yyyy', 'date-short': 'd-mmm-yy' };

/**
 * Columns of one category in the workbook's own layout (same headers and order as the
 * sheet, so the file can be imported again), followed by the columns the app computes.
 * Rows must have their snapshots attached (attachSnapshots).
 */
export async function sheetColumns(category: EosCategory, recommendations = true): Promise<TabularColumn<ListRow>[]> {
  const layout = resolveLayout(category, await snapshotHeaders(category));
  const sheet: TabularColumn<ListRow>[] = layout.map((c) => {
    const raw = (r: ListRow) => (c.id.startsWith('snapshot:') ? r.snapshots[c.header] ?? null : r.sheet[c.field] ?? null);
    const numFmt = SHEET_NUMFMT[c.format];
    return {
      header: c.header,
      width: c.format === 'longtext' ? 60 : Math.min(40, Math.max(12, c.header.length + 2)),
      numFmt,
      value: numFmt ? (r: ListRow) => d(raw(r)) : raw,
    };
  });
  const computed: TabularColumn<ListRow>[] = [
    { header: 'Record ID (app)', value: (r) => r.id, width: 14 },
    { header: 'Priority (app)', value: (r) => r.priority, width: 14 },
    { header: 'Priority score (app)', value: (r) => r.score, width: 14 },
    { header: 'Action status (app)', value: (r) => r.displayStatus, width: 20 },
    { header: 'Phase (app)', value: (r) => r.phase, width: 16 },
    ...(recommendations ? RECOMMENDATION_COLUMNS.map((c) => ({ ...c, header: `${c.header} (app)`, width: (c.width ?? 12) + 2 })) : []),
  ];
  return [...sheet, ...computed];
}

/** Workbook layout for a single category, the generic layout for several. */
export async function columnsFor(categories: string[], recommendations = true): Promise<TabularColumn<ListRow>[]> {
  return categories.length === 1 ? sheetColumns(categories[0] as EosCategory, recommendations) : recordColumns(categories, recommendations);
}

export async function fetchRecordRows(filters: RecordFilters, sort = 'priority', dir?: 'asc' | 'desc'): Promise<ListRow[]> {
  const today = todayUtc();
  const where = buildWhere(filters, today);
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`${selectListSql(today)} ${FROM_SQL} ${where} ${orderBySql(sort, dir, today)} LIMIT ${MAX_EXPORT_ROWS + 1}`;
  if (rows.length > MAX_EXPORT_ROWS) throw badRequest(`The export is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-US')} rows. Narrow the filters and try again.`);
  const list = rows.map(mapListRow);
  await attachSnapshots(list);
  return list;
}

/** Human-readable summary of applied filters (for report headers and history). */
export function describeFilters(f: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && v.length === 0)) continue;
    parts.push(`${k}=${Array.isArray(v) ? v.join('|') : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)}`);
  }
  return parts.length ? parts.join('; ') : 'No filters (all records)';
}

const exportQuery = z.object({ format: z.enum(['xlsx', 'csv']).default('xlsx'), sort: z.string().optional(), dir: z.enum(['asc', 'desc']).optional() });

exportsRouter.get('/records', requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.RECORDS_VIEW), async (req, res) => {
  const user = currentUser(req);
  const filters = parse(filterSchema, req.query);
  const { format, sort, dir } = parse(exportQuery, req.query);
  const rows = await fetchRecordRows(filters, sort, dir);
  const columns = await columnsFor(filters.category, canSeeRecommendations(req));
  const filterText = describeFilters(filters);
  const label = filters.category.length === 1 ? `EOS-${filters.category[0]}` : 'EOS-records';
  const name = `${label}-export-${fileStamp()}.${format}`;

  await prisma.reportHistory.create({ data: { reportType: 'filtered-export', format: format === 'xlsx' ? 'XLSX' : 'CSV', filters: filterText, rowCount: rows.length, generatedById: user.id } });
  await writeAudit(prisma, auditContext(req), { action: 'EXPORT', entityType: 'eos_record', summary: `Exported ${rows.length} records as ${format.toUpperCase()} (${filterText})`.slice(0, 500) });

  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  if (format === 'csv') {
    res.type('text/csv; charset=utf-8').send(toCsv(columns, rows));
    return;
  }
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EOS Monitoring System';
  wb.created = new Date();
  addTableSheet(wb, { name: 'Records', columns, rows });
  addInfoSheet(wb, 'EOS records export', [
    ['Generated', new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC'],
    ['Generated by', `${user.fullName} (${user.username})`],
    ['Rows', String(rows.length)],
    ['Filters', filterText],
    ['Note', 'Derived columns (action status, priority, phase, recommendation) reflect the rules on the export date.'],
  ]);
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});
