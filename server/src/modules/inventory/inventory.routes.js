import path from 'node:path';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { currentUser, requirePermission } from '../../auth/middleware.js';
import { PERMISSIONS } from '../../auth/permissions.js';
import { env } from '../../config/env.js';
import { followHwModelDates } from '../../domain/hardware-models.js';
import { INVENTORY_COLUMN, INVENTORY_COLUMNS, INVENTORY_SHEET, VIEW_EOS, VIEW_LAYOUT } from '../../domain/inventory.js';
import { afterRecordsChanged } from '../../domain/records/changes.js';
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
import { buildPreview, commitPreview, diffInventory, dropPreview, getPreview, labelOf, parseInventoryValue, summarizePreview, toData, withDerived } from './inventory.service.js';
import { buildWhere, EOS_MATCH, EOS_STATUSES, eosStatusSql, filterSchema, FROM_SQL, listQuerySchema, mapRow, orderBySql, selectSql, VALUE_FILTERS, viewCondition, viewEosSql, viewSchema } from './query.js';

export const inventoryRouter = Router();

const view = requirePermission(PERMISSIONS.RECORDS_VIEW);
const edit = requirePermission(PERMISSIONS.RECORDS_EDIT);
const exportPerm = requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.RECORDS_VIEW);
const importPerm = requirePermission(PERMISSIONS.IMPORT_RUN);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.IMPORT_MAX_FILE_MB * 1024 * 1024, files: 1 } });

// ---------------------------------------------------------------------------
// Layout, list, summary, filter options
// ---------------------------------------------------------------------------
// The table shows IP Address first in every view (decided 2026-12-01); exports and the template keep the sheet order.
inventoryRouter.get('/layout', view, (req, res) => {
  const v = parse(viewSchema, req.query.view);
  const columns = VIEW_LAYOUT[v];
  res.json({ view: v, eosColumn: VIEW_EOS[v], columns: [...columns.filter((c) => c.id === 'ipAddress'), ...columns.filter((c) => c.id !== 'ipAddress')] });
});

async function summaryFor(filters, today) {
  const where = buildWhere(filters, today, { skipEosStatus: true });
  const rows = await prisma.$queryRaw`
    SELECT ${eosStatusSql(viewEosSql(filters.view), today)} AS s, COUNT(*) AS n ${FROM_SQL} ${where} GROUP BY s`;
  const out = Object.fromEntries(EOS_STATUSES.map((s) => [s, 0]));
  for (const r of rows) out[r.s] = Number(r.n);
  return { ...out, total: Object.values(out).reduce((a, b) => a + b, 0) };
}

inventoryRouter.get('/', view, async (req, res) => {
  const filters = parse(filterSchema, req.query);
  const { page, pageSize, sort, dir } = parse(listQuerySchema, req.query);
  const today = todayUtc();
  const where = buildWhere(filters, today);
  const [rows, countRows, summary] = await Promise.all([
    prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} ${where} ${orderBySql(filters.view, sort, dir)} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
    prisma.$queryRaw`SELECT COUNT(*) AS n ${FROM_SQL} ${where}`,
    summaryFor(filters, today),
  ]);
  res.json({ items: rows.map(mapRow), total: Number(countRows[0]?.n ?? 0), page, pageSize, sort: sort ?? null, dir: dir ?? null, summary });
});

/**
 * Filter options (2026-12-09: they follow the other filters). Each list holds the values of the
 * rows of the view matching every other active filter, with their counts.
 */
