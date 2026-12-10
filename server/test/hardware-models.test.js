import { describe, expect, it } from 'vitest';
import { hwModelKey } from '../src/domain/hardware-models.js';

describe('hardware model key', () => {
  it('matches models without regard to case or extra spaces', () => {
    expect(hwModelKey('  poweredge   R740 ')).toBe(hwModelKey('PowerEdge R740'));
    expect(hwModelKey('')).toBeNull();
    expect(hwModelKey(null)).toBeNull();
  });

  it('is stable: a key read back gives the same key', () => {
    const key = hwModelKey('ProLiant DL380 Gen10 / Plus');
    expect(hwModelKey(key)).toBe(key);
  });
});
