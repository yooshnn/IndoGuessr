import type { LocationRow } from '../data/types';
import type { World } from '../data/world';
import { km, project, unproject, type Point } from '../lib/geo';
import { chance, pick, type Rng } from '../lib/random';
import type { Leg, Measure } from './area';
import { difficulty } from './difficulty';
import type { HintReader } from './hints';
import { makeQuestion, type Question, type Want } from './question';
import { regencyClues } from './regency-hints';
import { HP_MAX, HP_TIMEOUT, hpDelta, type Medal } from './scoring';

/** What a run's signs show: the whole sign, or only the regency (or city) name. */
export type Mode = 'signs' | 'regencies';
export const MODES: Record<Mode, { name: string; what: string }> = {
  signs: { name: 'Signs', what: 'Full sign' },
  regencies: { name: 'Regencies', what: 'Kab. only' },
};

/** How a run is played: the mode and the medal. (Study is the lessons, not a run.) `scale`: the map's
 * size against all of Indonesia (scoring.ts mapScale), set when the run starts; 1 when unset. */
export interface Rules { mode: Mode; medal: Medal; scale?: number }

/** What a run has gathered. A value: scoring a round returns new stats, the old ones stay as they were. */
export interface Stats {
  readonly hp: number;
  readonly rounds: number;
  /** km to the answer area per answered round (no pin, no entry) */
  readonly distances: readonly number[];
  /** every round as it was played, for the breakdown at GAME OVER */
  readonly log: readonly RoundRecord[];
}

/** A played round: the sign, the pin (null on a timeout) and how it scored. */
export interface RoundRecord { readonly q: Question; readonly pin: Point | null; readonly result: RoundResult }

export const FRESH: Stats = { hp: HP_MAX, rounds: 0, distances: [], log: [] };

export interface RoundResult {
  /** km from the pin to the answer area's edge (0 inside); null when time ran out without a pin */
  km: number | null;
  /** the pin is inside the answer area */
  inside: boolean;
  /** the line from the pin to the spot, cut at the area's edge; empty without a pin */
  legs: Leg[];
  /** HP change */
  delta: number;
  hpBefore: number;
  hpAfter: number;
  /** HP ran out */
  over: boolean;
}

/** Scores a guess. Pure. pin is in map units, or null when time ran out; `area` is where the pin
 * lies against the answer area (null when its outlines are missing: then the spot itself counts). */
export function scoreRound(stats: Stats, rules: Rules, q: Question, pin: Point | null, area: Measure | null): { stats: Stats; result: RoundResult } {
  const m: Measure | null = !pin ? null
    : area ?? { inside: false, km: km(unproject(...pin), [q.place.lng, q.place.lat]), legs: [{ from: pin, to: project(q.place.lng, q.place.lat), inside: false }] };
  const inside = !!m?.inside;
  const delta = m ? hpDelta(m.km, inside, rules.medal, rules.scale ?? 1) : HP_TIMEOUT;
  const hp = Math.min(HP_MAX, stats.hp + delta);
  const result: RoundResult = { km: m?.km ?? null, inside, legs: m?.legs ?? [], delta, hpBefore: stats.hp, hpAfter: hp, over: hp <= 0 };
  const next: Stats = {
    hp, rounds: stats.rounds + 1,
    distances: m ? [...stats.distances, m.km] : stats.distances,
    log: [...stats.log, { q, pin, result }],
  };
  return { stats: next, result };
}

const TRIES = 40;
const hasMeta = (q: Question): boolean => q.clues.some(c => c.kind === 'meta');

/** Draws a run's signs from its pool. The only state it keeps is its random source. No DOM. */
export class Deck {
  constructor(private world: World, private reader: HintReader, private pool: LocationRow[], private rng: Rng = Math.random, readonly mode: Mode = 'signs') {
    if (!pool.length) throw new Error('empty pool');
  }

  /** The sign for a round (counted from 1). Regencies mode: a place drawn as the game's locations
   * fall (busy regencies come up more), its sign naming the regency or city alone. Signs mode follows
   * the difficulty curve: it decides whether this sign has a meta and the regency name, then draws
   * places until one fits. A pool that cannot give such a sign (one region with no metas) gets the
   * closest one. */
  draw(round: number): Question {
    if (this.mode === 'regencies') {
      // anywhere in the pool; the result card's lines are the regency mode's own (regency-hints.ts)
      const q = makeQuestion(this.world, this.reader, pick(this.rng, this.pool), this.rng, { only: true });
      return { ...q, clues: regencyClues(this.world, this.reader, q) };
    }
    const d = difficulty(round);
    const want: Want = { meta: chance(this.rng, d.meta), regency: chance(this.rng, d.regency) };
    const ask = () => makeQuestion(this.world, this.reader, pick(this.rng, this.pool), this.rng, want);
    let best: Question | null = null, bestFit = -1;
    for (let i = 0; i < TRIES && bestFit < 3; i++) {
      const q = ask();
      const fit = (hasMeta(q) === want.meta ? 2 : 0) + (q.shown.regency === want.regency ? 1 : 0);
      if (fit > bestFit) [best, bestFit] = [q, fit];
    }
    return best!;
  }
}
