import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { measure } from '../../src/game/area';
import { HintReader } from '../../src/game/hints';
import { makeQuestion } from '../../src/game/question';
import type { Outlines } from '../../src/data/types';
import { project } from '../../src/lib/geo';
import { seeded } from '../../src/lib/random';
import { world } from './world';

const books = new Map<string, Outlines>();
const book = (prov: string): Outlines => {
  if (!books.has(prov)) books.set(prov, JSON.parse(readFileSync(new URL(`../../public/data/bnd/${prov}.json`, import.meta.url), 'utf8')));
  return books.get(prov)!;
};

describe('answer areas on real signs', () => {
  const w = world(), reader = new HintReader(w), rng = seeded(3);
  const qs = Array.from({ length: 1500 }, () => makeQuestion(w, reader, w.rows[Math.floor(rng() * w.rows.length)], rng));
  const paths = (q: (typeof qs)[number]) => q.area.codes.map(c => book(c.slice(0, 2))[q.area.kind][c]).filter(Boolean);

  it('is the district when the sign names a district or village, else the regency', () => {
    for (const q of qs) expect(q.area.kind).toBe(q.shown.district || q.shown.village ? 'kec' : 'kab');
  });

  it('has outlines for every area', () => {
    for (const q of qs) expect(paths(q).length).toBe(q.area.codes.length);
  });

  it('holds the spot itself', () => {
    for (const q of qs) expect(measure(project(q.place.lng, q.place.lat), paths(q))!.inside).toBe(true);
  });
});
