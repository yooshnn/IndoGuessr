import { html, nothing, svg, type TemplateResult } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import type { Event } from '../app/machine';
import type { IslandId } from '../data/types';
import type { World } from '../data/world';
import { analyze, type Breakdown, type Entry, type RoundBreakdown } from '../game/breakdown';
import { HP_MAX, MEDALS } from '../game/scoring';
import type { RoundRecord, Rules, Stats } from '../game/session';
import { effect, Slot } from '../lib/anim';
import { fmt } from '../lib/format';
import { project, type Point, type ViewBox } from '../lib/geo';
import type { OutlineStore } from '../map/outlines';
import { whereFor } from '../map/where';
import { LightElement } from './base';
import { annotate, example, explain, signed, whereOf } from './breakdown-text';
import { Replay, type ReplayRound } from './replay';

/** What GAME OVER shows: the run that ended, and the round opened over it, if any. */
export interface OverView { req: Rules; stats: Stats; inspect: number | null }

type Tab = 'islands' | 'mixups' | 'replay';
interface Ready { log: readonly RoundRecord[]; bd: Breakdown; areas: string[][] }

const MINI: ViewBox = [0, 20, 1880, 700];
const SHORT: Record<IslandId, string> = { sumatra: 'SUM', java: 'JAV', bali: 'BAL', nusa: 'NT', kalimantan: 'KAL', sulawesi: 'SUL', maluku: 'MAL' };

function bbox(pts: Point[], pad: number): ViewBox {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, m = Math.max(pad, .14 * Math.max(w, h));
  return [x0 - m, y0 - m, w + 2 * m, h + 2 * m];
}
function fit(b: ViewBox, aspect: number, minW = 0): ViewBox {
  const w = Math.max(b[2], b[3] * aspect, minW), h = w / aspect;
  return [b[0] + b[2] / 2 - w / 2, b[1] + b[3] / 2 - h / 2, w, h];
}
const spotOf = (r: RoundRecord): Point => project(r.q.place.lng, r.q.place.lat);

/** GAME OVER: the run taken apart. HP over the rounds; where the answers were by island (what was
 * won and lost there, what was mistaken for what) and a replay of every round; the clues as a
 * dictionary, missed first; the regency names to learn; the meta to watch for next time. Any round
 * opens over the page as a sheet (the machine's `inspect`). Events: again, home; sends inspect. */
export class IgGameOver extends LightElement {
  static properties = {
    world: { attribute: false }, outlines: { attribute: false }, over: { attribute: false }, send: { attribute: false },
    ready: { state: true }, tab: { state: true }, sort: { state: true }, flipped: { state: true },
  };
  declare world: World | null;
  declare outlines: OutlineStore;
  declare over: OverView | null;
  declare send: (e: Event) => void;
  /** the breakdown, once the outlines it needs are in */
  declare ready: Ready | null;
  declare tab: Tab;
  declare sort: 'missed' | 'abc';
  /** name cards turned over */
  declare flipped: ReadonlySet<number>;
  private loading = new Slot();
  /** the log the breakdown on screen (or loading) is for */
  private forLog: readonly RoundRecord[] | null = null;
  private replay: Replay | null = null;

