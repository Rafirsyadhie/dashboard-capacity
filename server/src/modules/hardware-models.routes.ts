import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router, type ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { currentUser, requirePermission } from '../auth/middleware';
import { PERMISSIONS } from '../auth/permissions';
import { hwModelKey, syncHwRecordsToModels } from '../domain/hardware-models';
import { afterRecordsChanged } from '../domain/records/changes';
import { auditContext, diffFields, writeAudit } from '../lib/audit';
import { parseDateCell, toIsoDate } from '../lib/dates';
import { badRequest, conflict, notFound, parse } from '../lib/http';
import { prisma } from '../lib/prisma';
import { clean, normKey } from '../lib/text';
import { addInfoSheet, addTableSheet, fileStamp } from './exports/tabular';

/**
 * Hardware model reference (decided 2026-11-26): one EOS date per hardware model. Saving an entry
 * moves every EOS Hardware record with that model to the entry's date (domain/hardware-models.ts).
 */
export const hardwareModelsRouter = Router();

const view = requirePermission(PERMISSIONS.RECORDS_VIEW);
const edit = requirePermission(PERMISSIONS.RECORDS_EDIT);
const exportPerm = requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.RECORDS_VIEW);
const idParam = z.object({ id: z.coerce.number().int().positive() });

interface HwRow {
  id: number;
  hardwareModel: string | null;
  hardwareVendor: string | null;
  eosDate: Date | null;
}

async function hwRecords(): Promise<HwRow[]> {
  return prisma.eosRecord.findMany({ where: { category: 'HW' }, select: { id: true, hardwareModel: true, hardwareVendor: true, eosDate: true } });
}

function mostCommon(values: (string | null)[]): string | null {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

/** Models used by EOS Hardware records that have no reference entry yet. */
function unmatchedModels(records: HwRow[], keys: Set<string>) {
  const groups = new Map<string, HwRow[]>();
  for (const r of records) {
    const key = hwModelKey(r.hardwareModel);
    if (!key || keys.has(key)) continue;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.values()]
    .map((rows) => {
      const dates = [...new Set(rows.map((r) => toIsoDate(r.eosDate)).filter((d): d is string => !!d))].sort();
      return {
        model: mostCommon(rows.map((r) => r.hardwareModel))!,
        vendor: mostCommon(rows.map((r) => r.hardwareVendor)),
        recordCount: rows.length,
        sheetDates: dates,
        recordsWithoutDate: rows.filter((r) => !r.eosDate).length,
      };
    })
    .sort((a, b) => b.recordCount - a.recordCount || a.model.localeCompare(b.model));
}

function categoriesOf(items: { category: string | null }[]): string[] {
  return [...new Set(items.map((i) => i.category).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b));
}

/** A category typed again in other case or spacing is stored with the spelling already in use. */
async function canonicalCategory(raw: string | null | undefined): Promise<string | null> {
  const value = clean(raw, 50);
  if (!value) return null;
  const used = await prisma.hardwareModelEos.findMany({ where: { category: { not: null } }, select: { category: true }, distinct: ['category'] });
  return used.find((u) => u.category !== null && normKey(u.category) === normKey(value))?.category ?? value;
}

async function listing() {
  const [items, records] = await Promise.all([
    prisma.hardwareModelEos.findMany({ orderBy: [{ eosDate: 'asc' }, { model: 'asc' }], include: { updatedBy: { select: { fullName: true } } } }),
    hwRecords(),
  ]);
  const countByKey = new Map<string, number>();
  for (const r of records) {
    const key = hwModelKey(r.hardwareModel);
    if (key) countByKey.set(key, (countByKey.get(key) ?? 0) + 1);
  }
  return {
    items: items.map((i) => ({
      id: i.id,
      vendor: i.vendor,
      model: i.model,
      category: i.category,
      modelKey: i.modelKey,
      eosDate: toIsoDate(i.eosDate),
      notes: i.notes,
      origin: i.origin,
      recordCount: countByKey.get(i.modelKey) ?? 0,
      updatedAt: i.updatedAt,
      updatedBy: i.updatedBy?.fullName ?? null,
    })),
    /** Categories already in use: the choices of the Category dropdown (none are built in). */
    categories: categoriesOf(items),
    unmatched: unmatchedModels(records, new Set(items.map((i) => i.modelKey))),
    recordsWithoutModel: records.filter((r) => !hwModelKey(r.hardwareModel)).length,
    hwRecordCount: records.length,
  };
}

hardwareModelsRouter.get('/', view, async (_req, res) => {
  res.json(await listing());
});

const dateString = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const p = parseDateCell(v);
    if (p.status !== 'ok' || !p.date) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid date' });
      return z.NEVER;
    }
    return p.date;
  });

