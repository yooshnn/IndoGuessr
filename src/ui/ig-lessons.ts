import { html, nothing, type TemplateResult } from 'lit';
import type { BBox, Chapter, Lessons, LessonWord, NamePoint } from '../data/types';
import type { World } from '../data/world';
import { atLeast, cover, groupScores, GROUPS, makeLesson, odds, oddsAlpha, parts, pips, spread, stars, union, type Lesson } from '../game/lessons';
import { LessonMap } from '../map/lesson-map';
import { LightElement } from './base';

/** A lesson in progress: learning its words one by one, the questions, then the result. */
interface Run {
  lesson: Lesson;
  phase: 'learn' | 'drill' | 'clear';
  /** the word being learned, or the question */
  i: number;
  /** the option picked for the question on screen, once answered */
  picked: number | null;
  /** right or wrong, per question answered */
  right: boolean[];
}

type View = 'list' | 'chapter' | 'run';

const INDONESIA: BBox = [10, 30, 1410, 710];
const LIST_MAP = 200;   // px of map the chapter list leaves showing
const SHEET = 354;      // px, the lesson sheets (--sheet in lessons.css)

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const close = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;

/** Study: chapters of lessons, each lesson a few words read in real place names.
 * The list: a map strip showing what the chosen chapter covers, the chapters below by island.
 * A chapter: its lessons as a road over its area, the chosen one's words in the sheet.
 * A lesson: learn each word (its real names on the map, where they are), then questions (a region
 * lights up: which of four real names is from there), then the result. Pips per lesson: a third
 * right, two thirds, all; kept for the session only (see research/progress.md for how they will be saved).
 * Events: home. */
export class IgLessons extends LightElement {
  static properties = {
    world: { attribute: false }, active: { type: Boolean },
    data: { state: true }, landed: { state: true }, view: { state: true }, chosen: { state: true }, lesson: { state: true }, shade: { state: true }, run: { state: true },
  };
  declare world: World | null;
  declare active: boolean;
  declare data: Lessons | null;
  /** the arrival is over: the sheets may come up */
  declare landed: boolean;
  declare view: View;
  /** the chapter chosen in the list */
  declare chosen: number;
  /** the lesson chosen in a chapter (its number of lessons: the final) */
  declare lesson: number;
  /** a word tapped in the chapter sheet: the map shades it alone */
  declare shade: LessonWord | null;
  declare run: Run | null;
  /** best pips per lesson ("chapter:lesson"), this session */
  private best = new Map<string, number>();
  private map: LessonMap | null = null;
  /** the arrival camera has played since the scene became active */
  private arrived = false;
  private loading: Promise<void> | null = null;

  constructor() {
    super();
    this.world = null;
    this.active = false;
    this.data = null;
    this.landed = false;
    this.view = 'list';
    this.chosen = 0;
    this.lesson = 0;
    this.shade = null;
    this.run = null;
  }

  /** Loads the curriculum, once (the app starts this while the slabs cover the title). */
  load(): Promise<void> {
    return this.loading ??= fetch('data/lessons.json').then(r => { if (!r.ok) throw new Error(`lessons.json ${r.status}`); return r.json() })
      .then((d: Lessons) => { this.data = d }).catch(e => { console.error(e); this.loading = null; throw e });
  }

  // ---- what the player has ----
  private pipsOf(ci: number, k: number) { return this.best.get(`${ci}:${k}`) ?? 0 }
  private passed(ci: number) { return this.data!.chapters[ci].lessons.filter((_, k) => this.pipsOf(ci, k) > 0).length }

  // ---- names ----
  private where(w: LessonWord) {
    const W = this.world!;
    return w.islands ? w.islands.map(i => W.islandName(i)).join(' · ') : w.regions.map(r => W.regionName(r)).join(' · ');
  }
  private langs(ws: readonly LessonWord[]) { return [...new Set(ws.map(w => w.lang))].join(' · ') }
  private chapterWords(ci: number, k: number) { const c = this.data!.chapters[ci]; return k === c.lessons.length ? c.lessons.flat() : c.lessons[k] }
  private region(r: string) { return this.world!.regionName(r) }

