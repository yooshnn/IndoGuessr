import type { LocationRow } from '../data/types';
import type { World } from '../data/world';
import { km, project, unproject, type Point } from '../lib/geo';
import { chance, pick, type Rng } from '../lib/random';
import type { Leg, Measure } from './area';
import { difficulty } from './difficulty';
import type { HintReader } from './hints';
import { makeQuestion, type Question, type Want } from './question';
import { HP_MAX, HP_TIMEOUT, hpDelta, points, type Medal } from './scoring';

export type Mode = 'game' | 'learn';

/** How a run is played: study, or play at a medal. */
export interface Rules { mode: Mode; medal: Medal }

/** What a run has gathered. A value: scoring a round returns new stats, the old ones stay as they were. */
export interface Stats {
  readonly hp: number;
  readonly rounds: number;
  /** study points, summed */
  readonly score: number;
  /** km to the answer area per answered round (no pin, no entry) */
  readonly distances: readonly number[];
  /** play mode: every round as it was played, for the breakdown at GAME OVER */
  readonly log: readonly RoundRecord[];
}

/** A played round: the sign, the pin (null on a timeout) and how it scored. */
export interface RoundRecord { readonly q: Question; readonly pin: Point | null; readonly result: RoundResult }

export const FRESH: Stats = { hp: HP_MAX, rounds: 0, score: 0, distances: [], log: [] };
export const average = (s: Stats): number => s.rounds ? s.score / s.rounds : 0;

export interface RoundResult {
  /** km from the pin to the answer area's edge (0 inside); null when time ran out without a pin */
  km: number | null;
  /** the pin is inside the answer area */
  inside: boolean;
  /** the line from the pin to the spot, cut at the area's edge; empty without a pin */
  legs: Leg[];
  /** HP change (play) */
  delta: number;
  /** points (study) */
  points: number;
  hpBefore: number;
  hpAfter: number;
  /** play mode and HP ran out */
  over: boolean;
}

/** Scores a guess. Pure. pin is in map units, or null when time ran out; `area` is where the pin
 * lies against the answer area (null when its outlines are missing: then the spot itself counts). */
export function scoreRound(stats: Stats, rules: Rules, q: Question, pin: Point | null, area: Measure | null): { stats: Stats; result: RoundResult } {
  const learn = rules.mode === 'learn';
  const m: Measure | null = !pin ? null
    : area ?? { inside: false, km: km(unproject(...pin), [q.place.lng, q.place.lat]), legs: [{ from: pin, to: project(q.place.lng, q.place.lat), inside: false }] };
  const inside = !!m?.inside;
  const delta = m ? hpDelta(m.km, inside, rules.medal) : HP_TIMEOUT, pts = m ? points(m.km, inside) : 0;
  const hp = learn ? stats.hp : Math.min(HP_MAX, stats.hp + delta);
  const result: RoundResult = { km: m?.km ?? null, inside, legs: m?.legs ?? [], delta, points: pts, hpBefore: stats.hp, hpAfter: hp, over: !learn && hp <= 0 };
  const next: Stats = {
    hp, rounds: stats.rounds + 1, score: stats.score + (learn ? pts : 0),
    distances: m ? [...stats.distances, m.km] : stats.distances,
    log: learn ? stats.log : [...stats.log, { q, pin, result }],
  };
  return { stats: next, result };
}

const TRIES = 40;
const hasMeta = (q: Question): boolean => q.clues.some(c => c.kind === 'meta');

/** Draws a run's signs from its pool. The only state it keeps is its random source. No DOM. */
export class Deck {
  constructor(private world: World, private reader: HintReader, private pool: LocationRow[], readonly mode: Mode, private rng: Rng = Math.random) {
    if (!pool.length) throw new Error('empty pool');
  }

  /** The sign for a round (counted from 1). Study mode follows the survey shares. Play mode follows
   * the difficulty curve: it decides whether this sign has a meta and the regency name, then draws
   * places until one fits. A pool that cannot give such a sign (one region with no metas) gets the
   * closest one. */
  draw(round: number): Question {
    const ask = () => makeQuestion(this.world, this.reader, pick(this.rng, this.pool), this.rng, want);
    let want: Want = {};
    if (this.mode === 'learn') return ask();
    const d = difficulty(round);
    want = { meta: chance(this.rng, d.meta), regency: chance(this.rng, d.regency) };
    let best: Question | null = null, bestFit = -1;
    for (let i = 0; i < TRIES && bestFit < 3; i++) {
      const q = ask();
      const fit = (hasMeta(q) === want.meta ? 2 : 0) + (q.shown.regency === want.regency ? 1 : 0);
      if (fit > bestFit) [best, bestFit] = [q, fit];
    }
    return best!;
  }
}
