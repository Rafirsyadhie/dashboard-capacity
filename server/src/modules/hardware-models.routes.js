import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requirePermission } from '../auth/middleware.js';
import { PERMISSIONS } from '../auth/permissions.js';
import { hwInventoryServers, hwModelKey } from '../domain/hardware-models.js';
import { auditContext, diffFields, writeAudit } from '../lib/audit.js';
import { parseDateCell, toIsoDate } from '../lib/dates.js';
import { badRequest, conflict, notFound, parse } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { clean, normKey } from '../lib/text.js';
import { addInfoSheet, addTableSheet, fileStamp } from './exports/tabular.js';

/**
 * Hardware model EOS: the models of the physical inventory servers that match an EOS Hardware record
 * (decided 2026-12-10); nothing is added or removed by hand. A model's End of Support is read from
 * the EOS Hardware records of its servers and is not changed here (decided 2026-12-10, option B).
 * The page keeps per model only information typed by hand: category, generation, first available,
 * sales status, end of sale, replacement and notes.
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

async function listing() {
  const [servers, records, entries] = await Promise.all([
    hwInventoryServers(prisma),
    prisma.eosRecord.findMany({ where: { category: 'HW' }, select: { hardwareModel: true } }),
    prisma.hardwareModelEos.findMany({ include: { updatedBy: { select: { fullName: true } } } }),
  ]);
  const entryByKey = new Map(entries.map((e) => [e.modelKey, e]));
  const recordCount = new Map();
  for (const r of records) {
    const key = hwModelKey(r.hardwareModel);
    if (key) recordCount.set(key, (recordCount.get(key) ?? 0) + 1);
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
    const serverList = rows.map((r) => ({ inventoryId: r.id, ipAddress: r.ip_address, hostname: r.hostname, application: r.application, recordId: r.record_id, eosDate: toIsoDate(r.eos_date) }));
    return {
      modelKey,
      model: mostCommon(rows.map((r) => r.hardware_model)),
      vendor: mostCommon(rows.map((r) => r.vendor_hardware)),
      /** End of Support: the distinct EOS dates on the EOS Hardware records of the model's servers. */
      eosDates: [...new Set(serverList.map((s) => s.eosDate).filter((d) => !!d))].sort(),
      serversWithoutDate: serverList.filter((s) => !s.eosDate).length,
      recordCount: recordCount.get(modelKey) ?? 0,
      category: entry?.category ?? null,
      generation: entry?.generation ?? null,
      firstAvailable: toIsoDate(entry?.firstAvailable ?? null),
      salesStatus: entry?.salesStatus ?? null,
      endOfSale: toIsoDate(entry?.endOfSale ?? null),
      replacement: entry?.replacement ?? null,
      notes: entry?.notes ?? null,
      updatedAt: entry?.updatedAt ?? null,
      updatedBy: entry?.updatedBy?.fullName ?? null,
      origin: entry?.origin ?? null,
      servers: serverList,
    };
  });
  // Earliest End of Support first, so the model with the most urgent server is on top.
  items.sort((a, b) => {
    const da = a.eosDates[0] ?? null;
    const db = b.eosDates[0] ?? null;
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

const optionalDate = z
  .string()
  .trim()
  .nullish()
  .transform((v, ctx) => {
    if (!v) return null;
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
  generation: z.string().max(100).nullish(),
  firstAvailable: optionalDate,
  salesStatus: z.string().max(100).nullish(),
  endOfSale: optionalDate,
  replacement: z.string().max(150).nullish(),
  notes: z.string().max(500).nullish(),
});

const AUDIT_KEYS = ['vendor', 'model', 'category', 'generation', 'firstAvailable', 'salesStatus', 'endOfSale', 'replacement', 'notes'];

/**
 * Saves the information typed by hand for a listed model. Vendor and model come from inventory. EOS
 * Hardware records are not touched.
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
  const data = {
    vendor: clean(item.vendor, 100),
    model: clean(item.model, 150),
    modelKey,
    category: await canonicalCategory(body.category),
    generation: clean(body.generation, 100),
    firstAvailable: body.firstAvailable,
    salesStatus: clean(body.salesStatus, 100),
    endOfSale: body.endOfSale,
    replacement: clean(body.replacement, 150),
    notes: clean(body.notes, 500),
  };
  const existing = await prisma.hardwareModelEos.findUnique({ where: { modelKey } });
  const changes = diffFields(existing ?? {}, data, AUDIT_KEYS);
  if (changes.length === 0) {
    res.json({ modelKey, changed: [] });
    return;
  }
  await prisma.$transaction(async (tx) => {
    const saved = existing
      ? await tx.hardwareModelEos.update({ where: { id: existing.id }, data: { ...data, updatedById: user.id } })
      : await tx.hardwareModelEos.create({ data: { ...data, origin: 'MANUAL', createdById: user.id, updatedById: user.id } });
    await writeAudit(tx, auditContext(req), {
      action: existing ? 'HW_MODEL_UPDATE' : 'HW_MODEL_CREATE',
      entityType: 'hardware_model_eos',
      entityId: saved.id,
      summary: `Updated the information of hardware model "${data.model}" (${changes.map((c) => c.field).join(', ')})`,
      changes,
    });
  });
  res.json({ modelKey, changed: changes.map((c) => c.field) });
});

const asDate = (iso) => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);
/** End of Support in a cell: the date, or every date when the servers' records differ. */
const endOfSupportCell = (r) => (r.eosDates.length > 1 ? r.eosDates.join(', ') : asDate(r.eosDates[0] ?? null));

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
      { header: 'Generation', value: (r) => r.generation, width: 16 },
      { header: 'First available', value: (r) => asDate(r.firstAvailable), numFmt: 'd mmm yyyy', width: 14 },
      { header: 'Sales status', value: (r) => r.salesStatus, width: 18 },
      { header: 'End of Sale', value: (r) => asDate(r.endOfSale), numFmt: 'd mmm yyyy', width: 14 },
      { header: 'End of Support', value: endOfSupportCell, numFmt: 'd mmm yyyy', width: 16 },
      { header: 'Replacement', value: (r) => r.replacement, width: 24 },
      { header: 'Servers', value: (r) => r.servers.length, width: 10 },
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
    ['Rule', 'Models of the physical inventory servers that match an EOS Hardware record (IP + Application). End of Support is the EOS HW Date on the EOS Hardware records of those servers; several dates are listed when they differ.'],
    ['Models', String(items.length)],
    ['Servers', String(serverCount)],
  ]);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="hardware-model-eos-${fileStamp()}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

/** One listed model, for its detail page. */
hardwareModelsRouter.get('/:modelKey', view, async (req, res) => {
  const { items, categories } = await listing();
  const item = items.find((i) => i.modelKey === hwModelKey(req.params.modelKey));
  if (!item) throw notFound('This model is not on a physical inventory server with an EOS Hardware record');
  res.json({ ...item, categories });
});

// Prisma's unique-violation race (two users saving the same model at once) becomes a 409.
const uniqueViolation = (err, _req, _res, next) => {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') next(conflict('This model was just saved by someone else. Reload and try again.'));
  else next(err);
};
hardwareModelsRouter.use(uniqueViolation);
