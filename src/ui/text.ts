import { html, nothing, type TemplateResult } from 'lit';
import type { Clue, Segment } from '../game/question';
import { toHangul } from '../lib/hangul';

/** Indonesian text with the Korean reading of each word above it. Numbers, abbreviations
 * ("Kab.", "No.") and words without letters get no reading. `mark` highlights the text. */
export function ruby(text: string, mark = false): TemplateResult[] {
  const out: TemplateResult[] = [];
  text.split(' ').forEach((w, i) => {
    const core = w.replace(/[,:·]+$/, ''), tail = w.slice(core.length);
    const reading = /\.$|^\d|^No\.?$|^RT|^RW/.test(core) || !/[a-z]/i.test(core) ? '' : toHangul(core.replace(/[^A-Za-z-]/g, ''));
    const word = mark ? html`<i>${core}</i>` : html`${core}`;
    out.push(html`${i ? ' ' : ''}${reading ? html`<ruby>${word}<rt>${reading}</rt></ruby>` : word}${tail}`);
  });
  return out;
}

/** A sign line; place names are highlighted when `on` (after answering, or in study mode). */
export const segments = (segs: Segment[], on: boolean) =>
  segs.map(([t, hl], i) => html`${i ? ' ' : ''}${ruby(t, on && hl)}`);

/** The dark chip with what the sign says. Pattern words are read one by one; sound features
 * like "cc · bb · pp" stay as written. */
export function chip(c: Clue): TemplateResult {
  const body = c.words
    ? c.text.split(' · ').map((t, i) => html`${i ? ' · ' : ''}${/^[A-Za-z ]+$/.test(t) ? ruby(t) : t}`)
    : ruby(c.text);
  return html`<span class="chipk">${body}</span>`;
}

/** Regions a clue points to, with how often it holds there. Tapping shows them on the map;
 * `active` is the tapped tag's key, if any. */
export function regionTag(c: Clue, regionName: (r: string) => string, active: string | null): TemplateResult | typeof nothing {
  if (!c.regions) return nothing;
  const z = `regs:${c.regions.join(',')}`;
  return html`<span class=${active === z ? 'tap rg on' : 'tap rg'} data-z=${z}><span class="pct ${c.pct! < 85 ? 'lo' : ''}">${c.pct}%</span>${c.regions.map(regionName).join(' · ')}</span>`;
}
