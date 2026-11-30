import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { EosCategory } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { currentUser, requirePermission } from '../../auth/middleware';
import { PERMISSIONS } from '../../auth/permissions';
import { env, STORAGE_DIR } from '../../config/env';
import { FIELD_BY_KEY, fieldsForCategory, labelFor, SNAPSHOT_TARGET, sourceHeaderFor, suggestMapping } from '../../domain/fields';
import { resolveLayout } from '../../domain/sheet-layout';
import { afterRecordsChanged } from '../../domain/records/changes';
import { auditContext, writeAudit } from '../../lib/audit';
import { badRequest, conflict, notFound, parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { addInfoSheet, addTableSheet, fileStamp, styleHeader } from '../exports/tabular';
import { buildPreview, commitPreview, dropPreview, getPreview, plannedOutcome, storePreview, summarize, validateMapping, type Decision, type Preview } from './import.service';
import { columnLetter, guessHeaderRow, headersOf, parseCsv, parseXlsx, type ParsedFile } from './parser';

export const importsRouter = Router();

const run = requirePermission(PERMISSIONS.IMPORT_RUN);
const view = requirePermission(PERMISSIONS.IMPORT_VIEW);
const IMPORT_DIR = path.join(STORAGE_DIR, 'imports');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.IMPORT_MAX_FILE_MB * 1024 * 1024, files: 1 },
});

const parsedCache = new Map<number, { at: number; file: ParsedFile }>();

async function loadParsed(batchId: number): Promise<{ batch: NonNullable<Awaited<ReturnType<typeof prisma.importBatch.findUnique>>>; file: ParsedFile }> {
  const batch = await prisma.importBatch.findUnique({ where: { id: batchId } });
  if (!batch) throw notFound('Import not found');
  if (batch.status === 'COMMITTED' || batch.status === 'CANCELLED') throw conflict(`This import is already ${batch.status.toLowerCase()}.`);
  const hit = parsedCache.get(batchId);
  if (hit && Date.now() - hit.at < 60 * 60_000) return { batch, file: hit.file };
  if (!batch.storedFile) throw conflict('The uploaded file is no longer available. Upload it again.');
  const buffer = await fs.readFile(path.join(IMPORT_DIR, batch.storedFile)).catch(() => {
    throw conflict('The uploaded file is no longer available. Upload it again.');
  });
  const file = batch.storedFile.endsWith('.csv') ? parseCsv(buffer, batch.fileName) : await parseXlsx(buffer);
  parsedCache.set(batchId, { at: Date.now(), file });
  return { batch, file };
}

async function removeStoredFile(storedFile: string | null) {
  if (storedFile) await fs.rm(path.join(IMPORT_DIR, storedFile), { force: true });
}

const categoryEnum = z.enum(['OS', 'DB', 'HW']);

// ---------------------------------------------------------------------------
// 1. Upload
// ---------------------------------------------------------------------------
importsRouter.post('/', run, upload.single('file'), async (req, res) => {
  const user = currentUser(req);
  const category = parse(categoryEnum, req.body?.category);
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

  await fs.mkdir(IMPORT_DIR, { recursive: true });
  const storedFile = `${randomUUID()}${ext === '.csv' ? '.csv' : '.xlsx'}`;
  await fs.writeFile(path.join(IMPORT_DIR, storedFile), file.buffer);
  const hash = createHash('sha256').update(file.buffer).digest('hex');
  const previous = await prisma.importBatch.findFirst({ where: { fileHash: hash, status: 'COMMITTED' }, orderBy: { committedAt: 'desc' } });

  const batch = await prisma.importBatch.create({
    data: { category, fileName: file.originalname.slice(0, 255), fileSize: file.size, fileHash: hash, storedFile, importedById: user.id },
  });
  parsedCache.set(batch.id, { at: Date.now(), file: parsed });
  await writeAudit(prisma, auditContext(req), { action: 'IMPORT_UPLOAD', entityType: 'import_batch', entityId: batch.id, summary: `Uploaded "${file.originalname}" for ${category} import` });

  res.status(201).json({
    batchId: batch.id,
    fileName: batch.fileName,
    previousImport: previous ? { id: previous.id, committedAt: previous.committedAt } : null,
    sheets: parsed.sheets.map((s) => {
      const headerRow = guessHeaderRow(s);
      return { name: s.name, hidden: s.hidden, rowCount: s.rowCount, columnCount: s.columnCount, headerRow, headers: headersOf(s, headerRow).slice(0, 12).map((h) => h.header) };
    }),
  });
});

