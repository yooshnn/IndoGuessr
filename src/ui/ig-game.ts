import { html } from 'lit';
import type { Event, Round, StartRequest } from '../app/machine';
import type { Outlines } from '../data/types';
import type { World } from '../data/world';
import { measure } from '../game/area';
import type { Question } from '../game/question';
import { HP_MAX, ROUND_MS } from '../game/scoring';
import type { Session } from '../game/session';
import { effect, frames, Slot, tween } from '../lib/anim';
import { fmt } from '../lib/format';
import { project, WHOLE_MAP, type ViewBox } from '../lib/geo';
import { MapView } from '../map/map-view';
import { LightElement } from './base';
import { fly, land } from './fx';
import type { IgResult, ZoomTarget } from './ig-result';
import './ig-result';
import { loadPhoto, streetViewLink } from './photo';
import { chip, segments } from './text';

/** Digits and separators each get a fixed width so a running number does not jitter.
 * Used for text that changes every frame, which is set directly rather than re-rendered. */
const mono = (t: string) => [...t].map(c => `<span class="${/\d/.test(c) ? 'dg' : 'sp'}">${c}</span>`).join('');

/** What the game scene shows: a run in progress, or the end of one (GAME OVER over its last round). */
export interface RunView { req: StartRequest; session: Session; round: Round; over: boolean }

/** The next round, fetched while the current one is on screen. */
interface Prefetched { q: Question; photo: Promise<HTMLIFrameElement | null> }

/** Game scene: photo or red board with the sign, HUD, map, GUESS, and the result panel.
 * It renders the round the app machine is in and runs that phase's effects (the clock, loading the
 * answer area, the reveal) on the phase's signal: when the phase ends they stop, whatever they were
 * doing. It reports back with `send`. */
export class IgGame extends LightElement {
  static properties = { world: { attribute: false }, run: { attribute: false }, send: { attribute: false }, average: { state: true }, photo: { state: true } };
  declare world: World;
  declare run: RunView | null;
  declare send: (e: Event) => void;
  /** study mode: the average on the pill as it counts to the session's */
  declare average: number | null;
  /** the round on screen has a Street View photo (none without a key: the red board shows) */
  declare photo: boolean;

  private map!: MapView;
  private home: ViewBox = [...WHOLE_MAP];
  private next: Prefetched | null = null;
  private outlines = new Map<string, Promise<Outlines>>();
  /** the effects of the phase on screen; a new phase (or leaving the run) aborts them */
  private phase = new Slot();
  private phaseKey = '';
  private phaseSignal: AbortSignal | undefined;
  /** a zoom from the result panel; a newer one replaces it */
  private zooming = new Slot();
  private fitView: ViewBox = [...WHOLE_MAP];

  constructor() {
    super();
    this.run = null;
    this.average = null;
    this.photo = false;
    this.send = () => {};
  }

  private get round(): Round | null { return this.run?.round ?? null }
  private get learn() { return this.run?.session.learn ?? false }
  /** the question on screen (none while the next photo loads) */
  private get q(): Question | null { const r = this.round; return r && r.phase !== 'loading' ? r.q : null }
  private get result() { const r = this.round; return r && (r.phase === 'reveal' || r.phase === 'done') ? r.result : null }

  firstUpdated() {
    this.map = new MapView(this.querySelector<SVGSVGElement>('#map')!, this.world.geo);
    this.map.onTap = at => this.send({ type: 'pin', at });
    addEventListener('resize', () => {
      if (!this.q) return;
      if (!this.result) this.map.set(this.map.fit(this.map.view));
      else this.resultPanel.fit();
    });
  }

  private get resultPanel() { return this.querySelector<IgResult>('ig-result')! }

  /** Gets the first round ready (its photo loaded) before the scene is shown. */
  async prepare(session: Session, home: ViewBox, signal: AbortSignal): Promise<void> {
    this.home = home;
    this.next = null;
    this.average = null;
    this.setHP(session.hp, true);
    const n = this.prefetch(session);
    await n.photo;
    signal.throwIfAborted();
  }

