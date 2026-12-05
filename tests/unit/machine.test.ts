import { describe, expect, it } from 'vitest';
import { keyEvent, Machine, step, type App, type Event, type StartRequest } from '../../src/app/machine';
import type { Question } from '../../src/game/question';
import type { RoundResult, Session } from '../../src/game/session';

const req: StartRequest = { mode: 'game', medal: 'gold' };
const session = {} as Session, q = { id: 1 } as unknown as Question;
const result = (over = false) => ({ over } as RoundResult);
const run = (...events: Event[]) => events.reduce(step, { at: 'loading' } as App);
const toAiming: Event[] = [{ type: 'loaded' }, { type: 'start', req, session }, { type: 'ready' }, { type: 'round', q }];

describe('app machine', () => {
  it('goes loading → title → starting → run, one round through its phases', () => {
    const s = run(...toAiming, { type: 'pin', at: [1, 2] }, { type: 'guess' }, { type: 'measured', result: result() }, { type: 'landed' });
    expect(s).toMatchObject({ at: 'run', round: { phase: 'done', q } });
  });

  it('ignores what does not belong to the state', () => {
    const aiming = run(...toAiming);
    expect(step(aiming, { type: 'guess' })).toBe(aiming);   // no pin yet
    expect(step(aiming, { type: 'next' })).toBe(aiming);
    expect(step(aiming, { type: 'landed' })).toBe(aiming);
    const answering = run(...toAiming, { type: 'pin', at: [0, 0] }, { type: 'guess' });
    expect(step(answering, { type: 'guess' })).toBe(answering);   // a second tap answers nothing
    expect(step(answering, { type: 'pin', at: [5, 5] })).toBe(answering);
    expect(step(answering, { type: 'timeout' })).toBe(answering);
    const title = run({ type: 'loaded' });
    expect(step(title, { type: 'measured', result: result() })).toBe(title);
  });

  it('lets NEXT cut the reveal short, into a fresh round', () => {
    const s = run(...toAiming, { type: 'timeout' }, { type: 'measured', result: result() }, { type: 'next' });
    expect(s).toMatchObject({ at: 'run', round: { phase: 'loading' } });
    // a reveal from the round before can no longer land
    expect(step(s, { type: 'landed' })).toBe(s);
  });

  it('turns the last round of a lost run into GAME OVER, and AGAIN or HOME from there', () => {
    const over = run(...toAiming, { type: 'timeout' }, { type: 'measured', result: result(true) }, { type: 'next' });
    expect(over.at).toBe('over');
    expect(step(over, { type: 'start', req, session }).at).toBe('starting');
    expect(step(over, { type: 'home' }).at).toBe('title');
  });

  it('opens licenses only over the title', () => {
    expect(run({ type: 'loaded' }, { type: 'licenses', open: true })).toEqual({ at: 'title', licenses: true });
    const aiming = run(...toAiming);
    expect(step(aiming, { type: 'licenses', open: true })).toBe(aiming);
  });

  it('maps keys by state', () => {
    const aiming = run(...toAiming);
    expect(keyEvent(aiming, 'Enter')).toEqual({ type: 'guess' });
    expect(keyEvent(run(...toAiming, { type: 'timeout' }), 'Enter')).toBeNull();   // answering
    expect(keyEvent(run(...toAiming, { type: 'timeout' }, { type: 'measured', result: result() }), 'Enter')).toEqual({ type: 'next' });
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
