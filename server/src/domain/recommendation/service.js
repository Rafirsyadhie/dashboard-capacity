import { todayUtc } from '../../lib/dates.js';
import { prisma } from '../../lib/prisma.js';
import { DEFAULT_THRESHOLDS, SETTING_KEYS } from '../defaults.js';
import { getValueMaps, mapCriticality } from '../mappings.js';
import { computeRecommendation, parseScorePoints } from './engine.js';

export async function loadRecommendationConfig(db = prisma) {
  const [rows, settings] = await Promise.all([db.recommendationThreshold.findMany(), db.appSetting.findMany()]);
  const thresholds = { ...DEFAULT_THRESHOLDS };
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
  const num = (key, fallback) => {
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
};

export function buildRecommendationInput(record, maps) {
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

function toRow(recordId, out, rulesVersion, computedAt) {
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
export async function recomputeRecommendations(ids, db = prisma) {
  const [config, maps] = await Promise.all([loadRecommendationConfig(db), getValueMaps(db)]);
  const today = todayUtc();
  const computedAt = new Date();
  let processed = 0;
  let cursor = 0;

  for (;;) {
    const where = ids ? { id: { in: ids.slice(cursor, cursor + CHUNK) } } : { id: { gt: cursor } };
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
    const write = async (tx) => {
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

/**
 * Dry run of a rules change: computes every record with the current and the proposed
 * configuration (same day) and counts the phase and priority moves. Nothing is written.
 */
export async function previewRulesChange(proposed, db = prisma) {
  const [current, maps] = await Promise.all([loadRecommendationConfig(db), getValueMaps(db)]);
  const next = { ...current, ...proposed };
  const today = todayUtc();
  const byCategory = {
    OS: { records: 0, phaseChanged: 0, priorityChanged: 0 },
    DB: { records: 0, phaseChanged: 0, priorityChanged: 0 },
    HW: { records: 0, phaseChanged: 0, priorityChanged: 0 },
  };
  const phaseMoves = new Map();
  const priorityMoves = new Map();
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
      return { category: category, from, to, count };
    }),
    priorityMoves: [...priorityMoves].map(([k, count]) => {
      const [from, to] = k.split('|');
      return { from, to, count };
    }),
  };
}

let lastDailyRun = null;

/** Days-to-EOS change every day, so recompute once per calendar day. */
export async function recomputeIfNewDay() {
  const day = todayUtc().toISOString().slice(0, 10);
  if (day === lastDailyRun) return;
  const n = await recomputeRecommendations();
  lastDailyRun = day;
  console.log(`[recommendations] recomputed ${n} records for ${day}`);
}
