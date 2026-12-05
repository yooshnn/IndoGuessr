import type { RegionId } from '../data/types';
import type { World } from '../data/world';
import { outside } from '../game/area';
import type { Where } from '../game/breakdown';
import type { RoundRecord } from '../game/session';
import type { Point } from '../lib/geo';
import type { OutlineStore } from './outlines';

/** Region and regency lookups for a run's breakdown. Regency outlines come per province from the
 * store, so they are fetched (or found cached from the run) before the lookups are handed out. */
/** Simplified outlines: a pin this close to the edge (map units, about 1.5 km) counts as inside. */
const SLACK = .55;

export async function whereFor(world: World, outlines: OutlineStore, log: readonly RoundRecord[]): Promise<Where> {
  const provs = [...new Set(log.map(r => r.q.place.code.slice(0, 2)))];
  const books = new Map(await Promise.all(provs.map(async p => [p, await outlines.of(p)] as const)));
  const regions = Object.entries(world.geo.regions);
  return {
    regionAt(p: Point): RegionId {
      let best: RegionId = regions[0][0], bd = Infinity;
      for (const [id, d] of regions) {
        const k = outside(p, d);
        if (k === 0) return id;
        if (k < bd) [bd, best] = [k, id];
      }
      return best;
    },
    inRegency(p: Point, code: string): boolean | null {
      const d = books.get(code.slice(0, 2))?.kab[code];
      return d ? outside(p, d) <= SLACK : null;
    },
  };
}
