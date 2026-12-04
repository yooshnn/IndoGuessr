/** Play mode gets harder round by round: first fewer signs carry a meta, then fewer carry the
 * regency name. Both ease down along an S-curve to 50% by round 30, then drop 1% a round to 0. */

export interface Difficulty {
  /** share of signs that show a meta */
  meta: number;
  /** share of signs that show the regency (Kab./Kota) name */
  regency: number;
}

const FLOOR = 0.5;
const LINEAR_FROM = 30;
const LINEAR_STEP = 0.01;

/** 1 at round 1, falling along a logistic curve centred on `mid` to FLOOR. */
function sCurve(round: number, mid: number, k: number): number {
  const f = (x: number) => 1 / (1 + Math.exp(-k * (x - mid)));
  const start = f(1);
  return 1 - (1 - FLOOR) * (f(round) - start) / (1 - start);
}

function share(round: number, mid: number, k: number): number {
  if (round >= LINEAR_FROM) return Math.max(0, FLOOR - (round - LINEAR_FROM) * LINEAR_STEP);
  return sCurve(round, mid, k);
}

/** round counts from 1. */
export const difficulty = (round: number): Difficulty => ({
  meta: share(round, 12, 0.4),
  regency: share(round, 21, 0.45),
});
