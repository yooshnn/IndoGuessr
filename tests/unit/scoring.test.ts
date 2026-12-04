import { describe, expect, it } from 'vitest';
import { hpDelta, MEDALS, points } from '../../src/game/scoring';

describe('scoring', () => {
  it('costs nothing at 50 km and 1000 HP per 10x farther', () => {
    expect(hpDelta(50)).toBe(0);
    expect(hpDelta(500)).toBe(-1000);
    expect(hpDelta(5)).toBe(1000);
    expect(hpDelta(50000)).toBe(-2000);
    expect(hpDelta(0)).toBe(1000);
  });
  it('moves the no-cost distance with the medal', () => {
    expect(hpDelta(100, MEDALS.silver.zeroKm)).toBe(0);
    expect(hpDelta(50, MEDALS.gold.zeroKm)).toBe(0);
    expect(hpDelta(25, MEDALS.platinum.zeroKm)).toBe(0);
    expect(hpDelta(50, MEDALS.platinum.zeroKm)).toBe(-300);
  });
  it('gives 5000 points at the spot and 4500 at 50 km', () => {
    expect(points(0)).toBe(5000);
    expect(points(50)).toBe(4500);
  });
});