  private prefetch(session: Session): Prefetched {
    const q = session.nextQuestion();
    void this.areaPaths(q);   // outlines ready before the guess
    return this.next = { q, photo: loadPhoto(this.querySelector('#sv')!, q.place.pano, q.place.heading) };
  }

  // ---- phases ----
  updated(changed: Map<string, unknown>) {
    if (!changed.has('run')) return;
    const run = this.run, r = run?.round;
    // a phase is the same phase while its name and question stay; a new pin does not restart it
    const key = !run ? '' : run.over ? 'over' : `${r!.phase}:${r!.phase === 'loading' ? '' : r!.q.place.pano}`;
    if (r?.phase === 'aiming' && r.pin) this.map.pin(r.pin);   // the pin follows the state
    if (key === this.phaseKey) return;
    this.phaseKey = key;
    this.zooming.stop();
    const signal = this.phaseSignal = this.phase.next();
    if (!run) { this.leave(); return }
    if (run.over) { this.setHP(run.session.hp); return }
    effect(() => this.enter(run.session, r!, signal));
  }

  /** Leaving the run: nothing of it stays. */
  private leave() {
    this.phase.stop();
    this.next = null;
    this.querySelector('#sv')!.innerHTML = '';
  }

  private async enter(session: Session, r: Round, signal: AbortSignal): Promise<void> {
    switch (r.phase) {
      case 'loading': {
        const n = this.next ?? this.prefetch(session);
        const frame = await n.photo;
        signal.throwIfAborted();
        this.querySelectorAll('#sv iframe').forEach(f => { if (f !== frame) f.remove() });
        frame?.classList.remove('wait');
        this.photo = !!frame;
        this.next = null;
        this.send({ type: 'round', q: n.q });
        return;
      }
      case 'aiming': {
        // the bar and the average show what the session holds, even if the last landing was skipped
        this.setHP(session.hp);
        if (session.learn) this.average = session.rounds ? Math.round(session.average) : null;
        await this.updateComplete;
        this.sizeName();
        this.map.reset();
        await frames(16, () => {}, signal);
        this.map.set(this.map.fit(this.home));
        this.flash(session.learn ? 'GO!' : `ROUND ${session.rounds + 1}`);
        if (!session.learn) await this.clock(signal);
        return;
      }
      case 'answering': {
        const paths = await this.areaPaths(r.q);
        signal.throwIfAborted();
        const spot = project(r.q.place.lng, r.q.place.lat);
        this.send({ type: 'measured', result: session.answer(r.q, r.pin, r.pin ? measure(r.pin, spot, paths) : null) });
        return;
      }
      case 'reveal': {
        this.prefetch(session);
        await this.updateComplete;
        this.querySelector<HTMLElement>('#next')?.focus({ preventScroll: true });
        const res = r.result, spot = project(r.q.place.lng, r.q.place.lat);
        const paths = await this.areaPaths(r.q);
        this.fitView = await this.map.showAnswer(spot, r.pin, r.q.place.region, { paths, legs: res.legs }, signal);
        // the damage (or points) flies from the result to the HP bar (or the average) and lands there
        const chipEl = await this.resultPanel.play(signal);
        const bar = this.querySelector<HTMLElement>(session.learn ? '#score' : '#hp')!;
        await fly(chipEl, bar, signal);
        if (session.learn) {
          const before = this.average, after = Math.round(session.average);
          this.landFX(before == null ? 0 : after - before, bar, signal);
          await tween([before ?? 0], [after], 450, ([v]) => { this.average = Math.round(v) }, signal);
        } else {
          this.setHP(res.hpAfter);
          this.landFX(res.delta, bar, signal);
        }
        this.send({ type: 'landed' });
        return;
      }
      case 'done': return;
    }
  }

