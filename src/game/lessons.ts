import type { BBox, Chapter, IslandId, Lessons, LessonWord, NamePoint, RegionId } from '../data/types';
import { type Rng } from '../lib/random';

/** Chapters grouped for the list, by island. The Malay chapter sits between Sumatra and Kalimantan. */
export const GROUPS: Record<string, string> = {
  sumatra: 'Sumatra', malay: 'Sumatra · Kalimantan', kalimantan: 'Kalimantan', java: 'Java',
  bali: 'Bali · Nusa Tenggara', nusa: 'Bali · Nusa Tenggara', sulawesi: 'Sulawesi · Maluku', maluku: 'Sulawesi · Maluku',
};

/** The regions a word points to: its own group, or for island-wide words where 10%+ of its names are. */
export function area(w: LessonWord): RegionId[] {
  return w.islands ? Object.keys(w.dist).filter(r => w.dist[r] >= 10) : w.regions;
}

/** The regions a chapter covers. */
export function cover(c: Chapter): Set<RegionId> {
  return new Set(c.lessons.flat().flatMap(area));
}

/** How likely each region is, given words: their spreads pooled by how many names each has (%). */
export function odds(words: readonly LessonWord[]): Record<RegionId, number> {
  const total = words.reduce((a, w) => a + w.names, 0), out: Record<RegionId, number> = {};
  for (const w of words) for (const [r, x] of Object.entries(w.dist)) out[r] = (out[r] ?? 0) + x * w.names / total;
  return out;
}

/** The odds shading's strength for a %: the same scale everywhere on the map. */
export const oddsAlpha = (pct: number): number => Math.min(1, Math.sqrt(pct / 50));

/** A name split around the word in it: [before, the word, after]. Village words are on the label. */
export function parts(w: LessonWord, name: string): [string, string, string] {
  for (const x of w.rx) {
    const m = new RegExp(x).exec(name.toUpperCase());
    if (!m) continue;
    let a = m.index, t = m[0];
    if (/^[\s-]/.test(t)) { a++; t = t.slice(1) }
    return [name.slice(0, a), name.slice(a, a + t.length), name.slice(a + t.length)];
  }
  return [name, '', ''];
}

/** Union of boxes. */
export function union(bs: readonly BBox[]): BBox {
  return [Math.min(...bs.map(b => b[0])), Math.min(...bs.map(b => b[1])), Math.max(...bs.map(b => b[2])), Math.max(...bs.map(b => b[3]))];
}

/** A box grown to at least w x h around its centre. */
export function atLeast(b: BBox, w: number, h: number): BBox {
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, W = Math.max(w, b[2] - b[0]), H = Math.max(h, b[3] - b[1]);
  return [cx - W / 2, cy - H / 2, cx + W / 2, cy + H / 2];
}

/** Where to look while learning a word: where most of its names are (the middle 85% each way) within its
 * own area, so that far-off migrant villages stay dots and do not widen the view. */
export function spread(w: LessonWord, boxes: Record<RegionId, BBox>): BBox {
  const home = union(area(w).map(r => boxes[r]).filter(Boolean));
  const ps = w.pts.filter(p => p[0] >= home[0] && p[0] <= home[2] && p[1] >= home[1] && p[1] <= home[3]);
  if (ps.length < 3) return atLeast(home, 150, 75);
  const q = (a: number[], f: number) => a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))];
  const xs = ps.map(p => p[0]).sort((a, b) => a - b), ys = ps.map(p => p[1]).sort((a, b) => a - b);
  return atLeast([q(xs, .075), q(ys, .075), q(xs, .925), q(ys, .925)], 150, 75);
}

/** 1 to 5 stars for a score among others: on a log scale from the lowest (1) to the highest (5), as
 * the scores run from a few words in one small region to the Malay words of two islands. */
export function stars(score: number, all: readonly number[]): number {
  const lo = Math.log(Math.min(...all)), hi = Math.log(Math.max(...all));
  return hi > lo ? 1 + Math.round(4 * (Math.log(score) - lo) / (hi - lo)) : 3;
}

/** Each island group's score: its chapters' summed. */
export function groupScores(chapters: readonly Chapter[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of chapters) out.set(GROUPS[c.island], (out.get(GROUPS[c.island]) ?? 0) + c.score);
  return out;
}

