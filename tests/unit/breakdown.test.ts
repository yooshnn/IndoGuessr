import { describe, expect, it } from 'vitest';
import { analyze, judge, type Where } from '../../src/game/breakdown';
import { HintReader } from '../../src/game/hints';
import { makeQuestion, type Clue, type Question } from '../../src/game/question';
import type { RoundRecord, RoundResult } from '../../src/game/session';
import { project, type Point } from '../../src/lib/geo';
import { seeded } from '../../src/lib/random';
import { world } from './world';

const w = world(), reader = new HintReader(w), rng = seeded(7);
const result = (delta: number): RoundResult => ({ km: 100, inside: false, legs: [], delta, points: 0, hpBefore: 6000, hpAfter: 6000 + delta, over: false });
/** A question whose sign has a meta pointing at its own region, and its regency name. */
const withMeta = (): Question => {
  for (const row of w.rows) {
    const q = makeQuestion(w, reader, row, rng, { meta: true, regency: true });
    if (q.shown.regency && q.clues.some(c => c.kind === 'meta' && c.regions!.includes(q.place.region) && c.regions!.length < 4)) return q;
  }
  throw new Error('none');
};
/** Where with the pin's region and regency answer given up front. */
const where = (region: string, inKab: boolean | null = false): Where => ({ regionAt: () => region, inRegency: () => inKab });
const elsewhere = (q: Question) => w.regionIds.find(r => r !== q.place.region && !q.clues.some(c => c.regions?.includes(r)))!;
const meta = (q: Question): Clue => q.clues.find(c => c.kind === 'meta' && c.regions!.includes(q.place.region))!;
const regency = (q: Question): Clue => q.clues.find(c => c.fact === 'regency')!;

describe('breakdown verdicts', () => {
  const q = withMeta(), pin: Point = [1, 1];
  const rec = (delta = -500, p: Point | null = pin): RoundRecord => ({ q, pin: p, result: result(delta) });

  it('a meta followed is used; one the pin left is missed', () => {
    expect(judge(meta(q), rec(), q.place.region, where(q.place.region), w)).toBe('used');
    expect(judge(meta(q), rec(), elsewhere(q), where(elsewhere(q)), w)).toBe('missed');
  });

  it('a meta that points away this time and was believed fooled; ignored, it says nothing', () => {
    const away = elsewhere(q), c: Clue = { ...meta(q), regions: [away] };
    expect(judge(c, rec(), away, where(away), w)).toBe('fooled');
    expect(judge(c, rec(), q.place.region, where(q.place.region), w)).toBeNull();
  });

  it('the regency name is judged by its outline; a timeout misses everything the answer had', () => {
    expect(judge(regency(q), rec(), q.place.region, where(q.place.region, true), w)).toBe('used');
    expect(judge(regency(q), rec(), q.place.region, where(q.place.region, false), w)).toBe('missed');
    expect(judge(regency(q), rec(), q.place.region, where(q.place.region, null), w)).toBeNull();
    expect(judge(meta(q), rec(-2000, null), null, where(q.place.region), w)).toBe('missed');
    expect(judge(regency(q), rec(-2000, null), null, where(q.place.region), w)).toBe('missed');
  });

  it('tallies a run: entries missed first, regency misses as cards, islands and mix-ups', () => {
    const away = elsewhere(q);
    const log = [rec(1000), rec(-800), rec(-2000, null)];
    const lookups: Where = { regionAt: p => p === log[0].pin ? q.place.region : away, inRegency: () => false };
    log[1] = { ...log[1], pin: [2, 2] };
    const b = analyze(log, w, lookups);
    expect(b.rounds.map(r => r.n)).toEqual([1, 2, 3]);
    const e = b.entries.find(x => x.clue === meta(q))!;
    expect([e.seen, e.used, e.missed, e.lost]).toEqual([3, 1, 2, 2800]);
    expect(b.entries[0].missed).toBeGreaterThanOrEqual(b.entries[b.entries.length - 1].missed);
    expect(b.names.map(n => n.n)).toEqual([1, 2, 3]);
    expect(b.names[0].spot).toEqual(project(q.place.lng, q.place.lat));
    const isl = w.islandOf(q.place.region);
    expect(b.islands).toEqual([{ island: isl, delta: -1800, rounds: 3 }]);
    expect(b.mixups.find(m => m.pin === null)?.rounds).toBe(1);
    expect(b.mixups.reduce((s, m) => s + m.rounds, 0)).toBe(3);
    expect(b.goal?.kind).toBe('meta');
  });
});

describe('where lookups', () => {
  it('puts locations in their own region, and a pin at sea in the nearest', async () => {
    const { whereFor } = await import('../../src/map/where');
    const store = { of: async () => ({ kab: {}, kec: {} }) } as never;
    const wh = await whereFor(w, store, []);
    const sample = w.rows.filter((_, i) => i % 97 === 0);
    const wrong = sample.filter(row => wh.regionAt(project(row[1], row[0])) !== w.regionOfRow(row));
    expect(wrong.length / sample.length).toBeLessThan(.01);
    // Java Sea, north of Jakarta: nearest land is Java (or the islands off it)
    expect(['jakarta', 'jabar', 'banten', 'lampung', 'babel']).toContain(wh.regionAt(project(106.8, -5.6)));
  });
});
