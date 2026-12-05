import { html, svg } from 'lit';
import { keyEvent, Machine, type App, type StartRequest } from '../app/machine';
import type { IslandId } from '../data/types';
import { loadWorld, type World } from '../data/world';
import { HintReader } from '../game/hints';
import { mapScale, MEDALS } from '../game/scoring';
import { Deck, MODES } from '../game/session';
import { loadChoices, saveChoices, type Choices } from '../game/settings';
import { effect, Slot, wait } from '../lib/anim';
import { WHOLE_MAP, type ViewBox } from '../lib/geo';
import { viewAround } from '../map/map-view';
import { OutlineStore } from '../map/outlines';
import { LightElement } from './base';
import './ig-dialogs';
import './ig-game';
import type { IgGame, RunView } from './ig-game';
import './ig-game-over';
import './ig-lessons';
import type { IgLessons } from './ig-lessons';
import type { OverView } from './ig-game-over';
import './ig-title';

/** The slabs cover the screen, the name stamps in, the camera flies to where the run is and its
 * road sign goes up, then it holds a moment (see .wipe in title.css); the run starts no sooner. */
const WIPE_MS = 1900;
/** The same slabs for the lessons: the word stamps in over all of Indonesia lighting up, no road sign. */
const LESSONS_WIPE_MS = 1500;

/** The start screen's map: an SVG of this size, all of Indonesia first, then the run's island. */
const WIPE_W = 400, WIPE_H = 300;
const WHOLE: [number, number, number, number] = [10, 30, 1410, 710];

/** A CSS transform that fits a box [x0, y0, x1, y1] (map units) into the wipe map. */
function fitInto([x0, y0, x1, y1]: readonly number[], fill: number): string {
  const s = Math.min(5, WIPE_W * fill / (x1 - x0), WIPE_H * fill / (y1 - y0));
  return `translate(${WIPE_W / 2 - s * (x0 + x1) / 2}px,${WIPE_H / 2 - s * (y0 + y1) / 2}px) scale(${s})`;
}

/** Root: owns the app state machine, the data and the player's choices. It renders the scenes from
 * the state and runs the app-level effects (loading the data, getting a run started). */
export class IgApp extends LightElement {
  static properties = { state: { state: true }, choices: { state: true }, wipeOut: { state: true }, toLessons: { state: true } };
  declare state: App;
  declare choices: Choices;
  /** the slabs are sweeping off the first round, once, after the start */
  declare wipeOut: boolean;
  /** the slabs are covering the title on the way to the lessons */
  declare toLessons: boolean;
  private machine = new Machine();
  private world: World | null = null;
  private reader: HintReader | null = null;
  /** app-level effects of the state on screen */
  private effects = new Slot();
  private outlines = new OutlineStore();

  constructor() {
    super();
    this.state = this.machine.state;
    this.choices = { island: null, mode: 'signs' };
    this.wipeOut = false;
    this.toLessons = false;
    this.machine.subscribe((s, prev) => this.changed(s, prev));
  }

  connectedCallback() {
    super.connectedCallback();
    loadWorld().then(w => {
      this.world = w;
      this.reader = new HintReader(w);
      this.choices = loadChoices(w.islandIds);
      this.machine.send({ type: 'loaded' });
    }).catch(err => { console.error(err); this.machine.send({ type: 'failed' }) });
    addEventListener('keydown', this.onKey);
  }

  private get game() { return this.querySelector<IgGame>('ig-game')! }

