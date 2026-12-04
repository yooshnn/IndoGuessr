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
  const paths = (q: (typeof qs)[number]) => {
    const b = book(q.area.code.slice(0, 2)), d = b[q.area.kind][q.area.code];
    return q.area.kind === 'kab' ? [d, b.kec[q.place.code]] : [d];
  };

  it('is the district when the sign names a district or village, else the regency', () => {
    for (const q of qs) expect(q.area.kind).toBe(q.shown.district || q.shown.village ? 'kec' : 'kab');
  });

  it('has outlines for every area', () => {
    for (const q of qs) expect(paths(q).every(Boolean)).toBe(true);
  });

  it('holds the spot itself (regency plus the own district, as the game does)', () => {
    for (const q of qs) expect(measure(project(q.place.lng, q.place.lat), project(q.place.lng, q.place.lat), paths(q))!.inside).toBe(true);
  });

  it('every Street View spot lies in its own district and regency', () => {
    for (const row of w.rows) {
      const b = book(row[4].slice(0, 2)), pt = project(row[1], row[0]), kec = b.kec[row[4]], kab = b.kab[row[4].slice(0, 5)];
      expect(measure(pt, pt, [kec])!.inside).toBe(true);
      const kabOnly = measure(pt, pt, [kab])!.inside;
      expect(kabOnly || measure(pt, pt, [kab, kec])!.inside).toBe(true);
    }
  });
});
