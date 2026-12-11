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
 *
 * Scope 'inventory' (2026-12-11, opened from Inventory → Hardware) lists every model of the physical
 * inventory servers, with or without a record. The information is shared by both scopes, plus a
 * reference EOS date typed per model that is used only for servers without an EOS Hardware record.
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

const scopeSchema = z.object({ scope: z.enum(['eos', 'inventory']).default('eos') });

async function listing(scope = 'eos') {
  const [servers, records, entries] = await Promise.all([
    hwInventoryServers(prisma, scope),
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
    const referenceEosDate = toIsoDate(entry?.referenceEosDate ?? null);
    // A server without an EOS Hardware record takes the date typed for the model (scope inventory only).
    const serverList = rows.map((r) => {
      const recordId = r.record_id ?? null;
      const eosDate = recordId ? toIsoDate(r.eos_date) : referenceEosDate;
      return { inventoryId: r.id, ipAddress: r.ip_address, hostname: r.hostname, application: r.application, recordId, eosDate, eosSource: recordId ? 'record' : eosDate ? 'typed' : null };
    });
    const withRecord = serverList.filter((s) => s.recordId);
    return {
      modelKey,
      model: mostCommon(rows.map((r) => r.hardware_model)),
      vendor: mostCommon(rows.map((r) => r.vendor_hardware)),
      /** End of Support: the distinct EOS dates on the EOS Hardware records of the model's servers. */
      eosDates: [...new Set(withRecord.map((s) => s.eosDate).filter((d) => !!d))].sort(),
      /** Servers whose record has no EOS date. */
      serversWithoutDate: withRecord.filter((s) => !s.eosDate).length,
      /** Servers with no EOS Hardware record (scope inventory); they use referenceEosDate. */
      serversWithoutRecord: serverList.length - withRecord.length,
      hasRecord: withRecord.length > 0,
      referenceEosDate,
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
  // Earliest End of Support first, so the model with the most urgent server is on top; a typed date
  // counts when some server has no record.
  const earliest = (m) => [m.eosDates[0], m.serversWithoutRecord > 0 ? m.referenceEosDate : null].filter((d) => !!d).sort()[0] ?? null;
  items.sort((a, b) => {
    const da = earliest(a);
    const db = earliest(b);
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

hardwareModelsRouter.get('/', view, async (req, res) => {
  res.json(await listing(parse(scopeSchema, req.query).scope));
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
  referenceEosDate: optionalDate,
});

const AUDIT_KEYS = ['vendor', 'model', 'category', 'generation', 'firstAvailable', 'salesStatus', 'endOfSale', 'replacement', 'notes', 'referenceEosDate'];

/**
 * Saves the information typed by hand for a model of a physical inventory server (either scope).
 * Vendor and model come from inventory. EOS Hardware records are not touched.
 */
hardwareModelsRouter.put('/', edit, async (req, res) => {
  const user = currentUser(req);
  const body = parse(saveSchema, req.body);
  const modelKey = hwModelKey(body.model);
  const item = (await listing('inventory')).items.find((i) => i.modelKey === modelKey);
  if (!item) {
    const message = 'This model is not on a physical inventory server';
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
    referenceEosDate: body.referenceEosDate,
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
const EOS_SOURCE_LABEL = { record: 'EOS Hardware record', typed: 'Typed for the model' };
/** End of Support in a cell: the date, or every date when the servers' records differ. */
const endOfSupportCell = (r) => (r.eosDates.length > 1 ? r.eosDates.join(', ') : asDate(r.eosDates[0] ?? null));

hardwareModelsRouter.get('/export', view, exportPerm, async (req, res) => {
  const { scope } = parse(scopeSchema, req.query);
  const inventory = scope === 'inventory';
  const { items, serverCount } = await listing(scope);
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
      ...(inventory ? [{ header: 'EOS date (reference)', value: (r) => asDate(r.referenceEosDate), numFmt: 'd mmm yyyy', width: 16 }] : []),
      { header: 'Replacement', value: (r) => r.replacement, width: 24 },
      { header: 'Servers', value: (r) => r.servers.length, width: 10 },
      ...(inventory ? [{ header: 'Servers without an EOS record', value: (r) => r.serversWithoutRecord, width: 14 }] : []),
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
      ...(inventory ? [{ header: 'Date from', value: (r) => EOS_SOURCE_LABEL[r.eosSource] ?? 'No EOS record', width: 22 }] : []),
    ],
    rows: items.flatMap((m) => m.servers.map((s) => ({ ...s, vendor: m.vendor, model: m.model }))),
  });
  addInfoSheet(wb, 'Hardware model reference', [
    ['Generated', new Date().toISOString().replace('T', ' ').slice(0, 16)],
    [
      'Rule',
      inventory
        ? 'Every model of the physical inventory servers. End of Support is the EOS HW Date on the EOS Hardware records (IP + Application) of its servers; a server without a record uses the EOS date typed for the model.'
        : 'Models of the physical inventory servers that match an EOS Hardware record (IP + Application). End of Support is the EOS HW Date on the EOS Hardware records of those servers; several dates are listed when they differ.',
    ],
    ['Models', String(items.length)],
    ['Servers', String(serverCount)],
  ]);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="hardware-model-eos${inventory ? '-inventory' : ''}-${fileStamp()}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

/** One listed model, for its detail page (the scope it was opened from). */
hardwareModelsRouter.get('/:modelKey', view, async (req, res) => {
  const { scope } = parse(scopeSchema, req.query);
  const { items, categories } = await listing(scope);
  const item = items.find((i) => i.modelKey === hwModelKey(req.params.modelKey));
  if (!item) throw notFound(scope === 'inventory' ? 'This model is not on a physical inventory server' : 'This model is not on a physical inventory server with an EOS Hardware record');
  res.json({ ...item, categories });
});

// Prisma's unique-violation race (two users saving the same model at once) becomes a 409.
const uniqueViolation = (err, _req, _res, next) => {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') next(conflict('This model was just saved by someone else. Reload and try again.'));
  else next(err);
};
hardwareModelsRouter.use(uniqueViolation);
