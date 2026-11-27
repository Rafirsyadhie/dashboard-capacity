import { describe, expect, it } from 'vitest';
import { DEFAULT_PATCHING_SCORING, parsePatchingScoring } from '../src/domain/patching-scoring';

describe('parsePatchingScoring', () => {
  it('uses the defaults when nothing is stored or the JSON is broken', () => {
    expect(parsePatchingScoring(null)).toEqual(DEFAULT_PATCHING_SCORING);
    expect(parsePatchingScoring('{not json')).toEqual(DEFAULT_PATCHING_SCORING);
  });

  it('keeps stored values and fills missing or invalid ones from the defaults', () => {
    const s = parsePatchingScoring(JSON.stringify({ points: { sla: { PASSED: 40 }, noTindakLanjut: 'x' }, cutoffs: { critical: 80 } }));
    expect(s.points.sla).toEqual({ ...DEFAULT_PATCHING_SCORING.points.sla, PASSED: 40 });
    expect(s.points.noTindakLanjut).toBe(DEFAULT_PATCHING_SCORING.points.noTindakLanjut);
    expect(s.points.cisa).toEqual(DEFAULT_PATCHING_SCORING.points.cisa);
    expect(s.cutoffs).toEqual({ ...DEFAULT_PATCHING_SCORING.cutoffs, critical: 80 });
  });
});
