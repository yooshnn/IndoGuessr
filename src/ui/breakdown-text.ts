import type { World } from '../data/world';
import type { Judged, Verdict } from '../game/breakdown';
import type { Clue, Question } from '../game/question';
import { fmt } from '../lib/format';

/** Text pieces of the breakdown, as HTML strings: the replay writes them straight into its stage,
 * the Lit templates take them through unsafeHTML. Everything in them is the game's own data. */

export const VERDICT: Record<Verdict, string> = { missed: '놓침', used: '활용', fooled: '속음' };

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const signed = (d: number): string => d > 0 ? `+${fmt(d)}` : d < 0 ? `−${fmt(-d)}` : '±0';

/** The sign as one line. */
export const signText = (q: Question): string => [...q.pre, ...q.main].map(s => s[0]).join(' ');

const rx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Where a fact's name stands on the sign: "Kab. X" is written out as "Kabupaten X" on some. */
function factRe(c: Clue): RegExp {
  const kab = /^Kab\. (.+)$/.exec(c.text);
  return new RegExp(kab ? `\\bKab(?:upaten|\\.)\\s${rx(kab[1])}\\b` : `\\b${rx(c.text)}\\b`, 'g');
}

/** The sign with what each clue did on it: metas highlighted by verdict, names underlined. */
export function annotate(q: Question, judged: readonly Judged[]): string {
  const text = signText(q), meta: (Verdict | null)[] = new Array(text.length).fill(null), fact = [...meta];
  for (const { clue, v } of judged) {
    if (clue.kind === 'meta') {
      for (const m of clue.marks ?? []) {
        for (let at = text.indexOf(m.in); at >= 0; at = text.indexOf(m.in, at + m.in.length)) {
          for (let i = at + m.start; i < at + m.end; i++) meta[i] ??= v;
        }
      }
    } else {
      for (const m of text.matchAll(factRe(clue))) for (let i = m.index!; i < m.index! + m[0].length; i++) fact[i] ??= v;
    }
  }
  let out = '';
  for (let i = 0; i < text.length;) {
    let j = i;
    while (j < text.length && meta[j] === meta[i] && fact[j] === fact[i]) j++;
    let s = esc(text.slice(i, j));
    if (meta[i]) s = `<mark class="v-${meta[i]}">${s}</mark>`;
    if (fact[i]) s = `<u class="v-${fact[i]}">${s}</u>`;
    out += s;
    i = j;
  }
  return out;
}

/** Where a clue points, by name: a meta's islands or regions. */
export function whereOf(world: World, c: Clue): string {
  if (c.islands) return c.islands.map(i => world.islandName(i)).join(' · ');
  return (c.regions ?? []).map(r => world.regionName(r)).join(' · ');
}

/** One line of a round's explanation: verdict, the clue, where it points (metas) or what it is. */
export function explainLine(world: World, { clue, v }: Judged): string {
  const tag = `<span class="vt ${v}">${VERDICT[v]}</span><span class="w">${esc(clue.text)}</span>`;
  if (clue.kind !== 'meta') return `<div>${tag}<span>${esc(clue.ko)}</span></div>`;
  return `<div>${tag}<span class="to">→ ${esc(whereOf(world, clue))}</span>${clue.pct != null ? `<span class="pp">${clue.pct}%</span>` : ''}<small>${esc(clue.ko)}</small></div>`;
}

export function explain(world: World, judged: readonly Judged[]): string {
  return judged.length ? judged.map(j => explainLine(world, j)).join('') : '<div class="none">지역 단서 없음</div>';
}

/** A sign line with one clue in bold (the dictionary's examples). */
export function example(q: Question, c: Clue): string {
  const text = signText(q);
  if (c.kind !== 'meta') return esc(text).replace(factRe(c), m => `<b>${m}</b>`);
  const bold = new Array(text.length).fill(false);
  for (const m of c.marks ?? []) {
    for (let at = text.indexOf(m.in); at >= 0; at = text.indexOf(m.in, at + m.in.length)) for (let i = at + m.start; i < at + m.end; i++) bold[i] = true;
  }
  let out = '';
  for (let i = 0; i < text.length;) {
    let j = i;
    while (j < text.length && bold[j] === bold[i]) j++;
    out += bold[i] ? `<b>${esc(text.slice(i, j))}</b>` : esc(text.slice(i, j));
    i = j;
  }
  return out;
}
