export const HP_MAX = 6000;
export const ROUND_MS = 15000;
/** In study mode a round scores up to this many points. */
export const POINTS_MAX = 5000;

/** Play mode level: how far outside the answer area a pin may land and still cost nothing.
 * Silver and Gold are the average miss that earns that GeoGuessr Explorer medal (an average round
 * of 3,000 and 4,500 points, score = 5000·e^(−10·d/D)) on a map the size of our locations
 * (D ≈ 4,030 km). Platinum is GeoGuessr's perfect score: anything outside the area costs. */
export type Medal = 'silver' | 'gold' | 'platinum';
export const MEDALS: Record<Medal, { name: string; zeroKm: number }> = {
  silver: { name: 'Silver', zeroKm: 206 },
  gold: { name: 'Gold', zeroKm: 43 },
  platinum: { name: 'Platinum', zeroKm: 0 },
};
/** The medal's rule in a few words, for the title and GAME OVER. */
export const medalRule = (m: Medal): string => MEDALS[m].zeroKm ? `±0 at ${MEDALS[m].zeroKm} km out` : 'Inside only';
export const isMedal = (m: unknown): m is Medal => typeof m === 'string' && m in MEDALS;

const HEAL_MAX = 1000, HIT_MAX = -2000;
/** Platinum costs 1000 HP where Gold costs nothing, and something however close. */
const PLATINUM_SCALE = MEDALS.gold.zeroKm / 9;

/** Play mode HP change. Inside the answer area: the full heal. Outside, by km to its edge: zeroKm
 * costs nothing, every 10x farther costs 1000 HP and every 10x closer heals 1000, capped at
 * -2000 / +1000. Platinum has no free zone. Rounded to tens. */
export function hpDelta(km: number, inside: boolean, medal: Medal = 'gold'): number {
  if (inside) return HEAL_MAX;
  const zero = MEDALS[medal].zeroKm;
  const raw = zero > 0 ? 1000 * Math.log10(zero / Math.max(km, 0.05)) : Math.min(-10, -1000 * Math.log10(1 + km / PLATINUM_SCALE));
  return Math.round(Math.max(HIT_MAX, Math.min(HEAL_MAX, raw)) / 10) * 10;
}

/** No pin before the time ran out. */
export const HP_TIMEOUT = -2000;

/** Study mode: 5000 inside the answer area; outside, 4500 at 50 km from its edge, decaying from there. */
export const points = (km: number, inside = false): number => inside ? POINTS_MAX : Math.round(POINTS_MAX * Math.exp(-km * Math.log(POINTS_MAX / 4500) / 50));
