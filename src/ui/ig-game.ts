import { html } from 'lit';
import type { Outlines } from '../data/types';
import type { World } from '../data/world';
import { measure } from '../game/area';
import type { Question } from '../game/question';
import { HP_MAX, ROUND_MS } from '../game/scoring';
import type { RoundResult, Session } from '../game/session';
import { fmt, reducedMotion } from '../lib/format';
import { project, WHOLE_MAP, type Point, type ViewBox } from '../lib/geo';
import { MapView } from '../map/map-view';
import { LightElement } from './base';
import type { IgResult, ZoomTarget } from './ig-result';
import './ig-result';
import { loadPhoto, streetViewLink } from './photo';
import { chip, segments } from './text';

/** Digits and separators each get a fixed width so a running number does not jitter.
 * Used for text that changes every frame, which is set directly rather than re-rendered. */
const mono = (t: string) => [...t].map(c => `<span class="${/\d/.test(c) ? 'dg' : 'sp'}">${c}</span>`).join('');

interface Round { q: Question; photo: Promise<HTMLIFrameElement | null> }

/** Game scene: photo or red board with the sign, HUD, map, GUESS, and the result panel.
 * Runs rounds for a Session. Events: home, over (the run ended in play mode). */
export class IgGame extends LightElement {
  static properties = {
    world: { attribute: false }, active: { type: Boolean },
    q: { state: true }, result: { state: true }, pin: { state: true }, photo: { state: true }, loading: { state: true },
    average: { state: true },
  };
  declare world: World;
  /** the scene is on screen */
  declare active: boolean;
  declare q: Question | null;
  declare result: RoundResult | null;
  declare pin: Point | null;
  declare photo: boolean;
  declare loading: boolean;
  /** study mode: the average on the pill, updated when the points land on it */
  declare average: number | null;

  private session: Session | null = null;
  private map!: MapView;
  private home: ViewBox = [...WHOLE_MAP];
  private next: Round | null = null;
  private timer = 0;
  private deadline = 0;
  private fitView: ViewBox = [...WHOLE_MAP];
  private outlines = new Map<string, Promise<Outlines>>();

  constructor() {
    super();
    this.q = null;
    this.result = null;
    this.pin = null;
    this.photo = false;
    this.loading = true;
    this.active = false;
    this.average = null;
  }

  private answering: Question | null = null;

  private get learn() { return this.session?.learn ?? false }

  firstUpdated() {
    this.map = new MapView(this.querySelector<SVGSVGElement>('#map')!, this.world.geo);
    this.map.onTap = p => this.dropPin(p);
    addEventListener('resize', () => {
      if (!this.active || !this.q) return;
      if (!this.result) this.map.set(this.map.fit(this.map.view));
      else this.resultPanel.fit();
    });
  }

  private get resultPanel() { return this.querySelector<IgResult>('ig-result')! }

  // ---- run ----
  /** Gets the first round ready (its photo loaded) before the scene is shown. */
  async prepare(session: Session, home: ViewBox): Promise<void> {
    this.session = session;
    this.home = home;
    this.setHP(session.hp, true);
    cancelAnimationFrame(this.avgAnim);
    this.average = null;
    this.prefetch();
    await this.next!.photo;
  }

  private prefetch() {
    const q = this.session!.nextQuestion();
    void this.areaPaths(q);   // outlines ready before the guess
    this.next = { q, photo: loadPhoto(this.querySelector('#sv')!, q.place.pano, q.place.heading) };
  }

  /** Leaves the run: stops the clock, drops photos. */
  stop() {
    this.stopTimer();
    this.session = null;
    this.next = null;
    this.q = null;
    this.result = null;
    this.querySelector('#sv')!.innerHTML = '';
  }

  async newRound(): Promise<void> {
    const round = this.next!;
    this.next = null;
    this.loading = true;
    this.result = null;
    this.pin = null;
    const frame = await round.photo;
    this.q = round.q;
    this.photo = !!frame;
    this.loading = false;
    this.querySelectorAll('#sv iframe').forEach(f => { if (f !== frame) f.remove() });
    frame?.classList.remove('wait');
    this.querySelector('#hp')!.classList.remove('heal');
    await this.updateComplete;
    this.sizeName();
    this.map.reset();
    requestAnimationFrame(() => this.map.set(this.map.fit(this.home)));
    this.flash(this.learn ? 'GO!' : `ROUND ${this.session!.rounds + 1}`);
    this.startTimer();
  }

