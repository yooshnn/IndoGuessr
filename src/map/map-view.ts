import type { BBox, Geo, RegionId } from '../data/types';
import { reducedMotion } from '../lib/format';
import { WHOLE_MAP, type Point, type ViewBox } from '../lib/geo';

const SVG_NS = 'http://www.w3.org/2000/svg';
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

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
 * tells it what to show. Pins and the answer keep a constant size on screen. */
export class MapView {
  private vb: ViewBox = [...WHOLE_MAP];
  private over!: SVGGElement;
  private pointers = new Map<number, { x: number; y: number }>();
  private gesture: { t: number; moved: number; multi: boolean } | null = null;
  /** called with the tapped point in map units */
  onTap: (p: Point) => void = () => {};

  constructor(private svg: SVGSVGElement, private geo: Geo) {
    svg.addEventListener('pointerdown', this.down);
    svg.addEventListener('pointermove', this.move);
    svg.addEventListener('pointerup', this.up);
    svg.addEventListener('pointercancel', this.up);
    svg.addEventListener('wheel', e => { e.preventDefault(); this.zoomAt(Math.exp(e.deltaY * .0015), e.clientX, e.clientY) }, { passive: false });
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

  animateTo(to: ViewBox, ms: number): Promise<void> {
    return new Promise(done => {
      const from = [...this.vb];
      if (reducedMotion()) { this.set(to); return done() }
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / ms), e = ease(t);
        this.set(from.map((a, i) => a + (to[i] - a) * e) as ViewBox);
        if (t < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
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

  // ---- gestures: one finger pans, two pinch, a short still touch taps ----
  private down = (e: PointerEvent) => {
    this.svg.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) this.gesture = { t: performance.now(), moved: 0, multi: false };
    else if (this.gesture) this.gesture.multi = true;
  };

  private move = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (this.pointers.size === 1) {
      if (this.gesture) this.gesture.moved += Math.abs(dx) + Math.abs(dy);
      const u = this.unitsPerPx(), v = this.vb;
      this.set(this.clamp([v[0] - dx * u, v[1] - dy * u, v[2], v[3]]));
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y);
      p.x = e.clientX; p.y = e.clientY;
      const [c, d] = [...this.pointers.values()], d1 = Math.hypot(c.x - d.x, c.y - d.y);
      if (d0 > 0 && d1 > 0) this.zoomAt(d0 / d1, (c.x + d.x) / 2, (c.y + d.y) / 2);
      return;
    }
    p.x = e.clientX; p.y = e.clientY;
  };

  private up = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.pointers.size || !this.gesture) return;
    const g = this.gesture;
    this.gesture = null;
    if (!g.multi && g.moved < 8 && performance.now() - g.t < 600 && e.type === 'pointerup') this.onTap(this.toMap(e.clientX, e.clientY));
  };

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
    this.svg.querySelectorAll<SVGGElement>('.ans').forEach(g => g.setAttribute('transform', `translate(${g.dataset.x},${g.dataset.y}) scale(${s})`));
  }

  /** Shades the answer's region, zooms to pin and answer, draws the line, pops the answer.
   * Resolves when the answer has landed; returns the view it settled on. */
  /** Shows the answer: the answer area filled, a line from the pin to the area's nearest edge (none
   * when the pin is inside), and the spot itself. Returns the view it settled on. */
  async showAnswer(answer: Point, pin: Point | null, region: RegionId, area: AreaView): Promise<ViewBox> {
    this.svg.querySelector(`.land[data-k="${region}"]`)?.classList.add('ok');
    for (const d of area.paths) svgEl('path', { d, class: 'area' }, this.over);
    // two legs: pin to the area's nearest edge (the km that count), then edge to the spot (inside the
    // area, free). A pin inside has only the free leg.
    const edge: Point | null = pin ? (area.inside ? pin : area.nearest ?? answer) : null;
    const leg = (from: Point, cls: string) => svgEl('line', { class: cls, x1: from[0], y1: from[1], x2: from[0], y2: from[1] }, this.over);
    const legs: [SVGElement, Point, Point][] = [];
    if (pin && edge && !area.inside) legs.push([leg(pin, 'link'), pin, edge]);
    if (edge) legs.push([leg(edge, 'link free'), edge, answer]);
    const pinG = this.svg.querySelector('.pin.me');
    if (pinG) this.over.appendChild(pinG);   // keep the pin above the line
    await new Promise(requestAnimationFrame);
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
    await this.animateTo(to, 600);
    // the legs draw one after the other, then the spot pops
    for (const [el, [fx, fy], [tx, ty]] of legs) {
      await new Promise<void>(done => {
        const t0 = performance.now(), ms = reducedMotion() ? 0 : 320;
        const step = (now: number) => {
          const t = ms ? Math.min(1, (now - t0) / ms) : 1, e = 1 - Math.pow(1 - t, 3);
          el.setAttribute('x2', String(fx + (tx - fx) * e)); el.setAttribute('y2', String(fy + (ty - fy) * e));
          if (t < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
      });
    }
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
  highlight(paths: string[], room: number, min: [number, number]): Promise<void> {
    this.clearHighlight();
    const els = paths.map(d => { const p = svgEl('path', { d, class: 'hl' }) as SVGPathElement; this.over.insertBefore(p, this.over.firstChild); return p });
    if (!els.length) return Promise.resolve();
    const bs = els.map(p => p.getBBox());
    const x0 = Math.min(...bs.map(b => b.x)), y0 = Math.min(...bs.map(b => b.y));
    const x1 = Math.max(...bs.map(b => b.x + b.width)), y1 = Math.max(...bs.map(b => b.y + b.height));
    const w = Math.max((x1 - x0) * room, min[0]), h = Math.max((y1 - y0) * room, min[1]);
    return this.animateTo(this.fit([(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h]), 550);
  }

  regionPath(r: RegionId): string | undefined { return this.geo.regions[r] }
}

/** The answer area as the map draws it. */
export interface AreaView { paths: string[]; nearest: Point | null; inside: boolean }
