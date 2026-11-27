import type { EosCategory, Prisma } from '@prisma/client';
import { todayUtc } from '../../lib/dates';
import { prisma, type Db } from '../../lib/prisma';
import { DEFAULT_THRESHOLDS, SETTING_KEYS, type ThresholdValues } from '../defaults';
import { getValueMaps, mapCriticality, type ValueMaps } from '../mappings';
import { computeRecommendation, parseScorePoints, type RecommendationConfig, type RecommendationInput, type RecommendationOutput } from './engine';

export async function loadRecommendationConfig(db: Db = prisma): Promise<RecommendationConfig & { approachingWindowMonths: number }> {
  const [rows, settings] = await Promise.all([db.recommendationThreshold.findMany(), db.appSetting.findMany()]);
  const thresholds = { ...DEFAULT_THRESHOLDS } as Record<EosCategory, ThresholdValues>;
  for (const r of rows) {
    thresholds[r.category] = {
      immediateMonths: r.immediateMonths,
      mediumTermMonths: r.mediumTermMonths,
      longTermMonths: r.longTermMonths,
      baseLeadMonths: r.baseLeadMonths,
      criticalExtraLeadMonths: r.criticalExtraLeadMonths,
      completionBufferDays: r.completionBufferDays,
    };
  }
  const num = (key: string, fallback: number) => {
    const v = Number(settings.find((s) => s.key === key)?.value);
    return Number.isFinite(v) ? v : fallback;
  };
  return {
    thresholds,
    cutoffs: {
      critical: num(SETTING_KEYS.PRIORITY_CRITICAL_MIN, 70),
      high: num(SETTING_KEYS.PRIORITY_HIGH_MIN, 45),
      medium: num(SETTING_KEYS.PRIORITY_MEDIUM_MIN, 25),
    },
    points: parseScorePoints(settings.find((s) => s.key === SETTING_KEYS.SCORE_POINTS)?.value),
    rulesVersion: num(SETTING_KEYS.RULES_VERSION, 1),
    approachingWindowMonths: num(SETTING_KEYS.APPROACHING_WINDOW_MONTHS, 12),
  };
}

export const recordForRecommendationInclude = {
  actions: { where: { isPrimary: true }, take: 1 },
} satisfies Prisma.EosRecordInclude;

type RecordWithPrimary = Prisma.EosRecordGetPayload<{ include: typeof recordForRecommendationInclude }>;

export function buildRecommendationInput(record: RecordWithPrimary, maps: ValueMaps): RecommendationInput {
  const action = record.actions[0] ?? null;
  return {
    category: record.category,
    eosDate: record.eosDate,
    criticalityLevel: mapCriticality(maps, record.criticality),
    criticalityRaw: record.criticality,
    systemEnvironment: record.systemEnvironment,
    mitigationType: action?.mitigationType ?? 'UNDECIDED',
    tindakLanjutRaw: action?.tindakLanjutRaw ?? null,
    actionStatus: action?.status ?? null,
    sourceStatus: action?.sourceStatus ?? null,
    targetDate: action?.targetDate ?? null,
    escalationTrigger: action?.escalationTrigger ?? null,
  };
}

function toRow(recordId: number, out: RecommendationOutput, rulesVersion: number, computedAt: Date): Prisma.EosRecommendationCreateManyInput {
  return {
    eosRecordId: recordId,
    priority: out.priority,
    score: out.score,
    phase: out.phase,
    recommendedAction: out.recommendedAction,
    nextStep: out.nextStep.slice(0, 500),
    suggestedStartDate: out.suggestedStartDate,
    recommendedTargetDate: out.recommendedTargetDate,
    daysToEos: out.daysToEos,
    isOverdue: out.isOverdue,
    hasActionPlan: out.hasActionPlan,
    reasons: out.reasons.join('\n'),
    rulesVersion,
    computedAt,
  };
}

const CHUNK = 500;

/**
 * Recompute and store recommendations. With no ids, every record is recomputed
 * (used at start-up, daily, and after rule changes).
 */
