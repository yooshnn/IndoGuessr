import type { LocationRow } from '../data/types';
import { km } from '../lib/geo';

export const HP_MAX = 6000;
export const ROUND_MS = 15000;
/** The level: how far outside the answer area a pin may land and still cost nothing.
 * Silver and Gold round the average miss that earns that GeoGuessr Explorer medal (an average
 * round of 3,000 and 4,500 points, score = 5000·e^(−10·d/D)) on a map the size of our locations
 * (D ≈ 4,030 km: 206 and 43 km). Platinum is GeoGuessr's perfect score: anything outside costs.
 * GeoGuessr's D is the map's size, so a run on one island scales these by its size (see mapScale). */
export type Medal = 'silver' | 'gold' | 'platinum';
/** `who` is who the medal is for, as the title shows it. */
export const MEDALS: Record<Medal, { name: string; zeroKm: number; who: string }> = {
  silver: { name: 'Silver', zeroKm: 200, who: 'Beginner' },
  gold: { name: 'Gold', zeroKm: 50, who: 'Tourist' },
  platinum: { name: 'Platinum', zeroKm: 0, who: 'Indonesian' },
};

const HEAL_MAX = 1000, HIT_MAX = -2000;
/** Platinum costs 1000 HP where Gold costs nothing, and something however close. */
const PLATINUM_SCALE = MEDALS.gold.zeroKm / 9;

/** HP change. Inside the answer area: the full heal. Outside, by km to its edge: zeroKm (times the
 * map's scale) costs nothing, every 10x farther costs 1000 HP and every 10x closer heals 1000, capped
 * at -2000 / +1000. Platinum has no free zone. Rounded to tens. */
export function hpDelta(dist: number, inside: boolean, medal: Medal = 'gold', scale = 1): number {
  if (inside) return HEAL_MAX;
  const zero = MEDALS[medal].zeroKm * scale;
  const raw = zero > 0 ? 1000 * Math.log10(zero / Math.max(dist, 0.05)) : Math.min(-10, -1000 * Math.log10(1 + dist / (PLATINUM_SCALE * scale)));
  return Math.round(Math.max(HIT_MAX, Math.min(HEAL_MAX, raw)) / 10) * 10;
}

/** The size of the map the medals are set for: the diagonal of all locations' box. */
export const WHOLE_KM = 4030;

/** How a run's map compares in size with the whole map: the diagonal of its locations' box over
 * WHOLE_KM (about .48 for Sumatra, .26 for Java, .04 for Bali). All of Indonesia is 1. */
export function mapScale(rows: readonly LocationRow[]): number {
  if (!rows.length) return 1;
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
  for (const r of rows) { a = Math.min(a, r[0]); b = Math.max(b, r[0]); c = Math.min(c, r[1]); d = Math.max(d, r[1]) }
  return Math.min(1, km([c, a], [d, b]) / WHOLE_KM);
}

/** No pin before the time ran out. */
export const HP_TIMEOUT = -2000;