// ---------------------------------------------------------------------------
// 2. Analyse a sheet: headers, suggested mapping, sample rows
// ---------------------------------------------------------------------------
const analyzeSchema = z.object({ sheetName: z.string().min(1), headerRow: z.coerce.number().int().min(1).max(100).optional() });

importsRouter.post('/:id/analyze', run, async (req, res) => {
  const id = Number(req.params.id);
  const { sheetName, headerRow: hr } = parse(analyzeSchema, req.body);
  const { batch, file } = await loadParsed(id);
  const sheet = file.sheets.find((s) => s.name === sheetName);
  if (!sheet) throw badRequest(`Sheet "${sheetName}" not found in the file.`);
  const headerRow = hr ?? guessHeaderRow(sheet);
  const headers = headersOf(sheet, headerRow);
  const saved = await prisma.sourceColumnMapping.findMany({ where: { category: batch.category } });
  const suggestion = suggestMapping(batch.category, headers, saved);
  const samples: Record<number, string | null>[] = [];
  for (let r = headerRow + 1; r <= sheet.rowCount && samples.length < 5; r++) {
    const cells = sheet.rows.get(r);
    if (!cells) continue;
    samples.push(Object.fromEntries(headers.map((h) => [h.columnIndex, cells.get(h.columnIndex)?.text ?? null])));
  }
  res.json({
    sheetName,
    headerRow,
    dataRows: Math.max(0, sheet.rowCount - headerRow),
    columns: suggestion.map((s) => ({ ...s, letter: columnLetter(s.columnIndex) })),
    samples,
    fields: [
      ...fieldsForCategory(batch.category).map((f) => ({ key: f.key, label: labelFor(f, batch.category), sourceHeader: sourceHeaderFor(f, batch.category), group: f.group, type: f.type })),
      { key: SNAPSHOT_TARGET, label: 'Dated status snapshot (… per DDMMYY)', sourceHeader: 'Backup Summary Status per 170626', group: 'monitoring', type: 'snapshot' },
    ],
  });
});

// ---------------------------------------------------------------------------
// 3. Preview: validate every row and compare with existing records
// ---------------------------------------------------------------------------
const previewSchema = z.object({
  sheetName: z.string().min(1),
  headerRow: z.coerce.number().int().min(1).max(100),
  strategy: z.enum(['UPSERT', 'INSERT_ONLY', 'REVIEW']),
  columns: z.array(z.object({ columnIndex: z.number().int().min(1), header: z.string(), targetField: z.string().nullable() })).min(1),
});

function fieldLabel(key: string, category: EosCategory): string {
  const f = FIELD_BY_KEY.get(key);
  return f ? labelFor(f, category) : key;
}

function rowView(p: Preview, row: Preview['rows'][number], decisions: Record<number, Decision> = {}) {
  return {
    rowNumber: row.rowNumber,
    status: row.status,
    label: row.label,
    planned: plannedOutcome(row, p.strategy, decisions[row.rowNumber]),
    messages: row.messages,
    matchedRecordIds: row.matchedRecordIds,
    diffs: row.diffs.map((d) => ({ ...d, label: d.field.startsWith('snapshot:') ? d.field.slice(9) : fieldLabel(d.field, p.category) })),
  };
}

importsRouter.post('/:id/preview', run, async (req, res) => {
  const id = Number(req.params.id);
  const body = parse(previewSchema, req.body);
  const { batch, file } = await loadParsed(id);
  const mappingCheck = validateMapping(batch.category, body.columns);
  if (mappingCheck.errors.length) throw badRequest('The column mapping needs attention', mappingCheck.errors.map((m) => ({ path: 'columns', message: m })));
  const preview = await buildPreview({
    batchId: id,
    category: batch.category,
    file,
    sheetName: body.sheetName,
    headerRow: body.headerRow,
    columns: body.columns,
    strategy: body.strategy,
    sourceSheet: body.sheetName,
  });
  storePreview(preview);
  const summary = summarize(preview);
  await prisma.importBatch.update({
    where: { id },
    data: {
      status: 'PREVIEWED',
      sheetName: body.sheetName.slice(0, 100),
      headerRow: body.headerRow,
      strategy: body.strategy,
      totalRows: summary.totalRows,
      failedRows: summary.failed,
      warningRows: summary.rowsWithWarnings,
    },
  });
  res.json({ summary, batchMessages: preview.batchMessages, strategy: preview.strategy });
});

