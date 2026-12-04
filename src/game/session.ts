import type { LocationRow } from '../data/types';
import type { World } from '../data/world';
import { km, unproject, type Point } from '../lib/geo';
import { chance, pick, type Rng } from '../lib/random';
import { difficulty } from './difficulty';
import type { HintReader } from './hints';
import { makeQuestion, type Question, type Want } from './question';
import { HP_MAX, HP_TIMEOUT, hpDelta, MEDALS, points, type Medal } from './scoring';

export type Mode = 'game' | 'learn';

export interface RoundResult {
  /** km from the pin to the spot; null when time ran out without a pin */
  km: number | null;
  /** HP change (play) */
  delta: number;
  /** points (study) */
  points: number;
  hpBefore: number;
  hpAfter: number;
  /** play mode and HP ran out */
  over: boolean;
}

const TRIES = 40;
const hasMeta = (q: Question): boolean => q.clues.some(c => c.kind === 'meta');

/** One run from START to GAME OVER (or HOME). No DOM in here. */
export class Session {
  hp = HP_MAX;
  rounds = 0;
  score = 0;
  readonly distances: number[] = [];

  constructor(
    private world: World, private reader: HintReader, private pool: LocationRow[],
    readonly mode: Mode, private rng: Rng = Math.random, readonly medal: Medal = 'gold',
  ) {
    if (!pool.length) throw new Error('empty pool');
  }

  get learn(): boolean { return this.mode === 'learn' }
  get average(): number { return this.rounds ? this.score / this.rounds : 0 }

  /** Study mode follows the survey shares. Play mode follows the difficulty curve: it decides
   * whether this sign has a meta and the regency name, then draws places until one fits. A pool
   * that cannot give such a sign (one region with no metas) gets the closest one. */
  nextQuestion(): Question {
    const ask = () => makeQuestion(this.world, this.reader, pick(this.rng, this.pool), this.rng, want);
    let want: Want = {};
    if (this.learn) return ask();
    const d = difficulty(this.rounds + 1);
    want = { meta: chance(this.rng, d.meta), regency: chance(this.rng, d.regency) };
    let best: Question | null = null, bestFit = -1;
    for (let i = 0; i < TRIES && bestFit < 3; i++) {
      const q = ask();
      const fit = (hasMeta(q) === want.meta ? 2 : 0) + (q.shown.regency === want.regency ? 1 : 0);
      if (fit > bestFit) [best, bestFit] = [q, fit];
    }
    return best!;
  }

  /** Scores a guess. pin is in map units, or null when time ran out. */
  answer(q: Question, pin: Point | null): RoundResult {
    const d = pin ? km(unproject(...pin), [q.place.lng, q.place.lat]) : null;
    const delta = d == null ? HP_TIMEOUT : hpDelta(d, MEDALS[this.medal].zeroKm), pts = d == null ? 0 : points(d);
    const hpBefore = this.hp;
    this.rounds++;
    if (d != null) this.distances.push(d);
    if (this.learn) this.score += pts;
    else this.hp = Math.min(HP_MAX, this.hp + delta);
    return { km: d, delta, points: pts, hpBefore, hpAfter: this.hp, over: !this.learn && this.hp <= 0 };
  }
}
