import { describe, expect, it } from 'vitest';
import { hpDelta, points } from '../../src/game/scoring';

describe('scoring', () => {
  it('costs nothing at 50 km and 1000 HP per 10x farther', () => {
    expect(hpDelta(50)).toBe(0);
    expect(hpDelta(500)).toBe(-1000);
    expect(hpDelta(5)).toBe(1000);
    expect(hpDelta(50000)).toBe(-2000);
    expect(hpDelta(0)).toBe(1000);
  });
  it('gives 5000 points at the spot and 4500 at 50 km', () => {
    expect(points(0)).toBe(5000);
    expect(points(50)).toBe(4500);
  });
});
