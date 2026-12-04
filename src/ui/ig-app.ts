import { html } from 'lit';
import type { RegionId } from '../data/types';
import { loadWorld, type World } from '../data/world';
import { HintReader } from '../game/hints';
import { MEDALS } from '../game/scoring';
import { Session } from '../game/session';
import { reducedMotion } from '../lib/format';
import { loadChoices, saveChoices, type Choices } from '../game/settings';
import { WHOLE_MAP, type ViewBox } from '../lib/geo';
import { viewAround } from '../map/map-view';
import { LightElement } from './base';
import './ig-dialogs';
import './ig-game';
import type { IgGame } from './ig-game';
import './ig-game-over';
import './ig-title';
import type { StartRequest } from './ig-title';

type Scene = 'title' | 'game';

/** The slabs cover the screen and the name stamps in, then it holds a moment (see .wipe in
 * title.css); uncovering takes WIPE_OUT_MS. */
const WIPE_MS = 1250, WIPE_OUT_MS = 750;

/** Root: loads the data, keeps the player's choices, switches scenes, starts runs. */
export class IgApp extends LightElement {
  static properties = {
    world: { state: true }, choices: { state: true }, scene: { state: true }, starting: { state: true },
    dialog: { state: true }, failed: { state: true }, session: { state: true }, wipe: { state: true },
  };
  declare world: World | null;
  declare choices: Choices;
  declare scene: Scene;
  declare starting: boolean;
  declare dialog: 'where' | 'licenses' | 'over' | null;
  declare failed: boolean;
  declare session: Session | null;
  /** the slab wipe between title and game: covering, uncovering, or none */
  declare wipe: 'in' | 'out' | '';
  private reader: HintReader | null = null;

  constructor() {
    super();
    this.world = null;
    this.choices = { regions: new Set() };
    this.scene = 'title';
    this.starting = false;
    this.dialog = null;
    this.failed = false;
    this.session = null;
    this.wipe = '';
  }

  connectedCallback() {
    super.connectedCallback();
    loadWorld().then(w => {
      this.reader = new HintReader(w);
      this.choices = loadChoices(w.regionIds);
      this.world = w;
    }).catch(err => { console.error(err); this.failed = true });
    addEventListener('keydown', this.onKey);
  }

  private get game() { return this.querySelector<IgGame>('ig-game')! }

  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { if (this.dialog !== 'over') this.dialog = null }
    else if (e.key === 'Enter' && this.scene === 'game' && !e.repeat && this.dialog !== 'over') { e.preventDefault(); this.game.enter() }
  };

  private setChoices(c: Partial<Choices>) {
    this.choices = { ...this.choices, ...c };
    saveChoices(this.choices);
  }

  /** The map view a run starts from: the picked islands, or all of Indonesia. */
  private homeView(): ViewBox {
    const w = this.world!, picked = this.choices.regions;
    if (picked.size === w.regionIds.length) return [...WHOLE_MAP];
    const islands = new Set([...picked].map(r => w.islandOf(r)));
    return viewAround([...islands].map(i => w.geo.bbox[i]).filter(Boolean));
  }

  /** AGAIN repeats the last run's mode and medal. */
  private last: StartRequest = { mode: 'game', medal: 'gold' };

  private async start(req: StartRequest = this.last) {
    const w = this.world!, pool = w.rows.filter(row => this.choices.regions.has(w.regionOfRow(row)));
    if (!pool.length || this.starting) return;
    this.last = req;
    this.dialog = null;
    this.starting = true;
    this.session = new Session(w, this.reader!, pool, req.mode, Math.random, req.medal);
    // the slabs cover the screen while the first photo loads, then sweep off the game
    const ms = reducedMotion() ? 0 : WIPE_MS;
    this.wipe = 'in';
    const covered = new Promise(done => setTimeout(done, ms));
    await this.updateComplete;
    await Promise.all([this.game.prepare(this.session, this.homeView()), covered]);
    this.starting = false;
    this.scene = 'game';
    this.wipe = 'out';
    setTimeout(() => { if (this.wipe === 'out') this.wipe = '' }, reducedMotion() ? 0 : WIPE_OUT_MS);
    await this.updateComplete;
    await this.game.newRound();
  }

  private toTitle() {
    this.game.stop();
    this.dialog = null;
    this.scene = 'title';
  }

  render() {
    const w = this.world;
    if (this.failed) return html`<section class="scene" id="title"><div class="launch"><p class="note">COULD NOT LOAD</p></div></section>`;
    return html`
      <ig-title .world=${w} .choices=${this.choices} ?starting=${this.starting} ?active=${this.scene === 'title'}
        @open-where=${() => { this.dialog = 'where' }} @open-licenses=${() => { this.dialog = 'licenses' }}
        @start=${(e: CustomEvent<StartRequest>) => this.start(e.detail)}></ig-title>
      ${w ? html`<ig-game .world=${w} ?active=${this.scene === 'game'} @home=${() => this.toTitle()} @over=${() => { this.dialog = 'over' }}></ig-game>` : null}
      ${w ? html`<ig-where .world=${w} .regions=${this.choices.regions} ?open=${this.dialog === 'where'}
        @change=${(e: CustomEvent<Set<RegionId>>) => this.setChoices({ regions: e.detail })} @close=${() => { this.dialog = null }}></ig-where>` : null}
      <ig-licenses ?open=${this.dialog === 'licenses'} @close=${() => { this.dialog = null }}></ig-licenses>
      <ig-game-over ?open=${this.dialog === 'over'} .rounds=${this.session?.rounds ?? 0} .medal=${this.session?.medal ?? 'gold'} .distances=${this.session?.distances ?? []}
        @again=${() => this.start()} @home=${() => this.toTitle()}></ig-game-over>
      <div class="wipe ${this.wipe} ${this.last.mode === 'game' ? this.last.medal : ''}" aria-hidden="true"><i></i><i><b>${this.last.mode === 'learn' ? 'Study' : MEDALS[this.last.medal].name}</b></i></div>`;
  }
}
customElements.define('ig-app', IgApp);