export async function recomputeRecommendations(ids?: number[], db: Db = prisma): Promise<number> {
  const [config, maps] = await Promise.all([loadRecommendationConfig(db), getValueMaps(db)]);
  const today = todayUtc();
  const computedAt = new Date();
  let processed = 0;
  let cursor = 0;

  for (;;) {
    const where: Prisma.EosRecordWhereInput = ids ? { id: { in: ids.slice(cursor, cursor + CHUNK) } } : { id: { gt: cursor } };
    if (ids && cursor >= ids.length) break;
    const records = await db.eosRecord.findMany({
      where,
      include: recordForRecommendationInclude,
      orderBy: { id: 'asc' },
      take: ids ? undefined : CHUNK,
    });
    if (records.length === 0) break;

    const rows = records.map((r) => toRow(r.id, computeRecommendation(buildRecommendationInput(r, maps), config, today), config.rulesVersion, computedAt));
    const recordIds = records.map((r) => r.id);
    const write = async (tx: Db) => {
      await tx.eosRecommendation.deleteMany({ where: { eosRecordId: { in: recordIds } } });
      await tx.eosRecommendation.createMany({ data: rows });
    };
    if ('$transaction' in db) await db.$transaction(async (tx) => write(tx));
    else await write(db);

    processed += records.length;
    cursor = ids ? cursor + CHUNK : records[records.length - 1].id;
  }
  return processed;
}

export interface RulesPreview {
  total: number;
  byCategory: Record<EosCategory, { records: number; phaseChanged: number; priorityChanged: number }>;
  phaseMoves: { category: EosCategory; from: string; to: string; count: number }[];
  priorityMoves: { from: string; to: string; count: number }[];
}

/**
 * Dry run of a rules change: computes every record with the current and the proposed
 * configuration (same day) and counts the phase and priority moves. Nothing is written.
 */
export async function previewRulesChange(proposed: Pick<RecommendationConfig, 'thresholds' | 'cutoffs' | 'points'>, db: Db = prisma): Promise<RulesPreview> {
  const [current, maps] = await Promise.all([loadRecommendationConfig(db), getValueMaps(db)]);
  const next: RecommendationConfig = { ...current, ...proposed };
  const today = todayUtc();
  const byCategory = {
    OS: { records: 0, phaseChanged: 0, priorityChanged: 0 },
    DB: { records: 0, phaseChanged: 0, priorityChanged: 0 },
    HW: { records: 0, phaseChanged: 0, priorityChanged: 0 },
  } as RulesPreview['byCategory'];
  const phaseMoves = new Map<string, number>();
  const priorityMoves = new Map<string, number>();
  let total = 0;
  let cursor = 0;
  for (;;) {
    const records = await db.eosRecord.findMany({ where: { id: { gt: cursor } }, include: recordForRecommendationInclude, orderBy: { id: 'asc' }, take: CHUNK });
    if (records.length === 0) break;
    for (const r of records) {
      const input = buildRecommendationInput(r, maps);
      const a = computeRecommendation(input, current, today);
      const b = computeRecommendation(input, next, today);
      const c = byCategory[r.category];
      c.records++;
      if (a.phase !== b.phase) {
        c.phaseChanged++;
        const k = `${r.category}|${a.phase}|${b.phase}`;
        phaseMoves.set(k, (phaseMoves.get(k) ?? 0) + 1);
      }
      if (a.priority !== b.priority) {
        c.priorityChanged++;
        const k = `${a.priority}|${b.priority}`;
        priorityMoves.set(k, (priorityMoves.get(k) ?? 0) + 1);
      }
    }
    total += records.length;
    cursor = records[records.length - 1].id;
  }
  return {
    total,
    byCategory,
    phaseMoves: [...phaseMoves].map(([k, count]) => {
      const [category, from, to] = k.split('|');
      return { category: category as EosCategory, from, to, count };
    }),
    priorityMoves: [...priorityMoves].map(([k, count]) => {
      const [from, to] = k.split('|');
      return { from, to, count };
    }),
  };
}

let lastDailyRun: string | null = null;

/** Days-to-EOS change every day, so recompute once per calendar day. */
export async function recomputeIfNewDay(): Promise<void> {
  const day = todayUtc().toISOString().slice(0, 10);
  if (day === lastDailyRun) return;
  const n = await recomputeRecommendations();
  lastDailyRun = day;
  console.log(`[recommendations] recomputed ${n} records for ${day}`);
}
