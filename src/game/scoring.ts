export const HP_MAX = 5000;
export const ROUND_MS = 15000;
/** In study mode a round scores up to this many points. */
export const POINTS_MAX = 5000;

/** Play mode level: how close a pin must be to cost nothing. */
export type Medal = 'silver' | 'gold' | 'platinum';
export const MEDALS: Record<Medal, { name: string; zeroKm: number }> = {
  silver: { name: 'Silver', zeroKm: 100 },
  gold: { name: 'Gold', zeroKm: 50 },
  platinum: { name: 'Platinum', zeroKm: 25 },
};
export const isMedal = (m: unknown): m is Medal => typeof m === 'string' && m in MEDALS;

/** Play mode: a pin zeroKm away costs nothing; every 10x farther costs 1000 HP and every 10x
 * closer heals 1000, capped at -2000 / +1000. Rounded to tens. */
export const hpDelta = (km: number, zeroKm = MEDALS.gold.zeroKm): number =>
  Math.round(Math.max(-2000, Math.min(1000, 1000 * Math.log10(zeroKm / Math.max(km, 0.05)))) / 10) * 10;

/** No pin before the time ran out. */
export const HP_TIMEOUT = -2000;

/** Study mode: 5000 at the spot, 4500 at 50 km, decaying from there. */
export const points = (km: number): number => Math.round(POINTS_MAX * Math.exp(-km * Math.log(POINTS_MAX / 4500) / 50));
