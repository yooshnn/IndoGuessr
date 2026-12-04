import { html, nothing } from 'lit';
import type { World } from '../data/world';
import type { Question } from '../game/question';
import { HP_MAX, POINTS_MAX } from '../game/scoring';
import type { RoundResult } from '../game/session';
import { countUp, fmt } from '../lib/format';
import { LightElement } from './base';
import { chip, regionTag, ruby, segments } from './text';

/** What a tap on the result asks the map to outline. */
export type ZoomTarget = { kind: 'region' } | { kind: 'regency' } | { kind: 'district' } | { kind: 'regions'; regions: string[] } | null;

/** Result panel: distance and HP (or points), where it was, the sign with what gave it away, NEXT.
 * Events: zoom (detail: ZoomTarget, null to go back), next. */
export class IgResult extends LightElement {
  static properties = {
    world: { attribute: false }, q: { attribute: false }, result: { attribute: false },
    learn: { type: Boolean }, active: { state: true },
  };
  declare world: World;
  declare q: Question | null;
  declare result: RoundResult | null;
  declare learn: boolean;
  /** the tapped name, as its data-z key */
  declare active: string | null;

  constructor() {
    super();
    this.q = null;
    this.result = null;
    this.learn = false;
    this.active = null;
  }

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('q')) this.active = null;
  }

  /** Taps on "where it was" names and on meta rows: outline on the map; the same tap again zooms back. */
  private tap(e: Event) {
    const t = (e.target as Element).closest<HTMLElement>('[data-z]');
    if (!t) return;
    const z = t.dataset.z!;
    if (this.active === z) { this.active = null; this.emit<ZoomTarget>('zoom', null); return }
    this.active = z;
    if (z.startsWith('meta:')) {
      const c = this.metas[Number(z.slice(5))];
      this.emit<ZoomTarget>('zoom', { kind: 'regions', regions: c.regions! });
    } else this.emit<ZoomTarget>('zoom', { kind: z === 'prov' ? 'region' : z === 'kab' ? 'regency' : 'district' } as ZoomTarget);
  }

  private get metas() { return this.q?.clues.filter(c => c.kind === 'meta') ?? [] }

  private bars() {
    const { result: r, learn } = this;
    const before = learn ? 0 : Math.max(0, r!.hpBefore) / HP_MAX;
    const after = learn ? r!.points / POINTS_MAX : Math.max(0, r!.hpAfter) / HP_MAX;
    return { before, after };
  }

  /** The numbers count up and the bar moves once the answer has landed on the map. */
  play() {
    const r = this.result!, { before, after } = this.bars();
    const km = this.querySelector('#km')!, bar = this.querySelector('#rbar')!;
    const fill = bar.querySelector<HTMLElement>('.fill')!, ghost = bar.querySelector<HTMLElement>('.ghost')!;
    if (r.km == null) km.textContent = 'TIME';
    else countUp(km, r.km < 1 ? Math.round(r.km * 1000) : Math.round(r.km), 500, fmt);
    fill.style.transform = `scaleX(${after})`;
    ghost.style.transform = `scaleX(${Math.max(before, after)})`;
    if (!this.learn) {
      setTimeout(() => { ghost.style.transform = `scaleX(${after})` }, 200);
      countUp(this.querySelector('#hpNow')!, Math.max(0, r.hpAfter), 700, fmt);
    }
  }

  /** Shrinks the card's type when the clues overflow; past that the card scrolls and NEXT stays put. */
  fit() {
    const c = this.querySelector<HTMLElement>('#clue');
    if (!c) return;
    c.classList.remove('tight');
    if (c.scrollHeight - c.clientHeight > 1) c.classList.add('tight');
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('result') && this.result) {
      this.querySelector('#clue')!.scrollTop = 0;
      this.fit();
    }
  }

  render() {
    const { q, result: r, learn, world } = this;
    if (!q || !r) return html`<section class="res" id="res" hidden></section>`;
    const { place } = q, city = place.regency.kind === 'kota';
    const unit = r.km == null ? '' : r.km < 1 ? 'M' : 'KM';
    const good = learn ? r.points >= 4500 : r.delta >= 0;
    const tag = learn ? `${fmt(r.points)} PTS` : `${r.delta > 0 ? '+' : r.delta < 0 ? '−' : '±'}${fmt(Math.abs(r.delta))}`;
    const { before } = this.bars();
    const on = (z: string) => this.active === z ? 'tap on' : 'tap';
    return html`
      <section class="res" id="res" aria-live="polite" @click=${this.tap}>
        <div class="score" id="scoreRow">
          <strong><span id="km">${r.km == null ? 'TIME' : '0'}</span><small>${unit}</small></strong>
          <div class="meter">
            <div class="lbl"><span>${learn ? 'SCORE' : 'HP'} <span id="hpNow">${learn ? fmt(r.points) : fmt(Math.max(0, r.hpBefore))}</span>${learn ? ' / 5,000' : ''}</span><em class=${good ? 'up' : ''}>${tag}</em></div>
            <div class="bar ${!learn && r.delta > 0 ? 'heal' : ''}" id="rbar"><i class="ghost" style="transform:scaleX(${before})"></i><i class="fill" style="transform:scaleX(${before})"></i></div>
          </div>
        </div>
        <div class="where" id="whereBox">
          <h3><span class=${on('prov')} data-z="prov">${world.regionName(place.region)}</span></h3>
          <p><span class=${on('kec')} data-z="kec">${ruby(place.district.name)} 면</span> · <span class=${on('kab')} data-z="kab">${ruby(place.regency.name)} ${city ? '시' : '군'}</span></p>
        </div>
        <div class="sheet">
          <div class="card" id="clue">
            <div class="sg ${this.active?.startsWith('meta:') ? `pick${this.active.slice(5)}` : ''}"><span class="p">${segments(q.pre, true, q.clues)}</span> ${segments(q.main, true, q.clues)}</div>
            ${q.clues.length ? q.clues.map(c => {
              const i = c.kind === 'meta' ? this.metas.indexOf(c) : -1, key = `meta:${i}`, on = this.active === key;
              return html`<div class=${i >= 0 ? `cl tap-row${on ? ' on' : ''}` : c.kind === 'gloss' ? 'cl gloss' : 'cl'} data-z=${i >= 0 ? key : nothing}>${chip(c, i)}<span>${c.ko}</span>${regionTag(c, x => world.regionName(x), on)}</div>`;
            }) : html`<div class="cl"><span>지역 단서 없음</span></div>`}
          </div>
          <button class="next" id="next" @click=${() => this.emit('next')}>${r.over ? 'RESULTS' : 'NEXT'}</button>
        </div>
      </section>`;
  }

}
customElements.define('ig-result', IgResult);