const rowsQuery = z.object({
  status: z.enum(['ALL', 'NEW', 'UPDATE', 'UNCHANGED', 'CONFLICT', 'DUPLICATE_IN_FILE', 'FAILED', 'WARNING']).default('ALL'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

importsRouter.get('/:id/preview/rows', run, async (req, res) => {
  const id = Number(req.params.id);
  const { status, page, pageSize } = parse(rowsQuery, req.query);
  const p = getPreview(id);
  if (!p) throw conflict('The preview has expired. Run the validation again.');
  const rows = p.rows.filter((r) => (status === 'ALL' ? true : status === 'WARNING' ? r.messages.some((m) => m.level !== 'INFO') : r.status === status));
  res.json({ total: rows.length, page, pageSize, items: rows.slice((page - 1) * pageSize, page * pageSize).map((r) => rowView(p, r)) });
});

// ---------------------------------------------------------------------------
// 4. Commit
// ---------------------------------------------------------------------------
const commitSchema = z.object({
  decisions: z.record(z.string(), z.enum(['apply', 'skip', 'insert'])).default({}),
  saveMapping: z.boolean().default(true),
});

importsRouter.post('/:id/commit', run, async (req, res) => {
  const user = currentUser(req);
  const id = Number(req.params.id);
  const { decisions: raw, saveMapping } = parse(commitSchema, req.body);
  const batch = await prisma.importBatch.findUnique({ where: { id } });
  if (!batch) throw notFound('Import not found');
  if (batch.status === 'COMMITTED') throw conflict('This import has already been committed.');
  const p = getPreview(id);
  if (!p) throw conflict('The preview has expired. Run the validation again before importing.');
  const decisions = Object.fromEntries(Object.entries(raw).map(([k, v]) => [Number(k), v])) as Record<number, Decision>;

  let result;
  try {
    result = await commitPreview(p, decisions, user.id);
  } catch (err) {
    await prisma.importBatch.update({ where: { id }, data: { status: 'FAILED', errorMessage: String((err as Error).message).slice(0, 2000) } });
    await writeAudit(prisma, auditContext(req), { action: 'IMPORT_FAILED', entityType: 'import_batch', entityId: id, summary: `Import #${id} failed and was rolled back: ${(err as Error).message}`.slice(0, 500) });
    throw badRequest(`The import failed and nothing was saved: ${(err as Error).message}`);
  }

  await prisma.importBatch.update({
    where: { id },
    data: {
      status: 'COMMITTED',
      committedAt: new Date(),
      insertedRows: result.inserted,
      updatedRows: result.updated,
      unchangedRows: result.unchanged,
      skippedRows: result.skipped,
      failedRows: result.failed,
      storedFile: null,
      columnMappings: { create: p.columns.map((c) => ({ columnIndex: c.columnIndex, sourceHeader: (c.header || `Column ${columnLetter(c.columnIndex)}`).slice(0, 255), targetField: c.targetField })) },
    },
  });
  if (saveMapping) {
    const occ = new Map<string, number>();
    for (const c of p.columns) {
      if (!c.header) continue;
      const k = c.header.toLowerCase();
      const occurrence = (occ.get(k) ?? 0) + 1;
      occ.set(k, occurrence);
      await prisma.sourceColumnMapping.upsert({
        where: { category_sourceHeader_occurrence: { category: p.category, sourceHeader: c.header.slice(0, 255), occurrence } },
        update: { targetField: c.targetField ?? '', updatedById: user.id },
        create: { category: p.category, sourceHeader: c.header.slice(0, 255), occurrence, targetField: c.targetField ?? '', updatedById: user.id },
      });
    }
  }
  await removeStoredFile(batch.storedFile);
  dropPreview(id);
  parsedCache.delete(id);
  await writeAudit(prisma, auditContext(req), {
    action: 'IMPORT_COMMIT',
    entityType: 'import_batch',
    entityId: id,
    summary: `Imported "${batch.fileName}" (${p.category}, sheet "${p.sheetName}"): ${result.inserted} inserted, ${result.updated} updated, ${result.unchanged} unchanged, ${result.skipped} skipped, ${result.failed} failed`,
    changes: [
      { field: 'inserted', oldValue: null, newValue: String(result.inserted) },
      { field: 'updated', oldValue: null, newValue: String(result.updated) },
      { field: 'skipped', oldValue: null, newValue: String(result.skipped) },
      { field: 'failed', oldValue: null, newValue: String(result.failed) },
    ],
  });
  if (result.affectedRecordIds.length) await afterRecordsChanged(result.affectedRecordIds);
  res.json({ batchId: id, ...result, affectedRecordIds: undefined });
});

importsRouter.post('/:id/cancel', run, async (req, res) => {
  const id = Number(req.params.id);
  const batch = await prisma.importBatch.findUnique({ where: { id } });
  if (!batch) throw notFound('Import not found');
  if (batch.status === 'COMMITTED') throw conflict('A committed import cannot be cancelled.');
  await prisma.importBatch.update({ where: { id }, data: { status: 'CANCELLED', storedFile: null } });
  await removeStoredFile(batch.storedFile);
  dropPreview(id);
  parsedCache.delete(id);
  await writeAudit(prisma, auditContext(req), { action: 'IMPORT_CANCEL', entityType: 'import_batch', entityId: id, summary: `Cancelled import of "${batch.fileName}"` });
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// History, details, downloadable results and templates
// ---------------------------------------------------------------------------
importsRouter.get('/', view, async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Number(req.query.pageSize) || 25);
  const category = (['OS', 'DB', 'HW'] as const).find((c) => c === req.query.category);
  const where = category ? { category } : {};
  const [items, total] = await Promise.all([
    prisma.importBatch.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, include: { importedBy: { select: { fullName: true, username: true } } } }),
    prisma.importBatch.count({ where }),
  ]);
  res.json({ total, page, pageSize, items: items.map(({ storedFile: _s, fileHash: _h, ...b }) => ({ ...b, importedBy: b.importedBy.fullName })) });
});

/** The workbook's own EOS date headers, renamed EOS OS/DB/HW Date on 2026-11-30 (still imported). */
const OLD_EOS_HEADER: Record<EosCategory, string> = { OS: 'EOS_EOES_OS', DB: 'EOES of DB', HW: 'EOS_EOES_HW' };

importsRouter.get('/template', view, async (req, res) => {
  const category = parse(categoryEnum, req.query.category) as EosCategory;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`${category}-Isi Disini`);
  // Same visible columns, order and headers as the workbook sheet.
  ws.addRow(resolveLayout(category, [], true).map((c) => c.header));
  styleHeader(ws.getRow(1));
  ws.columns.forEach((c) => (c.width = 22));
  addInfoSheet(wb, `EOS ${category} import template`, [
    ['How to use', 'Fill one row per record under the headers. Keep header names; extra columns are kept as original values.'],
    ['Dates', 'Use real Excel dates, or text such as 12 Jan 2027, 23-Nov-26 or 2027-01-12.'],
    [`EOS ${category} Date`, `The EOS date column. A file with the workbook's old header ${OLD_EOS_HEADER[category]} is also accepted.`],
    ['Snapshot columns', 'Rename "per DDMMYY" to the snapshot date, e.g. "Backup Summary Status per 170626" = 17 June 2026.'],
    ['IP addresses', 'Format IP columns as Text so Excel does not convert them into numbers.'],
    ...(category === 'OS'
      ? ([
          ['Hostname', 'Filled by the app from Fullname (the part before the first dot); it is ignored on import.'],
          ['OS / OS Version', 'The operating system and its version in two columns, e.g. "Red Hat Enterprise Linux" and "7.9". A file with the workbook\'s single OS Normalized column ("Red Hat Enterprise Linux 7.9") is also accepted: it is split automatically.'],
        ] as [string, string][])
      : []),
  ]);
  res.setHeader('Content-Disposition', `attachment; filename="EOS-${category}-import-template.xlsx"`);
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});