const entrySchema = z.object({
  vendor: z.string().max(100).nullish(),
  model: z.string().trim().min(1, 'Model is required').max(150),
  category: z.string().max(50).nullish(),
  eosDate: dateString,
  notes: z.string().max(500).nullish(),
});

async function entryData(body: z.infer<typeof entrySchema>) {
  const model = clean(body.model, 150)!;
  return { vendor: clean(body.vendor, 100), model, category: await canonicalCategory(body.category), modelKey: hwModelKey(model)!, eosDate: body.eosDate, notes: clean(body.notes, 500) };
}

async function ensureFree(modelKey: string, exceptId?: number) {
  const taken = await prisma.hardwareModelEos.findUnique({ where: { modelKey }, select: { id: true, model: true } });
  if (taken && taken.id !== exceptId) throw conflict(`Model "${taken.model}" is already in the reference`, [{ path: 'model', message: 'This model is already in the reference' }]);
}

const AUDIT_KEYS = ['vendor', 'model', 'category', 'eosDate', 'notes'] as const;

hardwareModelsRouter.post('/', edit, async (req, res) => {
  const user = currentUser(req);
  const data = await entryData(parse(entrySchema, req.body));
  await ensureFree(data.modelKey);
  const { id, synced } = await prisma.$transaction(async (tx) => {
    const created = await tx.hardwareModelEos.create({ data: { ...data, origin: 'MANUAL', createdById: user.id, updatedById: user.id } });
    const ids = await syncHwRecordsToModels(tx, [data.modelKey], user.id);
    await writeAudit(tx, auditContext(req), {
      action: 'HW_MODEL_CREATE',
      entityType: 'hardware_model_eos',
      entityId: created.id,
      summary: `Added hardware model "${data.model}" (EOS ${toIsoDate(data.eosDate)}) to the reference; ${ids.length} EOS Hardware record(s) moved to this date`,
      changes: diffFields({}, data, [...AUDIT_KEYS]),
    });
    return { id: created.id, synced: ids };
  });
  if (synced.length) await afterRecordsChanged(synced);
  res.status(201).json({ id, recordsUpdated: synced.length });
});

hardwareModelsRouter.patch('/:id', edit, async (req, res) => {
  const user = currentUser(req);
  const { id } = parse(idParam, req.params);
  const existing = await prisma.hardwareModelEos.findUnique({ where: { id } });
  if (!existing) throw notFound('Hardware model not found');
  const data = await entryData(parse(entrySchema, req.body));
  await ensureFree(data.modelKey, id);
  const changes = diffFields(existing, data, [...AUDIT_KEYS]);
  if (changes.length === 0) {
    res.json({ id, recordsUpdated: 0 });
    return;
  }
  const synced = await prisma.$transaction(async (tx) => {
    await tx.hardwareModelEos.update({ where: { id }, data: { ...data, updatedById: user.id } });
    const ids = await syncHwRecordsToModels(tx, [data.modelKey], user.id);
    await writeAudit(tx, auditContext(req), {
      action: 'HW_MODEL_UPDATE',
      entityType: 'hardware_model_eos',
      entityId: id,
      summary: `Updated hardware model "${data.model}" in the reference (${changes.map((c) => c.field).join(', ')}); ${ids.length} EOS Hardware record(s) moved to the new date`,
      changes,
    });
    return ids;
  });
  if (synced.length) await afterRecordsChanged(synced);
  res.json({ id, recordsUpdated: synced.length });
});