inventoryRouter.get('/filter-options', view, async (req, res) => {
  const f = parse(filterSchema, req.query);
  const data = await cached(`inventory-filters:${filterKey(f)}`, 60_000, async () => {
    const today = todayUtc();
    /** WHERE of every active filter except `key` itself. */
    const others = (key) => buildWhere({ ...f, [key]: [] }, today);
    // The EOS lookups (lateral joins) are only needed when an EOS filter is active.
    const needsEos = (key) => (key !== 'eosYear' && f.eosYear.length > 0) || f.eosStatus.length > 0;
    const plainFrom = Prisma.sql`FROM inventory_items i`;
    const out = {};
    await Promise.all([
      ...Object.entries(VALUE_FILTERS).map(async ([key, column]) => {
        const rows = await prisma.$queryRaw`
          SELECT ${Prisma.raw(column)} AS v, COUNT(*) AS n ${needsEos(key) ? FROM_SQL : plainFrom} ${others(key)} GROUP BY v ORDER BY v NULLS LAST`;
        out[key] = facetOptions(rows, f[key]);
      }),
      (async () => {
        const rows = await prisma.$queryRaw`
          SELECT EXTRACT(YEAR FROM ${viewEosSql(f.view)})::int AS v, COUNT(*) AS n ${FROM_SQL} ${others('eosYear')} GROUP BY v ORDER BY v`;
        out.eosYear = byNumber(facetOptions(rows, f.eosYear));
      })(),
    ]);
    return out;
  });
  res.json(data);
});

// ---------------------------------------------------------------------------
// Template and export
// ---------------------------------------------------------------------------

/** Values shown in the inventory sheet's option rows (fictional location names). */
const TEMPLATE_HINTS = {
  hostname: 'Full server name, e.g. srv01.corp.example.local',
  shortHostname: 'Filled by the app from Fullname (the part before the first dot); ignored on import',
  osName: 'Operating system without its version, e.g. Red Hat Enterprise Linux. A file with the sheet\'s single Operating System column (e.g. Red Hat Enterprise Linux 7.9) is also accepted and split automatically',
  osVersion: 'Version of the operating system, e.g. 7.9 or 2012 R2',
  systemEnvironment: 'Production / To be Production / Non Production',
  serverFunction: 'Database / Application / Web',
  criticality: 'Critical / Moderate / Non Critical',
  eosOsDate: 'Date, e.g. 1/1/2027',
  core: 'Number',
  ramGb: 'Number (GB)',
  totalDisk: 'Number',
  isVirtual: 'Virtual / Physic',
  lokasiVm: 'e.g. VPC-OLVM, or Physic',
  databaseType: 'Empty when the server is not a database',
  databaseVersion: 'Empty when the server is not a database',
};

inventoryRouter.get('/template', view, async (_req, res) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EOS Monitoring System';
  const ws = wb.addWorksheet('Inventori', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = INVENTORY_SHEET.map((c) => ({ header: c.header, width: Math.max(12, c.header.length + 4) }));
  styleHeader(ws.getRow(1));
  const notes = wb.addWorksheet('How to fill');
  notes.columns = [{ header: 'Column', width: 22 }, { header: 'Values', width: 60 }];
  styleHeader(notes.getRow(1));
  for (const c of INVENTORY_SHEET) notes.addRow([c.header, TEMPLATE_HINTS[c.key] ?? 'Text']);
  notes.addRow([]);
  notes.addRow(['Rows', 'One row per server. A row needs a Fullname or an IP Address. A server with several databases has one row per Database Type.']);
  res.setHeader('Content-Disposition', 'attachment; filename="Inventory-template.xlsx"');
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});

const d = (iso) => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);
const DATE = 'd mmm yyyy';

function exportColumns(v) {
  return VIEW_LAYOUT[v].map((c) => {
    const header = c.app ? `${c.header} (app)` : c.header;
    if (c.id === 'eosOs') return { header, value: (r) => d(r.eosOs?.date), numFmt: DATE, width: 14 };
    if (c.id === 'eosDb') return { header, value: (r) => d(r.eosDb?.date), numFmt: DATE, width: 14 };
    if (c.id === 'eosHw') return { header, value: (r) => d(r.eosHw?.date), numFmt: DATE, width: 16 };
    if (c.id === 'eosNearest') return { header, value: (r) => d(r.eosNearest), numFmt: DATE, width: 16 };
    if (c.id === 'eosOsDate') return { header, value: (r) => d(r.eosOsDate) ?? r.eosOsDateRaw, numFmt: DATE, width: 14 };
    const key = c.id;
    return { header, value: (r) => r[key], width: Math.min(40, Math.max(12, c.header.length + 4)) };
  });
}

