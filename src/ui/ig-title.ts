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

/** Title scene. PLAY and STUDY each open their choices in place, pushing the other out: PLAY the
 * medals, STUDY a single start slab. Tapping the open one again closes it.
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
  /** which mode's choices are showing */
  declare open: Mode | null;

  constructor() {
    super();
    this.world = null;
    this.starting = false;
    this.active = true;
    this.open = null;
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('active') && this.active) {
      this.open = null;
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
    const pick = (e: Event) => (e.currentTarget as HTMLElement).classList.add('picked');
    const shows = (m: Mode | null) => m === open;
    /** a fold grows or collapses with its content; off folds take no focus */
    const fold = (on: boolean, body: unknown, cls = '') => html`<div class="fold ${cls} ${on ? 'on' : ''}" ?inert=${!on}><div>${body}</div></div>`;
    const modeSlab = (m: Mode, label: string) => html`
      <button class="slab mode ${m}" id=${m === 'game' ? 'play' : 'study'} ?disabled=${!ready} aria-expanded=${shows(m)}
        @click=${() => { this.open = shows(m) ? null : m }}>
        <b>${label}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
      </button>`;
    const medal = (m: Medal, i: number) => html`
      <button class="slab medal ${m}" style="--i:${i}" data-medal=${m} ?disabled=${!ready} @click=${(e: Event) => { pick(e); this.go('game', m) }}>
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
        <div class="launch" data-open=${open ?? ''}>
          ${fold(open !== 'learn', modeSlab('game', 'Play'))}
          ${fold(open === 'game', html`<div role="group" aria-label="Medal">${(['silver', 'gold', 'platinum'] as const).map(medal)}</div>`, 'choices')}
          ${fold(open !== 'game', modeSlab('learn', 'Study'))}
          ${fold(open === 'learn', html`
            <button class="slab go" id="studyGo" style="--i:0" ?disabled=${!ready} @click=${(e: Event) => { pick(e); this.go('learn') }}>
              <b>Start</b><span>No HP · no timer · clues shown</span>
            </button>`, 'choices')}
          ${note ? html`<p class="note" id="note">${note}</p>` : null}
        </div>
      </section>`;
  }
}
customElements.define('ig-title', IgTitle);
