import { html, svg } from 'lit';
import type { IslandId } from '../data/types';
import type { World } from '../data/world';
import { MEDALS, type Medal } from '../game/scoring';
import type { Mode } from '../game/session';
import type { Choices } from '../game/settings';
import { LightElement } from './base';
import { TitleMap } from './title-map';

/** What a start asks for: study, or play at a medal. */
export interface StartRequest { mode: Mode; medal: Medal }

/** Title scene. The tag at the top left opens the island list (All Indonesia first); picking one
 * moves the camera there. The map can also be tapped (an island, or the picked one again for all)
 * and dragged. PLAY opens the medals in place; STUDY starts right away.
 * Events: pick (detail: island or null), open-licenses, start (detail: StartRequest). */
export class IgTitle extends LightElement {
  static properties = {
    world: { attribute: false }, choices: { attribute: false }, starting: { type: Boolean }, active: { type: Boolean },
    open: { state: true }, menu: { state: true },
  };
  declare world: World | null;
  declare choices: Choices;
  declare starting: boolean;
  /** the scene is on screen */
  declare active: boolean;
  /** the medals are showing */
  declare open: boolean;
  /** the island list is showing */
  declare menu: boolean;
  private map: TitleMap | null = null;

  constructor() {
    super();
    this.world = null;
    this.starting = false;
    this.active = true;
    this.open = false;
    this.menu = false;
  }

  private pick(island: IslandId | null) {
    this.menu = false;
    if (island !== this.choices.island) this.emit<IslandId | null>('pick', island);
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('active') && this.active) {
      this.open = false;
      this.menu = false;
      this.querySelectorAll('.picked').forEach(m => m.classList.remove('picked'));
    }
    const svgEl = this.querySelector<SVGSVGElement>('#art');
    if (this.world && svgEl && !this.map) {
      this.map = new TitleMap(svgEl, this.world.geo.bbox);
      this.map.onTap = i => this.emit<IslandId | null>('pick', this.choices.island === i ? null : i);
      this.camera(0);
    } else if (this.map && (changed.has('choices') || changed.has('open'))) this.camera();
  }

  /** The picked island fills the view; otherwise the medals look at Sumatra and Java, or home. */
  private camera(ms = 700) {
    const m = this.map!, i = this.choices.island;
    m.goTo(i ? m.around([i]) : this.open ? m.around(['sumatra', 'java']) : m.around([]), ms);
  }

  private art() {
    const w = this.world;
    if (!w) return null;
    const pick = this.choices.island, g = w.geo;
    return svg`<path class="x" d=${g.context}></path><path class="x" d=${g.other_land}></path>
      ${Object.values(g.islands).map(d => svg`<path class="isl" d=${d}></path>`)}
      ${Object.entries(g.regions).map(([r, d]) => svg`<path class=${pick && w.islandOf(r) !== pick ? 'rg off' : 'rg'} d=${d}></path>`)}`;
  }

  private go(e: Event, mode: Mode, medal: Medal = 'gold') {
    (e.currentTarget as HTMLElement).classList.add('picked');
    this.emit<StartRequest>('start', { mode, medal });
  }

  render() {
    const { world, choices, open } = this;
    const ready = !!world && !this.starting;
    const where = choices.island && world ? world.islandName(choices.island) : 'All Indonesia';
    const fold = (on: boolean, body: unknown, cls = '') => html`<div class="fold ${cls} ${on ? 'on' : ''}" ?inert=${!on}><div>${body}</div></div>`;
    const chevron = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`;
    const medal = (m: Medal, i: number) => html`
      <button class="slab medal ${m}" style="--i:${i}" data-medal=${m} ?disabled=${!ready} @click=${(e: Event) => this.go(e, 'game', m)}>
        <i aria-hidden="true"></i><b>${MEDALS[m].name}</b><span>${MEDALS[m].who}</span>
      </button>`;
    return html`
      <section class="scene" id="title" ?hidden=${!this.active}>
        <div class="hero">
          <svg id="art" viewBox="330 60 820 560" preserveAspectRatio="xMidYMin meet" aria-label="Tap an island to play only there">${this.art()}</svg>
          <button class="tag" id="whereTag" aria-expanded=${this.menu} ?disabled=${!world} @click=${() => { this.menu = !this.menu }}>
            ${where}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>
          </button>
          ${this.menu ? html`<button class="shade" aria-label="Close" @click=${() => { this.menu = false }}></button>` : null}
          <div class="menu ${this.menu ? 'on' : ''}" role="listbox" aria-label="Where" ?inert=${!this.menu}>
            ${[null, ...(world?.islandIds ?? [])].map((i, n) => html`
              <button role="option" class="item ${i === choices.island ? 'sel' : ''}" style="--i:${n}" data-island=${i ?? ''}
                aria-selected=${i === choices.island} @click=${() => this.pick(i)}>${i && world ? world.islandName(i) : 'All Indonesia'}</button>`)}
          </div>
          <button class="lic" @click=${() => this.emit('open-licenses')}>Sources &amp; licenses</button>
          <h1><span>Indo</span><span>Guessr</span></h1>
        </div>
        <div class="launch">
          <button class="slab mode play ${open ? 'sel' : ''}" id="play" ?disabled=${!ready} aria-expanded=${open}
            @click=${() => { this.open = !open }}><b>Play</b>${chevron}</button>
          ${fold(open, html`<div role="group" aria-label="Medal">${(['silver', 'gold', 'platinum'] as const).map(medal)}</div>`, 'choices')}
          ${fold(!open, html`<button class="slab mode study" id="study" ?disabled=${!ready} @click=${(e: Event) => this.go(e, 'learn')}><b>Study</b>${chevron}</button>`)}
          ${!world || this.starting ? html`<p class="note" id="note">LOADING…</p>` : null}
        </div>
      </section>`;
  }
}
customElements.define('ig-title', IgTitle);
