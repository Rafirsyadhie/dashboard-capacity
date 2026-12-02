import { quarterOf, toIsoDate } from '../lib/dates.js';
import { clean, normKey } from '../lib/text.js';

export function hwModelKey(model) {
  const c = clean(model);
  return c ? normKey(c).slice(0, 150) : null;
}

export async function loadHwModelRefs(db) {
  const rows = await db.hardwareModelEos.findMany({ select: { id: true, vendor: true, model: true, modelKey: true, eosDate: true } });
  return new Map(rows.map((r) => [r.modelKey, { id: r.id, vendor: r.vendor, model: r.model, eosDate: r.eosDate }]));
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

/**
 * Brings stored EOS Hardware records in line with the reference after an entry was added or changed.
 * Only records whose model key is in `modelKeys` are touched. Returns the ids whose EOS date changed.
 */
export async function syncHwRecordsToModels(db, modelKeys, userId) {
  if (modelKeys.length === 0) return [];
  const wanted = new Set(modelKeys);
  const refs = await loadHwModelRefs(db);
  const records = await db.eosRecord.findMany({ where: { category: 'HW', hardwareModel: { not: null } }, select: { id: true, hardwareModel: true, eosDate: true } });
  const changed = [];
  for (const r of records) {
    const key = hwModelKey(r.hardwareModel);
    if (!key || !wanted.has(key)) continue;
    const ref = refs.get(key);
    if (!ref || toIsoDate(r.eosDate) === toIsoDate(ref.eosDate)) continue;
    await db.eosRecord.update({
      where: { id: r.id },
      data: { eosDate: ref.eosDate, eosYear: ref.eosDate.getUTCFullYear(), eosQuarter: quarterOf(ref.eosDate), eosDateRaw: toIsoDate(ref.eosDate), updatedById: userId },
    });
    changed.push(r.id);
  }
  return changed;
}
