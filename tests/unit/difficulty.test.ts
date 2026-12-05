import { describe, expect, it } from 'vitest';
import { difficulty } from '../../src/game/difficulty';
import { HintReader } from '../../src/game/hints';
import { Deck } from '../../src/game/session';
import { seeded } from '../../src/lib/random';
import { world } from './world';

describe('difficulty curve', () => {
  it('starts at 100%, meets at 50% on round 30, then loses 1% a round down to 0', () => {
    expect(difficulty(1)).toEqual({ meta: 1, regency: 1 });
    const d30 = difficulty(30);
    expect(d30.meta).toBeCloseTo(0.5, 2);
    expect(d30.regency).toBeCloseTo(0.5, 2);
    expect(difficulty(40).meta).toBeCloseTo(0.4, 5);
    expect(difficulty(80)).toEqual({ meta: 0, regency: 0 });
    expect(difficulty(120)).toEqual({ meta: 0, regency: 0 });
  });

  it('meta drops first, regency follows', () => {
    expect(difficulty(12).meta).toBeLessThan(0.8);
    expect(difficulty(12).regency).toBeGreaterThan(0.95);
  });
});

describe('play mode follows the curve', () => {
  const w = world(), reader = new HintReader(w);
  const shares = (round: number, n = 600) => {
    const s = new Deck(w, reader, w.rows, seeded(round));
    let meta = 0, kab = 0, bare = 0;
    for (let i = 0; i < n; i++) {
      const q = s.draw(round);
      const m = q.clues.some(c => c.kind === 'meta');
      if (m) meta++;
      if (q.shown.regency) kab++;
      // a sign without regency or meta still has a name found in one region only
      if (!m && !q.shown.regency) {
        bare++;
        const names = [q.shown.district, q.shown.village].filter((x): x is string => !!x);
        expect(names.some(x => reader.inOneRegion(x))).toBe(true);
      }
    }
    return { meta: meta / n, kab: kab / n, bare: bare / n };
  };

  it.each([1, 15, 30, 60])('round %i', round => {
    const want = difficulty(round), got = shares(round);
    expect(Math.abs(got.meta - want.meta)).toBeLessThan(0.07);
    expect(Math.abs(got.kab - want.regency)).toBeLessThan(0.07);
  });
});

describe('regencies mode', () => {
  const w = world(), reader = new HintReader(w);
  it('shows the regency (or city) name and nothing else, at any round, and asks for the regency', () => {
    const deck = new Deck(w, reader, w.rows, seeded(7), 'regencies');
    for (const round of [1, 30, 90]) for (let i = 0; i < 300; i++) {
      const q = deck.draw(round), txt = [...q.pre, ...q.main].map(s => s[0]).join(' ');
      expect(q.shown).toEqual({ regency: true, province: null, district: null, village: null });
      expect(txt).toContain(q.place.regency.name);
      expect(txt).not.toMatch(/Jl\.|Kec\.|Desa|Provinsi/);
      expect(q.area).toEqual({ kind: 'kab', code: q.place.code.slice(0, 5) });
    }
  });
});
