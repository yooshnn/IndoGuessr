import { html, type TemplateResult } from 'lit';
import type { Clue, Segment } from '../game/question';
import { toHangul } from '../lib/hangul';

/** Meta colours, given out in list order (most reliable first). CSS: .m0 … .m4 */
export const META_COLORS = 5;

/** A coloured stretch of a sign line: characters [start, end) of the line text, colour index. */
type Range = [start: number, end: number, color: number];

/** Indonesian text with the Korean reading of each word above it. Numbers, abbreviations
 * ("Kab.", "No.") and words without letters get no reading. `ranges` colour parts of words. */
export function ruby(text: string, ranges: Range[] = []): TemplateResult[] {
  const out: TemplateResult[] = [];
  let at = 0;
  text.split(' ').forEach((w, i) => {
    const from = at;
    at += w.length + 1;
    const core = w.replace(/[,:·]+$/, ''), tail = w.slice(core.length);
    const reading = /\.$|^\d|^No\.?$|^RT|^RW/.test(core) || !/[a-z]/i.test(core) ? '' : toHangul(core.replace(/[^A-Za-z-]/g, ''));
    const word = colored(core, from, ranges);
    out.push(html`${i ? ' ' : ''}${reading ? html`<ruby>${word}<rt>${reading}</rt></ruby>` : word}${tail}`);
  });
  return out;
}

/** A word split into coloured and plain runs. */
function colored(word: string, offset: number, ranges: Range[]): TemplateResult | string {
  const colorAt = (i: number) => ranges.find(r => offset + i >= r[0] && offset + i < r[1])?.[2] ?? -1;
  const runs: [string, number][] = [];
  for (let i = 0; i < word.length; i++) {
    const c = colorAt(i);
    if (runs.length && runs[runs.length - 1][1] === c) runs[runs.length - 1][0] += word[i];
    else runs.push([word[i], c]);
  }
  if (runs.length === 1 && runs[0][1] < 0) return word;
  return html`${runs.map(([t, c]) => c < 0 ? t : html`<span class="m m${c % META_COLORS}" data-c=${c}>${t}</span>`)}`;
}

/** Where each meta sits on one line of text. Earlier metas (higher %) win where two overlap. */
function rangesIn(text: string, metas: Clue[]): Range[] {
  const owner: number[] = new Array(text.length).fill(-1);
  metas.forEach((c, color) => {
    for (const m of c.marks ?? []) {
      let from = text.indexOf(m.in);
      while (from >= 0) {
        for (let i = from + m.start; i < from + m.end; i++) if (owner[i] < 0) owner[i] = color;
        from = text.indexOf(m.in, from + m.in.length);
      }
    }
  });
  const out: Range[] = [];
  owner.forEach((c, i) => {
    if (c < 0) return;
    const last = out[out.length - 1];
    if (last && last[2] === c && last[1] === i) last[1] = i + 1; else out.push([i, i + 1, c]);
  });
  return out;
}

/** A sign line. When `on` (after answering, or in study mode), place names are marked and the
 * metas in `clues` are coloured where they sit. */
export function segments(segs: Segment[], on: boolean, clues: Clue[] = []) {
  const metas = on ? clues.filter(c => c.kind === 'meta') : [];
  return segs.map(([t, name], i) => {
    // a trailing comma belongs to the sign, not to the name
    const text = t.replace(/,$/, ''), comma = t.length > text.length ? ',' : '';
    const body = ruby(text, rangesIn(text, metas));
    return html`${i ? ' ' : ''}${on && name ? html`<i>${body}</i>` : body}${comma}`;
  });
}

/** The chip with what the sign says. Pattern words are read one by one; sound features like
 * "cc · bb · pp" stay as written. Metas take their colour from the sign. */
export function chip(c: Clue, color = -1): TemplateResult {
  const body = c.words
    ? c.text.split(' · ').map((t, i) => html`${i ? ' · ' : ''}${/^[A-Za-z ]+$/.test(t) ? ruby(t) : t}`)
    : ruby(c.text);
  const cls = c.kind === 'gloss' ? 'chipk gl' : color >= 0 ? `chipk c${color % META_COLORS}` : 'chipk';
  return html`<span class=${cls}>${body}</span>`;
}

/** Regions (or whole islands) a meta points to, with how often it holds there. */
export function regionTag(c: Clue, name: (id: string, island: boolean) => string, active: boolean): TemplateResult | null {
  if (!c.regions) return null;
  const where = c.islands ? c.islands.map(i => name(i, true)) : c.regions.map(r => name(r, false));
  return html`<span class=${active ? 'rg on' : 'rg'}><span class="pct ${c.pct! < 85 ? 'lo' : ''}">${c.pct}%</span>${where.join(' · ')}</span>`;
}

