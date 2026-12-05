import type { Leg } from '../game/area';
import type { BBox, Geo, RegionId } from '../data/types';
import { easeInOut, frames, reducedMotion, tween } from '../lib/anim';
import { WHOLE_MAP, type Point, type ViewBox } from '../lib/geo';
import { attachGestures } from '../lib/gestures';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl(tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement {
  const e = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.appendChild(e);
  return e;
}

/** Bounding box (in map units) around the given island boxes, with some margin. */
export function viewAround(boxes: BBox[]): ViewBox {
  if (!boxes.length) return [...WHOLE_MAP];
  const x0 = Math.min(...boxes.map(b => b[0])), y0 = Math.min(...boxes.map(b => b[1]));
  const x1 = Math.max(...boxes.map(b => b[2])), y1 = Math.max(...boxes.map(b => b[3]));
  const w = x1 - x0, h = y1 - y0;
  return [x0 - w * .06 - 10, y0 - h * .06 - 10, w * 1.12 + 20, h * 1.12 + 20];
}

/** The game map: an SVG the player pans, pinches and taps. Owns its own drawing; the game
 * tells it what to show. Pins and the answer keep a constant size on screen. Every animated
 * step takes the signal of the round phase it belongs to and stops when that phase ends. */
export class MapView {
  private vb: ViewBox = [...WHOLE_MAP];
  private over!: SVGGElement;
  /** the view when the current gesture began */
  private base: ViewBox = [...WHOLE_MAP];
  /** called with the tapped point in map units */
  onTap: (p: Point) => void = () => {};

  constructor(private svg: SVGSVGElement, private geo: Geo) {
    attachGestures(svg, {
      begin: () => { this.base = [...this.vb] },
      drag: (dx, dy) => {
        const u = this.unitsPerPx(), b = this.base;
        this.set(this.clamp([b[0] - dx * u, b[1] - dy * u, b[2], b[3]]));
      },
      pinch: (scale, at, from) => {
        const b = this.base, [mx, my] = this.mapAt(b, from), w = b[2] / scale, h = b[3] / scale;
        const r = this.svg.getBoundingClientRect(), u = Math.max(w / r.width, h / r.height);
        this.set(this.clamp([mx - (at[0] - r.left) * u, my - (at[1] - r.top) * u, w, h]));
      },
      tap: (x, y) => this.onTap(this.toMap(x, y)),
    });
    svg.addEventListener('wheel', e => { e.preventDefault(); this.zoomAt(Math.exp(e.deltaY * .0015), e.clientX, e.clientY) }, { passive: false });
  }

  /** The map point under a screen point, for a view fitted to the map's shape. */
  private mapAt(v: ViewBox, [x, y]: [number, number]): Point {
    const r = this.svg.getBoundingClientRect(), u = Math.max(v[2] / r.width, v[3] / r.height);
    return [v[0] + (x - r.left) * u, v[1] + (y - r.top) * u];
  }

  get view(): ViewBox { return this.vb }

  /** Clears to the bare map: context, regions, coastlines, and an empty layer for marks. */
  reset(): void {
    const s = this.svg;
    s.innerHTML = '';
    svgEl('path', { d: this.geo.context, class: 'ctx' }, s);
    const lands = svgEl('g', { id: 'lands' }, s);
    for (const [k, d] of Object.entries(this.geo.regions)) svgEl('path', { d, class: 'land', 'data-k': k }, lands);
    svgEl('path', { d: this.geo.other_land, class: 'land' }, lands);
    for (const d of Object.values(this.geo.islands)) svgEl('path', { d, class: 'coast' }, s);
    this.over = svgEl('g', { id: 'over' }, s) as SVGGElement;
  }

  // ---- view ----
  set(v: ViewBox): void {
    this.vb = v;
    this.svg.setAttribute('viewBox', v.map(n => n.toFixed(2)).join(' '));
    this.scaleMarks();
  }

  /** Widens a view to the map's on-screen aspect ratio. */
  fit(v: ViewBox): ViewBox {
    const r = this.svg.getBoundingClientRect();
    if (!r.width) return v;
    const a = r.width / r.height, cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2;
    let w = v[2], h = v[3];
    if (w / h < a) w = h * a; else h = w / a;
    return [cx - w / 2, cy - h / 2, w, h];
  }

  animateTo(to: ViewBox, ms: number, signal?: AbortSignal): Promise<void> {
    return tween(this.vb, to, ms, v => this.set(v as ViewBox), signal, easeInOut);
  }

  /** map units per screen pixel */
  private unitsPerPx(): number {
    const r = this.svg.getBoundingClientRect();
    return Math.max(this.vb[2] / r.width, this.vb[3] / r.height);
  }

  private clamp(v: ViewBox): ViewBox {
    const w = Math.min(Math.max(v[2], 14), 1700), h = w * v[3] / v[2];
    const cx = Math.min(Math.max(v[0] + v[2] / 2, 0), 1400), cy = Math.min(Math.max(v[1] + v[3] / 2, 30), 710);
    return [cx - w / 2, cy - h / 2, w, h];
  }

  private toMap(cx: number, cy: number): Point {
    const p = new DOMPoint(cx, cy).matrixTransform(this.svg.getScreenCTM()!.inverse());
    return [p.x, p.y];
  }

  private zoomAt(f: number, cx: number, cy: number): void {
    const [mx, my] = this.toMap(cx, cy), v = this.vb;
    this.set(this.clamp([mx - (mx - v[0]) * f, my - (my - v[1]) * f, v[2] * f, v[3] * f]));
  }

  // ---- marks ----
  /** The player's pin; replaces any earlier one. */
  pin(p: Point): void {
    this.svg.querySelectorAll('.pin.me').forEach(x => x.remove());
    const g = svgEl('g', { class: 'pin me', 'data-x': p[0], 'data-y': p[1] }, this.over);
    svgEl('ellipse', { cx: 0, cy: 0, rx: 6, ry: 2.2 }, g);
    const drop = svgEl('g', { class: 'drop' }, g);
    svgEl('path', { class: 'body', d: 'M0 0 C-3 -6 -9 -10 -9 -16 A9 9 0 1 1 9 -16 C9 -10 3 -6 0 0Z' }, drop);
    svgEl('circle', { class: 'eye', cx: 0, cy: -16, r: 3.5 }, drop);
    this.scaleMarks();
  }

  private scaleMarks(): void {
    const s = this.unitsPerPx();
    this.svg.querySelectorAll<SVGGElement>('.pin').forEach(g => g.setAttribute('transform', `translate(${g.dataset.x},${g.dataset.y}) scale(${s * 1.3})`));
    this.svg.querySelectorAll<SVGGElement>('.ans, .hlab').forEach(g => g.setAttribute('transform', `translate(${g.dataset.x},${g.dataset.y}) scale(${s})`));
  }

  /** Shows the answer: the answer area filled, the straight line from the pin to the spot (dark
   * outside the area, where it counts; yellow inside, where it is free), and the spot itself.
   * Returns the view it settled on. */
  async showAnswer(answer: Point, pin: Point | null, region: RegionId, area: AreaView, signal: AbortSignal): Promise<ViewBox> {
    this.svg.querySelector(`.land[data-k="${region}"]`)?.classList.add('ok');
    for (const d of area.paths) svgEl('path', { d, class: 'area' }, this.over);
    const legs: [SVGElement, Point, Point][] = area.legs.map(l =>
      [svgEl('line', { class: l.inside ? 'link free' : 'link', x1: l.from[0], y1: l.from[1], x2: l.from[0], y2: l.from[1] }, this.over), l.from, l.to]);
    const pinG = this.svg.querySelector('.pin.me');
    if (pinG) this.over.appendChild(pinG);   // keep the pin above the line
    await frames(16, () => {}, signal);
    const [ax, ay] = answer;
    // frame the area, the spot and the pin
    const xs = [ax, ...(pin ? [pin[0]] : [])], ys = [ay, ...(pin ? [pin[1]] : [])];
    for (const d of area.paths) {
      const n = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      for (let i = 0; i + 1 < n.length; i += 2) { xs.push(n[i]); ys.push(n[i + 1]) }
    }
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = Math.max(x1 - x0, 30), h = Math.max(y1 - y0, 30);
    let to: ViewBox = [(x0 + x1) / 2 - w * .65, (y0 + y1) / 2 - h * .65, w * 1.3, h * 1.3];
    to = this.fit(to);
    await this.animateTo(to, 600, signal);
    // the pieces draw one after the other, from the pin to the spot, then the spot pops
    for (const [el, from, end] of legs)
      await tween(from, end, 320, ([x, y]) => { el.setAttribute('x2', String(x)); el.setAttribute('y2', String(y)) }, signal);
    const g = svgEl('g', { class: 'ans', 'data-x': ax, 'data-y': ay }, this.over);
    svgEl('circle', { class: 'ring', cx: 0, cy: 0, r: 15.4 }, g);
    const dot = svgEl('circle', { class: 'dot', cx: 0, cy: 0, r: reducedMotion() ? 7 : 0 }, g);
    if (!reducedMotion()) svgEl('animate', { attributeName: 'r', values: '0;12;7', keyTimes: '0;0.6;1', dur: '0.35s', fill: 'freeze' }, dot);
    this.scaleMarks();
    return to;
  }

  // ---- highlights on the result ----
  clearHighlight(): void { this.over.querySelectorAll('.hl').forEach(p => p.remove()) }

  /** Outlines shapes (path data) and zooms to them; `room` is how much space to leave around. */
  highlight(paths: string[], room: number, min: [number, number], signal?: AbortSignal): Promise<void> {
    this.clearHighlight();
    const els = paths.map(d => { const p = svgEl('path', { d, class: 'hl' }) as SVGPathElement; this.over.insertBefore(p, this.over.firstChild); return p });
    return this.zoomTo(els, room, min, signal);
  }

  /** Zooms to shapes already drawn, leaving `room` around them. */
  zoomTo(els: SVGGraphicsElement[], room: number, min: [number, number], signal?: AbortSignal): Promise<void> {
    if (!els.length) return Promise.resolve();
    const bs = els.map(p => p.getBBox());
    const x0 = Math.min(...bs.map(b => b.x)), y0 = Math.min(...bs.map(b => b.y));
    const x1 = Math.max(...bs.map(b => b.x + b.width)), y1 = Math.max(...bs.map(b => b.y + b.height));
    const w = Math.max((x1 - x0) * room, min[0]), h = Math.max((y1 - y0) * room, min[1]);
    return this.animateTo(this.fit([(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h]), 550, signal);
  }

  /** Shades regions by how likely each is, given a meta's spread (% per region): the likelier, the
   * darker, each share written on its region. The meta's own group is outlined. Leaves the camera
   * where it is; the caller zooms if it wants to. */
  shade(dist: Record<RegionId, number>, group: RegionId[]): SVGPathElement[] {
    this.clearHighlight();
    const top = Math.max(1, ...Object.values(dist)), first = this.over.firstChild, out: SVGPathElement[] = [];
    for (const [r, pct] of Object.entries(dist).sort((a, b) => a[1] - b[1])) {
      const d = this.geo.regions[r];
      if (!d) continue;
      const p = svgEl('path', { d, class: `hl heat${group.includes(r) ? ' in' : ''}`, style: `--a:${(.12 + .62 * pct / top).toFixed(2)}` }, this.over) as SVGPathElement;
      this.over.insertBefore(p, first);
      out.push(p);
      if (pct < 5) continue;
      const b = p.getBBox(), g = svgEl('g', { class: 'hl hlab', 'data-x': b.x + b.width / 2, 'data-y': b.y + b.height / 2 }, this.over);
      svgEl('text', { y: 4 }, g).textContent = `${pct}%`;
    }
    this.scaleMarks();
    return out;
  }

  regionPath(r: RegionId): string | undefined { return this.geo.regions[r] }
}

/** The answer area as the map draws it. */
export interface AreaView { paths: string[]; legs: Leg[] }
