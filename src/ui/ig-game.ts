import { html } from 'lit';
import type { Event, Round } from '../app/machine';
import type { World } from '../data/world';
import type { Clue, Question } from '../game/question';
import { HP_MAX } from '../game/scoring';
import type { Deck } from '../game/session';
import { fmt } from '../lib/format';
import type { ViewBox } from '../lib/geo';
import { MapView } from '../map/map-view';
import type { OutlineStore } from '../map/outlines';
import { LightElement } from './base';
import { land, stamp } from './fx';
import type { IgResult, ZoomTarget } from './ig-result';
import './ig-result';
import { streetViewLink } from './photo';
import { RoundDirector, type RunView, type Stage } from './round-director';
import { chip, segments } from './text';

export type { RunView } from './round-director';

/** Digits and separators each get a fixed width so a running number does not jitter.
 * Used for text that changes every frame, which is set directly rather than re-rendered. */
const mono = (t: string) => [...t].map(c => `<span class="${/\d/.test(c) ? 'dg' : 'sp'}">${c}</span>`).join('');

/** Game scene: photo or red board with the sign, HUD, map, GUESS, and the result panel. It renders
 * the round the app machine is in and sends events back; the round's effects are the director's. */
export class IgGame extends LightElement {
  static properties = {
    world: { attribute: false }, outlines: { attribute: false }, run: { attribute: false }, send: { attribute: false },
    average: { state: true }, photo: { state: true }, shading: { state: true },
  };
  declare world: World;
  /** district and regency outlines, shared with GAME OVER */
  declare outlines: OutlineStore;
  declare run: RunView | null;
  declare send: (e: Event) => void;
  /** study mode: the average on the pill as it counts to the run's */
  declare average: number | null;
  /** the round on screen has a Street View photo (none without a key: the red board shows) */
  declare photo: boolean;
  /** study mode: the meta whose spread the map is shading, if one was tapped */
  declare shading: Clue | null;

  private director!: RoundDirector;

  constructor() {
    super();
    this.run = null;
    this.average = null;
    this.photo = false;
    this.shading = null;
    this.send = () => {};
  }

  private get round(): Round | null { return this.run?.round ?? null }
  private get learn() { return this.run?.req.mode === 'learn' }
  /** the question on screen (none while the next photo loads) */
  private get q(): Question | null { const r = this.round; return r && r.phase !== 'loading' ? r.q : null }
  private get result() { const r = this.round; return r && (r.phase === 'reveal' || r.phase === 'done') ? r.result : null }
  private $<T extends Element = HTMLElement>(sel: string) { return this.querySelector<T>(sel)! }

  firstUpdated() {
    const map = new MapView(this.$<SVGSVGElement>('#map'), this.world.geo);
    map.onTap = at => this.send({ type: 'pin', at });
    this.director = new RoundDirector(this.stage(map), this.outlines, e => this.send(e));
    addEventListener('resize', () => {
      if (!this.q) return;
      if (!this.result) map.set(map.fit(map.view));
      else this.$<IgResult>('ig-result').fit();
    });
  }

  /** Gets the first round ready while the run is starting. */
  prepare(deck: Deck, home: ViewBox, signal: AbortSignal) { return this.director.prepare(deck, home, signal) }

  updated(changed: Map<string, unknown>) {
    if (changed.has('run')) {
      if (this.shading && !this.q?.clues.includes(this.shading)) this.shading = null;   // a new sign: nothing shaded
      this.director.follow(this.run);
    }
  }

  /** The scene's side of the director: where things are drawn. */
  private stage(map: MapView): Stage {
    return {
      map,
      photoSlot: () => this.$('#sv'),
      bar: learn => this.$(learn ? '#score' : '#hp'),
      showHP: (v, instant = false) => {
        const r = Math.max(0, v) / HP_MAX, ghost = this.$('#hpGhost');
        this.$('#hpFill').style.transform = `scaleX(${r})`;
        const ghostNow = parseFloat((ghost.style.transform.match(/[\d.]+/) || ['1'])[0]);
        // the ghost trails a loss by a moment
        if (instant || r >= ghostNow) ghost.style.transform = `scaleX(${r})`;
        else requestAnimationFrame(() => { ghost.style.transform = `scaleX(${r})` });
        this.$('#hpTxt').innerHTML = mono(fmt(Math.max(0, v)));
        this.$('#hp').setAttribute('aria-valuenow', String(Math.max(0, v)));
      },
      showAverage: v => { this.average = v },
      shownAverage: () => this.average,
      showClock: left => {
        const sec = String(Math.floor(left / 1000)).padStart(2, '0'), cs = String(Math.floor(left % 1000 / 10)).padStart(2, '0');
        this.$('#tmTxt').innerHTML = mono(`${sec}:${cs}`);
        this.$('#tm').classList.toggle('low', left <= 5000);
      },
      showPhoto: has => { this.photo = has },
      flash: (text, signal) => stamp(this.$('#flashTxt'), text, signal),
      settle: async () => { await this.updateComplete; this.sizeName() },
      focusNext: () => this.querySelector<HTMLElement>('#next')?.focus({ preventScroll: true }),
      playResult: signal => this.$<IgResult>('ig-result').play(signal),
      land: (delta, bar, signal) => land(delta, {
        scene: this.$('#game'), edge: this.$('#fx'), bar,
        flash: bar.id === 'score'
          ? { el: bar, hurt: { background: '#fff', color: 'var(--red)', borderColor: 'var(--ink)' }, heal: { background: 'var(--yel)', color: 'var(--ink)', borderColor: 'var(--ink)' } }
          : { el: this.$('#hpFill'), hurt: { background: '#fff' }, heal: { background: 'var(--yel)' } },
      }, signal),
    };
  }

  /** The big name line takes as much room as the screen allows. */
  private sizeName() {
    const q = this.q, name = this.querySelector<HTMLElement>('#name');
    if (!q || !name) return;
    const w = this.$('#game').clientWidth - 32, h = innerHeight;
    const t = q.main.map(s => s[0]).join(' '), words = t.split(' ').length;
    const longest = Math.max(...t.split(' ').map(s => s.length));
    const fs = Math.min(w / (longest * .64), h * (words > 6 ? .045 : words > 3 ? .055 : words > 2 ? .07 : h < 720 ? .08 : .1), 110);
    name.style.setProperty('--fs', `${Math.max(words > 6 ? 22 : 26, fs)}px`);
  }

  // ---- view ----
  private hintBar(q: Question) {
    if (!this.learn || this.result) return null;
    const metas = q.clues.filter(x => x.kind === 'meta');
    // a meta can be tapped: the map shades where names with it are; again (or another) to change
    const tap = (c: Clue) => {
      this.shading = this.shading === c ? null : c;
      this.director.shade(this.shading);
    };
    return html`<div class="hint" id="hint">${q.clues.length
      ? q.clues.map(c => c.kind === 'meta' && c.dist
        ? html`<button class="hm ${this.shading === c ? 'on' : ''}" @click=${() => tap(c)}>${chip(c, metas.indexOf(c))} ${c.ko}</button>`
        : html`<span>${chip(c, c.kind === 'meta' ? metas.indexOf(c) : -1)} ${c.ko}</span>`)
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
          @zoom=${(e: CustomEvent<ZoomTarget>) => q && this.director.zoom(e.detail, q)} @next=${() => this.send({ type: 'next' })}></ig-result>
      </section>
      <div class="fx" id="fx" aria-hidden="true"></div>
      <div class="flash" id="flash" aria-hidden="true"><span id="flashTxt"></span></div>`;
  }
}
customElements.define('ig-game', IgGame);
