import type { Measure } from '../game/area';
import type { Question } from '../game/question';
import { FRESH, scoreRound, type Deck, type RoundResult, type Rules, type Stats } from '../game/session';
import type { Point } from '../lib/geo';

/** What a start asks for: the medal. */
export type StartRequest = Rules;

/** One round. Each phase holds what it needs and nothing else. `seq` numbers the phases a run has
 * entered: a new phase gets the next number, a pin moved within aiming keeps it. The UI runs a
 * phase's effects (the clock, loading the answer area, the reveal) for as long as that number is on
 * screen and drops them when it changes.
 *  - loading: the round's photo is still coming
 *  - aiming: the player can drop and move a pin; in play mode the clock runs
 *  - answering: the guess is in; the answer area is being measured
 *  - reveal: the result is known and being shown (map, distance, damage flying to the bar)
 *  - done: the reveal has landed */
export type Round = { seq: number } & (
  | { phase: 'loading' }
  | { phase: 'aiming'; q: Question; pin: Point | null }
  | { phase: 'answering'; q: Question; pin: Point | null }
  | { phase: 'reveal'; q: Question; pin: Point | null; result: RoundResult }
  | { phase: 'done'; q: Question; pin: Point | null; result: RoundResult });

/** The whole app. Licenses is an overlay on the title; the lessons are a scene of their own (what they
 * have open is theirs: nothing in them changes the app); GAME OVER is a state of its own: the run's
 * breakdown, with one round opened over it (`inspect`, its number) or none. A run's stats live
 * here, and only here. */
export type App =
  | { at: 'loading' }
  | { at: 'failed' }
  | { at: 'title'; licenses: boolean }
  | { at: 'lessons' }
  | { at: 'starting'; req: StartRequest; deck: Deck }
  | { at: 'run'; req: StartRequest; deck: Deck; stats: Stats; round: Round }
  | { at: 'over'; req: StartRequest; deck: Deck; stats: Stats; round: Round; inspect: number | null };

export type Event =
  | { type: 'loaded' } | { type: 'failed' }
  | { type: 'licenses'; open: boolean }
  | { type: 'lessons' }
  | { type: 'start'; req: StartRequest; deck: Deck }
  | { type: 'ready' }                       // the first round's photo is in: the run begins
  | { type: 'round'; q: Question }          // a round's photo is in
  | { type: 'pin'; at: Point }
  | { type: 'guess' } | { type: 'timeout' }
  | { type: 'measured'; area: Measure | null }   // where the pin lies against the answer area
  | { type: 'landed' }
  | { type: 'next' }
  | { type: 'inspect'; n: number | null }   // open a round of the breakdown, or close it
  | { type: 'home' };

type Body = Round extends infer R ? R extends Round ? Omit<R, 'seq'> : never : never;

/** The next state, or the same object when the event means nothing here. Pure: scoring included. */
export function step(s: App, e: Event): App {
  switch (e.type) {
    case 'loaded': return s.at === 'loading' ? { at: 'title', licenses: false } : s;
    case 'failed': return s.at === 'loading' ? { at: 'failed' } : s;
    case 'licenses': return s.at === 'title' && s.licenses !== e.open ? { ...s, licenses: e.open } : s;
    case 'start': return s.at === 'title' || s.at === 'over' ? { at: 'starting', req: e.req, deck: e.deck } : s;
    case 'ready': return s.at === 'starting' ? { at: 'run', req: s.req, deck: s.deck, stats: FRESH, round: { seq: 1, phase: 'loading' } } : s;
    case 'lessons': return s.at === 'title' ? { at: 'lessons' } : s;
    case 'home': return s.at === 'run' || s.at === 'over' || s.at === 'lessons' ? { at: 'title', licenses: false } : s;
    case 'inspect': return s.at === 'over' && s.inspect !== e.n && (e.n === null || (e.n >= 1 && e.n <= s.stats.log.length)) ? { ...s, inspect: e.n } : s;
  }
  if (s.at !== 'run') return s;
  const r = s.round, enter = (body: Body, stats = s.stats): App => ({ ...s, stats, round: { ...body, seq: r.seq + 1 } as Round });
  switch (e.type) {
    case 'round': return r.phase === 'loading' ? enter({ phase: 'aiming', q: e.q, pin: null }) : s;
    case 'pin': return r.phase === 'aiming' ? { ...s, round: { ...r, pin: e.at } } : s;
    case 'guess': return r.phase === 'aiming' && r.pin ? enter({ phase: 'answering', q: r.q, pin: r.pin }) : s;
    case 'timeout': return r.phase === 'aiming' ? enter({ phase: 'answering', q: r.q, pin: r.pin }) : s;
    case 'measured': {
      if (r.phase !== 'answering') return s;
      const { stats, result } = scoreRound(s.stats, s.req, r.q, r.pin, e.area);
      return enter({ phase: 'reveal', q: r.q, pin: r.pin, result }, stats);
    }
    case 'landed': return r.phase === 'reveal' ? enter({ phase: 'done', q: r.q, pin: r.pin, result: r.result }) : s;
    // NEXT may cut the reveal short; after the last round of a lost run it leads to GAME OVER
    case 'next':
      if (r.phase !== 'reveal' && r.phase !== 'done') return s;
      return r.result.over ? { at: 'over', req: s.req, deck: s.deck, stats: s.stats, round: r, inspect: null } : enter({ phase: 'loading' });
  }
  return s;
}

/** What a key means in a state, if anything. */
export function keyEvent(s: App, key: string): Event | null {
  if (key === 'Escape') return s.at === 'title' && s.licenses ? { type: 'licenses', open: false } : s.at === 'over' && s.inspect ? { type: 'inspect', n: null } : null;
  if (key !== 'Enter' || s.at !== 'run') return null;
  const p = s.round.phase;
  return p === 'aiming' ? { type: 'guess' } : p === 'reveal' || p === 'done' ? { type: 'next' } : null;
}

/** A tiny store: holds the state, applies events, tells listeners about real changes. */
export class Machine {
  private listeners = new Set<(s: App, prev: App) => void>();
  constructor(private current: App = { at: 'loading' }) {}
  get state(): App { return this.current }
  send = (e: Event): void => {
    const prev = this.current, next = step(prev, e);
    if (next === prev) return;
    this.current = next;
    for (const f of this.listeners) f(next, prev);
  };
  subscribe(f: (s: App, prev: App) => void): () => void {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }
}
