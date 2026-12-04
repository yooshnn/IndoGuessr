import { describe, expect, it } from 'vitest';
import { HintReader } from '../../src/game/hints';
import { makeQuestion } from '../../src/game/question';
import { seeded } from '../../src/lib/random';
import { world } from './world';

describe('questions over every location', () => {
  const w = world(), reader = new HintReader(w), rng = seeded(1);
  const all = [0, 1].flatMap(() => w.rows.map(row => makeQuestion(w, reader, row, rng)));

  it('lists a pattern exactly when its words are on the sign', () => {
    const reader2 = new HintReader(w);
    for (const q of all.slice(0, 3000)) {
      const s = q.shown, names = [s.regency ? q.place.regency.name : null, s.district, s.village, ...s.near].filter((n): n is string => !!n);
      const expected = new Set(names.flatMap(n => reader2.patternsIn(n).map(p => `${p.regions}${p.pct}`)));
      const listed = new Set(q.clues.filter(c => c.words).map(c => `${c.regions}${c.pct}`));
      expect(listed).toEqual(expected);
    }
  });

  it('never puts a village whose pattern points elsewhere on a sign', () => {
    const bad = all.filter(q => q.shown.village && reader.pointsAway(q.shown.village, q.place.region));
    expect(bad.length).toBe(0);
  });

  it('only puts the location\'s real names on the sign', () => {
    const wrong = all.filter(q => {
      const { district, regency } = q.place, s = q.shown;
      const text = [...q.pre, ...q.main].map(x => x[0]).join(' ');
      return (s.regency && !text.includes(regency.name))
        || (s.district && s.district !== district.name)
        || (s.village && !district.villages.includes(s.village))
        || s.near.some(n => !district.near.some(c => w.districtName(c) === n));
    });
    expect(wrong.length).toBe(0);
  });

  it('shows the regency most of the time and hints on about a third of signs', () => {
    const share = (f: (q: (typeof all)[0]) => boolean) => all.filter(f).length / all.length;
    expect(share(q => q.shown.regency)).toBeGreaterThan(.9);
    expect(share(q => q.clues.some(c => c.pct != null))).toBeGreaterThan(.25);
  });

  it('lists facts, then metas most reliable first, then word meanings', () => {
    const rank = { fact: 0, meta: 1, gloss: 2 };
    for (const q of all) {
      const order = q.clues.map(c => rank[c.kind]);
      expect(order).toEqual([...order].sort((a, b) => a - b));
      const pcts = q.clues.filter(c => c.kind === 'meta').map(c => c.pct!);
      expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
    }
  });

  it('marks every meta where it is on the sign', () => {
    for (const q of all) {
      const text = [...q.pre, ...q.main].map(x => x[0]).join(' ');
      for (const c of q.clues.filter(c => c.kind === 'meta')) {
        expect(c.marks!.length).toBeGreaterThan(0);
        for (const m of c.marks!) {
          expect(text).toContain(m.in);
          expect(m.end).toBeGreaterThan(m.start);
        }
      }
    }
  });
});

describe('hint reader', () => {
  const w = world(), reader = new HintReader(w);
  it('reads Way as Lampung and Ci- as West Java', () => {
    expect(reader.patternFor('Way Kanan', 'lampung')?.id).toBe('way');
    expect(reader.pointsAway('Way Kanan', 'jatim')).toBe(true);
    expect(reader.patternFor('Cibadak', 'jabar')?.id).toBe('ci');
  });
  it('glosses regency names', () => {
    expect(reader.glossOf('Lampung Selatan')).toEqual([['Lampung', '람풍(도)'], ['Selatan', '남']]);
    expect(reader.glossOf('Banyuwangi')).toEqual([['Banyu', '물(자와어)']]);
    expect(reader.glossOf('Batu Bara')).toEqual([]); // plain vocabulary says nothing about where
  });
});
