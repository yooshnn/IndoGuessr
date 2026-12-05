/** Animation and waiting that stop when their signal aborts. Every effect of a state runs on that
 * state's signal, so nothing from a state left behind can draw, move or land afterwards. */

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** The error an aborted wait rejects with. */
const aborted = () => new DOMException('aborted', 'AbortError');
export const isAbort = (e: unknown): boolean => e instanceof DOMException && e.name === 'AbortError';

/** Runs an effect, treating an abort as a normal end. */
export function effect(f: () => Promise<unknown>): void {
  f().catch(e => { if (!isAbort(e)) console.error(e) });
}

/** Resolves after ms, or rejects when the signal aborts first. */
export function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((done, fail) => {
    if (signal?.aborted) return fail(aborted());
    const t = setTimeout(() => { signal?.removeEventListener('abort', stop); done() }, ms);
    const stop = () => { clearTimeout(t); fail(aborted()) };
    signal?.addEventListener('abort', stop, { once: true });
  });
}

/** Calls onFrame with eased progress 0..1 every frame for ms (once with 1 when motion is reduced
 * or ms is 0). Rejects when the signal aborts. */
export function frames(ms: number, onFrame: (t: number) => void, signal?: AbortSignal, ease = easeOut): Promise<void> {
  return new Promise((done, fail) => {
    if (signal?.aborted) return fail(aborted());
    if (!ms || reducedMotion()) { onFrame(1); return done() }
    let id = 0;
    const t0 = performance.now();
    const stop = () => { cancelAnimationFrame(id); fail(aborted()) };
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      onFrame(ease(t));
      if (t < 1) id = requestAnimationFrame(tick);
      else { signal?.removeEventListener('abort', stop); done() }
    };
    signal?.addEventListener('abort', stop, { once: true });
    id = requestAnimationFrame(tick);
  });
}

/** Moves numbers from `from` to `to`, handing each frame's values to set. */
export function tween(from: readonly number[], to: readonly number[], ms: number, set: (v: number[]) => void,
  signal?: AbortSignal, ease = easeOut): Promise<void> {
  return frames(ms, t => set(from.map((a, i) => a + (to[i] - a) * t)), signal, ease);
}

/** Counts an element's text from one value to another. */
export function countTo(el: Element, from: number, to: number, ms: number, show: (v: number) => string, signal?: AbortSignal): Promise<void> {
  return tween([from], [to], ms, ([v]) => { el.textContent = show(v) }, signal);
}

/** Plays a Web Animation once and leaves nothing behind (no class to clear); cancelled on abort. */
export function once(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions, signal?: AbortSignal): Promise<void> {
  if (reducedMotion() || signal?.aborted) return Promise.resolve();
  const a = el.animate(keyframes, options);
  signal?.addEventListener('abort', () => a.cancel(), { once: true });
  return a.finished.then(() => undefined, () => undefined);
}

/** A slot for one running thing at a time: starting a new one aborts the one before. */
export class Slot {
  private ctl: AbortController | null = null;
  /** Aborts what ran here and hands out a signal for what runs next; it also aborts with `parent`. */
  next(parent?: AbortSignal): AbortSignal {
    this.ctl?.abort();
    const c = this.ctl = new AbortController();
    parent?.addEventListener('abort', () => c.abort(), { once: true });
    return c.signal;
  }
  stop(): void { this.ctl?.abort(); this.ctl = null }
}
