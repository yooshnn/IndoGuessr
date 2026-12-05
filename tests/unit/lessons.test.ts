import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Lessons } from '../../src/data/types';
import { area, groupScores, makeLesson, parts, pips, stars } from '../../src/game/lessons';
import { seeded } from '../../src/lib/random';

const data: Lessons = JSON.parse(readFileSync(new URL('../../public/data/lessons.json', import.meta.url), 'utf8'));
const all = data.chapters.flatMap((c, ci) => [...c.lessons.keys(), c.lessons.length].map(k => makeLesson(data, ci, k, seeded(ci * 100 + k))));

describe('lessons', () => {
  it('stars: 1 for the least worth, 5 for the most, more for more', () => {
    const scores = data.chapters.map(c => c.score), s = scores.map(x => stars(x, scores));
    expect(Math.min(...s)).toBe(1);
    expect(Math.max(...s)).toBe(5);
    const by = [...data.chapters.keys()].sort((a, b) => scores[a] - scores[b]).map(i => s[i]);
    expect(by).toEqual([...by].sort((a, b) => a - b));
    const groups = [...groupScores(data.chapters).values()];
    expect(groups.map(x => stars(x, groups))).toContain(5);
  });

  it('pips: a third, two thirds, all', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => pips(n, 8))).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 3]);
    expect(pips(0, 0)).toBe(0);
  });

  it('every lesson has questions, each with four different names and one answer', () => {
    for (const l of all) {
      expect(l.asks.length, `${data.chapters[l.chapter].name} ${l.index}`).toBeGreaterThanOrEqual(l.final ? 3 : 4);
      for (const a of l.asks) {
        expect(a.options).toHaveLength(4);
        expect(new Set(a.options.map(p => p[2])).size).toBe(4);
        expect(a.options.filter(p => p === a.answer)).toHaveLength(1);
      }
    }
  });

  it('the answer is from the lesson area with the word; the others are from elsewhere without any lesson word', () => {
    for (const l of all) {
      const home = new Set(l.words.flatMap(area));
      for (const a of l.asks) {
        expect(home.has(a.answer[3])).toBe(true);
        if (a.word.unit) expect(a.answer[5]).toBe(a.word.text);
        else expect(parts(a.word, a.answer[2])[1]).not.toBe('');
        for (const p of a.options.filter(p => p !== a.answer)) {
          expect(home.has(p[3])).toBe(false);
          for (const w of l.words) if (!w.unit) expect(parts(w, p[2])[1], `${p[2]} has ${w.text}`).toBe('');
        }
        expect(new Set(a.options.map(p => p[3])).size).toBe(4);
      }
    }
  });

  it('learns by three different names, and asks no name twice', () => {
    for (const l of all) {
      for (const ex of l.examples) expect(new Set(ex.map(p => p[2])).size).toBe(ex.length);
      expect(new Set(l.asks.map(a => a.answer[2])).size).toBe(l.asks.length);
    }
  });

  it('asks names not learned by, where the word has enough of them', () => {
    let asked = 0, learned = 0;
    for (const l of all) {
      const seen = new Set(l.examples.flat().map(p => p[2]));
      for (const a of l.asks) { asked++; if (seen.has(a.answer[2])) learned++ }
    }
    expect(learned / asked).toBeLessThan(.08);   // about 5%: words that are whole names (Kepatihan)
  });
});
