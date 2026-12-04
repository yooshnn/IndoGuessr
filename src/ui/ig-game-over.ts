import { html } from 'lit';
import { MEDALS, type Medal } from '../game/scoring';
import { fmt } from '../lib/format';
import { LightElement } from './base';

/** End of a play-mode run. Events: again, home. */
export class IgGameOver extends LightElement {
  static properties = { open: { type: Boolean }, rounds: { type: Number }, distances: { attribute: false }, medal: { type: String } };
  declare open: boolean;
  declare rounds: number;
  declare distances: number[];
  declare medal: Medal;

  constructor() { super(); this.open = false; this.rounds = 0; this.distances = []; this.medal = 'gold' }

  updated(changed: Map<string, unknown>) {
    if (changed.has('open') && this.open) this.querySelector<HTMLElement>('#again')?.focus();
  }

  render() {
    const ds = this.distances;
    const avg = ds.length ? fmt(ds.reduce((a, b) => a + b, 0) / ds.length) : '—', best = ds.length ? fmt(Math.min(...ds)) : '—';
    return html`
      <div class="ov" id="overOv" ?hidden=${!this.open}>
        <div class="over" role="dialog" aria-modal="true" aria-labelledby="overH">
          <h2 id="overH">GAME<br>OVER</h2>
          <p class="om ${this.medal}"><i aria-hidden="true"></i>${MEDALS[this.medal].name} · ±0 at ${MEDALS[this.medal].zeroKm} km</p>
          <dl><div><dt>Rounds</dt><dd>${this.rounds}</dd></div><div><dt>Avg km</dt><dd>${avg}</dd></div><div><dt>Best km</dt><dd>${best}</dd></div></dl>
          <div class="btns"><button id="again" @click=${() => this.emit('again')}>AGAIN</button><button @click=${() => this.emit('home')}>HOME</button></div>
        </div>
      </div>`;
  }
}
customElements.define('ig-game-over', IgGameOver);