  constructor() {
    super();
    this.world = null;
    this.over = null;
    this.ready = null;
    this.tab = 'islands';
    this.sort = 'missed';
    this.flipped = new Set();
    this.send = () => {};
  }

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('over')) {
      const log = this.over?.stats.log ?? null;
      if (log !== this.forLog) {
        this.forLog = log;
        if (log) this.load(log); else { this.loading.stop(); this.ready = null; this.endReplay() }
      }
      const sheet = this.querySelector<HTMLElement>('.bsheet');
      if (this.over?.inspect && sheet) sheet.scrollTop = 0;
    }
    if (this.tab === 'replay' && this.ready && !this.replay) {
      const root = this.querySelector<HTMLElement>('.rstage');
      if (root) { this.replay = new Replay(root, this.replayRounds(this.ready), () => this.requestUpdate()); this.replay.play(0) }
    }
  }

  private load(log: readonly RoundRecord[]) {
    const signal = this.loading.next(), world = this.world!;
    this.ready = null;
    this.tab = 'islands';
    this.flipped = new Set();
    this.endReplay();
    this.querySelector('.bd')?.scrollTo(0, 0);
    effect(async () => {
      const [where, areas] = await Promise.all([whereFor(world, this.outlines, log), Promise.all(log.map(r => this.outlines.area(r.q)))]);
      if (signal.aborted) return;
      this.ready = { log, bd: analyze(log, world, where), areas };
    });
  }

  private endReplay() { this.replay?.stop(); this.replay = null }

  private setTab(t: Tab) {
    if (t === this.tab) return;
    this.endReplay();
    this.tab = t;
  }

  private replayRounds({ bd, areas }: Ready): ReplayRound[] {
    return bd.rounds.map((r, i) => ({
      n: r.n, pin: r.rec.pin, spot: spotOf(r.rec), legs: r.rec.result.legs, delta: r.rec.result.delta, km: r.rec.result.km,
      area: areas[i], sign: annotate(r.rec.q, r.judged), explain: explain(this.world!, r.judged),
    }));
  }

  private inspect = (n: number) => this.send({ type: 'inspect', n });

  // ---- sections ----

  private hp(bd: Breakdown) {
    const STEP = 40, H = 178, T = 24, B = 22, PL = 16, n = bd.rounds.length, W = PL * 2 + STEP * n + 30;
    const y = (v: number) => T + (1 - Math.max(0, v) / HP_MAX) * (H - T - B), x = (i: number) => PL + STEP * i;
    const pts: Point[] = [[x(0), y(HP_MAX)], ...bd.rounds.map((r, i): Point => [x(i + 1), y(r.rec.result.hpAfter)])];
    const line = pts.map(p => p.join(' ')).join(' L'), last = bd.rounds[n - 1];
    const grid = [0, 2000, 4000, 6000];
    return html`<div class="hpc">
      <svg class="yax" viewBox="0 0 30 ${H}" width="30" height=${H}>${grid.map(v => svg`<text x="26" y=${y(v) + 4}>${v ? `${v / 1000}k` : '0'}</text>`)}</svg>
      <div class="sc"><svg width=${W} height=${H} viewBox="0 0 ${W} ${H}">
        ${grid.map(v => svg`<line class=${v ? 'grid' : 'zero'} x1="0" x2=${W} y1=${y(v)} y2=${y(v)}/>`)}
        <path class="harea" d="M${line} L${x(n)} ${y(0)} L${x(0)} ${y(0)}Z"/>
        <path class="ln" d="M${line}"/>
        <circle cx=${x(0)} cy=${y(HP_MAX)} r="3" fill="#141414"/>
        ${bd.rounds.map((r, i) => {
          const [cx, cy] = pts[i + 1], d = r.rec.result.delta, k = d < 0 ? 'hurt' : d > 0 ? 'heal' : 'flat';
          const ly = d < 0 && cy + 16 < H - B - 2 ? cy + 16 : cy - 9;
          return svg`<g class="pt" @click=${() => this.inspect(r.n)}>
            <rect x=${cx - STEP / 2} y="0" width=${STEP} height=${H} fill="transparent"/>
            <circle class="d ${k}" cx=${cx} cy=${cy} r="5"/>
            <text class="dl ${k}" x=${cx} y=${ly}>${signed(d)}</text>
            <text class="rn" x=${cx} y=${H - 5}>${r.n}</text></g>`;
        })}
        ${last && last.rec.result.hpAfter <= 0 ? svg`<text class="ko" x=${x(n) + 9} y=${y(0) + 5}>K.O.</text>` : nothing}
      </svg></div></div>`;
  }

  private islands(bd: Breakdown) {
    const geo = this.world!.geo, by = new Map(bd.islands.map(t => [t.island, t]));
    const color = (v: number) => {
      const t = Math.max(-1, Math.min(1, v / 3000));
      return t < 0 ? `color-mix(in srgb,#D7141A ${Math.round(25 + 75 * -t)}%,#fff)` : `color-mix(in srgb,#FFD43B ${Math.round(30 + 70 * t)}%,#fff)`;
    };
    const vb: ViewBox = [0, 40, 1430, 700], u = vb[2] / 340;
    return html`<svg class="imap" viewBox=${vb.join(' ')}>
      <path class="ctx" d=${geo.context}/>
      ${Object.entries(geo.islands).map(([id, d]) => { const t = by.get(id); return svg`<path class="il ${t ? '' : 'none'}" d=${d} style=${t ? `fill:${color(t.delta)}` : ''}/>` })}
      ${bd.islands.map(t => {
        const b = geo.bbox[t.island], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
        return svg`<text x=${cx} y=${cy} font-size=${16 * u}>${signed(t.delta)}</text><text class="n" x=${cx} y=${cy + 14 * u} font-size=${10.5 * u}>${this.world!.islandName(t.island).toUpperCase()} · ${t.rounds}판</text>`;
      })}
    </svg><div class="scale">HP −<i></i>+</div>`;
  }

  private mixups(bd: Breakdown) {
    const order = this.world!.islandIds;
    const rows = order.filter(i => bd.mixups.some(m => m.answer === i));
    const cols = order.filter(i => bd.mixups.some(m => m.answer === i || m.pin === i));
    const count = (a: IslandId, p: IslandId | null) => bd.mixups.find(m => m.answer === a && m.pin === p)?.rounds ?? 0;
    const dot = (n: number) => n ? html`<b style="width:${16 + n * 4}px;height:${16 + n * 4}px">${n}</b>` : nothing;
    return html`<table class="mix">
      <thead><tr><th class="ax">정답 ↓ 핀 →</th>${cols.map(c => html`<th>${SHORT[c] ?? c}</th>`)}<th>시간<br>초과</th></tr></thead>
      <tbody>${rows.map(a => html`<tr><th>${this.world!.islandName(a)}</th>${cols.map(p => html`<td class=${a === p ? 'dg' : ''}>${dot(count(a, p))}</td>`)}<td class="to">${dot(count(a, null))}</td></tr>`)}</tbody>
    </table>`;
  }

  private replayView() {
    const geo = this.world!.geo, rp = this.replay, n = this.ready!.bd.rounds.length;
    return html`<div class="rstage">
        <svg viewBox="0 0 1 1"><path class="ctx" d=${geo.context}/>${Object.values(geo.islands).map(d => svg`<path class="land" d=${d}/>`)}<g class="rl"></g></svg>
        <div class="rhud"></div><div class="rsc"></div><div class="rboard"></div><div class="rexp"></div><div class="rwipe"><span></span></div>
      </div>
      <div class="tl">${this.ready!.bd.rounds.map((r, k) => html`<button class="${r.rec.result.delta < 0 ? 'hurt' : 'heal'} ${rp && k < rp.i ? 'done' : ''} ${rp && k === rp.i ? 'cur' : ''}"
        aria-label="Round ${r.n}" @click=${() => this.replay?.jump(k)}></button>`)}</div>
      <div class="ctl">
        <button class="play" aria-label=${rp?.playing ? 'Pause' : 'Play'} @click=${() => rp?.playing ? rp.pause() : rp?.play()}>${rp?.playing ? '❚❚' : rp?.done ? '↻' : '▶'}</button>
        <button aria-label="Previous round" @click=${() => rp?.jump(rp.i - 1)}>◀◀</button>
        <button aria-label="Next round" @click=${() => rp?.jump(rp.i + 1)}>▶▶</button>
        <span class="cnt">${rp?.playing ? '자동 재생' : rp?.done ? '끝' : '멈춤'} · ${(rp?.i ?? 0) + 1} / ${n}</span>
      </div>`;
  }

  private entry(e: Entry, bd: Breakdown) {
    const w = this.world!, meta = e.kind === 'meta', abbr = e.clue.fact === 'province' && !/\s/.test(e.clue.text) && /줄임말/.test(e.clue.ko);
    const pos = meta ? 'meta' : abbr ? 'abbr.' : 'prov.';
    const senses = meta ? whereOf(w, e.clue).split(' · ') : [w.regionName(e.region!)];
    const examples = e.rounds.slice(0, 2).map(n => bd.rounds[n - 1].rec.q);
    return html`<div class="e ${e.missed ? 'miss' : ''}">
      <span class="rec">${e.missed ? html`<b>놓침 ${e.missed}</b> · ` : nothing}${e.seen}회</span>
      <span class="hw">${e.clue.text.replace(/^Provinsi /, '')}</span><span class="ps">${pos}${e.clue.pct != null ? html`<b>${e.clue.pct}%</b>` : nothing}</span>
      <p class="sn">${senses.length > 1 ? senses.map((s, k) => html`<i>${k + 1}</i>${s}`) : senses[0]}</p>
      ${meta || abbr ? html`<p class="ety"><span>${abbr ? 'ABBR' : '뜻'}</span>${e.clue.ko}</p>` : nothing}
      ${e.rounds.slice(0, 2).map((n, k) => html`<p class="ex" @click=${() => this.inspect(n)}>${unsafeHTML(example(examples[k], e.clue))}</p>`)}
    </div>`;
  }

  private dictionary(bd: Breakdown) {
    const list = [...bd.entries];
    if (this.sort === 'abc') list.sort((a, b) => a.clue.text.replace(/^[-]|^Provinsi /, '').localeCompare(b.clue.text.replace(/^[-]|^Provinsi /, '')));
    const group = (title: string, es: Entry[]) => es.length ? html`<div class="gh">${title}<b>${es.length}</b></div>${es.map(e => this.entry(e, bd))}` : nothing;
    return html`<div class="dict">
      <div class="hd"><span>Clues</span><span class="gw">${list.length} entries</span>
        <span class="sort"><button class=${this.sort === 'missed' ? 'on' : ''} @click=${() => this.sort = 'missed'}>놓친 순</button><button class=${this.sort === 'abc' ? 'on' : ''} @click=${() => this.sort = 'abc'}>A–Z</button></span></div>
      ${list.length ? nothing : html`<p class="empty">단서 없음</p>`}
      ${group('Meta', list.filter(e => e.kind === 'meta'))}
      ${group('Place names', list.filter(e => e.kind === 'name'))}
    </div>`;
  }

  private names(bd: Breakdown) {
    const w = this.world!, flip = (i: number) => {
      const s = new Set(this.flipped);
      if (!s.delete(i)) s.add(i);
      this.flipped = s;
    };
    return html`<div class="cards">${bd.names.map((c, i) => html`<button class="fc ${this.flipped.has(i) ? 'on' : ''}" @click=${() => flip(i)}><div class="in">
      <div class="face front"><svg class="mini" viewBox=${MINI.join(' ')}><use href="#bdIndo"/></svg><div class="lb"><small>Round ${c.n}</small><b>${c.clue.text.replace(/^(Kab\.|Kota) /, '')}</b></div></div>
      <div class="face back"><svg class="mini" viewBox=${MINI.join(' ')}><use href="#bdIndo"/><circle class="ring" cx=${c.spot[0]} cy=${c.spot[1]} r="60"/><circle class="dot" cx=${c.spot[0]} cy=${c.spot[1]} r="38"/></svg>
        <div class="lb"><small>${c.clue.text.startsWith('Kota') ? 'Kota · 시' : 'Kabupaten · 군'}</small><b>${w.regionName(c.region)}</b></div></div>
    </div></button>`)}</div>`;
  }

  private sheet(r: RoundBreakdown, area: string[]) {
    const rec = r.rec, res = rec.result, spot = spotOf(rec), w = this.world!;
    const pts = [spot, ...(rec.pin ? [rec.pin] : []), ...area.flatMap(d => { const n = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number); return n.length > 1 ? [[n[0], n[1]] as Point] : [] })];
    const vb = fit(bbox(pts, 30), 340 / 180, 120), u = vb[2] / 340;
    const pinRegion = r.pinRegion && r.pinRegion !== rec.q.place.region ? ` · 핀 ${w.regionName(r.pinRegion)}` : '';
    return html`<div class="bsheet" role="dialog" aria-modal="true" aria-label="Round ${r.n}">
      <div class="top"><b>Round ${r.n}</b><span class="d ${res.delta > 0 ? 'up' : ''}">${signed(res.delta)}</span>
        <button class="bx" aria-label="Close" @click=${() => this.send({ type: 'inspect', n: null })}>✕</button></div>
      <p class="bsg">${unsafeHTML(annotate(rec.q, r.judged))}</p>
      <p class="meta">${res.km == null ? '시간 초과' : res.inside ? '정답 영역 안' : `${fmt(res.km)} km`} · 정답 ${w.regionName(rec.q.place.region)}${pinRegion}</p>
      <svg class="smap" viewBox=${vb.join(' ')} preserveAspectRatio="xMidYMid slice">
        <path class="ctx" d=${w.geo.context}/>${Object.values(w.geo.islands).map(d => svg`<path class="land" d=${d}/>`)}
        ${area.map(d => svg`<path class="area" d=${d}/>`)}
        ${res.legs.map(l => svg`<line class=${l.inside ? 'link free' : 'link'} x1=${l.from[0]} y1=${l.from[1]} x2=${l.to[0]} y2=${l.to[1]}/>`)}
        <g class="ans"><circle class="dot" cx=${spot[0]} cy=${spot[1]} r=${5 * u}/></g>
        ${rec.pin ? svg`<circle class="pinc" cx=${rec.pin[0]} cy=${rec.pin[1]} r=${5.5 * u}/>` : nothing}
      </svg>
      <div class="rexp light">${unsafeHTML(explain(w, r.judged))}</div>
    </div>`;
  }

  render() {
    const o = this.over, ready = this.ready, w = this.world;
    if (!o || !w) return html`<section class="bd" id="overOv" hidden></section>`;
    const medal = MEDALS[o.req.medal], ds = o.stats.distances;
    const avg = ds.length ? fmt(ds.reduce((a, b) => a + b, 0) / ds.length) : '—', best = ds.length ? fmt(Math.min(...ds)) : '—';
    const bd = ready?.bd, open = bd && o.inspect ? bd.rounds[o.inspect - 1] : null;
    const tab = (t: Tab, label: string) => html`<button class=${this.tab === t ? 'on' : ''} @click=${() => this.setTab(t)}>${label}</button>`;
    const sec = (title: string, small: string | TemplateResult, body: unknown) => html`<div class="sec"><h2 class="tslab">${title}${small ? html`<small>${small}</small>` : nothing}</h2>${body}</div>`;
    return html`
      <svg width="0" height="0" class="defs" aria-hidden="true"><defs><g id="bdIndo">
        <path d=${w.geo.context} fill="currentColor" opacity=".55"/>${Object.values(w.geo.islands).map(d => svg`<path d=${d} fill="currentColor"/>`)}
      </g></defs></svg>
      <section class="bd" id="overOv" aria-labelledby="overH">
        <h2 id="overH">Game<br>Over</h2>
        <p class="om ${o.req.medal}"><i aria-hidden="true"></i><b>${medal.name}</b> · ${medal.who}</p>
        <dl class="bstats"><div><dt>Rounds</dt><dd>${o.stats.rounds}</dd></div><div><dt>Avg km</dt><dd>${avg}</dd></div><div><dt>Best km</dt><dd>${best}</dd></div></dl>
        ${!bd ? html`<p class="wait">…</p>` : html`
          ${sec('HP', '라운드별', html`<div class="bcard">${this.hp(bd)}</div>`)}
          ${sec('Where it went', '', html`<div class="bcard">
            <div class="tabs">${tab('islands', 'Islands')}${tab('mixups', 'Mix-ups')}${tab('replay', 'Replay')}</div>
            ${this.tab === 'islands' ? this.islands(bd) : this.tab === 'mixups' ? this.mixups(bd) : this.replayView()}</div>`)}
          ${sec('Clue book', '사전', this.dictionary(bd))}
          ${bd.names.length ? sec('Names to learn', `군 이름 ${bd.names.length}장`, this.names(bd)) : nothing}
          ${bd.goal ? html`<div class="goal"><small>Next run</small><p><em>${bd.goal.clue.text}</em> 보이면 ${whereOf(w, bd.goal.clue)}</p>
            <span>뜻 ${bd.goal.clue.ko} · 놓침 ${bd.goal.missed}회${bd.goal.lost ? ` · HP −${fmt(bd.goal.lost)}` : ''}</span></div>` : nothing}`}
        <div class="foot"><button id="again" @click=${() => this.emit('again')}>Again</button><button id="home" @click=${() => this.emit('home')}>Home</button></div>
      </section>
      <div class="bov ${open ? 'on' : ''}" @click=${(e: MouseEvent) => { if (e.target === e.currentTarget) this.send({ type: 'inspect', n: null }) }}>
        ${open ? this.sheet(open, ready!.areas[open.n - 1]) : nothing}
      </div>`;
  }
}
customElements.define('ig-game-over', IgGameOver);