  private onKey = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const ev = keyEvent(this.state, e.key);
    if (ev) { e.preventDefault(); this.machine.send(ev) }
  };

  private changed(s: App, prev: App) {
    this.state = s;
    if (s.at === prev.at) return;
    const signal = this.effects.next();
    if ((prev.at === 'starting' && s.at === 'run') || s.at === 'lessons') this.wipeOut = true;
    if (s.at === 'starting') effect(() => this.getReady(s.deck, signal));
  }

  /** While the slabs cover the screen: the first round's photo loads, then the run begins. */
  private async getReady(deck: Deck, signal: AbortSignal) {
    await this.updateComplete;
    await Promise.all([this.game.prepare(deck, this.homeView(), signal), wait(WIPE_MS, signal)]);
    this.machine.send({ type: 'ready' });
  }

  /** Slabs in, the lessons' data loading meanwhile, then the lessons under the slabs sweeping off. */
  private async openLessons() {
    if (this.toLessons || this.state.at !== 'title') return;
    this.toLessons = true;
    const lessons = this.querySelector<IgLessons>('ig-lessons')!;
    await Promise.all([wait(LESSONS_WIPE_MS), lessons.load().catch(() => {})]);
    this.toLessons = false;
    this.machine.send({ type: 'lessons' });
  }

  private setChoices(c: Partial<Choices>) {
    this.choices = { ...this.choices, ...c };
    saveChoices(this.choices);
  }

  /** The map view a run starts from: the picked island, or all of Indonesia. */
  private homeView(): ViewBox {
    const island = this.choices.island;
    return island ? viewAround([this.world!.geo.bbox[island]]) : [...WHOLE_MAP];
  }

  private start(req: StartRequest) {
    const w = this.world!, island = this.choices.island;
    const pool = island ? w.rows.filter(row => w.islandOf(w.regionOfRow(row)) === island) : w.rows;
    if (!pool.length) return;
    if (req.mode !== this.choices.mode) this.setChoices({ mode: req.mode });
    // the medals are set for all of Indonesia; on one island they scale with its size, as GeoGuessr's do
    const rules = { ...req, scale: mapScale(pool) };
    this.machine.send({ type: 'start', req: rules, deck: new Deck(w, this.reader!, pool, Math.random, req.mode) });
  }

  /** Where the run is: the map flies from all of Indonesia to the picked island, which lights up,
   * and a road sign names it. All of Indonesia stays whole and lights up entirely. */
  private wipeMap(w: World, lessons = false) {
    const island = lessons ? null : this.choices.island, geo = w.geo;
    const to = island ? fitInto(geo.bbox[island], .84) : fitInto(WHOLE, .9);
    return html`
      <svg class="wmap" viewBox="0 0 ${WIPE_W} ${WIPE_H}">
        <g style="--from:${fitInto(WHOLE, .9)};--to:${to}">
          <path class="c" d=${geo.context}/><path class="c" d=${geo.other_land}/>
          ${Object.entries(geo.islands).map(([id, d]) => svg`<path class=${!island || id === island ? 'lit' : ''} d=${d}/>`)}
        </g>
      </svg>
      ${lessons ? null : html`<p class="wsign"><svg viewBox="0 0 30 30"><path d="M4 15h18M15 7l8 8-8 8"/></svg>${island ? w.islandName(island) : 'All Indonesia'}</p>`}`;
  }

  render() {
    const s = this.state, w = this.world, send = this.machine.send;
    if (s.at === 'failed') return html`<section class="scene" id="title"><div class="launch"><p class="note">COULD NOT LOAD</p></div></section>`;
    const run: RunView | null = s.at === 'run' ? { ...s, over: false } : s.at === 'over' ? { ...s, over: true } : null;
    const over: OverView | null = s.at === 'over' ? { req: s.req, stats: s.stats, inspect: s.inspect } : null;
    const req = s.at === 'starting' || s.at === 'run' || s.at === 'over' ? s.req : null;
    return html`
      <ig-title .world=${w} .choices=${this.choices} .starting=${s.at === 'starting' ? s.req : null}
        ?active=${s.at === 'loading' || s.at === 'title' || s.at === 'starting'}
        @pick=${(e: CustomEvent<IslandId | null>) => this.setChoices({ island: e.detail })}
        @open-licenses=${() => send({ type: 'licenses', open: true })}
        @start=${(e: CustomEvent<StartRequest>) => this.start(e.detail)} @study=${() => this.openLessons()}></ig-title>
      <ig-lessons .world=${w} ?active=${s.at === 'lessons'} @home=${() => send({ type: 'home' })}></ig-lessons>
      ${w ? html`<ig-game .world=${w} .outlines=${this.outlines} .run=${run} .send=${send}></ig-game>` : null}
      <ig-licenses ?open=${s.at === 'title' && s.licenses} @close=${() => send({ type: 'licenses', open: false })}></ig-licenses>
      <ig-game-over .world=${w} .outlines=${this.outlines} .over=${over} .send=${send}
        @again=${() => req && this.start(req)} @home=${() => send({ type: 'home' })}></ig-game-over>
      <div class="wipe ${s.at === 'starting' || this.toLessons ? 'in' : this.wipeOut ? 'out' : ''} ${this.toLessons || s.at === 'lessons' ? 'lessons' : req?.medal ?? ''}" aria-hidden="true"
        @animationend=${(e: AnimationEvent) => { if (this.wipeOut && e.animationName === 'wipeout' && e.target === (e.currentTarget as Element).firstElementChild) this.wipeOut = false }}>
        <i></i><i><div class="wc">
          ${req?.mode === 'regencies' && !this.toLessons && s.at !== 'lessons' ? html`<em class="wmode">${MODES.regencies.name}</em>` : null}
          <b>${this.toLessons || s.at === 'lessons' ? 'Lessons' : MEDALS[req?.medal ?? 'gold'].name}</b>
          ${w && (this.toLessons || s.at === 'lessons') ? this.wipeMap(w, true) : w && req ? this.wipeMap(w) : null}
        </div></i>
      </div>`;
  }
}
customElements.define('ig-app', IgApp);