  /** A name on a mini sign, with the word lit when `lit`. Village words are the label above the name. */
  private sign(w: LessonWord, p: NamePoint, lit: boolean, label = true): TemplateResult {
    const [a, b, c] = lit && !w.unit ? parts(w, p[2]) : [p[2], '', ''];
    const top = w.unit && label ? html`<small>${lit ? html`<mark>${p[5]}</mark>` : p[5]}</small>` : nothing;
    return html`<span class="msign">${top}<span>${a}${b ? html`<mark>${b}</mark>` : nothing}${c}</span></span>`;
  }

  // ---- navigation ----
  updated(changed: Map<string, unknown>) {
    if (changed.has('active') && !this.active) { this.arrived = false; this.landed = false }
    if (changed.has('active') && this.active) void this.load().catch(() => {});
    const svg = this.querySelector<SVGSVGElement>('#lmap');
    if (svg && this.data && this.world && this.active && !this.map) {
      this.map = new LessonMap(svg, () => this.covered());
      this.map.paint = () => this.paint();
      new ResizeObserver(() => { this.sizeList(); if (this.map && this.landed && !this.map.moving) this.map.set(this.map.fit(this.targetBox()[0], this.targetBox()[1])) }).observe(svg);
    }
    // arriving: all of Indonesia, then the camera flies to where the lessons are as the slabs sweep off
    if (this.map && this.active && (changed.has('active') || !this.arrived)) {
      this.arrived = true;
      this.sizeList();
      this.map.set(this.map.fit(INDONESIA, 1.05));
      // the slabs sweep off over .7s; the camera sets off as they clear, the sheet rises behind it
      setTimeout(() => { this.landed = true; void this.camera(900) }, 450);
    }
    if (this.map && (changed.has('view') || changed.has('chosen') || changed.has('lesson') || changed.has('shade') || changed.has('run'))) this.paint();
  }

  /** px of map the sheet on screen covers */
  private covered() {
    const s = this.querySelector<HTMLElement>('#lessons');
    if (!this.landed) return 0;   // arriving: all of Indonesia on the whole screen
    return this.view === 'list' ? (s ? s.clientHeight - this.topH() - LIST_MAP : 0) : SHEET;
  }
  private topH() { return this.querySelector<HTMLElement>('#lessons .top')?.offsetHeight ?? 64 }
  private sizeList() {
    const s = this.querySelector<HTMLElement>('#lessons');
    if (s) s.style.setProperty('--lh', `${s.clientHeight - this.topH() - LIST_MAP}px`);
  }

  /** The list's view: what the chosen chapter covers, never tighter than 360 x 180. */
  private listBox(): BBox {
    const d = this.data!;
    return atLeast(union([...cover(d.chapters[this.chosen])].map(r => d.regionBox[r]).filter(Boolean)), 360, 180);
  }
  /** Where the camera belongs now, and the padding. */
  private targetBox(): [BBox, number] {
    const r = this.run;
    if (this.view === 'list') return [this.listBox(), 1.3];
    if (this.view === 'chapter' || !r) return [this.data!.chapters[this.chosen].box, 1.25];
    if (r.phase === 'learn') return [spread(r.lesson.words[r.i], this.data!.regionBox), 1.25];
    return [r.lesson.frame, 1.15];
  }
  private async camera(ms = 650) {
    const map = this.map;
    if (!map) return;
    map.setTags('');
    await this.updateComplete;
    this.sizeList();
    const [b, pad] = this.targetBox(), r = this.run;
    // learning: the names are laid out for the view the camera is heading to, and pop up as it lands
    if (this.view === 'run' && r?.phase === 'learn') {
      const keep = map.view;
      map.view = map.fit(b, pad);
      map.setTags(this.learnTags(r.lesson.words[r.i]));
      map.view = keep;
    }
    await map.fly(b, pad, ms);
  }

