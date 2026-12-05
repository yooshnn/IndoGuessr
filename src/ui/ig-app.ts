import { html } from 'lit';
import { keyEvent, Machine, type App, type StartRequest } from '../app/machine';
import type { IslandId } from '../data/types';
import { loadWorld, type World } from '../data/world';
import { HintReader } from '../game/hints';
import { MEDALS } from '../game/scoring';
import { Deck } from '../game/session';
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
import type { OverView } from './ig-game-over';
import './ig-title';

/** The slabs cover the screen and the name stamps in, then it holds a moment (see .wipe in
 * title.css); the run starts no sooner than this. */
const WIPE_MS = 1250;

/** Root: owns the app state machine, the data and the player's choices. It renders the scenes from
 * the state and runs the app-level effects (loading the data, getting a run started). */
export class IgApp extends LightElement {
  static properties = { state: { state: true }, choices: { state: true }, wipeOut: { state: true } };
  declare state: App;
  declare choices: Choices;
  /** the slabs are sweeping off the first round, once, after the start */
  declare wipeOut: boolean;
  private machine = new Machine();
  private world: World | null = null;
  private reader: HintReader | null = null;
  /** app-level effects of the state on screen */
  private effects = new Slot();
  private outlines = new OutlineStore();

  constructor() {
    super();
    this.state = this.machine.state;
    this.choices = { island: null };
    this.wipeOut = false;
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
    if (prev.at === 'starting' && s.at === 'run') this.wipeOut = true;
    if (s.at === 'starting') effect(() => this.getReady(s.deck, signal));
  }

  /** While the slabs cover the screen: the first round's photo loads, then the run begins. */
  private async getReady(deck: Deck, signal: AbortSignal) {
    await this.updateComplete;
    await Promise.all([this.game.prepare(deck, this.homeView(), signal), wait(WIPE_MS, signal)]);
    this.machine.send({ type: 'ready' });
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
    this.machine.send({ type: 'start', req, deck: new Deck(w, this.reader!, pool, req.mode) });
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
        @start=${(e: CustomEvent<StartRequest>) => this.start(e.detail)}></ig-title>
      ${w ? html`<ig-game .world=${w} .outlines=${this.outlines} .run=${run} .send=${send}></ig-game>` : null}
      <ig-licenses ?open=${s.at === 'title' && s.licenses} @close=${() => send({ type: 'licenses', open: false })}></ig-licenses>
      <ig-game-over .world=${w} .outlines=${this.outlines} .over=${over} .send=${send}
        @again=${() => req && this.start(req)} @home=${() => send({ type: 'home' })}></ig-game-over>
      <div class="wipe ${s.at === 'starting' ? 'in' : this.wipeOut ? 'out' : ''} ${req?.mode === 'game' ? req.medal : ''}" aria-hidden="true"
        @animationend=${(e: AnimationEvent) => { if (this.wipeOut && e.animationName === 'wipeout' && e.target === (e.currentTarget as Element).firstElementChild) this.wipeOut = false }}>
        <i></i><i><b>${req?.mode === 'learn' ? 'Study' : MEDALS[req?.medal ?? 'gold'].name}</b></i>
      </div>`;
  }
}
customElements.define('ig-app', IgApp);