const exportQuery = z.object({ format: z.enum(['xlsx', 'csv']).default('xlsx'), sort: z.string().optional(), dir: z.enum(['asc', 'desc']).optional() });
const VIEW_TITLE = { all: 'All', server: 'Operating System', db: 'Database', hardware: 'Hardware' };

inventoryRouter.get('/export', exportPerm, async (req, res) => {
  const user = currentUser(req);
  const filters = parse(filterSchema, req.query);
  const { format, dir } = parse(exportQuery, req.query);
  const { sort } = parse(listQuerySchema, req.query);
  const today = todayUtc();
  const rows = (
    await prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} ${buildWhere(filters, today)} ${orderBySql(filters.view, sort, dir)} LIMIT ${MAX_EXPORT_ROWS + 1}`
  ).map(mapRow);
  if (rows.length > MAX_EXPORT_ROWS) throw badRequest(`The export is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-US')} rows. Narrow the filters and try again.`);
  const columns = exportColumns(filters.view);
  const { view: _v, ...rest } = filters;
  const filterText = describeFilters(rest);
  const name = `Inventory-${VIEW_TITLE[filters.view].replace(/\s+/g, '-')}-${fileStamp()}.${format}`;
  await writeAudit(prisma, auditContext(req), { action: 'EXPORT', entityType: 'inventory_item', summary: `Exported ${rows.length} inventory rows (${VIEW_TITLE[filters.view]}) as ${format.toUpperCase()} (${filterText})`.slice(0, 500) });

  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  if (format === 'csv') {
    res.type('text/csv; charset=utf-8').send(toCsv(columns, rows));
    return;
  }
  const wb = new ExcelJS.Workbook();
  wb.creator = 'EOS Monitoring System';
  wb.created = new Date();
  addTableSheet(wb, { name: `Inventory ${VIEW_TITLE[filters.view]}`, columns, rows });
  addInfoSheet(wb, `Inventory export – ${VIEW_TITLE[filters.view]}`, [
    ['Generated', new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC'],
    ['Generated by', `${user.fullName} (${user.username})`],
    ['Rows', String(rows.length)],
    ['Filters', filterText],
    ['Note', 'Columns marked (app) are looked up from the EOS OS / EOS DB / EOS Hardware records with the same IP address and the same Application (both filled). EOS OS uses the EOS OS Date of the OS sheet, or the inventory one when the server has no EOS OS record.'],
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

inventoryRouter.post('/import/preview', importPerm, upload.single('file'), async (req, res) => {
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

/**
 * A server added or changed in inventory can list its hardware model in the hardware model
 * reference again: that model's EOS Hardware records take the date saved for it.
 */
async function followModelDates(req, userId) {
  const moved = await followHwModelDates(prisma, auditContext(req), userId);
  if (moved.length) await afterRecordsChanged(moved);
}

inventoryRouter.post('/import/commit', importPerm, async (req, res) => {
  const user = currentUser(req);
  const { token } = parse(commitSchema, req.body);
  const p = getPreview(token, user.id);
  if (!p) throw conflict('This preview has expired. Upload the file again.');
  dropPreview(token);
  const counts = await commitPreview(p, user.id);
  const s = summarizePreview(p);
  await writeAudit(prisma, auditContext(req), {
    action: 'INVENTORY_IMPORT',
    entityType: 'inventory_item',
    summary: `Imported inventory "${p.fileName}" (sheet ${p.sheetName}): ${counts.created} new, ${counts.updated} updated, ${s.UNCHANGED} unchanged, ${s.SKIPPED} skipped, ${s.FAILED} failed, ${s.DUPLICATE} duplicate`,
  });
  invalidateCache('inventory-filters');
  await followModelDates(req, user.id);
  res.json({ ...counts, unchanged: s.UNCHANGED, skipped: s.SKIPPED, failed: s.FAILED, duplicate: s.DUPLICATE });
});

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------
const idParam = z.object({ id: z.coerce.number().int().positive() });

inventoryRouter.get('/:id', view, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const today = todayUtc();
  const rows = await prisma.$queryRaw`${selectSql(today)} ${FROM_SQL} WHERE i.id = ${id}`;
  if (!rows.length) throw notFound('Inventory row not found');
  const row = mapRow(rows[0]);
  const item = await prisma.inventoryItem.findUniqueOrThrow({
    where: { id },
    include: { sourceValues: { orderBy: { columnIndex: 'asc' } }, createdBy: { select: { fullName: true } }, updatedBy: { select: { fullName: true } } },
  });

  // Every EOS record of this server (same rule as the EOS OS / DB / Hardware lookup: IP + Application).
  const linked = item.ipAddressNormalized && item.application?.trim()
    ? await prisma.$queryRaw`
        SELECT r.id, r.category, r.eos_date, a.asset_name, a.ip_address_normalized, od.os_normalized, dd.db_name,
          r.hardware_vendor, r.hardware_model, rec.priority
        FROM inventory_items i
        JOIN infrastructure_assets a ON a.ip_address_normalized = i.ip_address_normalized
        JOIN eos_records r ON r.asset_id = a.id
        JOIN applications app ON app.id = r.application_id AND ${EOS_MATCH}
        LEFT JOIN os_details od ON od.eos_record_id = r.id
        LEFT JOIN database_details dd ON dd.eos_record_id = r.id
        LEFT JOIN eos_recommendations rec ON rec.eos_record_id = r.id
        WHERE i.id = ${id}
        ORDER BY r.category, r.eos_date IS NULL, r.eos_date, r.id -- the enum sorts in its declared order: OS, DB, HW
        LIMIT 60`
    : [];

  const history = await prisma.auditLog.findMany({
    where: { entityType: 'inventory_item', entityId: String(id) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
    include: { changes: true },
  });

  res.json({
    ...row,
    linked: linked.map((r) => ({
      id: Number(r.id),
      category: String(r.category),
      label: r.category === 'OS' ? r.os_normalized : r.category === 'DB' ? r.db_name : [r.hardware_vendor, r.hardware_model].filter(Boolean).join(' ') || null,
      assetName: r.asset_name ?? null,
      ip: r.ip_address_normalized ?? null,
      eosDate: r.eos_date instanceof Date ? toIsoDate(r.eos_date) : null,
      priority: r.priority ?? null,
      usedFor: Number(r.id) === row.eosOs?.recordId ? 'EOS OS' : Number(r.id) === row.eosDb?.recordId ? 'EOS DB' : Number(r.id) === row.eosHw?.recordId ? 'EOS Hardware' : null,
    })),
    sourceValues: item.sourceValues.map((s) => ({ columnIndex: s.columnIndex, sourceColumn: s.sourceColumn, rawValue: s.rawValue })),
    provenance: {
      origin: item.origin,
      sourceRowNumber: item.sourceRowNumber,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      createdBy: item.createdBy?.fullName ?? null,
      updatedBy: item.updatedBy?.fullName ?? null,
    },
    history: history.map((h) => ({ id: h.id, action: h.action, summary: h.summary, username: h.username, createdAt: h.createdAt, changes: h.changes.map((c) => ({ field: c.fieldName, oldValue: c.oldValue, newValue: c.newValue })) })),
  });
});

// ---------------------------------------------------------------------------
// Create / edit / delete
// ---------------------------------------------------------------------------
const FORM_ERRORS = new Set(['too-long', 'invalid-date', 'invalid-number', 'not-integer']);

function formValues(raw) {
  const values = {};
  const errors = [];
  for (const [key, input] of Object.entries(raw)) {
    const col = INVENTORY_COLUMN.get(key);
    if (!col) {
      errors.push({ path: key, message: 'Unknown field' });
      continue;
    }
    if (input !== null && typeof input !== 'string' && typeof input !== 'number') {
      errors.push({ path: key, message: 'Must be text' });
      continue;
    }
    const p = parseInventoryValue(col, input);
    if (p.problem && FORM_ERRORS.has(p.problem)) {
      errors.push({ path: key, message: p.message ?? 'Invalid value' });
      continue;
    }
    values[key] = p.value;
    if (key === 'eosOsDate') values.eosOsDateRaw = p.raw ?? null;
  }
  if (errors.length) throw badRequest('Validation failed', errors);
  return values;
}

async function ensureUnique(identityKey, exceptId) {
  const dup = await prisma.inventoryItem.findFirst({ where: { identityKey, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
  if (dup) throw conflict(`An inventory row with the same Fullname, IP Address and Database Type already exists (#${dup.id}).`, { existingId: dup.id });
}

const bodySchema = z.object({ values: z.record(z.string(), z.unknown()) });

/** Fullname and IP Address identify a server, so both are required (decided 2026-11-30). */
function assertIdentifiers(v) {
  const missing = [
    ['hostname', 'Fullname'],
    ['ipAddress', 'IP Address'],
  ].filter(([key]) => !v[key]);
  if (missing.length) throw badRequest('Validation failed', missing.map(([path, header]) => ({ path, message: `${header} is required` })));
}

inventoryRouter.post('/', edit, async (req, res) => {
  const user = currentUser(req);
  const { values: raw } = parse(bodySchema, req.body);
  const values = withDerived(formValues(raw));
  assertIdentifiers(values);
  await ensureUnique(String(values.identityKey));
  const created = await prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.create({
      data: { ...toData(values), identityKey: String(values.identityKey), origin: 'MANUAL', createdById: user.id, updatedById: user.id },
    });
    await writeAudit(tx, auditContext(req), {
      action: 'INVENTORY_CREATE',
      entityType: 'inventory_item',
      entityId: item.id,
      summary: `Added inventory row "${labelOf(item)}"`,
      changes: diffInventory({}, values),
    });
    return item;
  });
  invalidateCache('inventory-filters');
  await followModelDates(req, user.id);
  res.status(201).json({ id: created.id });
});

inventoryRouter.patch('/:id', edit, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const { values: raw } = parse(bodySchema, req.body);
  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing) throw notFound('Inventory row not found');
  const values = withDerived(formValues(raw), existing);
  const merged = { ...existing, ...values };
  assertIdentifiers(merged);
  if (values.identityKey !== existing.identityKey) await ensureUnique(String(values.identityKey), id);
  const changes = diffInventory(existing, values);
  if (changes.length) {
    await prisma.$transaction(async (tx) => {
      await tx.inventoryItem.update({ where: { id }, data: { ...toData(values), updatedById: user.id } });
      await writeAudit(tx, auditContext(req), {
        action: 'INVENTORY_UPDATE',
        entityType: 'inventory_item',
        entityId: id,
        summary: `Updated inventory row "${labelOf(merged)}" (${changes.map((c) => INVENTORY_COLUMN.get(c.field)?.header ?? c.field).join(', ')})`,
        changes,
      });
    });
    invalidateCache('inventory-filters');
    await followModelDates(req, user.id);
  }
  res.json({ id, changed: changes });
});

/** Deletes one inventory row inside a transaction; used by the single and the bulk delete. */
async function deleteInventoryTx(tx, existing, ctx, suffix = '') {
  await tx.inventoryItem.delete({ where: { id: existing.id } });
  await writeAudit(tx, ctx, {
    action: 'INVENTORY_DELETE',
    entityType: 'inventory_item',
    entityId: existing.id,
    summary: `Deleted inventory row "${labelOf(existing)}"${suffix}`.slice(0, 500),
    changes: diffInventory(existing, Object.fromEntries(INVENTORY_COLUMNS.map((c) => [c.key, null]))),
  });
}

inventoryRouter.delete('/:id', edit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing) throw notFound('Inventory row not found');
  await prisma.$transaction((tx) => deleteInventoryTx(tx, existing, auditContext(req)));
  invalidateCache('inventory-filters');
  res.status(204).end();
});

/** Deletes the rows ticked in an Inventory table (2026-12-09), after a database backup. */
inventoryRouter.post('/bulk-delete', edit, async (req, res) => {
  const { ids } = parse(bulkIdsSchema, req.body);
  const rows = await prisma.inventoryItem.findMany({ where: { id: { in: ids } }, orderBy: { id: 'asc' } });
  if (!rows.length) throw notFound('None of the selected rows exist any more.');
  const ctx = auditContext(req);
  const backupFile = await runBulkDelete(rows, (tx, row, suffix) => deleteInventoryTx(tx, row, ctx, suffix));
  invalidateCache('inventory-filters');
  res.json({ deleted: rows.length, backupFile });
});
