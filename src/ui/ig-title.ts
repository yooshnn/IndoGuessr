import { html, svg } from 'lit';
import type { World } from '../data/world';
import type { Choices } from '../game/settings';
import { LightElement } from './base';

/** Picked areas in words: whole islands by name, single regions otherwise. */
export function whereSummary(world: World | null, regions: Set<string>): string {
  if (!world) return '';
  if (regions.size === world.regionIds.length) return 'All Indonesia';
  if (!regions.size) return 'Nothing picked';
  const names: string[] = [];
  for (const i of world.islandIds) {
    const rs = world.regionsOn(i), on = rs.filter(r => regions.has(r));
    if (on.length === rs.length) names.push(world.islandName(i));
    else names.push(...on.map(r => world.regionName(r)));
  }
  return names.length <= 3 ? names.join(' · ') : `${regions.size} of ${world.regionIds.length} areas`;
}

/** Title scene. Events: mode (detail: Mode), open-where, open-licenses, start. */
export class IgTitle extends LightElement {
  static properties = { world: { attribute: false }, choices: { attribute: false }, starting: { type: Boolean }, active: { type: Boolean } };
  declare world: World | null;
  declare choices: Choices;
  declare starting: boolean;
  /** the scene is on screen */
  declare active: boolean;

  constructor() {
    super();
    this.world = null;
    this.starting = false;
    this.active = true;
  }

  private art() {
    const w = this.world;
    if (!w) return null;
    const all = this.choices.regions.size === w.regionIds.length;
    const on = new Set(all ? [] : [...this.choices.regions].map(r => w.islandOf(r)));
    return svg`<path class="x" d=${w.geo.context}></path>${Object.entries(w.geo.islands).map(([k, d]) => svg`<path class=${on.has(k) ? 'i on' : 'i'} d=${d}></path>`)}`;
  }

  render() {
    const { world, choices } = this;
    const label = !world || this.starting ? 'LOADING…' : choices.regions.size ? 'START' : 'PICK A REGION';
    const mode = (m: string) => html`<button data-m=${m} aria-pressed=${choices.mode === m} @click=${() => this.emit('mode', m)}>${m === 'game' ? 'Play' : 'Study'}</button>`;
    return html`
      <section class="scene" id="title" ?hidden=${!this.active}>
        <div class="hero">
          <svg id="art" aria-hidden="true" viewBox="0 20 1400 690" preserveAspectRatio="xMidYMin meet">${this.art()}</svg>
          <button class="lic" @click=${() => this.emit('open-licenses')}>Sources &amp; licenses</button>
          <h1>Indo<br>Guessr</h1>
        </div>
        <div class="modes" role="group" aria-label="Mode">${mode('game')}${mode('learn')}</div>
        <button class="range" id="openWhere" aria-haspopup="dialog" @click=${() => this.emit('open-where')}>
          <span>Where</span><span id="whereSum">${whereSummary(world, choices.regions)}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
        </button>
        <button class="start" id="start" ?disabled=${!world || this.starting || !choices.regions.size} @click=${() => this.emit('start')}>${label}</button>
      </section>`;
  }
}
customElements.define('ig-title', IgTitle);
