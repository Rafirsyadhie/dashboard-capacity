import { Prisma } from '@prisma/client';
import { writeAudit } from '../lib/audit.js';
import { quarterOf, toIsoDate } from '../lib/dates.js';
import { clean, normKey } from '../lib/text.js';
import { EOS_MATCH, viewCondition } from '../modules/inventory/query.js';

export function hwModelKey(model) {
  const c = clean(model);
  return c ? normKey(c).slice(0, 150) : null;
}

/** An EOS Hardware record matching the inventory row `i` (same IP + Application, as on the inventory Hardware tab). */
const HW_RECORD_OF_SERVER = Prisma.sql`
  FROM infrastructure_assets a
  JOIN eos_records r ON r.asset_id = a.id AND r.category = 'HW'
  JOIN applications app ON app.id = r.application_id
  WHERE ${EOS_MATCH}`;

/**
 * Physical inventory servers that match an EOS Hardware record (decided 2026-12-10): the hardware
 * model reference lists their models. Each server carries its first matching record (earliest EOS
 * date), as the inventory Hardware tab shows it.
 */
export async function hwInventoryServers(db) {
  return db.$queryRaw`
    SELECT i.id, i.ip_address, i.hostname, i.application, i.vendor_hardware, i.hardware_model, ehw.id AS record_id, ehw.eos_date
    FROM inventory_items i
    JOIN LATERAL (SELECT r.id, r.eos_date ${HW_RECORD_OF_SERVER} ORDER BY r.eos_date IS NULL, r.eos_date, r.id LIMIT 1) ehw ON TRUE
    WHERE ${viewCondition('hardware')}
    ORDER BY i.ip_address_normalized, i.id`;
}

/** Model keys the reference lists: models of physical inventory servers that match an EOS Hardware record. */
export async function listedHwModelKeys(db) {
  const rows = await db.$queryRaw`
    SELECT DISTINCT i.hardware_model FROM inventory_items i
    WHERE ${viewCondition('hardware')} AND TRIM(COALESCE(i.hardware_model, '')) <> ''
      AND EXISTS (SELECT 1 ${HW_RECORD_OF_SERVER})`;
  return new Set(rows.map((r) => hwModelKey(r.hardware_model)).filter((k) => !!k));
}

/**
 * Saved model dates that apply: only models the reference lists. A saved date of a model that is no
 * longer listed is kept but not used, and applies again once the model is listed again.
 */
export async function loadHwModelRefs(db) {
  const listed = await listedHwModelKeys(db);
  const rows = await db.hardwareModelEos.findMany({ select: { id: true, vendor: true, model: true, modelKey: true, eosDate: true } });
  return new Map(rows.filter((r) => listed.has(r.modelKey)).map((r) => [r.modelKey, { id: r.id, vendor: r.vendor, model: r.model, eosDate: r.eosDate }]));
}

/** The saved model date that sets the EOS date of an EOS Hardware record with this model, if any. */
export async function activeHwModelRef(db, model) {
  const key = hwModelKey(model);
  if (!key) return null;
  return (await loadHwModelRefs(db)).get(key) ?? null;
}

/**
 * Puts the reference EOS date into a HW record input when its model (from the input, or else the
 * stored record) has a reference entry. Idempotent; other categories pass through unchanged.
 */
export function applyHwModelRef(input, existing, refs) {
  if (input.category !== 'HW') return { input, ref: null, replaced: null };
  const model = 'hardwareModel' in input.values ? input.values.hardwareModel : (existing?.hardwareModel ?? null);
  const key = hwModelKey(model);
  const ref = key ? (refs.get(key) ?? null) : null;
  if (!ref) return { input, ref: null, replaced: null };
  const given = input.values.eosDate;
  const replaced = 'eosDate' in input.values && toIsoDate(given instanceof Date ? given : null) !== toIsoDate(ref.eosDate) ? (given instanceof Date ? given : null) : null;
  const raws = { ...input.raws };
  delete raws.eosDate;
  return { input: { ...input, values: { ...input.values, eosDate: ref.eosDate }, raws }, ref, replaced };
}

/** Moves the EOS Hardware records of the given models to their saved date. Returns { id, from, to } per moved record. */
async function moveRecords(db, refs, modelKeys, userId) {
  const wanted = new Set(modelKeys.filter((k) => refs.has(k)));
  if (wanted.size === 0) return [];
  const records = await db.eosRecord.findMany({ where: { category: 'HW', hardwareModel: { not: null } }, select: { id: true, hardwareModel: true, eosDate: true } });
  const changed = [];
  for (const r of records) {
    const key = hwModelKey(r.hardwareModel);
    if (!key || !wanted.has(key)) continue;
    const ref = refs.get(key);
    if (toIsoDate(r.eosDate) === toIsoDate(ref.eosDate)) continue;
    await db.eosRecord.update({
      where: { id: r.id },
      data: { eosDate: ref.eosDate, eosYear: ref.eosDate.getUTCFullYear(), eosQuarter: quarterOf(ref.eosDate), eosDateRaw: toIsoDate(ref.eosDate), updatedById: userId },
    });
    changed.push({ id: r.id, from: toIsoDate(r.eosDate), to: toIsoDate(ref.eosDate) });
  }
  return changed;
}

/**
 * Brings stored EOS Hardware records in line with the reference after a model's date was saved.
 * Only records whose model key is in `modelKeys` are touched. Returns the ids whose EOS date changed.
 */
export async function syncHwRecordsToModels(db, modelKeys, userId) {
  if (modelKeys.length === 0) return [];
  return (await moveRecords(db, await loadHwModelRefs(db), modelKeys, userId)).map((c) => c.id);
}

/**
 * After inventory or EOS Hardware records change, a model with a saved date may be listed again (or
 * have new records): its EOS Hardware records take that date. Writes one audit entry when records
 * moved; returns their ids (the caller recomputes their recommendations).
 */
export async function followHwModelDates(db, ctx, userId) {
  const refs = await loadHwModelRefs(db);
  const changed = await moveRecords(db, refs, [...refs.keys()], userId);
  if (changed.length) {
    await writeAudit(db, ctx, {
      action: 'HW_MODEL_SYNC',
      entityType: 'hardware_model_eos',
      summary: `${changed.length} EOS Hardware record(s) moved to the EOS date saved for their hardware model`,
      changes: changed.slice(0, 200).map((c) => ({ field: `record #${c.id}`, oldValue: c.from, newValue: c.to })),
    });
  }
  return changed.map((c) => c.id);
}