/** Removing an entry leaves the records' current EOS dates as they are (they become editable again). */
hardwareModelsRouter.delete('/:id', edit, async (req, res) => {
  const { id } = parse(idParam, req.params);
  const existing = await prisma.hardwareModelEos.findUnique({ where: { id } });
  if (!existing) throw notFound('Hardware model not found');
  await prisma.$transaction(async (tx) => {
    await tx.hardwareModelEos.delete({ where: { id } });
    await writeAudit(tx, auditContext(req), {
      action: 'HW_MODEL_DELETE',
      entityType: 'hardware_model_eos',
      entityId: id,
      summary: `Removed hardware model "${existing.model}" (EOS ${toIsoDate(existing.eosDate)}) from the reference; records keep their current EOS date`,
      changes: diffFields<Record<string, unknown>>(existing, { vendor: null, model: null, category: null, eosDate: null, notes: null }, [...AUDIT_KEYS]),
    });
  });
  res.status(204).end();
});

/**
 * Starts the reference from the records: adds every model without an entry whose EOS Hardware
 * records all carry the same EOS date. Models with different dates (or none) are left for review.
 */
hardwareModelsRouter.post('/from-records', edit, async (req, res) => {
  const user = currentUser(req);
  const { items, unmatched } = await listing();
  const ready = unmatched.filter((u) => u.sheetDates.length === 1 && u.recordsWithoutDate === 0);
  if (ready.length === 0) throw badRequest('No model can be added automatically: every remaining model has several EOS dates or none.');
  const created = await prisma.$transaction(async (tx) => {
    const rows = ready.map((u) => ({
      vendor: clean(u.vendor, 100),
      model: clean(u.model, 150)!,
      modelKey: hwModelKey(u.model)!,
      eosDate: new Date(`${u.sheetDates[0]}T00:00:00.000Z`),
      origin: 'MANUAL' as const,
      createdById: user.id,
      updatedById: user.id,
    }));
    await tx.hardwareModelEos.createMany({ data: rows, skipDuplicates: true });
    await writeAudit(tx, auditContext(req), {
      action: 'HW_MODEL_CREATE',
      entityType: 'hardware_model_eos',
      summary: `Added ${rows.length} hardware model(s) to the reference from the EOS dates already on their records`,
      changes: rows.map((r) => ({ field: r.model, oldValue: null, newValue: toIsoDate(r.eosDate) })),
    });
    return rows.length;
  });
  res.status(201).json({ created, skipped: unmatched.length - ready.length, existing: items.length });
});

hardwareModelsRouter.get('/export', view, exportPerm, async (_req, res) => {
  const { items, unmatched } = await listing();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PAC-MAN Monitoring';
  addTableSheet(wb, {
    name: 'Hardware models',
    columns: [
      { header: 'Vendor', value: (r) => r.vendor, width: 18 },
      { header: 'Model', value: (r) => r.model, width: 32 },
      { header: 'Category', value: (r) => r.category, width: 16 },
      { header: 'EOS HW Date', value: (r) => (r.eosDate ? new Date(`${r.eosDate}T00:00:00.000Z`) : null), numFmt: 'd mmm yyyy', width: 14 },
      { header: 'EOS Hardware records', value: (r) => r.recordCount, width: 12 },
      { header: 'Notes', value: (r) => r.notes, width: 48 },
    ],
    rows: items,
  });
  addTableSheet(wb, {
    name: 'Models without reference',
    columns: [
      { header: 'Vendor', value: (r) => r.vendor, width: 18 },
      { header: 'Model', value: (r) => r.model, width: 32 },
      { header: 'EOS Hardware records', value: (r) => r.recordCount, width: 12 },
      { header: 'EOS HW Date on the records', value: (r) => r.sheetDates.join(', '), width: 36 },
    ],
    rows: unmatched,
  });
  addInfoSheet(wb, 'Hardware model reference', [
    ['Generated', new Date().toISOString().replace('T', ' ').slice(0, 16)],
    ['Rule', 'The EOS HW Date of an EOS Hardware record follows its model. Records whose model is not in the reference keep the date from the sheet.'],
    ['Models in the reference', String(items.length)],
    ['Models without reference', String(unmatched.length)],
  ]);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="hardware-model-eos-${fileStamp()}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

// Prisma's unique-violation race (two users adding the same model at once) becomes a 409.
const uniqueViolation: ErrorRequestHandler = (err, _req, _res, next) => {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') next(conflict('This model is already in the reference'));
  else next(err);
};
hardwareModelsRouter.use(uniqueViolation);
