import type { BBox } from '../data/types';
import { easeInOut, reducedMotion } from '../lib/anim';
import type { ViewBox } from '../lib/geo';

/** The lessons' map: an SVG under bottom sheets. A view is fitted into the part of the map the sheet
 * leaves showing, so what matters is never under it. It draws nothing of its own: whoever owns it
 * paints the base layer from its view (marks are sized in screen pixels, so they are redrawn as the
 * camera moves) and the tag layer once, at rest, so its pop-in animations play once. */
export class LessonMap {
  view: ViewBox = [0, 30, 1400, 680];
  /** true while the camera flies */
  moving = false;
  /** draws the base layer for the current view; called every frame of a flight */
  paint: () => void = () => {};
  private base: SVGGElement;
  private tags: SVGGElement;
  private flight = 0;

  /** `covered`: how many pixels at the bottom a view must keep clear (the sheet that will be up). */
  constructor(private svg: SVGSVGElement, public covered: () => number) {
    svg.innerHTML = '<g class="base"></g><g class="tags"></g>';
    this.base = svg.firstElementChild as SVGGElement;
    this.tags = svg.lastElementChild as SVGGElement;
  }

  private get box(): DOMRect { return this.svg.getBoundingClientRect() }
  /** map units per screen pixel */
  get u(): number { return this.view[2] / Math.max(1, this.box.width) }
  /** the visible part of the view, above the sheet: [x0, y0, x1, y1] */
  get visible(): BBox {
    const r = this.box, v = this.view, h = v[3] * Math.max(80, r.height - this.covered()) / Math.max(1, r.height);
    return [v[0], v[1], v[0] + v[2], v[1] + h];
  }

  /** The view that fits a box (grown by pad) into the part above the sheet. */
  fit(b: BBox, pad: number): ViewBox {
    const r = this.box, vis = Math.max(80, r.height - this.covered()), a = r.width / vis;
    let w = (b[2] - b[0]) * pad, h = (b[3] - b[1]) * pad;
    if (w / h < a) w = h * a; else h = w / a;
    return [(b[0] + b[2]) / 2 - w / 2, (b[1] + b[3]) / 2 - h / 2, w, h * r.height / vis];
  }

  set(v: ViewBox): void {
    this.view = v;
    this.svg.setAttribute('viewBox', v.map(n => n.toFixed(2)).join(' '));
    this.paint();
  }

  /** Flies to fit a box. A newer flight takes over; the promise of the older one still resolves. The
   * target is refitted every frame, as the map's size may be changing under it. */
  fly(b: BBox, pad: number, ms = 650): Promise<void> {
    const id = ++this.flight, from = [...this.view];
    if (reducedMotion() || !ms) { this.set(this.fit(b, pad)); return Promise.resolve() }
    this.moving = true;
    return new Promise(done => {
      const t0 = performance.now();
      const tick = (now: number) => {
        if (id !== this.flight) return done();
        const k = Math.min(1, (now - t0) / ms), e = easeInOut(k), to = this.fit(b, pad);
        this.view = from.map((a, j) => a + (to[j] - a) * e) as ViewBox;
        this.svg.setAttribute('viewBox', this.view.map(n => n.toFixed(2)).join(' '));
        if (k >= 1) this.moving = false;
        this.paint();
        if (k < 1) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
  }

  /** The point in map units under a screen point. */
  toMap(x: number, y: number): [number, number] {
    const r = this.box, u = this.u;
    return [this.view[0] + (x - r.left) * u, this.view[1] + (y - r.top) * u];
  }

  setBase(markup: string): void { this.base.innerHTML = markup }
  setTags(markup: string): void { this.tags.innerHTML = markup }
}
