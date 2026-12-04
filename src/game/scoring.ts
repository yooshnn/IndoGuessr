export const HP_MAX = 5000;
export const ROUND_MS = 15000;
/** In study mode a round scores up to this many points. */
export const POINTS_MAX = 5000;

/** Play mode: a pin 50 km away costs nothing; every 10x farther costs 1000 HP and every 10x
 * closer heals 1000, capped at -2000 / +1000. Rounded to tens. */
export const hpDelta = (km: number): number =>
  Math.round(Math.max(-2000, Math.min(1000, 1000 * Math.log10(50 / Math.max(km, 0.05)))) / 10) * 10;

/** No pin before the time ran out. */
export const HP_TIMEOUT = -2000;

/** Study mode: 5000 at the spot, 4500 at 50 km, decaying from there. */
export const points = (km: number): number => Math.round(POINTS_MAX * Math.exp(-km * Math.log(POINTS_MAX / 4500) / 50));
