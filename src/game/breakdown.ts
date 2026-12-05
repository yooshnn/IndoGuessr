import type { IslandId, RegionId } from '../data/types';
import type { World } from '../data/world';
import { project, type Point } from '../lib/geo';
import type { Clue } from './question';
import type { RoundRecord } from './session';

/** What a clue did in a round, judged by where the answer and the pin lie against the clue's own
 * area (the regency, the province's region, or the regions a meta points to):
 *  - used: both inside. The clue pointed the right way and the pin followed it.
 *  - missed: the answer inside, the pin not. The clue was right and went unread.
 *  - fooled: the answer outside, the pin inside. A meta that is wrong this time, and was believed.
 * Both outside says nothing about the clue; such clues are left out. */
export type Verdict = 'used' | 'missed' | 'fooled';

/** Where points lie. Built from outlines by the UI (map/where.ts); tests pass their own. */
export interface Where {
  /** the region a point lies in; a pin at sea counts for the nearest */
  regionAt(p: Point): RegionId;
  /** whether a point lies in a regency (code "11.01"); null when its outline is not there */
  inRegency(p: Point, code: string): boolean | null;
}

export interface Judged { readonly clue: Clue; readonly v: Verdict }

export interface RoundBreakdown {
  /** round number, from 1 */
  readonly n: number;
  readonly rec: RoundRecord;
  /** where the pin went; null on a timeout */
  readonly pinRegion: RegionId | null;
  readonly judged: readonly Judged[];
}

/** One clue across the run: a meta, or a province name. Regency names are cards of their own. */
export interface Entry {
  readonly key: string;
  readonly clue: Clue;
  readonly kind: 'meta' | 'name';
  /** province names: the region they name */
  readonly region: RegionId | null;
  readonly seen: number;
  readonly used: number;
  readonly missed: number;
  readonly fooled: number;
  /** HP lost in the rounds it was missed */
  readonly lost: number;
  /** rounds it was on the sign, in order */
  readonly rounds: readonly number[];
}

/** A regency name that was on the sign while the pin went outside it. */
export interface NameCard { readonly n: number; readonly clue: Clue; readonly region: RegionId; readonly spot: Point }

/** The rounds by the answer's island: HP won or lost there, and how many. */
export interface IslandTally { readonly island: IslandId; readonly delta: number; readonly rounds: number }

/** How often the answer was on one island and the pin on another (null: time ran out). */
export interface MixUp { readonly answer: IslandId; readonly pin: IslandId | null; readonly rounds: number }

export interface Breakdown {
  readonly rounds: readonly RoundBreakdown[];
  /** metas and province names, missed most first */
  readonly entries: readonly Entry[];
  readonly names: readonly NameCard[];
  readonly islands: readonly IslandTally[];
  readonly mixups: readonly MixUp[];
  /** the meta to watch for next run: the one missed most, if any */
  readonly goal: Entry | null;
}

/** A clue's verdict in a round, or null when it says nothing (a gloss, both outside, no outline). */
export function judge(clue: Clue, rec: RoundRecord, pinRegion: RegionId | null, where: Where, world: World): Verdict | null {
  const place = rec.q.place;
  let answerIn: boolean, pinIn: boolean;
  if (clue.kind === 'meta') {
    const rs = clue.regions ?? [];
    answerIn = rs.includes(place.region);
    pinIn = !!pinRegion && rs.includes(pinRegion);
  } else if (clue.fact === 'regency') {
    answerIn = true;
    const got = rec.pin ? where.inRegency(rec.pin, place.code.slice(0, 5)) : false;
    if (got === null) return null;
    pinIn = got;
  } else if (clue.fact === 'province') {
    answerIn = true;
    pinIn = !!pinRegion && world.regionsOfProvince(place.provinceCode).includes(pinRegion);
  } else return null;
  return answerIn ? (pinIn ? 'used' : 'missed') : pinIn ? 'fooled' : null;
}

const order: Record<Verdict, number> = { missed: 0, fooled: 1, used: 2 };

/** The whole run taken apart. Pure: everything about places comes from world and where. */
export function analyze(log: readonly RoundRecord[], world: World, where: Where): Breakdown {
  const rounds: RoundBreakdown[] = log.map((rec, i) => {
    const pinRegion = rec.pin ? where.regionAt(rec.pin) : null;
    const judged = rec.q.clues.flatMap(clue => {
      const v = judge(clue, rec, pinRegion, where, world);
      return v ? [{ clue, v }] : [];
    }).sort((a, b) => order[a.v] - order[b.v]);
    return { n: i + 1, rec, pinRegion, judged };
  });

  const entries = new Map<string, { -readonly [K in keyof Entry]: Entry[K] } & { rounds: number[] }>();
  const names: NameCard[] = [];
  for (const r of rounds) {
    for (const { clue, v } of r.judged) {
      if (clue.fact === 'regency') {
        if (v === 'missed') names.push({ n: r.n, clue, region: r.rec.q.place.region, spot: project(r.rec.q.place.lng, r.rec.q.place.lat) });
        continue;
      }
      const key = `${clue.kind}:${clue.text}`;
      const e = entries.get(key) ?? {
        key, clue, kind: clue.kind === 'meta' ? 'meta' : 'name', region: clue.fact === 'province' ? r.rec.q.place.region : null,
        seen: 0, used: 0, missed: 0, fooled: 0, lost: 0, rounds: [],
      };
      e.seen++;
      e[v]++;
      if (v === 'missed' && r.rec.result.delta < 0) e.lost -= r.rec.result.delta;
      e.rounds.push(r.n);
      entries.set(key, e);
    }
  }
  const list = [...entries.values()].sort((a, b) => b.missed - a.missed || b.fooled - a.fooled || b.lost - a.lost || b.seen - a.seen);

  const islandOf = (r: RegionId) => world.islandOf(r);
  const tallies = new Map<IslandId, { delta: number; rounds: number }>(), mix = new Map<string, MixUp>();
  for (const r of rounds) {
    const a = islandOf(r.rec.q.place.region), p = r.pinRegion ? islandOf(r.pinRegion) : null;
    const t = tallies.get(a) ?? { delta: 0, rounds: 0 };
    tallies.set(a, { delta: t.delta + r.rec.result.delta, rounds: t.rounds + 1 });
    const key = `${a}>${p}`;
    mix.set(key, { answer: a, pin: p, rounds: (mix.get(key)?.rounds ?? 0) + 1 });
  }

  return {
    rounds,
    entries: list,
    names,
    islands: [...tallies].map(([island, t]) => ({ island, ...t })),
    mixups: [...mix.values()],
    goal: list.find(e => e.kind === 'meta' && e.missed > 0) ?? null,
  };
}
