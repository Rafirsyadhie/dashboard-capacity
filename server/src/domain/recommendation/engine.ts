import type { ActionStatus, EosCategory, EosPhase, MitigationType, Priority } from '@prisma/client';
import { addDaysUtc, addMonthsUtc, diffDays, formatDisplayDate } from '../../lib/dates';
import type { CriticalityLevel, ThresholdValues } from '../defaults';
import { CATEGORY_LABEL } from '../normalize';

/**
 * Deterministic, rule-based recommendation engine.
 *
 * Every point added to the priority score is accompanied by a written reason, so a
 * recommendation can always be explained and audited. The thresholds, cut-offs and score
 * points come from the database (Settings); the rules themselves are listed in docs/BUSINESS_RULES.md.
 * This function is pure: same input + config + date => same output.
 */

export interface RecommendationInput {
  category: EosCategory;
  eosDate: Date | null;
  criticalityLevel: CriticalityLevel;
  criticalityRaw: string | null;
  systemEnvironment: string | null;
  mitigationType: MitigationType;
  tindakLanjutRaw: string | null;
  actionStatus: ActionStatus | null;
  sourceStatus: string | null;
  targetDate: Date | null;
  escalationTrigger: string | null;
}

export interface ScorePoints {
  phase: Record<EosPhase, number>;
  criticality: Record<CriticalityLevel, number>;
  production: number;
  noDecisionNear: number;
  noDecisionFar: number;
  noTargetDate: number;
  overdue: number;
  targetAfterEos: number;
  startPassedNotStarted: number;
  unmappedStatus: number;
}

export interface RecommendationConfig {
  thresholds: Record<EosCategory, ThresholdValues>;
  cutoffs: { critical: number; high: number; medium: number };
  points: ScorePoints;
  rulesVersion: number;
}

export interface RecommendationOutput {
  priority: Priority;
  score: number;
  phase: EosPhase;
  recommendedAction: MitigationType;
  nextStep: string;
  suggestedStartDate: Date | null;
  recommendedTargetDate: Date | null;
  daysToEos: number | null;
  isOverdue: boolean;
  hasActionPlan: boolean;
  reasons: string[];
}

/** Default score points; administrators can change every one of them in Settings (stored as recommendation.points). */
export const DEFAULT_POINTS: ScorePoints = {
  phase: { REACHED: 50, IMMEDIATE: 35, MEDIUM_TERM: 20, LONG_TERM: 10, MONITOR: 0, NO_DATE: 15 },
  criticality: { HIGH: 20, MEDIUM: 10, LOW: 0, UNKNOWN: 5 },
  production: 5,
  noDecisionNear: 15,
  noDecisionFar: 5,
  noTargetDate: 5,
  overdue: 15,
  targetAfterEos: 10,
  startPassedNotStarted: 10,
  unmappedStatus: 5,
};

/** Stored points over the defaults, key by key, so a missing or invalid value never breaks scoring. */
export function parseScorePoints(raw: string | undefined): ScorePoints {
  let stored: Record<string, unknown> = {};
  try {
    const v = raw ? JSON.parse(raw) : {};
    if (v && typeof v === 'object') stored = v;
  } catch {
    /* fall back to the defaults */
  }
  const pick = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const group = <T extends Record<string, number>>(v: unknown, d: T): T => {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(d).map(([k, n]) => [k, pick(o[k], n)])) as T;
  };
  const out = { ...DEFAULT_POINTS, phase: group(stored.phase, DEFAULT_POINTS.phase), criticality: group(stored.criticality, DEFAULT_POINTS.criticality) };
  for (const k of Object.keys(DEFAULT_POINTS) as (keyof ScorePoints)[]) {
    if (k !== 'phase' && k !== 'criticality') out[k] = pick(stored[k], DEFAULT_POINTS[k]);
  }
  return out;
}

const AVG_DAYS_PER_MONTH = 30.4375;

const pluralDays = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

export function classifyPhase(daysToEos: number | null, t: ThresholdValues): EosPhase {
  if (daysToEos === null) return 'NO_DATE';
  if (daysToEos < 0) return 'REACHED';
  const months = daysToEos / AVG_DAYS_PER_MONTH;
  if (months <= t.immediateMonths) return 'IMMEDIATE';
  if (months <= t.mediumTermMonths) return 'MEDIUM_TERM';
  if (months <= t.longTermMonths) return 'LONG_TERM';
  return 'MONITOR';
}

function nextStepFor(type: MitigationType, category: EosCategory): string {
  switch (type) {
    case 'UPGRADE':
      return {
        OS: 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.',
        DB: 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.',
        HW: 'Plan the hardware refresh or replacement (procurement, capacity, workload migration) to finish before EOS.',
      }[category];
    case 'MANAGE':
      return 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.';
    case 'TERMINATE':
      return 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.';
    case 'UNDECIDED':
      return 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.';
  }
}

