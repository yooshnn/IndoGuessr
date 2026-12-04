import { html, svg } from 'lit';
import type { World } from '../data/world';
import type { Choices } from '../game/settings';
import { MEDALS, medalRule, type Medal } from '../game/scoring';
import type { Mode } from '../game/session';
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

/** What START asks for: study, or play at a medal. */
export interface StartRequest { mode: Mode; medal: Medal }

/** Title scene. PLAY opens the medal list in place; a medal or STUDY starts a run.
 * Events: open-where, open-licenses, start (detail: StartRequest). */
export class IgTitle extends LightElement {
  static properties = {
    world: { attribute: false }, choices: { attribute: false }, starting: { type: Boolean }, active: { type: Boolean },
    open: { state: true },
  };
  declare world: World | null;
  declare choices: Choices;
  declare starting: boolean;
  /** the scene is on screen */
  declare active: boolean;
  /** the medal list is showing */
  declare open: boolean;

  constructor() {
    super();
    this.world = null;
    this.starting = false;
    this.active = true;
    this.open = false;
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('active') && this.active) {
      this.open = false;
      this.querySelectorAll('.picked').forEach(m => m.classList.remove('picked'));
    }
  }

  private art() {
    const w = this.world;
    if (!w) return null;
    const all = this.choices.regions.size === w.regionIds.length;
    const on = new Set(all ? [] : [...this.choices.regions].map(r => w.islandOf(r)));
    return svg`<path class="x" d=${w.geo.context}></path>${Object.entries(w.geo.islands).map(([k, d]) => svg`<path class=${on.has(k) ? 'i on' : 'i'} d=${d}></path>`)}`;
  }

  private go(mode: Mode, medal: Medal = 'gold') {
    this.emit<StartRequest>('start', { mode, medal });
  }

  render() {
    const { world, choices, open } = this;
    const ready = !!world && !this.starting && choices.regions.size > 0;
    const note = !world || this.starting ? 'LOADING…' : choices.regions.size ? '' : 'PICK A REGION';
    const medal = (m: Medal, i: number) => html`
      <button class="medal ${m}" style="--i:${i}" data-medal=${m} ?disabled=${!ready || !open} tabindex=${open ? 0 : -1}
        @click=${(e: Event) => { (e.currentTarget as HTMLElement).classList.add('picked'); this.go('game', m) }}>
        <i aria-hidden="true"></i><b>${MEDALS[m].name}</b><span>${medalRule(m)}</span>
      </button>`;
    return html`
      <section class="scene" id="title" ?hidden=${!this.active}>
        <div class="hero">
          <svg id="art" aria-hidden="true" viewBox="0 20 1400 690" preserveAspectRatio="xMidYMin meet">${this.art()}</svg>
          <button class="lic" @click=${() => this.emit('open-licenses')}>Sources &amp; licenses</button>
          <h1><span>Indo</span><span>Guessr</span></h1>
        </div>
        <button class="range" id="openWhere" aria-haspopup="dialog" @click=${() => this.emit('open-where')}>
          <span>Where</span><span id="whereSum">${whereSummary(world, choices.regions)}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
        </button>
        <div class="launch ${open ? 'shown' : ''}">
          <div class="gobar">
            <button class="play" id="play" ?disabled=${!ready} aria-expanded=${open} @click=${() => { this.open = !open }}>
              Play<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>
            </button>
            <button class="study" id="study" ?disabled=${!ready || open} tabindex=${open ? -1 : 0} @click=${() => this.go('learn')}>Study</button>
          </div>
          <div class="medals" role="group" aria-label="Medal" aria-hidden=${!open}>
            <div>${(['silver', 'gold', 'platinum'] as const).map(medal)}</div>
          </div>
          ${note ? html`<p class="note" id="note">${note}</p>` : null}
        </div>
      </section>`;
  }
}
customElements.define('ig-title', IgTitle);
