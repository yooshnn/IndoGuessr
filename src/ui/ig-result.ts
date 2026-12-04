import { html, nothing } from 'lit';
import type { World } from '../data/world';
import type { Question } from '../game/question';
import type { RoundResult } from '../game/session';
import { countUp, fmt, reducedMotion } from '../lib/format';

const COUNT_MS = 500, RUN_MS = 380, POP_MS = 200;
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

  /** Once the answer has landed: the distance counts up, then turns into the damage (or points)
   * chip. Resolves with the chip, which the game sends flying to the HP bar (or the average). */
  async play(): Promise<HTMLElement> {
    const r = this.result!, km = this.querySelector('#km')!, chip = this.querySelector<HTMLElement>('#dmg')!;
    const ms = reducedMotion() ? 0 : COUNT_MS;
    if (r.km == null) km.textContent = 'TIME';
    else if (r.inside) km.textContent = 'INSIDE';
    else countUp(km, r.km < 1 ? Math.round(r.km * 1000) : Math.round(r.km), ms, fmt);
    await new Promise(done => setTimeout(done, ms));
    // the distance converts: the chip stamps in and its number runs up to the damage, then punches
    const value = this.learn ? r.points : Math.abs(r.delta);
    const sign = this.learn ? '' : r.delta > 0 ? '+' : r.delta < 0 ? '−' : '±', unit = this.learn ? ' PTS' : '';
    chip.classList.add('shown');
    countUp(chip, value, reducedMotion() ? 0 : RUN_MS, v => `${sign}${fmt(v)}${unit}`);
    await new Promise(done => setTimeout(done, reducedMotion() ? 0 : RUN_MS));
    chip.classList.add('punch');
    await new Promise(done => setTimeout(done, reducedMotion() ? 0 : POP_MS));
    return chip;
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
    const unit = r.km == null || r.inside ? '' : r.km < 1 ? 'M' : 'KM';
    const good = learn ? r.points >= 4500 : r.delta >= 0;
    const tag = learn ? `${fmt(r.points)} PTS` : `${r.delta > 0 ? '+' : r.delta < 0 ? '−' : '±'}${fmt(Math.abs(r.delta))}`;
    const on = (z: string) => this.active === z ? 'tap on' : 'tap';
    return html`
      <section class="res" id="res" aria-live="polite" @click=${this.tap}>
        <div class="score" id="scoreRow">
          <strong><span id="km">${r.km == null ? 'TIME' : r.inside ? 'INSIDE' : '0'}</span><small>${unit}</small></strong>
          <em id="dmg" class=${good ? 'dmg up' : 'dmg'}>${tag}</em>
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
              return html`<div class=${i >= 0 ? `cl tap-row${on ? ' on' : ''}` : c.kind === 'gloss' ? 'cl gloss' : 'cl'} data-z=${i >= 0 ? key : nothing}>${chip(c, i)}<span>${c.ko}</span>${regionTag(c, (x, island) => island ? world.islandName(x) : world.regionName(x), on)}</div>`;
            }) : html`<div class="cl"><span>지역 단서 없음</span></div>`}
          </div>
          <button class="next" id="next" @click=${() => this.emit('next')}>${r.over ? 'RESULTS' : 'NEXT'}</button>
        </div>
      </section>`;
  }

}
customElements.define('ig-result', IgResult);
