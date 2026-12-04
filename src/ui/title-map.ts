import type { BBox, IslandId } from '../data/types';
import type { ViewBox } from '../lib/geo';
import { reducedMotion } from '../lib/format';

/** Where the title map rests. Close in on Java and Kalimantan, so there is something to drag to. */
export const TITLE_HOME: ViewBox = [330, 60, 820, 560];
/** What there is to look at; dragging past it pulls back. */
const EXTENT: ViewBox = [-20, 0, 1450, 730];
/** The part of the hero a picked island fits in, and where its middle goes (shares of the height). */
const FRAME_H = 0.42, FRAME_Y = 0.3;
/** A drag starts after this many pixels; less is a tap. */
const TAP_PX = 6;
/** A tap within this many map units of an island's box counts for it. */
const TAP_MARGIN = 30;
/** Past the edge, the drag gives way: d·R/(|d|+R), R a share of the view. */
const RUBBER = 0.18;

/** The title's island map: eased camera moves, dragging with a rubber band past the edges,
 * and taps that pick the island they land near. No DOM of its own: it drives a given <svg>. */
export class TitleMap {
  private view: ViewBox = [...TITLE_HOME];
  private anim = 0;
  private drag: { x: number; y: number; base: ViewBox; moved: boolean } | null = null;
  onTap: (island: IslandId) => void = () => {};

  constructor(private svg: SVGSVGElement, private boxes: Record<IslandId, BBox>) {
    this.show();
    svg.addEventListener('pointerdown', e => {
      cancelAnimationFrame(this.anim);
      this.drag = { x: e.clientX, y: e.clientY, base: [...this.view], moved: false };
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', e => this.move(e));
    svg.addEventListener('pointerup', e => this.release(e));
    svg.addEventListener('pointercancel', e => this.release(e));
  }

  /** A view framing these islands in the open red above the slab (the top FRAME_H of the hero,
   * centred at FRAME_Y), or home. The map is pinned to the top and as wide as the hero, so the
   * view's width sets the scale and the hero shows more below it. */
  around(islands: IslandId[]): ViewBox {
    if (!islands.length) return [...TITLE_HOME];
    const b = islands.map(i => this.boxes[i]);
    const x0 = Math.min(...b.map(v => v[0])), y0 = Math.min(...b.map(v => v[1]));
    const x1 = Math.max(...b.map(v => v[2])), y1 = Math.max(...b.map(v => v[3]));
    const tall = this.svg.clientHeight / Math.max(1, this.svg.clientWidth);
    const w = Math.max((x1 - x0) * 1.25, (y1 - y0) * 1.25 / (tall * FRAME_H), 160);
    return [(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - w * tall * FRAME_Y, w, w * tall];
  }

  goTo(to: ViewBox, ms = 700): void {
    cancelAnimationFrame(this.anim);
    if (reducedMotion()) { this.view = [...to]; this.show(); return }
    const from = [...this.view], t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
      this.view = from.map((f, i) => f + (to[i] - f) * e) as ViewBox;
      this.show();
      if (t < 1) this.anim = requestAnimationFrame(step);
    };
    this.anim = requestAnimationFrame(step);
  }

  private show() { this.svg.setAttribute('viewBox', this.view.join(' ')) }

  /** How far a view sticks out of EXTENT on each axis (negative: past the start). */
  private overshoot(v: ViewBox): [number, number] {
    const o: [number, number] = [0, 0];
    for (const a of [0, 1] as const) {
      const lo = EXTENT[a], hi = lo + EXTENT[a + 2], s = v[a], e = s + v[a + 2];
      if (v[a + 2] >= EXTENT[a + 2]) o[a] = (s + e) / 2 - (lo + hi) / 2;
      else if (s < lo) o[a] = s - lo;
      else if (e > hi) o[a] = e - hi;
    }
    return o;
  }

  private move(e: PointerEvent) {
    const d = this.drag;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < TAP_PX) return;
    d.moved = true;
    this.svg.classList.add('drag');
    const u = 1 / this.svg.getScreenCTM()!.a, w = this.view[2], h = this.view[3];
    const raw: ViewBox = [d.base[0] - dx * u, d.base[1] - dy * u, w, h];
    const [ox, oy] = this.overshoot(raw), rubber = (o: number, r: number) => o * r / (Math.abs(o) + r);
    this.view = [raw[0] - ox + rubber(ox, w * RUBBER), raw[1] - oy + rubber(oy, h * RUBBER), w, h];
    this.show();
  }

  private release(e: PointerEvent) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.svg.classList.remove('drag');
    if (!d.moved) { this.tap(e); return }
    const [ox, oy] = this.overshoot(this.view);
    if (ox || oy) this.goTo([this.view[0] - ox, this.view[1] - oy, this.view[2], this.view[3]], 420);
  }

  /** The smallest island box (grown by a margin) holding the point, so Bali and the thin Nusa
   * chain are as easy to hit as Kalimantan. */
  private tap(e: PointerEvent) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM()!.inverse()), m = TAP_MARGIN;
    let best: IslandId | null = null, area = Infinity;
    for (const [k, [x0, y0, x1, y1]] of Object.entries(this.boxes)) {
      if (p.x < x0 - m || p.x > x1 + m || p.y < y0 - m || p.y > y1 + m) continue;
      const a = (x1 - x0) * (y1 - y0);
      if (a < area) [area, best] = [a, k];
    }
    if (best) this.onTap(best);
  }
}
