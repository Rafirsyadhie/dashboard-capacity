import { prisma } from '../lib/prisma.js';
import { clean, normKey } from '../lib/text.js';

let cache = null;

export async function getValueMaps(db = prisma) {
  if (cache && Date.now() - cache.loadedAt < 60_000) return cache.maps;
  const rows = await db.valueMapping.findMany();
  const maps = { ACTION_STATUS: new Map(), MITIGATION_TYPE: new Map(), CRITICALITY: new Map() };
  for (const r of rows) maps[r.mappingType].set(normKey(r.sourceValue), r.standardValue);
  cache = { loadedAt: Date.now(), maps };
  return maps;
}

export function invalidateValueMaps() {
  cache = null;
}

const ACTION_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'PENDING', 'ON_HOLD', 'COMPLETED', 'UNMAPPED'];
const MITIGATIONS = ['UPGRADE', 'MANAGE', 'TERMINATE', 'UNDECIDED'];

/**
 * Summary Status -> standard status. A blank status means nothing has been reported
 * yet and is treated as Not Started; any other unknown value becomes UNMAPPED so the
 * team can add a mapping instead of the system guessing.
 */
export function mapActionStatus(maps, raw) {
  const v = clean(raw);
  if (!v) return 'NOT_STARTED';
  const mapped = maps.ACTION_STATUS.get(normKey(v));
  return mapped && ACTION_STATUSES.includes(mapped) ? mapped : 'UNMAPPED';
}

/** Tindak Lanjut -> mitigation path. Falls back to the leading keyword. */
export function mapMitigation(maps, raw) {
  const v = clean(raw);
  if (!v) return 'UNDECIDED';
  const mapped = maps.MITIGATION_TYPE.get(normKey(v));
  if (mapped && MITIGATIONS.includes(mapped)) return mapped;
  if (/^upgrade\b/i.test(v)) return 'UPGRADE';
  if (/^(terminate|decom)/i.test(v)) return 'TERMINATE';
  if (/^(manage|extend)/i.test(v)) return 'MANAGE';
  return 'UNDECIDED';
}

export function mapCriticality(maps, raw) {
  const v = clean(raw);
  if (!v) return 'UNKNOWN';
  const mapped = maps.CRITICALITY.get(normKey(v));
  return mapped === 'HIGH' || mapped === 'MEDIUM' || mapped === 'LOW' ? mapped : 'UNKNOWN';
}

export function isStatusMapped(maps, raw) {
  const v = clean(raw);
  return !v || maps.ACTION_STATUS.has(normKey(v));
}
