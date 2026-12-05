import { km, unproject, type Point } from '../lib/geo';

/** The answer area: the smallest unit the sign names. A district (or a village, whose own outline
 * we do not have, so its district) gives its district outline; a regency alone gives the regency.
 * Always one area: signs never name two places of the same level. Codes key public/data/bnd/. */
export interface Area {
  kind: 'kec' | 'kab';
  code: string;
}

/** One piece of the straight line from the pin to the spot, map units. */
export interface Leg { from: Point; to: Point; inside: boolean }

/** Where a pin lies against the answer area. The line from the pin to the spot is cut where it
 * crosses the area's edge: the km of its pieces outside the area count, the pieces inside are free. */
export interface Measure {
  inside: boolean;
  /** km of the line outside the area; 0 inside */
  km: number;
  legs: Leg[];
}

type Ring = Point[];

/** SVG path data of M/L/Z commands into closed rings. */
export function ringsOf(d: string): Ring[] {
  const rings: Ring[] = [];
  for (const part of d.split(/(?=M)/)) {
    const n = part.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const ring: Ring = [];
    for (let i = 0; i + 1 < n.length; i += 2) ring.push([n[i], n[i + 1]]);
    if (ring.length > 2) rings.push(ring);
  }
  return rings;
}

/** Even-odd rule over one outline's rings, so holes and islands both work. */
function inside(p: Point, rings: Ring[]): boolean {
  let odd = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) odd = !odd;
    }
  }
  return odd;
}

/** The nearest point of any ring edge to p, map units. */
function nearestEdge(p: Point, rings: Ring[]): Point {
  let best: Point = p, bd = Infinity;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [ax, ay] = r[j], [bx, by] = r[i], dx = bx - ax, dy = by - ay;
      const len = dx * dx + dy * dy;
      const t = len ? Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / len)) : 0;
      const x = ax + t * dx, y = ay + t * dy, d = (x - p[0]) ** 2 + (y - p[1]) ** 2;
      if (d < bd) [bd, best] = [d, [x, y]];
    }
  }
  return best;
}

/** Where along a→b (0..1) the segment crosses any ring edge. */
function crossings(a: Point, b: Point, rings: Ring[]): number[] {
  const out: number[] = [], rx = b[0] - a[0], ry = b[1] - a[1];
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [cx, cy] = r[j], sx = r[i][0] - cx, sy = r[i][1] - cy;
      const den = rx * sy - ry * sx;
      if (!den) continue;
      const t = ((cx - a[0]) * sy - (cy - a[1]) * sx) / den, u = ((cx - a[0]) * ry - (cy - a[1]) * rx) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) out.push(t);
    }
  }
  return out.sort((x, y) => x - y);
}

/** How far p lies outside an outline, map units: 0 inside. */
export function outside(p: Point, d: string): number {
  const rings = ringsOf(d);
  if (!rings.length) return Infinity;
  if (inside(p, rings)) return 0;
  const e = nearestEdge(p, rings);
  return Math.hypot(e[0] - p[0], e[1] - p[1]);
}

const at = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const kmOf = (a: Point, b: Point) => km(unproject(...a), unproject(...b));

/** The outlines are simplified to about 300 m, so a few Street View spots on a coast road or a
 * border sit just outside their own area (11 of 25,680 district and regency checks, all within
 * 1.2 km). A pin this close counts as inside. */
export const EDGE_SLACK_KM = 1.5;

/** Measures a pin against the area's outlines (path data, one per outline: the area is their
 * union), along the straight line to the spot (map units). Null without outlines. */
export function measure(pin: Point, spot: Point, paths: string[]): Measure | null {
  const outlines = paths.map(ringsOf), rings = outlines.flat();
  if (!rings.length) return null;
  const isIn = (p: Point) => outlines.some(o => inside(p, o));
  const free = (): Measure => ({ inside: true, km: 0, legs: [{ from: pin, to: spot, inside: true }] });
  if (isIn(pin) || kmOf(pin, nearestEdge(pin, rings)) <= EDGE_SLACK_KM) return free();
  // cut the line at every edge crossing; each piece is in or out by its middle
  const ts = [0, ...crossings(pin, spot, rings), 1], legs: Leg[] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const from = at(pin, spot, ts[i]), to = at(pin, spot, ts[i + 1]);
    const inPiece = isIn(at(pin, spot, (ts[i] + ts[i + 1]) / 2));
    const last = legs[legs.length - 1];
    if (last && last.inside === inPiece) last.to = to; else legs.push({ from, to, inside: inPiece });
  }
  // the spot always counts as inside its area, even where the simplified outline misses it
  const end = legs[legs.length - 1];
  if (!end.inside && legs.length > 1) { legs[legs.length - 2].to = end.to; legs.pop() }
  const outKm = legs.filter(l => !l.inside).reduce((sum, l) => sum + kmOf(l.from, l.to), 0);
  return { inside: false, km: outKm, legs };
}
