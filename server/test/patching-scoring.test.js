import { describe, expect, it } from 'vitest';
import { DEFAULT_PATCHING_SCORING, parsePatchingScoring } from '../src/domain/patching-scoring.js';

describe('parsePatchingScoring', () => {
  it('uses the defaults when nothing is stored or the JSON is broken', () => {
    expect(parsePatchingScoring(null)).toEqual(DEFAULT_PATCHING_SCORING);
    expect(parsePatchingScoring('{not json')).toEqual(DEFAULT_PATCHING_SCORING);
  });

  it('keeps stored values and fills missing or invalid ones from the defaults', () => {
    const s = parsePatchingScoring(JSON.stringify({ phases: { urgentFromMonths: 4 }, points: { phase: { PASSED: 40 }, noTindakLanjut: 'x' }, cutoffs: { critical: 80 } }));
    expect(s.points.phase).toEqual({ ...DEFAULT_PATCHING_SCORING.points.phase, PASSED: 40 });
    expect(s.phases).toEqual({ ...DEFAULT_PATCHING_SCORING.phases, urgentFromMonths: 4 });
    expect(s.timing).toEqual(DEFAULT_PATCHING_SCORING.timing);
    expect(s.points.noTindakLanjut).toBe(DEFAULT_PATCHING_SCORING.points.noTindakLanjut);
    expect(s.cutoffs).toEqual({ ...DEFAULT_PATCHING_SCORING.cutoffs, critical: 80 });
  });

  it('ignores the Priority CISO points and the earlier start of rules saved before 2026-12-10', () => {
    const s = parsePatchingScoring(JSON.stringify({ timing: { startMonths: 2, criticalEarlierMonths: 1 }, points: { ciso: { critical: 30 } } }));
    expect(s.points).not.toHaveProperty('ciso');
    expect(s.timing).toEqual({ ...DEFAULT_PATCHING_SCORING.timing, startMonths: 2 });
  });
});
