import type { Event, Round, StartRequest } from '../app/machine';
import { measure } from '../game/area';
import type { Clue, Question } from '../game/question';
import { HP_MAX, ROUND_MS } from '../game/scoring';
import { average, type Deck, type Stats } from '../game/session';
import { effect, frames, Slot, tween } from '../lib/anim';
import { project, WHOLE_MAP, type ViewBox } from '../lib/geo';
import type { MapView } from '../map/map-view';
import type { OutlineStore } from '../map/outlines';
import { fly } from './fx';
import type { ZoomTarget } from './ig-result';
import { loadPhoto } from './photo';

/** What the game scene shows: a run in progress, or the end of one (GAME OVER over its last round). */
export interface RunView { req: StartRequest; deck: Deck; stats: Stats; round: Round; over: boolean }

/** The scene, as the director needs it: places to draw and things to animate. No rules in here. */
export interface Stage {
  readonly map: MapView;
  photoSlot(): Element;
  /** the bar a round's damage (or points) lands on */
  bar(learn: boolean): HTMLElement;
  showHP(hp: number, instant?: boolean): void;
  showAverage(v: number | null): void;
  shownAverage(): number | null;
  showClock(leftMs: number): void;
  showPhoto(has: boolean): void;
  flash(text: string, signal: AbortSignal): void;
  /** after the scene has rendered the phase: sizes the sign, focuses NEXT */
  settle(): Promise<void>;
  focusNext(): void;
  /** the result panel's count-up into the damage chip */
  playResult(signal: AbortSignal): Promise<HTMLElement>;
  land(delta: number, bar: HTMLElement, signal: AbortSignal): Promise<unknown>;
}

/** The next round, fetched while the current one is on screen. */
interface Prefetched { q: Question; photo: Promise<HTMLIFrameElement | null> }

/** Runs the effects of the round phase on screen. It follows the run the machine is in: when the
 * phase number changes it aborts what the last phase started and enters the new one. Every effect
 * runs on that phase's signal, so a skipped reveal cannot draw, count or land on the next round. */
export class RoundDirector {
  private phase = new Slot();
  private zooming = new Slot();
  private signal: AbortSignal | undefined;
  private key = '';
  private next: Prefetched | null = null;
  private home: ViewBox = [...WHOLE_MAP];
  private fitView: ViewBox = [...WHOLE_MAP];

  constructor(private stage: Stage, private outlines: OutlineStore, private send: (e: Event) => void) {}

  /** Gets the first round ready (its photo loaded) while the run is starting. */
  async prepare(deck: Deck, home: ViewBox, signal: AbortSignal): Promise<void> {
    this.home = home;
    this.next = null;
    this.stage.showAverage(null);
    this.stage.showHP(HP_MAX, true);
    await this.prefetch(deck, 1).photo;
    signal.throwIfAborted();
  }

  private prefetch(deck: Deck, round: number): Prefetched {
    const q = deck.draw(round);
    void this.outlines.area(q);   // outlines ready before the guess
    return this.next = { q, photo: loadPhoto(this.stage.photoSlot(), q.place.pano, q.place.heading) };
  }

  /** Called with every run the scene renders. */
  follow(run: RunView | null): void {
    const key = !run ? '' : run.over ? 'over' : String(run.round.seq);
    if (run?.round.phase === 'aiming' && run.round.pin) this.stage.map.pin(run.round.pin);
    if (key === this.key) return;
    this.key = key;
    this.zooming.stop();
    const signal = this.signal = this.phase.next();
    if (!run) { this.leave(); return }
    if (run.over) { this.stage.showHP(run.stats.hp); return }
    effect(() => this.enter(run, signal));
  }

  private leave() {
    this.phase.stop();
    this.next = null;
    this.stage.photoSlot().innerHTML = '';
  }