  private dropPin(p: Point) {
    if (!this.q || this.result) return;
    this.pin = p;
    this.map.pin(p);
  }

  private async finish(): Promise<void> {
    const s = this.session, q = this.q;
    if (!s || !q || this.result || this.answering === q) return;
    this.answering = q;   // the outlines may still be loading; a second tap must not answer twice
    this.stopTimer();
    const pin = this.pin, paths = await this.areaPaths(q);
    if (this.q !== q || this.result) return;
    const spot = project(q.place.lng, q.place.lat);
    const r = s.answer(q, pin, pin ? measure(pin, spot, paths) : null);
    this.result = r;
    this.prefetch();
    await this.updateComplete;
    this.querySelector<HTMLElement>('#next')?.focus({ preventScroll: true });
    this.fitView = await this.map.showAnswer(spot, pin, q.place.region, { paths, legs: r.legs });
    if (this.result !== r) return;   // already moved on
    // the damage (or points) flies from the result to the HP bar (or the average) and lands there
    const chip = await this.resultPanel.play();
    await this.fly(chip, this.querySelector<HTMLElement>(s.learn ? '#score' : '#hp')!);
    if (this.result !== r) return;
    if (s.learn) {
      // the average takes the hit like the HP bar does: down hurts, up heals
      const before = this.average, after = s.average;
      this.tweenAverage(before ?? 0, after);
      this.hitFX(before == null ? 0 : after - before, this.querySelector<HTMLElement>('#score')!);
    } else { this.setHP(r.hpAfter); this.hitFX(r.delta, this.querySelector<HTMLElement>('#hp')!) }
  }

  private onNext() {
    if (this.result?.over) this.emit('over');
    else void this.newRound();
  }

  /** Outlines what was tapped on the result and zooms to it; null zooms back out. */
  private async zoom(target: ZoomTarget) {
    const q = this.q!;
    this.map.clearHighlight();
    if (!target) { void this.map.animateTo(this.fitView, 500); return }
    if (target.kind === 'regions') {
      await this.map.highlight(target.regions.map(r => this.map.regionPath(r)).filter((d): d is string => !!d), 1.5, [60, 40]);
      return;
    }
    let d: string | undefined;
    if (target.kind === 'region') d = this.map.regionPath(q.place.region);
    else {
      // outlines are keyed by the district polygon (Kemendagri) code
      const code = q.place.code, b = await this.outlinesOf(code.slice(0, 2));
      d = target.kind === 'regency' ? b.kab[code.slice(0, 5)] : b.kec[code];
    }
    if (d && this.q === q) await this.map.highlight([d], 2.6, [24, 16]);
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

  // ---- clock ----
  private stopTimer() { cancelAnimationFrame(this.timer); this.timer = 0 }

  private startTimer() {
    this.stopTimer();
    if (this.learn) return;
    this.deadline = performance.now() + ROUND_MS;
    const tm = this.querySelector('#tm')!, txt = this.querySelector<HTMLElement>('#tmTxt')!;
    const tick = (now: number) => {
      if (!this.q || this.result) return;
      const left = Math.max(0, this.deadline - now);
      const sec = String(Math.floor(left / 1000)).padStart(2, '0'), cs = String(Math.floor(left % 1000 / 10)).padStart(2, '0');
      txt.innerHTML = mono(`${sec}:${cs}`);
      tm.classList.toggle('low', left <= 5000);
      if (left <= 0) { void this.finish(); return }
      this.timer = requestAnimationFrame(tick);
    };
    this.timer = requestAnimationFrame(tick);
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

  /** Counts the average on the pill from one value to the next. */
  private tweenAverage(from: number, to: number) {
    cancelAnimationFrame(this.avgAnim);
    if (reducedMotion()) { this.average = to; return }
    const t0 = performance.now(), ms = 450;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      this.average = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) this.avgAnim = requestAnimationFrame(step);
    };
    this.avgAnim = requestAnimationFrame(step);
  }
  private avgAnim = 0;