importsRouter.get('/:id', view, async (req, res) => {
  const id = Number(req.params.id);
  const batch = await prisma.importBatch.findUnique({
    where: { id },
    include: { importedBy: { select: { fullName: true } }, columnMappings: { orderBy: { columnIndex: 'asc' } } },
  });
  if (!batch) throw notFound('Import not found');
  const [levels, outcomes, codes] = await Promise.all([
    prisma.importLog.groupBy({ by: ['level'], where: { batchId: id }, _count: true }),
    prisma.importRowResult.groupBy({ by: ['outcome'], where: { batchId: id }, _count: true }),
    prisma.importLog.groupBy({ by: ['code', 'level'], where: { batchId: id }, _count: true, orderBy: { _count: { code: 'desc' } } }),
  ]);
  const { storedFile: _s, fileHash: _h, ...rest } = batch;
  res.json({
    ...rest,
    importedBy: batch.importedBy.fullName,
    columnMappings: batch.columnMappings.map((m) => ({ ...m, targetLabel: m.targetField ? (m.targetField === SNAPSHOT_TARGET ? 'Dated snapshot' : fieldLabel(m.targetField, batch.category)) : 'Preserved only' })),
    logLevels: Object.fromEntries(levels.map((l) => [l.level, l._count])),
    outcomes: Object.fromEntries(outcomes.map((o) => [o.outcome, o._count])),
    messageCodes: codes.map((c) => ({ code: c.code, level: c.level, count: c._count })),
  });
});

