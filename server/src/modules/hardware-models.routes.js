import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requirePermission } from '../auth/middleware.js';
import { PERMISSIONS } from '../auth/permissions.js';
import { hwInventoryServers, hwModelKey, syncHwRecordsToModels } from '../domain/hardware-models.js';
import { afterRecordsChanged } from '../domain/records/changes.js';
import { auditContext, diffFields, writeAudit } from '../lib/audit.js';
import { parseDateCell, toIsoDate } from '../lib/dates.js';
import { badRequest, conflict, parse } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { clean, normKey } from '../lib/text.js';
import { addInfoSheet, addTableSheet, fileStamp } from './exports/tabular.js';

/**
 * Hardware model reference: one EOS date per hardware model (decided 2026-11-26). It lists the models
 * of the physical inventory servers that match an EOS Hardware record (decided 2026-12-10); nothing is
 * added or removed by hand. Saving a model's date moves every EOS Hardware record with that model to
 * it (domain/hardware-models.js).
 */
export const hardwareModelsRouter = Router();

const view = requirePermission(PERMISSIONS.RECORDS_VIEW);
const edit = requirePermission(PERMISSIONS.RECORDS_EDIT);
const exportPerm = requirePermission(PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.RECORDS_VIEW);

function mostCommon(values) {
  const counts = new Map();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

function categoriesOf(entries) {
  return [...new Set(entries.map((i) => i.category).filter((c) => !!c))].sort((a, b) => a.localeCompare(b));
}

/** A category typed again in other case or spacing is stored with the spelling already in use. */
async function canonicalCategory(raw) {
  const value = clean(raw, 50);
  if (!value) return null;
  const used = await prisma.hardwareModelEos.findMany({ where: { category: { not: null } }, select: { category: true }, distinct: ['category'] });
  return used.find((u) => u.category !== null && normKey(u.category) === normKey(value))?.category ?? value;
}

/** The date a model shows: its saved date, else the one date its EOS Hardware records carry. */
const shownDate = (m) => m.eosDate ?? (m.sheetDates.length === 1 ? m.sheetDates[0] : null);

async function listing() {
  const [servers, records, entries] = await Promise.all([
    hwInventoryServers(prisma),
    prisma.eosRecord.findMany({ where: { category: 'HW' }, select: { id: true, hardwareModel: true, eosDate: true } }),
    prisma.hardwareModelEos.findMany({ include: { updatedBy: { select: { fullName: true } } } }),
  ]);
  const entryByKey = new Map(entries.map((e) => [e.modelKey, e]));
  const recordsByKey = new Map();
  for (const r of records) {
    const key = hwModelKey(r.hardwareModel);
    if (key) recordsByKey.set(key, [...(recordsByKey.get(key) ?? []), r]);
  }
  const groups = new Map();
  let serversWithoutModel = 0;
  for (const s of servers) {
    const key = hwModelKey(s.hardware_model);
    if (!key) serversWithoutModel += 1;
    else groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const items = [...groups.entries()].map(([modelKey, rows]) => {
    const entry = entryByKey.get(modelKey) ?? null;
    const recs = recordsByKey.get(modelKey) ?? [];
    return {
      modelKey,
      model: mostCommon(rows.map((r) => r.hardware_model)),
      vendor: mostCommon(rows.map((r) => r.vendor_hardware)),
      saved: !!entry,
      /** The saved date (null until a date is saved here). */
      eosDate: entry ? toIsoDate(entry.eosDate) : null,
      /** Distinct EOS dates on the EOS Hardware records with this model. */
      sheetDates: [...new Set(recs.map((r) => toIsoDate(r.eosDate)).filter((d) => !!d))].sort(),
      recordCount: recs.length,
      recordsWithoutDate: recs.filter((r) => !r.eosDate).length,
      category: entry?.category ?? null,
      notes: entry?.notes ?? null,
      updatedAt: entry?.updatedAt ?? null,
      updatedBy: entry?.updatedBy?.fullName ?? null,
      origin: entry?.origin ?? null,
      servers: rows.map((r) => ({ inventoryId: r.id, ipAddress: r.ip_address, hostname: r.hostname, application: r.application, recordId: r.record_id, eosDate: toIsoDate(r.eos_date) })),
    };
  });
  items.sort((a, b) => {
    const da = shownDate(a);
    const db = shownDate(b);
    if (da !== db) return da === null ? 1 : db === null ? -1 : da.localeCompare(db);
    return a.model.localeCompare(b.model);
  });
  return {
    items,
    /** Categories already in use: the choices of the Category dropdown (none are built in). */
    categories: categoriesOf(entries),
    serverCount: servers.length - serversWithoutModel,
    serversWithoutModel,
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

const saveSchema = z.object({
  model: z.string().trim().min(1, 'Model is required').max(150),
  category: z.string().max(50).nullish(),
  eosDate: dateString,
  notes: z.string().max(500).nullish(),
});

const AUDIT_KEYS = ['vendor', 'model', 'category', 'eosDate', 'notes'];

/**
 * Saves the EOS date (and category, notes) of a listed model. Vendor and model come from inventory.
 * Every EOS Hardware record with that model moves to the date.
 */
hardwareModelsRouter.put('/', edit, async (req, res) => {
  const user = currentUser(req);
  const body = parse(saveSchema, req.body);
  const modelKey = hwModelKey(body.model);
  const item = (await listing()).items.find((i) => i.modelKey === modelKey);
  if (!item) {
    const message = 'This model is not on a physical inventory server with an EOS Hardware record';
    throw badRequest(message, [{ path: 'model', message }]);
  }
  const data = { vendor: clean(item.vendor, 100), model: clean(item.model, 150), modelKey, category: await canonicalCategory(body.category), eosDate: body.eosDate, notes: clean(body.notes, 500) };
  const existing = await prisma.hardwareModelEos.findUnique({ where: { modelKey } });
  const changes = diffFields(existing ?? {}, data, [...AUDIT_KEYS]);
  if (existing && changes.length === 0) {
    res.json({ modelKey, recordsUpdated: 0 });
    return;
  }
  const synced = await prisma.$transaction(async (tx) => {
    const saved = existing
      ? await tx.hardwareModelEos.update({ where: { id: existing.id }, data: { ...data, updatedById: user.id } })
      : await tx.hardwareModelEos.create({ data: { ...data, origin: 'MANUAL', createdById: user.id, updatedById: user.id } });
    const ids = await syncHwRecordsToModels(tx, [modelKey], user.id);
    await writeAudit(tx, auditContext(req), {
      action: existing ? 'HW_MODEL_UPDATE' : 'HW_MODEL_CREATE',
      entityType: 'hardware_model_eos',
      entityId: saved.id,
      summary: `Saved EOS ${toIsoDate(data.eosDate)} for hardware model "${data.model}"${existing ? ` (${changes.map((c) => c.field).join(', ')})` : ''}; ${ids.length} EOS Hardware record(s) moved to this date`,
      changes,
    });
    return ids;
  });
  if (synced.length) await afterRecordsChanged(synced);
  res.json({ modelKey, recordsUpdated: synced.length });
});

const asDate = (iso) => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);

hardwareModelsRouter.get('/export', view, exportPerm, async (_req, res) => {
  const { items, serverCount } = await listing();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PAC-MAN Monitoring';
  addTableSheet(wb, {
    name: 'Hardware models',
    columns: [
      { header: 'Vendor', value: (r) => r.vendor, width: 18 },
      { header: 'Model', value: (r) => r.model, width: 32 },
      { header: 'Category', value: (r) => r.category, width: 16 },
      { header: 'Servers', value: (r) => r.servers.length, width: 10 },
      { header: 'EOS HW Date', value: (r) => asDate(shownDate(r)), numFmt: 'd mmm yyyy', width: 14 },
      { header: 'Date from', value: (r) => (r.saved ? 'Saved here' : r.sheetDates.length > 1 ? `EOS Hardware sheet (${r.sheetDates.length} dates)` : 'EOS Hardware sheet'), width: 26 },
      { header: 'EOS Hardware records', value: (r) => r.recordCount, width: 12 },
      { header: 'Notes', value: (r) => r.notes, width: 48 },
    ],
    rows: items,
  });
  addTableSheet(wb, {
    name: 'Servers',
    columns: [
      { header: 'Vendor', value: (r) => r.vendor, width: 18 },
      { header: 'Model', value: (r) => r.model, width: 32 },
      { header: 'IP Address', value: (r) => r.ipAddress, width: 18 },
      { header: 'Fullname', value: (r) => r.hostname, width: 32 },
      { header: 'Application', value: (r) => r.application, width: 28 },
      { header: 'EOS HW Date', value: (r) => asDate(r.eosDate), numFmt: 'd mmm yyyy', width: 14 },
    ],
    rows: items.flatMap((m) => m.servers.map((s) => ({ ...s, vendor: m.vendor, model: m.model }))),
  });
  addInfoSheet(wb, 'Hardware model reference', [
    ['Generated', new Date().toISOString().replace('T', ' ').slice(0, 16)],
    ['Rule', 'Models of the physical inventory servers that match an EOS Hardware record (IP + Application). A date saved for a model sets the EOS HW Date of every EOS Hardware record with that model.'],
    ['Models', String(items.length)],
    ['Servers', String(serverCount)],
  ]);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="hardware-model-eos-${fileStamp()}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

// Prisma's unique-violation race (two users saving the same model at once) becomes a 409.
const uniqueViolation = (err, _req, _res, next) => {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') next(conflict('This model was just saved by someone else. Reload and try again.'));
  else next(err);
};
hardwareModelsRouter.use(uniqueViolation);