  /** The landing: a loss shakes the screen and reddens its edges, a gain glows yellow; the bar
   * that took it (HP, or the study average) bounces and shows which. */
  private hitFX(delta: number, bar: HTMLElement) {
    const fx = this.querySelector<HTMLElement>('#fx')!, game = this.querySelector<HTMLElement>('#game')!, hp = bar;
    fx.className = 'fx';
    void fx.offsetWidth;
    if (delta < 0) {
      fx.className = 'fx hit';
      game.classList.remove('shake'); void game.offsetWidth; game.classList.add('shake');
    } else if (delta > 0) fx.className = 'fx heal';
    hp.classList.toggle('heal', delta > 0);
    hp.classList.toggle('hurt', delta < 0);
    hp.classList.remove('hit'); void hp.offsetWidth; hp.classList.add('hit');
  }

  /** Sends a copy of `from` in an arc onto `to`. */
  private fly(from: HTMLElement, to: HTMLElement): Promise<void> {
    if (reducedMotion()) return Promise.resolve();
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const copy = from.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.classList.add('flying');
    Object.assign(copy.style, { left: `${a.left}px`, top: `${a.top}px` });
    document.body.appendChild(copy);
    from.style.visibility = 'hidden';
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const flight = copy.animate([
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${dx * .35}px,${dy * .35 - 50}px) scale(1.3)`, offset: .4 },
      { transform: `translate(${dx}px,${dy}px) scale(.7)` },
    ], { duration: 560, easing: 'cubic-bezier(.45,0,.8,.6)' });
    // the chip is spent on the hit: it does not come back to the result
    return flight.finished.then(() => copy.remove());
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
  private hintBar() {
    const q = this.q!;
    if (!this.learn || this.result) return null;
    return html`<div class="hint" id="hint">${q.clues.length
      ? q.clues.map(c => html`<span>${chip(c, c.kind === 'meta' ? q.clues.filter(x => x.kind === 'meta').indexOf(c) : -1)} ${c.ko}</span>`)
      : html`<span>지명 패턴 없음 · 감으로</span>`}</div>`;
  }

  render() {
    const { q, result, learn } = this, on = learn || !!result;
    const guess = this.loading ? 'LOADING…' : this.pin ? 'GUESS' : 'TAP THE MAP';
    const cls = ['scene', this.photo ? 'ph' : '', result ? 'done' : ''].filter(Boolean).join(' ');
    return html`
      <section class=${cls} id="game" ?hidden=${!this.active}>
        <div class="stage" id="stage">
          <div class="sv" id="sv"></div>
          <div class="hud">
            <button class="home" id="home" aria-label="Home" @click=${() => this.emit('home')}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
            <div class="hp" id="hp" role="meter" aria-label="HP" aria-valuemin="0" aria-valuemax=${HP_MAX} ?hidden=${learn}>
              <i class="ghost" id="hpGhost"></i><i class="fill" id="hpFill"></i>
              <b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z"/></svg><span class="mono" id="hpTxt">${fmt(HP_MAX)}</span></b>
            </div>
            <span class="tm" id="tm" ?hidden=${learn}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg><b class="mono" id="tmTxt"></b></span>
            <span class="pill" id="score" ?hidden=${!learn}>${this.average != null ? `AVG ${fmt(this.average)}` : 'STUDY'}</span>
          </div>
          <div class="cap" id="cap">
            <div class="sign"><p class="pre" id="pre">${q ? segments(q.pre, on, q.clues) : null}</p><p class="name" id="name">${q ? segments(q.main, on, q.clues) : null}</p></div>
            ${q ? this.hintBar() : null}
          </div>
          ${q ? html`<a class="open" id="photoLink" target="_blank" rel="noopener" href=${streetViewLink(q.place.pano, q.place.heading)}>STREET VIEW ↗</a>` : null}
        </div>
        <div class="mapw" id="mapw">
          <svg id="map" role="img" aria-label="Map of Indonesia. Tap to drop a pin."></svg>
          <button class="guess" id="guess" ?hidden=${!!result} ?disabled=${!this.pin || this.loading} @click=${() => this.finish()}>${guess}</button>
        </div>
        <ig-result .world=${this.world} .q=${q} .result=${result} ?learn=${learn}
          @zoom=${(e: CustomEvent<ZoomTarget>) => this.zoom(e.detail)} @next=${() => this.onNext()}></ig-result>
      </section>
      <div class="fx" id="fx" aria-hidden="true"></div>
      <div class="flash" id="flash" aria-hidden="true"><span id="flashTxt"></span></div>`;
  }

  /** Enter: guess, or go on after the result. */
  enter() {
    if (!this.active || !this.q) return;
    if (this.result) this.onNext();
    else if (this.pin) void this.finish();
  }
}
customElements.define('ig-game', IgGame);
