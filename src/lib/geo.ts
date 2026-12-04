/** Map units: x = (lon - 94.5) * 40, y = (6.5 - lat) * 40. The data in public/data uses the same. */
export type Point = [number, number];
/** [x, y, width, height] in map units, as in an SVG viewBox */
export type ViewBox = [number, number, number, number];

export const WHOLE_MAP: ViewBox = [0, 30, 1400, 680];

export const project = (lon: number, lat: number): Point => [(lon - 94.5) * 40, (6.5 - lat) * 40];
export const unproject = (x: number, y: number): Point => [x / 40 + 94.5, 6.5 - y / 40];

/** Great-circle distance in km between two [lon, lat] points. */
export function km(a: Point, b: Point): number {
  const r = Math.PI / 180, dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