/** Pips for a lesson's best: a third right, two thirds right, all right. */
export function pips(right: number, total: number): number {
  if (!total) return 0;
  return right >= total ? 3 : right * 3 >= total * 2 ? 2 : right * 3 >= total ? 1 : 0;
}

/** One question: the region of the answer lights up; four signs, one of them from there. */
export interface Ask {
  word: LessonWord;
  answer: NamePoint;
  options: NamePoint[];
}

/** A lesson ready to run: its words, three names to learn each by, the questions, and the view the
 * questions are asked in. The final of a chapter (index = its number of lessons) has all its words. */
export interface Lesson {
  chapter: number;
  index: number;
  final: boolean;
  words: LessonWord[];
  examples: NamePoint[][];
  asks: Ask[];
  frame: BBox;
}

const shuffle = <T>(rng: Rng, a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a;
};

/** Builds a lesson. Each word gets two questions (one in a final). The answer is a real name from the
 * lesson's area with the word, one it was not learned by when there is one. The three wrong options are real
 * names with none of the lesson's words from outside its area: one from its own island when there is
 * one, two from anywhere; each from a different region, and no more than 5 letters longer or shorter
 * than the answer, so length gives nothing away. For a village word the options carry their labels. */
export function makeLesson(data: Lessons, chapter: number, index: number, rng: Rng): Lesson {
  const c = data.chapters[chapter], final = index === c.lessons.length;
  const words = final ? c.lessons.flat() : c.lessons[index];
  const home = new Set(words.flatMap(area)), islands = new Set<IslandId>([...home].map(r => data.regionIsland[r]));
  // three different names to learn each word by, from its area first
  const distinct = (ps: NamePoint[]) => ps.filter((p, i) => ps.findIndex(q => q[2] === p[2]) === i);
  const examples = words.map(w => distinct([...w.pts].sort((a, b) => +home.has(b[3]) - +home.has(a[3]))).slice(0, 3));
  const rxs = words.flatMap(w => w.rx.map(x => new RegExp(x)));
  const clean = (n: string) => !rxs.some(x => x.test(n.toUpperCase()));
  const pool: NamePoint[] = [], seen = new Set<string>();
  for (const cc of data.chapters) for (const w of cc.lessons.flat()) for (const p of w.pts)
    if (!home.has(p[3]) && !seen.has(p[2]) && clean(p[2])) { seen.add(p[2]); pool.push(p) }
  const asks: Ask[] = [];
  // answers: names not learned by first (some words are whole names, Kepatihan, and then a learned
  // name can come back), and never the same name twice in a lesson
  const learned = new Set(examples.flat().map(p => p[2])), asked = new Set<string>();
  words.forEach(w => {
    const own = distinct(shuffle(rng, w.pts.filter(p => home.has(p[3]) && !asked.has(p[2])))).sort((a, b) => +learned.has(a[2]) - +learned.has(b[2]));
    for (let t = 0; t < (final ? 1 : 2) && t < own.length; t++) {
      const answer = own[t], len = answer[2].length;
      const fits = (p: NamePoint) => Math.abs(p[2].length - len) <= 5 && (!w.unit || (p[5] !== 'Kec.' && p[5] !== w.text));
      const mixed = shuffle(rng, [...pool]), by = new Map<RegionId, NamePoint>();
      const near = mixed.find(p => fits(p) && islands.has(data.regionIsland[p[3]]));
      if (near) by.set(near[3], near);
      for (const p of mixed) { if (by.size >= 3) break; if (fits(p) && !by.has(p[3])) by.set(p[3], p) }
      if (by.size === 3) { asked.add(answer[2]); asks.push({ word: w, answer, options: shuffle(rng, [answer, ...by.values()]) }) }
    }
  });
  shuffle(rng, asks);
  // the questions' view: the chapters of the same island (the Malay chapter widens it only for itself)
  const frame = union(data.chapters.filter(x => GROUPS[x.island] === GROUPS[c.island] && (x.island !== 'malay' || x === c)).map(x => x.box));
  return { chapter, index, final, words, examples, asks, frame };
}
