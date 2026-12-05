import { describe, expect, it } from 'vitest';
import { measure } from '../../src/game/area';
import { HP_MAX, hpDelta, mapScale, MEDALS } from '../../src/game/scoring';
import { world } from './world';

describe('scoring', () => {
  it('starts and caps HP at 6000', () => expect(HP_MAX).toBe(6000));

  it('heals fully inside the answer area, whatever the medal', () => {
    for (const m of ['silver', 'gold', 'platinum'] as const) expect(hpDelta(0, true, m)).toBe(1000);
  });

  it('costs nothing at the medal distance from the edge, 1000 HP per 10x farther', () => {
    expect(hpDelta(MEDALS.silver.zeroKm, false, 'silver')).toBe(0);
    expect(hpDelta(50, false, 'gold')).toBe(0);
    expect(hpDelta(500, false, 'gold')).toBe(-1000);
    expect(hpDelta(5, false, 'gold')).toBe(1000);
    expect(hpDelta(50000, false, 'gold')).toBe(-2000);
  });

  it('on a smaller map the medals scale with its size', () => {
    expect(hpDelta(25, false, 'gold', .5)).toBe(0);
    expect(hpDelta(50, false, 'gold', .5)).toBe(-300);
    expect(hpDelta(100, false, 'silver', .5)).toBe(0);
    expect(hpDelta(25, false, 'platinum', .5)).toBe(hpDelta(50, false, 'platinum'));
  });

  it('measures a map by its locations: all of Indonesia is 1, an island less', () => {
    const w = world();
    expect(mapScale(w.rows)).toBeCloseTo(1, 1);
    const java = mapScale(w.rows.filter(r => w.islandOf(w.regionOfRow(r)) === 'java'));
    expect(java).toBeGreaterThan(.2);
    expect(java).toBeLessThan(.32);
  });

  it('platinum always costs outside the area', () => {
    expect(hpDelta(0.01, false, 'platinum')).toBeLessThan(0);
    expect(hpDelta(1, false, 'platinum')).toBeLessThan(0);
    expect(hpDelta(50, false, 'platinum')).toBe(-1000);
    expect(hpDelta(5000, false, 'platinum')).toBe(-2000);
  });
});

describe('answer area', () => {
  // a 10x10 square (map units; 1 unit = 1/40 degree, about 2.8 km) with a hole
  const sq = 'M0,0L10,0L10,10L0,10ZM4,4L6,4L6,6L4,6Z', spot: [number, number] = [2, 5];
  it('knows inside from outside, holes included', () => {
    expect(measure([2, 2], spot, [sq])!.inside).toBe(true);
    expect(measure([5, 5], spot, [sq])!.inside).toBe(false);
    expect(measure([15, 5], spot, [sq])!.inside).toBe(false);
    expect(measure([10.2, 5], spot, [sq])!.inside).toBe(true);   // within the 1.5 km slack
  });
  it('counts only the line outside the area', () => {
    const m = measure([14, 5], [8, 5], [sq])!;
    expect(m.legs.map(l => l.inside)).toEqual([false, true]);
    expect(m.legs[0].to).toEqual([10, 5]);
    expect(m.km).toBeGreaterThan(10.5);   // 4 units
    expect(m.km).toBeLessThan(11.5);
  });
  it('counts a hole the line crosses, and the spot is always free', () => {
    const m = measure([5, 5], [8, 5], [sq])!;   // from inside the hole to the right
    expect(m.legs.map(l => l.inside)).toEqual([false, true]);
    expect(m.km).toBeGreaterThan(2.5);   // 1 unit to the hole's edge
    expect(m.km).toBeLessThan(3.1);
  });
  it('gives null without outlines', () => expect(measure([0, 0], [1, 1], [])).toBeNull());
});
