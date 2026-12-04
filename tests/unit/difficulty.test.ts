import { describe, expect, it } from 'vitest';
import { difficulty } from '../../src/game/difficulty';
import { HintReader } from '../../src/game/hints';
import { Session } from '../../src/game/session';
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
    const s = new Session(w, reader, w.rows, 'game', seeded(round));
    s.rounds = round - 1;
    let meta = 0, kab = 0, bare = 0;
    for (let i = 0; i < n; i++) {
      const q = s.nextQuestion();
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

  it('study mode is unchanged by the round', () => {
    const s = new Session(w, reader, w.rows, 'learn', seeded(1));
    s.rounds = 60;
    let kab = 0;
    for (let i = 0; i < 600; i++) if (s.nextQuestion().shown.regency) kab++;
    expect(kab / 600).toBeGreaterThan(0.85);
  });
});
