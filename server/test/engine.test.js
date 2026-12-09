import { describe, expect, it } from 'vitest';
import { DEFAULT_THRESHOLDS } from '../src/domain/defaults.js';
import { computeRecommendation, DEFAULT_POINTS, parseScorePoints } from '../src/domain/recommendation/engine.js';
import { assessRisk } from '../src/domain/recommendation/risk.js';

const config = { thresholds: DEFAULT_THRESHOLDS, cutoffs: { critical: 70, high: 45, medium: 25 }, points: DEFAULT_POINTS, rulesVersion: 1 };
const today = new Date(Date.UTC(2026, 10, 20));
const day = (iso) => new Date(`${iso}T00:00:00.000Z`);

function input(over = {}) {
  return {
    category: 'OS',
    eosDate: day('2027-01-12'),
    criticalityLevel: 'HIGH',
    criticalityRaw: 'Critical',
    systemEnvironment: 'Production',
    mitigationType: 'UPGRADE',
    tindakLanjutRaw: 'Upgrade',
    actionStatus: 'IN_PROGRESS',
    sourceStatus: '1. In Progress',
    targetDate: day('2026-12-15'),
    escalationTrigger: null,
    ...over,
  };
}

describe('computeRecommendation', () => {
  it('rates a critical production server inside the immediate window as High with a planned upgrade', () => {
    const r = computeRecommendation(input(), config, today);
    expect(r.phase).toBe('IMMEDIATE');
    expect(r.daysToEos).toBe(53);
    expect(r.score).toBe(35 + 20 + 5);
    expect(r.priority).toBe('HIGH');
    expect(r.recommendedAction).toBe('UPGRADE');
    expect(r.hasActionPlan).toBe(true);
    expect(r.isOverdue).toBe(false);
    // lead time 12 + 3 months for critical assets
    expect(r.suggestedStartDate?.toISOString().slice(0, 10)).toBe('2025-10-12');
    // recorded target (15 Dec) is earlier than EOS − 30 days, so it is kept
    expect(r.recommendedTargetDate?.toISOString().slice(0, 10)).toBe('2026-12-13');
  });

  it('escalates to Critical when EOS is overdue and nothing is decided', () => {
    const r = computeRecommendation(
      input({ eosDate: day('2024-06-30'), mitigationType: 'UNDECIDED', tindakLanjutRaw: null, actionStatus: 'NOT_STARTED', sourceStatus: null, targetDate: null }),
      config,
      today,
    );
    expect(r.phase).toBe('REACHED');
    expect(r.priority).toBe('CRITICAL');
    expect(r.recommendedAction).toBe('UNDECIDED');
    expect(r.nextStep).toMatch(/^EOS is overdue/);
    expect(r.reasons.some((x) => x.includes('No mitigation decision'))).toBe(true);
  });

  it('does not assume an upgrade when no decision is recorded', () => {
    const r = computeRecommendation(input({ mitigationType: 'UNDECIDED', tindakLanjutRaw: null }), config, today);
    expect(r.recommendedAction).toBe('UNDECIDED');
    expect(r.nextStep).toContain('No mitigation decision');
  });

  it('flags overdue actions without changing their status', () => {
    const r = computeRecommendation(input({ targetDate: day('2026-10-01') }), config, today);
    expect(r.isOverdue).toBe(true);
    expect(r.reasons.some((x) => x.includes('Target date missed') && x.includes('50 days ago'))).toBe(true);
  });

  it('gives completed mitigations Low priority with an explanation', () => {
    const r = computeRecommendation(input({ eosDate: day('2023-10-10'), actionStatus: 'COMPLETED', sourceStatus: 'Done Terminate' }), config, today);
    expect(r.priority).toBe('LOW');
    expect(r.score).toBe(0);
    expect(r.reasons[0]).toContain('Done Terminate');
  });

  it('shows the phase Completed for a completed follow-up, whatever the EOS date', () => {
    for (const eosDate of [day('2023-10-10'), day('2025-03-01'), day('2030-01-01'), null]) {
      const r = computeRecommendation(input({ eosDate, actionStatus: 'COMPLETED' }), config, today);
      expect(r.phase).toBe('COMPLETED');
    }
  });

  it("uses each category's own windows", () => {
    const longerHw = { ...config, thresholds: { ...config.thresholds, HW: { ...config.thresholds.HW, immediateMonths: 9, mediumTermMonths: 18, longTermMonths: 36 } } };
    const eos = { eosDate: day('2027-07-01'), systemEnvironment: null }; // ~7 months away
    expect(computeRecommendation(input({ category: 'HW', ...eos }), longerHw, today).phase).toBe('IMMEDIATE');
    expect(computeRecommendation(input({ category: 'OS', ...eos }), longerHw, today).phase).toBe('MEDIUM_TERM');
  });

  it('scores with the configured points', () => {
    const custom = { ...config, points: { ...DEFAULT_POINTS, phase: { ...DEFAULT_POINTS.phase, IMMEDIATE: 40 }, production: 0 } };
    const r = computeRecommendation(input(), custom, today);
    expect(r.score).toBe(40 + 20);
    expect(r.reasons[0]).toMatch(/\(\+40\)$/);
    expect(r.reasons.some((x) => x.includes('System environment'))).toBe(true);
  });

  it('is deterministic', () => {
    expect(computeRecommendation(input(), config, today)).toEqual(computeRecommendation(input(), config, today));
  });
});

describe('parseScorePoints', () => {
  it('falls back to the defaults for missing, invalid or unreadable values', () => {
    expect(parseScorePoints(undefined)).toEqual(DEFAULT_POINTS);
    expect(parseScorePoints('not json')).toEqual(DEFAULT_POINTS);
    const p = parseScorePoints(JSON.stringify({ overdue: 25, phase: { REACHED: 60, IMMEDIATE: 'x' } }));
    expect(p.overdue).toBe(25);
    expect(p.phase.REACHED).toBe(60);
    expect(p.phase.IMMEDIATE).toBe(DEFAULT_POINTS.phase.IMMEDIATE);
    expect(p.criticality).toEqual(DEFAULT_POINTS.criticality);
  });
});

describe('assessRisk', () => {
  it('keeps general risks separate from record facts', () => {
    const i = input({ category: 'DB', mitigationType: 'UNDECIDED' });
    const risk = assessRisk(i, computeRecommendation(i, config, today));
    expect(risk.general.length).toBeGreaterThan(0);
    expect(risk.facts.some((f) => f.text === 'No mitigation decision has been recorded.')).toBe(true);
    expect(risk.disclaimer).toMatch(/not a verified finding/);
  });
});
