import { describe, expect, it } from 'vitest';
import { measure } from '../../src/game/area';
import { HP_MAX, hpDelta, MEDALS, points } from '../../src/game/scoring';

describe('scoring', () => {
  it('starts and caps HP at 6000', () => expect(HP_MAX).toBe(6000));

  it('heals fully inside the answer area, whatever the medal', () => {
    for (const m of ['silver', 'gold', 'platinum'] as const) expect(hpDelta(0, true, m)).toBe(1000);
  });

  it('costs nothing at the medal distance from the edge, 1000 HP per 10x farther', () => {
    expect(hpDelta(MEDALS.silver.zeroKm, false, 'silver')).toBe(0);
    expect(hpDelta(43, false, 'gold')).toBe(0);
    expect(hpDelta(430, false, 'gold')).toBe(-1000);
    expect(hpDelta(4.3, false, 'gold')).toBe(1000);
    expect(hpDelta(50000, false, 'gold')).toBe(-2000);
  });

  it('platinum always costs outside the area', () => {
    expect(hpDelta(0.01, false, 'platinum')).toBeLessThan(0);
    expect(hpDelta(1, false, 'platinum')).toBeLessThan(0);
    expect(hpDelta(43, false, 'platinum')).toBe(-1000);
    expect(hpDelta(5000, false, 'platinum')).toBe(-2000);
  });

  it('gives 5000 points inside, 4500 at 50 km out', () => {
    expect(points(0, true)).toBe(5000);
    expect(points(50)).toBe(4500);
  });
});

describe('answer area', () => {
  // a 10x10 square (map units; 1 unit = 1/40 degree, about 2.8 km) with a hole
  const sq = 'M0,0L10,0L10,10L0,10ZM4,4L6,4L6,6L4,6Z';
  it('knows inside from outside, holes included', () => {
    expect(measure([2, 2], [sq])!.inside).toBe(true);
    expect(measure([5, 5], [sq])!.inside).toBe(false);
    expect(measure([15, 5], [sq])!.inside).toBe(false);
  });
  it('measures to the nearest edge', () => {
    expect(measure([10.2, 5], [sq])!.inside).toBe(true);   // within the 1 km slack
    const m = measure([14, 5], [sq])!;
    expect(m.nearest).toEqual([10, 5]);
    expect(m.km).toBeGreaterThan(10.5);
    expect(m.km).toBeLessThan(11.5);
  });
  it('gives null without outlines', () => expect(measure([0, 0], [])).toBeNull());
});
