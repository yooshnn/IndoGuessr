import { html } from 'lit';
import type { World } from '../data/world';
import { LightElement } from './base';

/** Area picker: whole islands or single regions. Events: change (detail: Set of region ids), close. */
export class IgWhere extends LightElement {
  static properties = { world: { attribute: false }, regions: { attribute: false }, open: { type: Boolean } };
  declare world: World;
  declare regions: Set<string>;
  declare open: boolean;

  constructor() { super(); this.open = false }

  private set(next: Set<string>) { this.emit('change', next) }

  private toggleIsland(i: string) {
    const rs = this.world.regionsOn(i), all = rs.every(r => this.regions.has(r)), next = new Set(this.regions);
    rs.forEach(r => all ? next.delete(r) : next.add(r));
    this.set(next);
  }

  private toggleRegion(r: string) {
    const next = new Set(this.regions);
    next.has(r) ? next.delete(r) : next.add(r);
    this.set(next);
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('open') && this.open) this.querySelector<HTMLElement>('#closeWhere')?.focus({ preventScroll: true });
  }

  render() {
    if (!this.world) return null;
    const w = this.world, close = () => this.emit('close');
    return html`
      <div class="ov" id="whereOv" ?hidden=${!this.open} @click=${(e: Event) => e.target === e.currentTarget && close()}>
        <div class="dlg" role="dialog" aria-modal="true" aria-labelledby="whereH">
          <h2 id="whereH">Where</h2>
          <div id="wgrid">${w.islandIds.map(i => {
            const rs = w.regionsOn(i), c = rs.filter(r => this.regions.has(r)).length;
            const state = c === rs.length ? 'true' : c ? 'mixed' : 'false';
            return html`<div class="wg">
              <button class="wi" aria-pressed=${state} @click=${() => this.toggleIsland(i)}><i>${c === rs.length ? '✓' : c ? '–' : ''}</i>${w.islandName(i)}</button>
              ${rs.length > 1 ? html`<div class="isles">${rs.map(r => html`<button data-r=${r} aria-pressed=${this.regions.has(r)} @click=${() => this.toggleRegion(r)}>${w.regionName(r)}</button>`)}</div>` : null}
            </div>`;
          })}</div>
          <div class="wbtns"><button @click=${() => this.set(new Set(w.regionIds))}>ALL</button><button @click=${() => this.set(new Set())}>NONE</button></div>
          <button class="dclose" id="closeWhere" @click=${close}>DONE</button>
        </div>
      </div>`;
  }
}
customElements.define('ig-where', IgWhere);

/** Sources and licenses. Event: close. */
export class IgLicenses extends LightElement {
  static properties = { open: { type: Boolean } };
  declare open: boolean;

  constructor() { super(); this.open = false }

  updated(changed: Map<string, unknown>) {
    if (changed.has('open') && this.open) {
      this.querySelector('.dlg')!.scrollTop = 0;
      this.querySelector<HTMLElement>('.dclose')?.focus({ preventScroll: true });
    }
  }

  render() {
    const close = () => this.emit('close');
    return html`
      <div class="ov" ?hidden=${!this.open} @click=${(e: Event) => e.target === e.currentTarget && close()}>
        <div class="dlg" role="dialog" aria-modal="true" aria-labelledby="licH">
          <h2 id="licH">Sources &amp; licenses</h2>
          <h3>Street View locations</h3>
          <p>Indonesian locations from <a href="https://github.com/codergautam/worldguessr">WorldGuessr</a>, used under the <a href="https://polyformproject.org/licenses/noncommercial/1.0.0">PolyForm Noncommercial License 1.0.0</a>. Required Notice: Copyright Gautam Anand (https://worldguessr.com). This game is non-commercial.</p>
          <h3>Placenames</h3>
          <p><a href="https://github.com/edwardsamuel/Wilayah-Administratif-Indonesia">Wilayah Administratif Indonesia</a> by Edward Samuel Pasaribu. Source data: Badan Pusat Statistik (Statistics Indonesia), collected January 2018. Licensed <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>; the question data here is derived from it and shared under the same license.</p>
          <h3>Districts</h3>
          <p>District boundaries from <a href="https://github.com/cahyadsn/wilayah_boundaries">cahyadsn/wilayah_boundaries</a> (MIT), used to find which district each location is in. The sign wording is made up; the place names on it are the real village, district, regency and province of that location.</p>
          <h3>Map</h3>
          <p>Simplified from indonesia-en.geojson in <a href="https://github.com/superpikar/indonesia-geojson">superpikar/indonesia-geojson</a>. The repository states no license; it credits info-geospasial.com, Highcharts map data and Vizzuality growasia.</p>
          <h3>Street View</h3>
          <p>Google Street View through the Maps Embed API. This site uses Google Maps APIs; see the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.</p>
          <h3>Placename patterns</h3>
          <p>Scored on the village and district names above, counted where Street View has coverage. First ideas from the r/geoguessr post <a href="https://www.reddit.com/r/geoguessr/comments/1fnyi06/a_guide_to_region_guessing_indonesia_placenames/">A guide to region guessing: Indonesia placenames</a>; Gorontalo sound rules after J. Noorduyn, <i>Sound changes in the Gorontalo language</i> (Pacific Linguistics).</p>
          <h3>Korean readings</h3>
          <p>Made by rule, loosely after the National Institute of Korean Language’s Malay-Indonesian transcription. Regional languages are approximate.</p>
          <h3>Fonts</h3>
          <p>Anton, Barlow, Barlow Condensed, Gothic A1 via Google Fonts, SIL Open Font License 1.1.</p>
          <button class="dclose" id="closeLic" @click=${close}>CLOSE</button>
        </div>
      </div>`;
  }
}
customElements.define('ig-licenses', IgLicenses);
