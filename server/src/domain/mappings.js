import { prisma } from '../lib/prisma.js';
import { clean, normKey } from '../lib/text.js';
import { mitigationOf, refreshDropdowns, resolveValue, statusOf } from './dropdowns.js';

/*
 * Value mappings: since 2026-12-09 only the Critical column (CRITICALITY) is mapped here. Status and
 * Tindak Lanjut are read through the dropdown lists (domain/dropdowns.js, Settings → Dropdown lists).
 */

let cache = null;

export async function getValueMaps(db = prisma) {
  const dropdowns = await refreshDropdowns();
  if (cache && Date.now() - cache.loadedAt < 60_000) return { ...cache.maps, dropdowns };
  const rows = await db.valueMapping.findMany({ where: { mappingType: 'CRITICALITY' } });
  const maps = { CRITICALITY: new Map() };
  for (const r of rows) maps.CRITICALITY.set(normKey(r.sourceValue), r.standardValue);
  cache = { loadedAt: Date.now(), maps };
  return { ...maps, dropdowns };
}

export function invalidateValueMaps() {
  cache = null;
}

/**
 * Summary Status -> standard status, through the EOS Status list. Blank means nothing has been
 * reported yet (Not Started); a value not in the list becomes UNMAPPED until it is fixed in Settings.
 */
export function mapActionStatus(maps, raw) {
  return statusOf('EOS_STATUS', raw, maps?.dropdowns);
}

/** Tindak Lanjut -> mitigation path, through the EOS Tindak Lanjut list (blank or not in the list = undecided). */
export function mapMitigation(maps, raw) {
  return mitigationOf(raw, maps?.dropdowns);
}

export function mapCriticality(maps, raw) {
  const v = clean(raw);
  if (!v) return 'UNKNOWN';
  const mapped = maps.CRITICALITY.get(normKey(v));
  return mapped === 'HIGH' || mapped === 'MEDIUM' || mapped === 'LOW' ? mapped : 'UNKNOWN';
}

/** False when the Summary Status is not in the EOS Status list. */
export function isStatusMapped(maps, raw) {
  return resolveValue('EOS_STATUS', raw, maps?.dropdowns).kind !== 'unknown';
}
