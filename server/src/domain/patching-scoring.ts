import type { NextFunction, Request, Response } from 'express';
import { prisma, type Db } from '../lib/prisma';
import { DEFAULT_PATCHING_CUTOFFS, DEFAULT_PATCHING_POINTS, type PatchingCutoffs, type PatchingPoints } from './patching';

/**
 * Patching priority scoring in use: score points and cut-offs, set in Settings → Recommendations → Patching
 * and stored as JSON in app_settings. Separate from the EOS recommendation rules (Patching is
 * standalone). Patching priorities are computed in SQL on every request, so the SQL builders read
 * this module synchronously; it is refreshed from the database at most every few seconds
 * (another server process may have saved new values) and right after a save.
 */
export const PATCHING_SCORING_KEY = 'patching.scoring';

export interface PatchingScoring {
  points: PatchingPoints;
  cutoffs: PatchingCutoffs;
}

export const DEFAULT_PATCHING_SCORING: PatchingScoring = { points: DEFAULT_PATCHING_POINTS, cutoffs: DEFAULT_PATCHING_CUTOFFS };

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Stored JSON -> scoring; any missing or invalid value falls back to its default. */
export function parsePatchingScoring(raw: string | null | undefined): PatchingScoring {
  let s: { points?: Record<string, unknown>; cutoffs?: Record<string, unknown> } = {};
  try {
    s = raw ? JSON.parse(raw) : {};
  } catch {
    s = {};
  }
  const p = (s.points ?? {}) as Record<string, unknown>;
  const group = <T extends object>(defaults: T, v: unknown): T => {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, num(o[k], d)])) as T;
  };
  const d = DEFAULT_PATCHING_POINTS;
  return {
    points: {
      sla: group(d.sla, p.sla),
      cisa: group(d.cisa, p.cisa),
      noTindakLanjut: num(p.noTindakLanjut, d.noTindakLanjut),
      timelinePassed: num(p.timelinePassed, d.timelinePassed),
      unmappedStatus: num(p.unmappedStatus, d.unmappedStatus),
    },
    cutoffs: group(DEFAULT_PATCHING_CUTOFFS, s.cutoffs),
  };
}

const MAX_AGE_MS = 5_000;
let current: PatchingScoring = structuredClone(DEFAULT_PATCHING_SCORING);
let loadedAt = 0;

/** The scoring in use (last loaded). */
export function patchingScoring(): PatchingScoring {
  return current;
}

export async function loadPatchingScoring(db: Db = prisma): Promise<PatchingScoring> {
  const row = await db.appSetting.findUnique({ where: { key: PATCHING_SCORING_KEY } });
  return parsePatchingScoring(row?.value);
}

export async function refreshPatchingScoring(force = false): Promise<PatchingScoring> {
  if (force || Date.now() - loadedAt > MAX_AGE_MS) {
    current = await loadPatchingScoring();
    loadedAt = Date.now();
  }
  return current;
}

/** Express middleware: make sure the scoring is fresh before a request builds Patching SQL. */
export function withPatchingScoring(_req: Request, _res: Response, next: NextFunction) {
  refreshPatchingScoring().then(() => next(), next);
}