importsRouter.get('/:id/rows', view, async (req, res) => {
  const id = Number(req.params.id);
  const outcome = (['INSERTED', 'UPDATED', 'UNCHANGED', 'SKIPPED', 'FAILED'] as const).find((o) => o === req.query.outcome);
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(200, Number(req.query.pageSize) || 50);
  const where = { batchId: id, ...(outcome ? { outcome } : {}) };
  const [items, total] = await Promise.all([
    prisma.importRowResult.findMany({ where, orderBy: { rowNumber: 'asc' }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.importRowResult.count({ where }),
  ]);
  const logs = await prisma.importLog.findMany({ where: { batchId: id, rowNumber: { in: items.map((i) => i.rowNumber) } } });
  res.json({ total, page, pageSize, items: items.map((i) => ({ ...i, messages: logs.filter((l) => l.rowNumber === i.rowNumber) })) });
});

importsRouter.get('/:id/results.xlsx', view, async (req, res) => {
  const id = Number(req.params.id);
  const batch = await prisma.importBatch.findUnique({ where: { id }, include: { importedBy: { select: { fullName: true } } } });
  if (!batch) throw notFound('Import not found');
  const [rows, logs] = await Promise.all([
    prisma.importRowResult.findMany({ where: { batchId: id }, orderBy: { rowNumber: 'asc' } }),
    prisma.importLog.findMany({ where: { batchId: id }, orderBy: [{ rowNumber: 'asc' }, { id: 'asc' }] }),
  ]);
  const wb = new ExcelJS.Workbook();
  addTableSheet(wb, {
    name: 'Row outcomes',
    columns: [
      { header: 'Row', value: (r: (typeof rows)[number]) => r.rowNumber, width: 8 },
      { header: 'Outcome', value: (r) => r.outcome, width: 12 },
      { header: 'EOS record ID', value: (r) => r.eosRecordId, width: 14 },
      { header: 'Message', value: (r) => r.message, width: 80 },
    ],
    rows,
  });
  addTableSheet(wb, {
    name: 'Validation messages',
    columns: [
      { header: 'Row', value: (l: (typeof logs)[number]) => l.rowNumber ?? 'file', width: 8 },
      { header: 'Level', value: (l) => l.level, width: 10 },
      { header: 'Code', value: (l) => l.code, width: 24 },
      { header: 'Column', value: (l) => l.columnName, width: 28 },
      { header: 'Message', value: (l) => l.message, width: 90 },
      { header: 'Original value', value: (l) => l.rawValue, width: 30 },
    ],
    rows: logs,
  });
  addInfoSheet(wb, `Import #${batch.id} results`, [
    ['File', batch.fileName],
    ['Category / sheet', `${batch.category} / ${batch.sheetName ?? '—'}`],
    ['Imported by', batch.importedBy.fullName],
    ['Status', batch.status],
    ['Rows', `${batch.totalRows} total — ${batch.insertedRows} inserted, ${batch.updatedRows} updated, ${batch.unchangedRows} unchanged, ${batch.skippedRows} skipped, ${batch.failedRows} failed`],
  ]);
  res.setHeader('Content-Disposition', `attachment; filename="import-${batch.id}-results-${fileStamp()}.xlsx"`);
  res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  await wb.xlsx.write(res);
  res.end();
});