  private choose(ci: number) {
    if (ci === this.chosen) return this.openChapter();
    this.chosen = ci;
    this.camera();
  }
  private openChapter() {
    this.view = 'chapter';
    const n = this.data!.chapters[this.chosen].lessons.length;
    const next = [...Array(n).keys()].find(k => !this.pipsOf(this.chosen, k));
    this.lesson = next ?? n;
    this.shade = null;
    this.camera();
  }
  private toList() {
    this.view = 'list';
    this.run = null;
    this.camera();
  }
  private start(learn: boolean) {
    const lesson = makeLesson(this.data!, this.chosen, this.lesson, Math.random);
    this.run = { lesson, phase: learn && !lesson.final ? 'learn' : 'drill', i: 0, picked: null, right: [] };
    this.view = 'run';
    this.camera();
  }
  private quit() {
    const r = this.run;
    if (r?.phase === 'clear') {
      const key = `${r.lesson.chapter}:${r.lesson.index}`;
      this.best.set(key, Math.max(this.best.get(key) ?? 0, pips(r.right.filter(Boolean).length, r.right.length)));
    }
    this.run = null;
    this.view = 'chapter';
    this.camera();
  }
  private next() {
    const r = this.run!;
    if (r.phase === 'learn') {
      this.run = r.i < r.lesson.words.length - 1 ? { ...r, i: r.i + 1 } : { ...r, phase: 'drill', i: 0 };
      this.camera();
    } else if (r.phase === 'drill') {
      this.map?.setTags('');
      if (r.i < r.lesson.asks.length - 1) this.run = { ...r, i: r.i + 1, picked: null };
      else { this.run = { ...r, phase: 'clear' }; this.camera() }
    }
  }
  private back() {
    const r = this.run!;
    if (r.phase === 'learn' && r.i > 0) { this.run = { ...r, i: r.i - 1 }; this.camera() }
  }
  private answer(o: number) {
    const r = this.run!, a = r.lesson.asks[r.i];
    if (r.picked !== null) return;
    this.run = { ...r, picked: o, right: [...r.right, a.options[o] === a.answer] };
    this.map?.setTags(this.optionTags(this.run));
  }
  private again() {
    const r = this.run!;
    this.chosen = r.lesson.chapter;
    this.lesson = r.lesson.index;
    this.start(!r.lesson.final);
  }

  private tapMap(e: MouseEvent) {
    const n = (e.target as Element).closest('.node');
    if (n && this.view === 'chapter') { this.lesson = +(n as SVGElement).dataset.k!; this.shade = null }
  }

  // ---- the map ----
  private paint() {
    const map = this.map, d = this.data, W = this.world;
    if (!map || !d || !W) return;
    const u = map.u, g = W.geo, r = this.run, view = this.view;
    let s = `<path class="ctx" d="${g.context}"/><path class="other" d="${g.other_land}"/>`;
    if (view === 'list') {
      const cv = cover(d.chapters[this.chosen]);
      s += Object.entries(g.regions).map(([k, p]) => `<path class="rg${cv.has(k) ? ' cov' : ''}" d="${p}"/>`).join('');
      return map.setBase(s);
    }
    const ask = view === 'run' && r?.phase === 'drill' ? r.lesson.asks[r.i] : null;
    const o = ask ? {} : odds(view === 'chapter' ? (this.shade ? [this.shade] : this.chapterWords(this.chosen, this.lesson))
      : r!.phase === 'learn' ? [r!.lesson.words[r!.i]] : r!.lesson.words);
    s += Object.entries(g.regions).map(([k, p]) => `<path class="rg" d="${p}"/>` + (o[k] ? `<path class="rg odds" style="--a:${oddsAlpha(o[k]).toFixed(2)}" d="${p}"/>` : '')).join('');
    if (ask) {
      s += `<path class="rg ask" d="${g.regions[ask.answer[3]]}"/>`;
      if (r!.picked !== null) s += ask.options.map(p => `<circle class="nd${p === ask.answer ? ' yes' : ''}" cx="${p[0]}" cy="${p[1]}" r="${4 * u}"/>`).join('');
    }
    if (view === 'run' && r!.phase === 'learn') s += r!.lesson.words[r!.i].pts.map(p => `<circle class="nd" cx="${p[0]}" cy="${p[1]}" r="${2.6 * u}"/>`).join('');
    if (view === 'chapter') s += this.road(d.chapters[this.chosen], u);
    map.setBase(s);
  }

