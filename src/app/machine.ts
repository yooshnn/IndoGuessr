import type { Question } from '../game/question';
import type { Medal } from '../game/scoring';
import type { Mode, RoundResult, Session } from '../game/session';
import type { Point } from '../lib/geo';

/** What a start asks for: study, or play at a medal. */
export interface StartRequest { mode: Mode; medal: Medal }

/** One round. Each phase holds what it needs and nothing else; the UI runs the phase's effects
 * (timer, loading outlines, the reveal) for as long as the phase lasts and drops them when it ends.
 *  - loading: the next round's photo is still coming
 *  - aiming: the player can drop and move a pin; in play mode the clock runs
 *  - answering: the guess is in; the answer area's outlines are being loaded and measured
 *  - reveal: the result is known and being shown (map, distance, damage flying to the bar)
 *  - done: the reveal has landed */
export type Round =
  | { phase: 'loading' }
  | { phase: 'aiming'; q: Question; pin: Point | null }
  | { phase: 'answering'; q: Question; pin: Point | null }
  | { phase: 'reveal'; q: Question; pin: Point | null; result: RoundResult }
  | { phase: 'done'; q: Question; pin: Point | null; result: RoundResult };

/** The whole app. Licenses is an overlay on the title; GAME OVER is a state of its own that keeps
 * the last round on screen under its dialog. */
export type App =
  | { at: 'loading' }
  | { at: 'failed' }
  | { at: 'title'; licenses: boolean }
  | { at: 'starting'; req: StartRequest; session: Session }
  | { at: 'run'; req: StartRequest; session: Session; round: Round }
  | { at: 'over'; req: StartRequest; session: Session; round: Round };

export type Event =
  | { type: 'loaded' } | { type: 'failed' }
  | { type: 'licenses'; open: boolean }
  | { type: 'start'; req: StartRequest; session: Session }
  | { type: 'ready' }                       // the first round's photo is in: the run begins
  | { type: 'round'; q: Question }          // a round's photo is in
  | { type: 'pin'; at: Point }
  | { type: 'guess' } | { type: 'timeout' }
  | { type: 'measured'; result: RoundResult }
  | { type: 'landed' }
  | { type: 'next' }
  | { type: 'home' };

/** The next state, or the same object when the event means nothing here. Pure. */
export function step(s: App, e: Event): App {
  switch (e.type) {
    case 'loaded': return s.at === 'loading' ? { at: 'title', licenses: false } : s;
    case 'failed': return s.at === 'loading' ? { at: 'failed' } : s;
    case 'licenses': return s.at === 'title' && s.licenses !== e.open ? { ...s, licenses: e.open } : s;
    case 'start': return s.at === 'title' || s.at === 'over' ? { at: 'starting', req: e.req, session: e.session } : s;
    case 'ready': return s.at === 'starting' ? { at: 'run', req: s.req, session: s.session, round: { phase: 'loading' } } : s;
    case 'home': return s.at === 'run' || s.at === 'over' ? { at: 'title', licenses: false } : s;
  }
  if (s.at !== 'run') return s;
  const r = s.round, to = (round: Round): App => ({ ...s, round });
  switch (e.type) {
    case 'round': return r.phase === 'loading' ? to({ phase: 'aiming', q: e.q, pin: null }) : s;
    case 'pin': return r.phase === 'aiming' ? to({ ...r, pin: e.at }) : s;
    case 'guess': return r.phase === 'aiming' && r.pin ? to({ phase: 'answering', q: r.q, pin: r.pin }) : s;
    case 'timeout': return r.phase === 'aiming' ? to({ phase: 'answering', q: r.q, pin: r.pin }) : s;
    case 'measured': return r.phase === 'answering' ? to({ phase: 'reveal', q: r.q, pin: r.pin, result: e.result }) : s;
    case 'landed': return r.phase === 'reveal' ? to({ ...r, phase: 'done' }) : s;
    // NEXT may cut the reveal short; after the last round of a lost run it leads to GAME OVER
    case 'next':
      if (r.phase !== 'reveal' && r.phase !== 'done') return s;
      return r.result.over ? { at: 'over', req: s.req, session: s.session, round: r } : to({ phase: 'loading' });
  }
  return s;
}

/** What a key means in a state, if anything. */
export function keyEvent(s: App, key: string): Event | null {
  if (key === 'Escape') return s.at === 'title' && s.licenses ? { type: 'licenses', open: false } : null;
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