export function computeRecommendation(input: RecommendationInput, config: RecommendationConfig, today: Date): RecommendationOutput {
  const t = config.thresholds[input.category];
  const POINTS = config.points;
  const reasons: string[] = [];
  let score = 0;
  const add = (points: number, text: string) => {
    score += points;
    reasons.push(points === 0 ? text : `${text} (${points > 0 ? '+' : ''}${points})`);
  };

  const daysToEos = input.eosDate ? diffDays(input.eosDate, today) : null;
  const phase = classifyPhase(daysToEos, t);
  const completed = input.actionStatus === 'COMPLETED';
  const hasDecision = input.mitigationType !== 'UNDECIDED';
  const hasActionPlan = hasDecision && input.targetDate !== null;
  const isOverdue = !completed && input.targetDate !== null && input.targetDate.getTime() < today.getTime();

  const leadMonths = t.baseLeadMonths + (input.criticalityLevel === 'HIGH' ? t.criticalExtraLeadMonths : 0);
  const suggestedStartDate = input.eosDate ? addMonthsUtc(input.eosDate, -leadMonths) : null;
  let recommendedTargetDate = input.eosDate ? addDaysUtc(input.eosDate, -t.completionBufferDays) : null;
  if (phase === 'REACHED') {
    recommendedTargetDate = input.targetDate && input.targetDate.getTime() >= today.getTime() ? input.targetDate : null;
  } else if (input.targetDate && recommendedTargetDate && input.targetDate.getTime() < recommendedTargetDate.getTime()) {
    recommendedTargetDate = input.targetDate;
  }

  // --- Recommended action -------------------------------------------------------
  let recommendedAction: MitigationType;
  let nextStep: string;
  if (completed) {
    recommendedAction = input.mitigationType;
    nextStep = 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.';
  } else if (hasDecision) {
    recommendedAction = input.mitigationType;
    nextStep = nextStepFor(input.mitigationType, input.category);
  } else {
    recommendedAction = 'UNDECIDED';
    nextStep = nextStepFor('UNDECIDED', input.category);
  }
  if (!completed && phase === 'REACHED') nextStep = `EOS has passed — act as soon as possible. ${nextStep}`;

  // --- Score ----------------------------------------------------------------------
  if (completed) {
    reasons.push(`Mitigation recorded as completed${input.sourceStatus ? ` (source status "${input.sourceStatus}")` : ''}; no further priority applied.`);
    return {
      priority: 'LOW', score: 0, phase, recommendedAction, nextStep,
      suggestedStartDate, recommendedTargetDate: null, daysToEos, isOverdue: false, hasActionPlan, reasons,
    };
  }

  const label = CATEGORY_LABEL[input.category];
  switch (phase) {
    case 'REACHED':
      add(POINTS.phase.REACHED, `EOS date ${formatDisplayDate(input.eosDate)} passed ${pluralDays(-daysToEos!)} ago`);
      break;
    case 'IMMEDIATE':
      add(POINTS.phase.IMMEDIATE, `EOS in ${pluralDays(daysToEos!)} — inside the ${t.immediateMonths}-month immediate window for ${label}`);
      break;
    case 'MEDIUM_TERM':
      add(POINTS.phase.MEDIUM_TERM, `EOS in ${pluralDays(daysToEos!)} — inside the ${t.mediumTermMonths}-month medium-term window`);
      break;
    case 'LONG_TERM':
      add(POINTS.phase.LONG_TERM, `EOS in ${pluralDays(daysToEos!)} — inside the ${t.longTermMonths}-month long-term window`);
      break;
    case 'MONITOR':
      add(POINTS.phase.MONITOR, `EOS is more than ${t.longTermMonths} months away — monitor`);
      break;
    case 'NO_DATE':
      add(POINTS.phase.NO_DATE, 'EOS date is missing, so mitigation cannot be scheduled');
      break;
  }

  const critPoints = POINTS.criticality[input.criticalityLevel];
  if (input.criticalityLevel === 'UNKNOWN') add(critPoints, input.criticalityRaw ? `Criticality "${input.criticalityRaw}" is not mapped` : 'Criticality not recorded');
  else add(critPoints, `Criticality "${input.criticalityRaw}"`);

  if (input.systemEnvironment && /prod/i.test(input.systemEnvironment)) add(POINTS.production, `System environment "${input.systemEnvironment}"`);

  if (!hasDecision) {
    const near = phase === 'REACHED' || phase === 'IMMEDIATE' || phase === 'MEDIUM_TERM' || phase === 'NO_DATE';
    add(near ? POINTS.noDecisionNear : POINTS.noDecisionFar, 'No mitigation decision (Tindak Lanjut) recorded');
  } else if (!input.targetDate) {
    add(POINTS.noTargetDate, 'No target date (Timeline) recorded');
  }

  if (isOverdue) add(POINTS.overdue, `Target date ${formatDisplayDate(input.targetDate)} overdue by ${pluralDays(diffDays(today, input.targetDate!))}`);

  if (input.targetDate && input.eosDate && input.targetDate.getTime() > input.eosDate.getTime()) {
    add(POINTS.targetAfterEos, `Target date ${formatDisplayDate(input.targetDate)} is after the EOS date`);
  }

  const notStarted = input.actionStatus === null || input.actionStatus === 'NOT_STARTED' || input.actionStatus === 'UNMAPPED';
  if (notStarted && phase !== 'REACHED' && suggestedStartDate && suggestedStartDate.getTime() < today.getTime()) {
    add(POINTS.startPassedNotStarted, `Start overdue: recommended start date ${formatDisplayDate(suggestedStartDate)}, work not started`);
  }

  if (input.actionStatus === 'UNMAPPED') add(POINTS.unmappedStatus, `Status "${input.sourceStatus}" is not mapped to a standard status`);

  if (input.escalationTrigger) add(0, `Escalation trigger: "${input.escalationTrigger}"`);

  score = Math.max(0, Math.min(100, score));
  const priority: Priority =
    score >= config.cutoffs.critical ? 'CRITICAL' : score >= config.cutoffs.high ? 'HIGH' : score >= config.cutoffs.medium ? 'MEDIUM' : 'LOW';

  return { priority, score, phase, recommendedAction, nextStep, suggestedStartDate, recommendedTargetDate, daysToEos, isOverdue, hasActionPlan, reasons };
}