  /** A chapter's lessons as a road from the bottom left: right, up, left, up ..., the final last. */
  private road(c: Chapter, u: number): string {
    const map = this.map!, n = c.lessons.length + 1, b = c.box, f = map.fit(b, 1.25), vis = map.visible;
    const visH = (vis[3] - vis[1]) * f[2] / (map.view[2] || 1);
    const cols = n <= 3 ? n : n <= 8 ? 3 : 4, rows = Math.ceil(n / cols), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    const w = Math.min(f[2] * .76, Math.max((b[2] - b[0]) * .8, (cols - 1) * 80 * u)), h = Math.min(visH * .72, Math.max((b[3] - b[1]) * .75, (rows - 1) * 70 * u));
    const at = [...Array(n).keys()].map(k => {
      const rr = Math.floor(k / cols), c0 = k % cols, c2 = rr % 2 ? cols - 1 - c0 : c0;
      return [cols > 1 ? cx - w / 2 + w * c2 / (cols - 1) : cx, rows > 1 ? cy + h / 2 - h * rr / (rows - 1) : cy];
    });
    let s = `<path class="road" d="M${at.map(p => p.join(' ')).join(' L')}"/>`;
    at.forEach(([x, y], k) => {
      const fin = k === n - 1, W = (fin ? 34 : 28) * u, H = (fin ? 26 : 22) * u;
      const state = fin ? 'final' : this.pipsOf(this.chosen, k) ? 'done' : 'new';
      s += `<g class="node ${state}${this.lesson === k ? ' sel' : ''}" data-k="${k}" transform="translate(${x},${y})">
        <rect class="plate" x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="${4 * u}"/>
        <text y="${5 * u}" font-size="${(fin ? 15 : 13) * u}">${fin ? '★' : k + 1}</text></g>`;
    });
    return s;
  }

  /** While learning: up to nine names as small signs, where they are, not over each other. */
  private learnTags(w: LessonWord): string {
    const map = this.map!, u = map.u, [x0, y0, x1, y1] = map.visible, boxes: number[][] = [], out: string[] = [];
    for (const p of w.pts) {
      if (out.length >= 9) break;
      if (p[0] < x0 + 8 * u || p[0] > x1 - 8 * u || p[1] < y0 + 34 * u || p[1] > y1 - 6 * u) continue;
      const label = w.unit ? `${p[5]} ` : '', W = ((label + p[2]).length * 6.6 + 14) * u, H = 21 * u;
      const x = Math.min(Math.max(p[0] - W / 2, x0 + 4 * u), x1 - W - 4 * u), y = p[1] - H - 6 * u;
      if (boxes.some(o => x < o[2] + 3 * u && x + W > o[0] - 3 * u && y < o[3] + 3 * u && y + H > o[1] - 3 * u)) continue;
      boxes.push([x, y, x + W, y + H]);
      out.push(`<g class="tag" style="animation-delay:${450 + out.length * 90}ms">${this.stem(p, u, y + H)}<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="${3 * u}"/>${this.tagText(w, p, true, x + W / 2, y, H, u)}</g>`);
    }
    return out.join('');
  }

  private stem(p: NamePoint, u: number, to: number) { return `<line x1="${p[0]}" y1="${p[1]}" x2="${p[0]}" y2="${to}" stroke="#fff" stroke-width="${1.2 * u}"/>` }
  /** a tag's text, its middle on the tag's middle (Anton's caps are about .72em tall) */
  private tagText(w: LessonWord, p: NamePoint, lit: boolean, x: number, y: number, H: number, u: number) {
    const label = w.unit ? `${p[5]} ` : '', [a, b, c] = lit && !w.unit ? parts(w, p[2]) : [p[2], '', ''];
    return `<text x="${x}" y="${y + H / 2 + 4.4 * u}" font-size="${12 * u}">${label ? `<tspan class="${lit ? 'hit' : ''}">${esc(label)}</tspan>` : ''}${esc(a)}<tspan class="hit">${esc(b)}</tspan>${esc(c)}</text>`;
  }

