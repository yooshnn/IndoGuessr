import type { BBox, IslandId } from '../data/types';
import { effect, Slot, tween } from '../lib/anim';
import type { ViewBox } from '../lib/geo';
import { attachGestures } from '../lib/gestures';

/** Where the title map rests. Close in on Java and Kalimantan, so there is something to drag to. */
export const TITLE_HOME: ViewBox = [330, 60, 820, 560];
/** What there is to look at; dragging past it pulls back. */
const EXTENT: ViewBox = [-20, 0, 1450, 730];
/** The part of the hero a picked island fits in, and where its middle goes (shares of the height). */
const FRAME_H = 0.42, FRAME_Y = 0.3;
/** A tap within this many map units of an island's box counts for it. */
const TAP_MARGIN = 30;
/** Past the edge, the drag gives way: d·R/(|d|+R), R a share of the view. */
const RUBBER = 0.18;
/** Zoom limits, as view widths in map units: about one regency across, and the whole map. */
const MIN_W = 120, MAX_W = EXTENT[2];
/** Past a zoom limit, a pinch gives way the same way, R a share of the limit. */
const ZOOM_RUBBER = 0.35;

/** The title's island map: eased camera moves; dragging, pinching and wheel zoom with a rubber band
 * past the edges and zoom limits; taps that pick the island they land near. No DOM of its own:
 * it drives a given <svg>, pinned to its top and as wide as it (so a view's width sets the scale). */
export class TitleMap {
  private view: ViewBox = [...TITLE_HOME];
  /** the camera move in flight; a gesture or a new move replaces it */
  private move = new Slot();
  /** the view when the current gesture began */
  private base: ViewBox = [...TITLE_HOME];
  onTap: (island: IslandId) => void = () => {};

  constructor(private svg: SVGSVGElement, private boxes: Record<IslandId, BBox>) {
    this.show();
    attachGestures(svg, {
      begin: () => { this.move.stop(); this.base = [...this.view]; svg.classList.add('drag') },
      drag: (dx, dy) => {
        const b = this.base, u = this.perPx(b);
        this.rubberSet([b[0] - dx * u, b[1] - dy * u, b[2], b[3]]);
      },
      pinch: (scale, at, from) => {
        const b = this.base, rubber = (o: number, r: number) => o * r / (o + r);
        let w = b[2] / scale;
        if (w < MIN_W) w = MIN_W - rubber(MIN_W - w, MIN_W * ZOOM_RUBBER);
        else if (w > MAX_W) w = MAX_W + rubber(w - MAX_W, MAX_W * ZOOM_RUBBER);
        this.view = this.viewAt(w, this.mapPoint(b, from[0], from[1]), at[0], at[1], b);
        this.show();
      },
      end: () => { svg.classList.remove('drag'); this.settle() },
      tap: (x, y) => { svg.classList.remove('drag'); this.tap(x, y) },
    });
    svg.addEventListener('wheel', e => this.wheel(e), { passive: false });
  }

  /** Map units per screen pixel, and a screen point as a map point, for a view. */
  private perPx(v: ViewBox) { return v[2] / Math.max(1, this.svg.clientWidth) }
  private mapPoint(v: ViewBox, x: number, y: number): [number, number] {
    const r = this.svg.getBoundingClientRect(), u = this.perPx(v);
    return [v[0] + (x - r.left) * u, v[1] + (y - r.top) * u];
  }
  /** The view of width w that puts map point `at` under screen point (x, y). */
  private viewAt(w: number, at: [number, number], x: number, y: number, like: ViewBox): ViewBox {
    const r = this.svg.getBoundingClientRect(), u = w / Math.max(1, this.svg.clientWidth);
    return [at[0] - (x - r.left) * u, at[1] - (y - r.top) * u, w, w * like[3] / like[2]];
  }

  private wheel(e: WheelEvent) {
    e.preventDefault();
    this.move.stop();
    const w = Math.min(MAX_W, Math.max(MIN_W, this.view[2] * Math.exp(e.deltaY * 0.0015)));
    this.view = this.viewAt(w, this.mapPoint(this.view, e.clientX, e.clientY), e.clientX, e.clientY, this.view);
    this.show();
    clearTimeout(this.wheelEnd);
    this.wheelEnd = window.setTimeout(() => this.settle(), 160);
  }
  private wheelEnd = 0;

  /** After a gesture: back inside the zoom limits (about the view's middle), then the edges. */
  private settle() {
    let v = this.view;
    const w = Math.min(MAX_W, Math.max(MIN_W, v[2]));
    if (w !== v[2]) {
      const k = w / v[2], cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2;
      v = [cx - w / 2, cy - v[3] * k / 2, w, v[3] * k];
    }
    const [ox, oy] = this.overshoot(v);
    v = [v[0] - ox, v[1] - oy, v[2], v[3]];
    if (v.some((n, i) => Math.abs(n - this.view[i]) > 0.01)) this.goTo(v, 420);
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
    const signal = this.move.next();
    effect(() => tween(this.view, to, ms, v => { this.view = v as ViewBox; this.show() }, signal));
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

  /** Sets a dragged view, giving way past the edges: d·R/(|d|+R). */
  private rubberSet(raw: ViewBox) {
    const [ox, oy] = this.overshoot(raw), rubber = (o: number, r: number) => o * r / (Math.abs(o) + r);
    this.view = [raw[0] - ox + rubber(ox, raw[2] * RUBBER), raw[1] - oy + rubber(oy, raw[3] * RUBBER), raw[2], raw[3]];
    this.show();
  }

  /** The smallest island box (grown by a margin) holding the point, so Bali and the thin Nusa
   * chain are as easy to hit as Kalimantan. */
  private tap(x: number, y: number) {
    const p = new DOMPoint(x, y).matrixTransform(this.svg.getScreenCTM()!.inverse()), m = TAP_MARGIN;
    let best: IslandId | null = null, area = Infinity;
    for (const [k, [x0, y0, x1, y1]] of Object.entries(this.boxes)) {
      if (p.x < x0 - m || p.x > x1 + m || p.y < y0 - m || p.y > y1 + m) continue;
      const a = (x1 - x0) * (y1 - y0);
      if (a < area) [area, best] = [a, k];
    }
    if (best) this.onTap(best);
  }
}