  /** Play mode's clock: runs out into a timeout. */
  private async clock(signal: AbortSignal) {
    const tm = this.querySelector('#tm')!, txt = this.querySelector<HTMLElement>('#tmTxt')!;
    const show = (left: number) => {
      const sec = String(Math.floor(left / 1000)).padStart(2, '0'), cs = String(Math.floor(left % 1000 / 10)).padStart(2, '0');
      txt.innerHTML = mono(`${sec}:${cs}`);
      tm.classList.toggle('low', left <= 5000);
    };
    await frames(ROUND_MS, t => show(ROUND_MS * (1 - t)), signal, t => t);
    this.send({ type: 'timeout' });
  }

  /** Outlines what was tapped on the result and zooms to it; null zooms back out. */
  private zoom(target: ZoomTarget) {
    const q = this.q;
    if (!q) return;
    const signal = this.zooming.next(this.phaseSignal);
    effect(async () => {
      this.map.clearHighlight();
      if (!target) return this.map.animateTo(this.fitView, 500, signal);
      if (target.kind === 'regions')
        return this.map.highlight(target.regions.map(r => this.map.regionPath(r)).filter((d): d is string => !!d), 1.5, [60, 40], signal);
      let d: string | undefined;
      if (target.kind === 'region') d = this.map.regionPath(q.place.region);
      else {
        // outlines are keyed by the district polygon (Kemendagri) code
        const code = q.place.code, b = await this.outlinesOf(code.slice(0, 2));
        signal.throwIfAborted();
        d = target.kind === 'regency' ? b.kab[code.slice(0, 5)] : b.kec[code];
      }
      if (d) await this.map.highlight([d], 2.6, [24, 16], signal);
    });
  }

  /** Outlines of a question's answer area (path data, map units). */
  private async areaPaths(q: Question): Promise<string[]> {
    const { kind, code } = q.area, book = await this.outlinesOf(code.slice(0, 2)), d = book[kind][code];
    if (!d) return [];
    // simplified regency outlines drop some small islands (Derawan in Berau): add the spot's own
    // district when the regency outline misses the spot
    const own = book.kec[q.place.code];
    const spot = project(q.place.lng, q.place.lat);
    if (kind === 'kab' && own && !measure(spot, spot, [d])?.inside) return [d, own];
    return [d];
  }

  private outlinesOf(prov: string): Promise<Outlines> {
    let p = this.outlines.get(prov);
    if (!p) {
      p = fetch(`data/bnd/${prov}.json`).then(r => r.json() as Promise<Outlines>).catch(() => ({ kab: {}, kec: {} }));
      this.outlines.set(prov, p);
    }
    return p;
  }

  // ---- effects ----
  private setHP(v: number, instant = false) {
    const r = Math.max(0, v) / HP_MAX, hp = this.querySelector<HTMLElement>('#hp')!;
    const fill = this.querySelector<HTMLElement>('#hpFill')!, ghost = this.querySelector<HTMLElement>('#hpGhost')!;
    fill.style.transform = `scaleX(${r})`;
    const ghostNow = parseFloat((ghost.style.transform.match(/[\d.]+/) || ['1'])[0]);
    if (instant || r >= ghostNow) ghost.style.transform = `scaleX(${r})`;
    else requestAnimationFrame(() => { ghost.style.transform = `scaleX(${r})` });
    this.querySelector('#hpTxt')!.innerHTML = mono(fmt(Math.max(0, v)));
    hp.setAttribute('aria-valuenow', String(Math.max(0, v)));
  }

  /** The landing on the HP bar or the study average: same effect, each bar's own colours. */
  private landFX(delta: number, bar: HTMLElement, signal: AbortSignal) {
    const learn = bar.id === 'score';
    land(delta, {
      scene: this.querySelector('#game')!, edge: this.querySelector<HTMLElement>('#fx')!, bar,
      flash: learn
        ? { el: bar, hurt: { background: '#fff', color: 'var(--red)', borderColor: 'var(--ink)' }, heal: { background: 'var(--yel)', color: 'var(--ink)', borderColor: 'var(--ink)' } }
        : { el: this.querySelector('#hpFill')!, hurt: { background: '#fff' }, heal: { background: 'var(--yel)' } },
    }, signal);
  }