  /** After answering: each option where it really is; off screen, a speech bubble on the edge, its tail
   * toward the name. */
  private optionTags(r: Run): string {
    const map = this.map!, u = map.u, a = r.lesson.asks[r.i], [X0, vy0, X1, vy1] = map.visible, Y0 = vy0 + 8 * u, Y1 = vy1 - 6 * u;
    const cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2;
    return a.options.map((p, i) => {
      const right = p === a.answer, w = a.word, label = w.unit ? `${p[5]} ` : '', W = ((label + p[2]).length * 6.6 + 14) * u, H = 21 * u;
      const cls = `tag${right ? '' : ' other'}`, delay = `animation-delay:${i * 90}ms`;
      if (p[0] > X0 + W / 2 && p[0] < X1 - W / 2 && p[1] > Y0 + H + 8 * u && p[1] < Y1) {
        const x = p[0] - W / 2, y = p[1] - H - 7 * u;
        return `<g class="${cls}" style="${delay}">${this.stem(p, u, y + H)}<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="${3 * u}"/>${this.tagText(w, p, right, p[0], y, H, u)}</g>`;
      }
      const dx = p[0] - cx, dy = p[1] - cy, T = 9 * u, hx = (X1 - X0) / 2 - W / 2 - T - 6 * u, hy = (Y1 - Y0) / 2 - H / 2 - T - 6 * u;
      const t = Math.min(Math.abs(hx / dx) || 1e9, Math.abs(hy / dy) || 1e9), bx = cx + dx * t, by = cy + dy * t;
      return `<g class="${cls}" style="${delay}"><path d="${bubble(bx - W / 2, by - H / 2, W, H, p[0] - bx, p[1] - by, u)}"/>${this.tagText(w, p, right, bx, by - H / 2, H, u)}</g>`;
    }).join('');
  }

  // ---- the scene ----
  render() {
    const d = this.data, W = this.world, view = this.view;
    return html`
      <section class="scene" id="lessons" ?hidden=${!this.active}>
        <div class="top">${d && W ? this.top() : html`<h1>Lessons</h1>`}</div>
        <div class="mapw"><svg id="lmap" @click=${(e: MouseEvent) => this.tapMap(e)}></svg></div>
        <div class="clist ${view === 'list' && this.landed ? 'on' : ''}" ?inert=${view !== 'list'}>${d && W ? this.list() : nothing}</div>
        <div class="sheet ${view === 'chapter' && this.landed ? 'on' : ''}" ?inert=${view !== 'chapter'}>${d && W ? this.chapterSheet() : nothing}</div>
        <div class="sheet ${view === 'run' && this.landed ? 'on' : ''}" ?inert=${view !== 'run'}>${d && W && this.run ? this.runSheet(this.run) : nothing}</div>
      </section>`;
  }

  private top() {
    const c = this.data!.chapters[this.chosen], r = this.run;
    if (this.view === 'list' || (this.view === 'run' && !r)) return html`<h1>Lessons</h1><button class="home" aria-label="Home" @click=${() => this.emit('home')}>${close}</button>`;
    if (this.view === 'chapter') return html`<h1><small>${this.chosen + 1} · ${GROUPS[c.island]}</small>${c.name}</h1>`;
    const l = r!.lesson, nL = l.final ? 0 : l.words.length;
    const prog = html`${[...Array(nL).keys()].map(j => html`<i class=${r!.phase !== 'learn' || j < r!.i ? 'on' : j === r!.i ? 'cur' : ''}></i>`)}${nL ? html`<b></b>` : nothing}${l.asks.map((_, j) =>
      html`<i class=${j < r!.right.length ? (r!.right[j] ? 'ok' : 'no') : r!.phase === 'drill' && j === r!.i ? 'cur' : ''}></i>`)}`;
    return html`<h1><small>${c.name} · ${l.final ? 'Final' : l.index + 1}</small>${{ learn: 'Learn', drill: 'Quiz', clear: 'Clear' }[r!.phase]}</h1><span class="lp">${prog}</span>`;
  }

