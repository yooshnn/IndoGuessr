import { describe, expect, it } from 'vitest';
import { keyEvent, Machine, step, type App, type Event, type StartRequest } from '../../src/app/machine';
import type { Measure } from '../../src/game/area';
import type { Question } from '../../src/game/question';
import { HP_MAX, HP_TIMEOUT } from '../../src/game/scoring';
import type { Deck } from '../../src/game/session';

const play: StartRequest = { mode: 'game', medal: 'gold' }, study: StartRequest = { mode: 'learn', medal: 'gold' };
const deck = {} as Deck, q = { id: 1 } as unknown as Question;
const inside: Measure = { inside: true, km: 0, legs: [] };
const out = (km: number): Measure => ({ inside: false, km, legs: [] });
const run = (...events: Event[]) => events.reduce(step, { at: 'loading' } as App);
const aiming = (req = play): Event[] => [{ type: 'loaded' }, { type: 'start', req, deck }, { type: 'ready' }, { type: 'round', q }];
const guess = (area: Measure | null): Event[] => [{ type: 'pin', at: [1, 2] }, { type: 'guess' }, { type: 'measured', area }];
const timeout: Event[] = [{ type: 'timeout' }, { type: 'measured', area: null }];
const next: Event[] = [{ type: 'next' }, { type: 'round', q }];
const at = (s: App) => s.at === 'run' || s.at === 'over' ? `${s.at}:${s.round.phase}` : s.at;
const stats = (s: App) => (s.at === 'run' || s.at === 'over' ? s.stats : null)!;

describe('app machine', () => {
  it('goes loading → title → starting → run, one round through its phases', () => {
    const s = run(...aiming(), ...guess(inside), { type: 'landed' });
    expect(at(s)).toBe('run:done');
  });

  it('numbers the phases it enters; a moved pin stays in the same phase', () => {
    const seqs: number[] = [];
    let s = run({ type: 'loaded' }, { type: 'start', req: play, deck }, { type: 'ready' });
    for (const e of [{ type: 'round', q }, { type: 'pin', at: [1, 1] }, { type: 'pin', at: [2, 2] }, { type: 'guess' }, { type: 'measured', area: inside }, { type: 'landed' }, { type: 'next' }] as Event[]) {
      s = step(s, e);
      if (s.at === 'run') seqs.push(s.round.seq);
    }
    expect(seqs).toEqual([2, 2, 2, 3, 4, 5, 6]);
  });

  it('ignores what does not belong to the state', () => {
    const a = run(...aiming());
    expect(step(a, { type: 'guess' })).toBe(a);   // no pin yet
    expect(step(a, { type: 'next' })).toBe(a);
    expect(step(a, { type: 'measured', area: inside })).toBe(a);
    const answering = run(...aiming(), { type: 'pin', at: [0, 0] }, { type: 'guess' });
    expect(step(answering, { type: 'guess' })).toBe(answering);   // a second tap answers nothing
    expect(step(answering, { type: 'pin', at: [5, 5] })).toBe(answering);
    expect(step(answering, { type: 'timeout' })).toBe(answering);
    const title = run({ type: 'loaded' });
    expect(step(title, { type: 'landed' })).toBe(title);
  });

  it('scores in the transition: HP in play, points in study, nothing twice', () => {
    const s = run(...aiming(), ...guess(inside));
    expect(stats(s)).toMatchObject({ hp: HP_MAX, rounds: 1, distances: [0] });
    expect(step(s, { type: 'measured', area: inside })).toBe(s);   // a second measure scores nothing
    const far = run(...aiming(), ...guess(out(500)));
    expect(stats(far).hp).toBe(HP_MAX - 1000);   // Gold: 10x the 50 km line costs 1000
    const st = run(...aiming(study), ...guess(inside), ...next, ...guess(out(50)));
    expect(stats(st)).toMatchObject({ hp: HP_MAX, rounds: 2, score: 5000 + 4500 });
  });

  it('keeps the stats it had: earlier states are not changed by later ones', () => {
    const before = run(...aiming());
    const after = step(step(before, { type: 'timeout' }), { type: 'measured', area: null });
    expect(stats(before).hp).toBe(HP_MAX);
    expect(stats(after).hp).toBe(HP_MAX + HP_TIMEOUT);
  });

  it('lets NEXT cut the reveal short, into a fresh round that the old reveal cannot land on', () => {
    const s = run(...aiming(), ...timeout, { type: 'next' });
    expect(at(s)).toBe('run:loading');
    expect(step(s, { type: 'landed' })).toBe(s);
  });

  it('ends a play run when HP runs out, then AGAIN or HOME', () => {
    const over = run(...aiming(), ...timeout, ...next, ...timeout, ...next, ...timeout, { type: 'next' });
    expect(at(over)).toBe('over:reveal');
    expect(stats(over)).toMatchObject({ hp: 0, rounds: 3, distances: [] });
    expect(step(over, { type: 'start', req: play, deck }).at).toBe('starting');
    expect(step(over, { type: 'home' }).at).toBe('title');
    // study never ends on its own
    expect(at(run(...aiming(study), ...timeout, ...next, ...timeout, ...next, ...timeout, { type: 'next' }))).toBe('run:loading');
  });

  it('keeps every play round for the breakdown, and opens one round of it at a time', () => {
    const over = run(...aiming(), ...guess(out(300)), ...next, ...timeout, ...next, ...timeout, ...next, ...timeout, { type: 'next' });
    if (over.at !== 'over') throw new Error(over.at);
    expect(over.stats.log.map(r => [r.pin, r.result.delta < 0])).toEqual([[[1, 2], true], [null, true], [null, true], [null, true]]);
    expect(over.inspect).toBeNull();
    const open = step(over, { type: 'inspect', n: 2 });
    expect(open.at === 'over' && open.inspect).toBe(2);
    expect(step(open, { type: 'inspect', n: 2 })).toBe(open);
    expect(step(over, { type: 'inspect', n: 9 })).toBe(over);   // no such round
    expect(keyEvent(open, 'Escape')).toEqual({ type: 'inspect', n: null });
    expect(keyEvent(over, 'Escape')).toBeNull();
    expect(step(open, { type: 'inspect', n: null })).toEqual(over);
    // study keeps no log
    expect(stats(run(...aiming(study), ...guess(inside))).log).toEqual([]);
  });

  it('opens licenses only over the title', () => {
    expect(run({ type: 'loaded' }, { type: 'licenses', open: true })).toEqual({ at: 'title', licenses: true });
    const a = run(...aiming());
    expect(step(a, { type: 'licenses', open: true })).toBe(a);
  });

  it('maps keys by state', () => {
    expect(keyEvent(run(...aiming()), 'Enter')).toEqual({ type: 'guess' });
    expect(keyEvent(run(...aiming(), { type: 'timeout' }), 'Enter')).toBeNull();   // answering
    expect(keyEvent(run(...aiming(), ...timeout), 'Enter')).toEqual({ type: 'next' });
    expect(keyEvent(run({ type: 'loaded' }, { type: 'licenses', open: true }), 'Escape')).toEqual({ type: 'licenses', open: false });
    expect(keyEvent(run({ type: 'loaded' }), 'Enter')).toBeNull();
  });

  it('tells listeners only about real changes', () => {
    const m = new Machine(), seen: string[] = [];
    m.subscribe(s => seen.push(s.at));
    m.send({ type: 'guess' });
    m.send({ type: 'loaded' });
    m.send({ type: 'loaded' });
    expect(seen).toEqual(['title']);
  });
});
