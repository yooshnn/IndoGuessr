import { km, unproject, type Point } from '../lib/geo';

/** The answer area: the smallest unit the sign names. A district (or a village, whose own outline
 * we do not have, so its district) gives its district outline; a regency alone gives the regency.
 * Always one area: signs never name two places of the same level. Codes key public/data/bnd/. */
export interface Area {
  kind: 'kec' | 'kab';
  code: string;
}

/** Where a pin lies against the answer area. */
export interface Measure {
  inside: boolean;
  /** km from the pin to the nearest edge; 0 inside */
  km: number;
  /** the nearest edge point, in map units (the pin itself when inside) */
  nearest: Point;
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

/** Nearest point on any ring edge, in map units. Map units are close to square at these latitudes
 * (within 2% south of 10°S), so the search runs in them; the distance is then taken on the globe. */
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

/** The outlines are simplified to about 300 m, so a few Street View spots on a coast road or a
 * border sit just outside their own area (11 of 25,680 district and regency checks, all within
 * 1.2 km). A pin this close counts as inside. */
export const EDGE_SLACK_KM = 1.5;

/** Measures a pin (map units) against the area's outlines (path data, one per outline: the area
 * is their union); null without outlines. */
export function measure(pin: Point, paths: string[]): Measure | null {
  const outlines = paths.map(ringsOf), rings = outlines.flat();
  if (!rings.length) return null;
  if (outlines.some(o => inside(pin, o))) return { inside: true, km: 0, nearest: pin };
  const nearest = nearestEdge(pin, rings), d = km(unproject(...pin), unproject(...nearest));
  return d <= EDGE_SLACK_KM ? { inside: true, km: 0, nearest: pin } : { inside: false, km: d, nearest };
}