  private list() {
    const d = this.data!, scores = d.chapters.map(c => c.score), groups = groupScores(d.chapters), gs = [...groups.values()];
    let last = '';
    return d.chapters.map((c, i) => {
      const grp = GROUPS[c.island], head = grp !== last;
      last = grp;
      const n = c.lessons.length, done = this.passed(i), on = this.chosen === i;
      return html`
        ${head ? html`<div class="grp"><b>${grp}</b>${starRow(stars(groups.get(grp)!, gs))}</div>` : nothing}
        <button class="crow ${on ? 'on' : ''}" data-c=${i} @click=${() => this.choose(i)}>
          <span class="num ${done >= n ? 'all' : done ? 'some' : ''}">${i + 1}</span>
          <span class="nm">${c.name}</span>${starRow(stars(c.score, scores))}
          <span class="lg">${this.langs(c.lessons.flat())}</span>
          <span class="pg">${c.lessons.map((_, k) => html`<i class=${this.pipsOf(i, k) ? 'on' : ''}></i>`)}${on ? html`<b class="op">›</b>` : nothing}</span>
        </button>`;
    });
  }

  private wordRow(w: LessonWord, on = false, right: TemplateResult | typeof nothing = nothing) {
    return html`<button class="mrow ${on ? 'on' : ''}" @click=${() => { if (this.view === 'chapter') this.shade = this.shade === w ? null : w }}>
      <span class="w">${w.text}</span>${right === nothing ? html`<span class="p">${w.pct}<small>%</small></span>` : right}
      <span class="k"><b>${this.where(w)}</b> · ${w.ko}</span></button>`;
  }

  private chapterSheet() {
    const c = this.data!.chapters[this.chosen], k = this.lesson, fin = k === c.lessons.length, ws = this.chapterWords(this.chosen, k), p = fin ? 0 : this.pipsOf(this.chosen, k);
    return html`
      <div class="hd"><span class="num ${fin ? 'final' : p ? '' : 'new'}">${fin ? '★' : k + 1}</span>
        <h2>${fin ? `${c.name} · Final` : html`${c.name}<em>${k + 1}</em>`}<small>${fin ? `${ws.length} words` : this.langs(ws)}</small></h2>
        ${p ? html`<span class="pips">${[0, 1, 2].map(j => html`<i class=${j < p ? 'on' : ''}></i>`)}</span>` : nothing}
        <button class="out" aria-label="Chapters" @click=${() => this.toList()}>${close}</button></div>
      <div class="list">${ws.slice(0, 4).map(w => this.wordRow(w, this.shade === w))}</div>
      <div class="go">${fin ? html`<button @click=${() => this.start(false)}>Challenge</button>`
        : p ? html`<button class="sec" @click=${() => this.start(true)}>Relearn</button><button @click=${() => this.start(false)}>Practice</button>`
        : html`<button @click=${() => this.start(true)}>Start</button>`}</div>`;
  }