  private async enter(run: RunView, signal: AbortSignal): Promise<void> {
    const { round: r, stats, req, deck } = run, learn = req.mode === 'learn', stage = this.stage;
    switch (r.phase) {
      case 'loading': {
        const n = this.next ?? this.prefetch(deck, stats.rounds + 1);
        const frame = await n.photo;
        signal.throwIfAborted();
        stage.photoSlot().querySelectorAll('iframe').forEach(f => { if (f !== frame) f.remove() });
        frame?.classList.remove('wait');
        stage.showPhoto(!!frame);
        this.next = null;
        this.send({ type: 'round', q: n.q });
        return;
      }
      case 'aiming': {
        // the bars show what the run holds, even when the last landing was skipped
        stage.showHP(stats.hp);
        if (learn) stage.showAverage(stats.rounds ? Math.round(average(stats)) : null);
        await stage.settle();
        stage.map.reset();
        await frames(16, () => {}, signal);
        stage.map.set(stage.map.fit(this.home));
        stage.flash(learn ? 'GO!' : `ROUND ${stats.rounds + 1}`, signal);
        if (!learn) {
          await frames(ROUND_MS, t => stage.showClock(ROUND_MS * (1 - t)), signal, t => t);
          this.send({ type: 'timeout' });
        }
        return;
      }
      case 'answering': {
        const paths = await this.outlines.area(r.q);
        signal.throwIfAborted();
        const spot = project(r.q.place.lng, r.q.place.lat);
        this.send({ type: 'measured', area: r.pin ? measure(r.pin, spot, paths) : null });
        return;
      }
      case 'reveal': {
        this.prefetch(deck, stats.rounds + 1);
        await stage.settle();
        stage.focusNext();
        const res = r.result, paths = await this.outlines.area(r.q);
        this.fitView = await stage.map.showAnswer(project(r.q.place.lng, r.q.place.lat), r.pin, r.q.place.region, { paths, legs: res.legs }, signal);
        // the damage (or points) flies from the result to the HP bar (or the average) and lands there
        const bar = stage.bar(learn);
        await fly(await stage.playResult(signal), bar, signal);
        if (learn) {
          const before = stage.shownAverage(), after = Math.round(average(stats));
          await Promise.all([
            stage.land(before == null ? 0 : after - before, bar, signal),
            tween([before ?? 0], [after], 450, ([v]) => stage.showAverage(Math.round(v)), signal),
          ]);
        } else {
          stage.showHP(stats.hp);
          await stage.land(res.delta, bar, signal);
        }
        // only once the landing has played: ending the phase cancels what is still running
        signal.throwIfAborted();
        this.send({ type: 'landed' });
        return;
      }
      case 'done': return;
    }
  }

  /** Study mode, while aiming: shades where a meta on the sign points (null clears it). The camera
   * stays with the player. */
  shade(c: Clue | null): void {
    const map = this.stage.map;
    if (c?.dist) map.shade(c.dist, c.regions ?? []); else map.clearHighlight();
  }

  /** Outlines what was tapped on the result and zooms to it; null zooms back out. Lives within the
   * phase, and a newer zoom replaces an older one. */
  zoom(target: ZoomTarget, q: Question): void {
    const map = this.stage.map, signal = this.zooming.next(this.signal);
    effect(async () => {
      map.clearHighlight();
      if (!target) return map.animateTo(this.fitView, 500, signal);
      if (target.kind === 'regions') {
        if (!target.dist) return map.highlight(target.regions.map(r => map.regionPath(r)).filter((d): d is string => !!d), 1.5, [60, 40], signal);
        const shaded = map.shade(target.dist, target.regions);
        return map.zoomTo(shaded.filter(p => p.classList.contains('in')), 1.5, [60, 40], signal);
      }
      const d = target.kind === 'region' ? map.regionPath(q.place.region) : await this.outlines.unit(q, target.kind === 'regency' ? 'kab' : 'kec');
      signal.throwIfAborted();
      if (d) await map.highlight([d], 2.6, [24, 16], signal);
    });
  }
}
