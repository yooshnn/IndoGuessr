import { html, svg } from 'lit';
import type { StartRequest } from '../app/machine';
import type { IslandId } from '../data/types';
import type { World } from '../data/world';
import { MEDALS, type Medal } from '../game/scoring';
import { MODES, type Mode } from '../game/session';
import type { Choices } from '../game/settings';
import { LightElement } from './base';
import { TitleMap } from './title-map';

/** Title scene. The tag at the top left opens the island list (All Indonesia first); picking one
 * moves the camera there. The map can also be tapped (an island, or the picked one again for all)
 * and dragged. PLAY opens the modes in place (the last one played comes back on its mini sign), a mode
 * the medals; PLAY again goes back to the modes. LESSONS opens the lessons (the button keeps the id study).
 * Events: pick (detail: island or null), open-licenses, start (detail: StartRequest), study. */
export class IgTitle extends LightElement {
  static properties = {
    world: { attribute: false }, choices: { attribute: false }, starting: { attribute: false }, active: { type: Boolean },
    panel: { state: true }, mode: { state: true },
  };
  declare world: World | null;
  declare choices: Choices;
  /** the run being started, if one is: its slab shows picked */
  declare starting: StartRequest | null;
  /** the scene is on screen */
  declare active: boolean;
  /** what is open on the title: nothing, the island list, the modes, or the medals (one at a time) */
  declare panel: 'none' | 'menu' | 'modes' | 'medals';
  /** the mode picked on the way to the medals */
  declare mode: Mode;
  private map: TitleMap | null = null;

  constructor() {
    super();
    this.world = null;
    this.starting = null;
    this.active = true;
    this.panel = 'none';
    this.mode = 'signs';
  }

  private pick(island: IslandId | null) {
    this.panel = 'none';
    if (island !== this.choices.island) this.emit<IslandId | null>('pick', island);
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('active') && this.active && !this.starting) this.panel = 'none';
    const svgEl = this.querySelector<SVGSVGElement>('#art');
    if (this.world && svgEl && !this.map) {
      this.map = new TitleMap(svgEl, this.world.geo.bbox);
      this.map.onTap = i => this.emit<IslandId | null>('pick', this.choices.island === i ? null : i);
      this.camera(0);
    } else if (this.map && (changed.has('choices') || changed.has('panel'))) this.camera();
  }

  /** The picked island fills the view; otherwise the medals look at Sumatra and Java, or home. */
  private camera(ms = 700) {
    const m = this.map!, i = this.choices.island;
    m.goTo(i ? m.around([i]) : this.panel === 'medals' || this.panel === 'modes' ? m.around(['sumatra', 'java']) : m.around([]), ms);
  }

  private art() {
    const w = this.world;
    if (!w) return null;
    const pick = this.choices.island, g = w.geo;
    return svg`<path class="x" d=${g.context}></path><path class="x" d=${g.other_land}></path>
      ${Object.values(g.islands).map(d => svg`<path class="isl" d=${d}></path>`)}
      ${Object.entries(g.regions).map(([r, d]) => svg`<path class=${pick && w.islandOf(r) !== pick ? 'rg off' : 'rg'} d=${d}></path>`)}`;
  }

  private go(medal: Medal) {
    this.emit<StartRequest>('start', { mode: this.mode, medal });
  }

  /** the slab of the run being started shows picked */
  private picked(medal: Medal) {
    return this.starting?.medal === medal && this.starting.mode === this.mode ? 'picked' : '';
  }

  render() {
    const { world, choices, panel } = this, open = panel === 'medals' || panel === 'modes';
    const ready = !!world && !this.starting;
    const where = choices.island && world ? world.islandName(choices.island) : 'All Indonesia';
    const fold = (on: boolean, body: unknown, cls = '') => html`<div class="fold ${cls} ${on ? 'on' : ''}" ?inert=${!on}><div>${body}</div></div>`;
    const chevron = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`;
    const kind = (k: Mode, i: number) => html`
      <button class="slab kind ${k} ${choices.mode === k ? 'last' : ''}" style="--i:${i}" data-mode=${k} ?disabled=${!ready} @click=${() => { this.mode = k; this.panel = 'medals' }}>
        <i aria-hidden="true">${k === 'signs' ? html`<small>Desa</small>Sukorejo<small>Kec. Wonosari</small>` : html`<small>Kab.</small>Sleman`}</i>
        <b>${MODES[k].name}</b><span>${MODES[k].what}</span>
      </button>`;
    const medal = (m: Medal, i: number) => html`
      <button class="slab medal ${m} ${this.picked(m)}" style="--i:${i}" data-medal=${m} ?disabled=${!ready} @click=${() => this.go(m)}>
        <i aria-hidden="true"></i><b>${MEDALS[m].name}</b><span>${MEDALS[m].who}</span>
      </button>`;
    return html`
      <section class="scene" id="title" ?hidden=${!this.active}>
        <div class="hero">
          <svg id="art" viewBox="330 60 820 560" preserveAspectRatio="xMidYMin meet" aria-label="Tap an island to play only there">${this.art()}</svg>
          <button class="tag" id="whereTag" aria-expanded=${panel === 'menu'} ?disabled=${!world} @click=${() => { this.panel = panel === 'menu' ? 'none' : 'menu' }}>
            ${where}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>
          </button>
          ${panel === 'menu' ? html`<button class="shade" aria-label="Close" @click=${() => { this.panel = 'none' }}></button>` : null}
          <div class="menu ${panel === 'menu' ? 'on' : ''}" role="listbox" aria-label="Where" ?inert=${panel !== 'menu'}>
            ${[null, ...(world?.islandIds ?? [])].map((i, n) => html`
              <button role="option" class="item ${i === choices.island ? 'sel' : ''}" style="--i:${n}" data-island=${i ?? ''}
                aria-selected=${i === choices.island} @click=${() => this.pick(i)}>${i && world ? world.islandName(i) : 'All Indonesia'}</button>`)}
          </div>
          <button class="lic" @click=${() => this.emit('open-licenses')}>Sources &amp; licenses</button>
          <h1><span>Indo</span><span>Guessr</span></h1>
        </div>
        <div class="launch">
          <button class="slab mode play ${open ? 'sel' : ''}" id="play" ?disabled=${!ready} aria-expanded=${open}
            @click=${() => { this.panel = panel === 'medals' ? 'modes' : open ? 'none' : 'modes' }}><b>Play</b>${panel === 'medals' ? html`<span class="now">${MODES[this.mode].name}</span>` : null}${chevron}</button>
          ${fold(panel === 'modes', html`<div role="group" aria-label="Mode">${(['signs', 'regencies'] as const).map(kind)}</div>`, 'choices')}
          ${fold(panel === 'medals', html`<div role="group" aria-label="Medal">${(['silver', 'gold', 'platinum'] as const).map(medal)}</div>`, 'choices')}
          ${fold(!open, html`<button class="slab mode study" id="study" ?disabled=${!ready} @click=${() => this.emit('study')}><b>Lessons</b>${chevron}</button>`)}
          ${!world || this.starting ? html`<p class="note" id="note">LOADING…</p>` : null}
        </div>
      </section>`;
  }
}
customElements.define('ig-title', IgTitle);
