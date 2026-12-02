import { prisma } from '../lib/prisma.js';
import {
  DEFAULT_PATCHING_CUTOFFS,
  DEFAULT_PATCHING_PHASES,
  DEFAULT_PATCHING_POINTS,
  DEFAULT_PATCHING_TIMING,
} from './patching.js';

/**
 * Patching recommendation rules in use: SLA phases, action timing, score points and cut-offs, set in Settings → Recommendations → Patching
 * and stored as JSON in app_settings. Separate from the EOS recommendation rules (Patching is
 * standalone). Patching priorities are computed in SQL on every request, so the SQL builders read
 * this module synchronously; it is refreshed from the database at most every few seconds
 * (another server process may have saved new values) and right after a save.
 */
export const PATCHING_SCORING_KEY = 'patching.scoring';

export const DEFAULT_PATCHING_SCORING = {
  phases: DEFAULT_PATCHING_PHASES,
  timing: DEFAULT_PATCHING_TIMING,
  points: DEFAULT_PATCHING_POINTS,
  cutoffs: DEFAULT_PATCHING_CUTOFFS,
};

const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Stored JSON -> scoring; any missing or invalid value falls back to its default. */
export function parsePatchingScoring(raw) {
  let s = {};
  try {
    s = raw ? JSON.parse(raw) : {};
  } catch {
    s = {};
  }
  const p = s.points ?? {};
  const group = (defaults, v) => {
    const o = v && typeof v === 'object' ? v : {};
    return Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, num(o[k], d)]));
  };
  const d = DEFAULT_PATCHING_POINTS;
  return {
    phases: group(DEFAULT_PATCHING_PHASES, s.phases),
    timing: group(DEFAULT_PATCHING_TIMING, s.timing),
    points: {
      phase: group(d.phase, p.phase),
      ciso: group(d.ciso, p.ciso),
      noTindakLanjut: num(p.noTindakLanjut, d.noTindakLanjut),
      timelinePassed: num(p.timelinePassed, d.timelinePassed),
      startPassedNotStarted: num(p.startPassedNotStarted, d.startPassedNotStarted),
      unmappedStatus: num(p.unmappedStatus, d.unmappedStatus),
    },
    cutoffs: group(DEFAULT_PATCHING_CUTOFFS, s.cutoffs),
  };
}

const MAX_AGE_MS = 5_000;
let current = structuredClone(DEFAULT_PATCHING_SCORING);
let loadedAt = 0;

/** The scoring in use (last loaded). */
export function patchingScoring() {
  return current;
}

export async function loadPatchingScoring(db = prisma) {
  const row = await db.appSetting.findUnique({ where: { key: PATCHING_SCORING_KEY } });
  return parsePatchingScoring(row?.value);
}

export async function refreshPatchingScoring(force = false) {
  if (force || Date.now() - loadedAt > MAX_AGE_MS) {
    current = await loadPatchingScoring();
    loadedAt = Date.now();
  }
  return current;
}

/** Express middleware: make sure the scoring is fresh before a request builds Patching SQL. */
export function withPatchingScoring(_req, _res, next) {
  refreshPatchingScoring().then(() => next(), next);
}
