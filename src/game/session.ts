import type { LocationRow } from '../data/types';
import type { World } from '../data/world';
import { km, unproject, type Point } from '../lib/geo';
import { pick, type Rng } from '../lib/random';
import type { HintReader } from './hints';
import { makeQuestion, type Question } from './question';
import { HP_MAX, HP_TIMEOUT, hpDelta, points } from './scoring';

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

/** One run from START to GAME OVER (or HOME). No DOM in here. */
export class Session {
  hp = HP_MAX;
  rounds = 0;
  score = 0;
  readonly distances: number[] = [];

  constructor(
    private world: World, private reader: HintReader, private pool: LocationRow[],
    readonly mode: Mode, private rng: Rng = Math.random,
  ) {
    if (!pool.length) throw new Error('empty pool');
  }

  get learn(): boolean { return this.mode === 'learn' }
  get average(): number { return this.rounds ? this.score / this.rounds : 0 }

  nextQuestion(): Question {
    return makeQuestion(this.world, this.reader, pick(this.rng, this.pool), this.rng);
  }

  /** Scores a guess. pin is in map units, or null when time ran out. */
  answer(q: Question, pin: Point | null): RoundResult {
    const d = pin ? km(unproject(...pin), [q.place.lng, q.place.lat]) : null;
    const delta = d == null ? HP_TIMEOUT : hpDelta(d), pts = d == null ? 0 : points(d);
    const hpBefore = this.hp;
    this.rounds++;
    if (d != null) this.distances.push(d);
    if (this.learn) this.score += pts;
    else this.hp = Math.min(HP_MAX, this.hp + delta);
    return { km: d, delta, points: pts, hpBefore, hpAfter: this.hp, over: !this.learn && this.hp <= 0 };
  }
}