  private flash(text: string) {
    const f = this.querySelector<HTMLElement>('#flash')!;
    this.querySelector('#flashTxt')!.textContent = text;
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  }

  /** The big name line takes as much room as the screen allows. */
  private sizeName() {
    const q = this.q, name = this.querySelector<HTMLElement>('#name');
    if (!q || !name) return;
    const w = this.querySelector('#game')!.clientWidth - 32, h = innerHeight;
    const t = q.main.map(s => s[0]).join(' '), words = t.split(' ').length;
    const longest = Math.max(...t.split(' ').map(s => s.length));
    const fs = Math.min(w / (longest * .64), h * (words > 6 ? .045 : words > 3 ? .055 : words > 2 ? .07 : h < 720 ? .08 : .1), 110);
    name.style.setProperty('--fs', `${Math.max(words > 6 ? 22 : 26, fs)}px`);
  }

  // ---- view ----
  private hintBar(q: Question) {
    if (!this.learn || this.result) return null;
    return html`<div class="hint" id="hint">${q.clues.length
      ? q.clues.map(c => html`<span>${chip(c, c.kind === 'meta' ? q.clues.filter(x => x.kind === 'meta').indexOf(c) : -1)} ${c.ko}</span>`)
      : html`<span>지명 패턴 없음 · 감으로</span>`}</div>`;
  }

  render() {
    const { q, result, learn } = this, r = this.round, on = learn || !!result;
    const aiming = r?.phase === 'aiming', pin = r && r.phase !== 'loading' ? r.pin : null;
    const guess = !q ? 'LOADING…' : pin ? 'GUESS' : 'TAP THE MAP';
    const cls = ['scene', q && this.photo ? 'ph' : '', result ? 'done' : ''].filter(Boolean).join(' ');
    return html`
      <section class=${cls} id="game" ?hidden=${!this.run}>
        <div class="stage" id="stage">
          <div class="sv" id="sv"></div>
          <div class="hud">
            <button class="home" id="home" aria-label="Home" @click=${() => this.send({ type: 'home' })}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
            <div class="hp" id="hp" role="meter" aria-label="HP" aria-valuemin="0" aria-valuemax=${HP_MAX} ?hidden=${learn}>
              <i class="ghost" id="hpGhost"></i><i class="fill" id="hpFill"></i>
              <b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z"/></svg><span class="mono" id="hpTxt">${fmt(HP_MAX)}</span></b>
            </div>
            <span class="tm" id="tm" ?hidden=${learn}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg><b class="mono" id="tmTxt"></b></span>
            <span class="pill" id="score" ?hidden=${!learn}>${this.average != null ? `AVG ${fmt(this.average)}` : 'STUDY'}</span>
          </div>
          <div class="cap" id="cap">
            <div class="sign"><p class="pre" id="pre">${q ? segments(q.pre, on, q.clues) : null}</p><p class="name" id="name">${q ? segments(q.main, on, q.clues) : null}</p></div>
            ${q ? this.hintBar(q) : null}
          </div>
          ${q ? html`<a class="open" id="photoLink" target="_blank" rel="noopener" href=${streetViewLink(q.place.pano, q.place.heading)}>STREET VIEW ↗</a>` : null}
        </div>
        <div class="mapw" id="mapw">
          <svg id="map" role="img" aria-label="Map of Indonesia. Tap to drop a pin."></svg>
          <button class="guess" id="guess" ?hidden=${!!result} ?disabled=${!aiming || !pin} @click=${() => this.send({ type: 'guess' })}>${guess}</button>
        </div>
        <ig-result .world=${this.world} .q=${result ? q : null} .result=${result} ?learn=${learn}
          @zoom=${(e: CustomEvent<ZoomTarget>) => this.zoom(e.detail)} @next=${() => this.send({ type: 'next' })}></ig-result>
      </section>
      <div class="fx" id="fx" aria-hidden="true"></div>
      <div class="flash" id="flash" aria-hidden="true"><span id="flashTxt"></span></div>`;
  }
}
customElements.define('ig-game', IgGame);