  private runSheet(r: Run) {
    const l = r.lesson, out = html`<button class="out" aria-label="Close" @click=${() => this.quit()}>${close}</button>`;
    if (r.phase === 'learn') {
      const w = l.words[r.i];
      return html`
        <div class="hd"><span class="num">${r.i + 1}</span><h2 class="big">${w.text}<small>${w.lang}</small></h2>${out}</div>
        <div class="body"><div class="fact"><b>${this.where(w)}</b><span>${w.ko}</span><em>${w.pct}<small>%</small></em></div>
          ${l.examples[r.i].map(p => html`<div class="ex">${this.sign(w, p, true)}<span class="r">${this.region(p[3])}</span></div>`)}</div>
        <div class="go">${r.i ? html`<button class="sec" @click=${() => this.back()}>Back</button>` : nothing}
          <button @click=${() => this.next()}>${r.i < l.words.length - 1 ? 'Next' : 'Quiz'}</button></div>`;
    }
    if (r.phase === 'drill') {
      const a = l.asks[r.i], done = r.picked !== null, ok = done && r.right[r.i];
      return html`
        <div class="hd"><span class="num ${!done ? 'new' : ok ? '' : 'no'}">${!done ? r.i + 1 : ok ? '✓' : '✗'}</span>
          <h2>${this.region(a.answer[3])}<small>${done ? a.answer[4] : `${r.i + 1} / ${l.asks.length}`}</small></h2>${out}</div>
        <div class="body">${done ? nothing : html`<div class="ask">Pick the sign from the yellow area</div>`}
          <div class="opts">${a.options.map((p, i) => {
            const right = p === a.answer, cls = !done ? '' : right ? 'right' : i === r.picked ? 'wrong' : 'dim';
            return html`<button class="opt ${cls}" ?disabled=${done} @click=${() => this.answer(i)}>${this.sign(a.word, p, done && right)}${done ? html`<small>${this.region(p[3])}</small>` : nothing}</button>`;
          })}</div>
          ${done ? html`<div class="note">${a.word.text} · ${a.word.ko}</div>` : nothing}</div>
        <div class="go">${done ? html`<button @click=${() => this.next()}>${r.i < l.asks.length - 1 ? 'Next' : 'Finish'}</button>` : nothing}</div>`;
    }
    const n = r.right.filter(Boolean).length, all = n === r.right.length;
    return html`
      <div class="hd"><span class="num ${all ? 'final' : n ? '' : 'no'}">${all ? '★' : pips(n, r.right.length)}</span>
        <h2 class="big">${n} / ${r.right.length}<small>${this.data!.chapters[l.chapter].name} · ${l.final ? 'Final' : l.index + 1}</small></h2>${out}</div>
      <div class="list">${l.words.slice(0, 4).map(w => this.wordRow(w, false, html`<span class="p score">${l.asks.map((a, i) => a.word === w && i < r.right.length ? html`<i class=${r.right[i] ? 'ok' : 'no'}></i>` : nothing)}</span>`))}</div>
      <div class="go"><button class="sec" @click=${() => this.again()}>Again</button><button @click=${() => this.quit()}>Done</button></div>`;
  }
}

/** 1-5 stars: how much a chapter (or an island) is worth learning, 5 the most. */
const starRow = (n: number) => html`<span class="stars" role="img" aria-label="${n} of 5">${[1, 2, 3, 4, 5].map(k => html`<i class=${k <= n ? 'on' : ''}>★</i>`)}</span>`;

/** A rounded box with a tail toward (dx, dy), all one outline. */
function bubble(x: number, y: number, W: number, H: number, dx: number, dy: number, u: number): string {
  const r = H / 2, b = 5 * u, T = 9 * u, side = Math.abs(dx) / W > Math.abs(dy) / H, cl = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v));
  const tx = cl(x + W / 2 + dx / Math.abs(dy || 1) * H / 2, x + r + b, x + W - r - b), ty = cl(y + H / 2 + dy / Math.abs(dx || 1) * W / 2, y + b + 2 * u, y + H - b - 2 * u);
  const lean = Math.sign(dx) * 3 * u;
  let d = `M${x + r} ${y}`;
  if (!side && dy < 0) d += `L${tx - b} ${y}L${tx + lean} ${y - T}L${tx + b} ${y}`;
  d += `L${x + W - r} ${y}` + (side && dx > 0 ? `A${r} ${r} 0 0 1 ${x + W} ${y + H / 2 - b}L${x + W + T} ${ty}L${x + W} ${y + H / 2 + b}A${r} ${r} 0 0 1 ${x + W - r} ${y + H}` : `A${r} ${r} 0 0 1 ${x + W - r} ${y + H}`);
  if (!side && dy > 0) d += `L${tx + b} ${y + H}L${tx + lean} ${y + H + T}L${tx - b} ${y + H}`;
  d += `L${x + r} ${y + H}` + (side && dx < 0 ? `A${r} ${r} 0 0 1 ${x} ${y + H / 2 + b}L${x - T} ${ty}L${x} ${y + H / 2 - b}A${r} ${r} 0 0 1 ${x + r} ${y}` : `A${r} ${r} 0 0 1 ${x + r} ${y}`);
  return d + 'Z';
}

customElements.define('ig-lessons', IgLessons);
