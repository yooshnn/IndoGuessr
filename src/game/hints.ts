import type { RegionId } from '../data/types';
import type { Place, ReadyPattern, World } from '../data/world';

/** Reads names for hints. Patterns are counted per region, so a name is always read
 * against the region it is in. */
export class HintReader {
  private villageCache = new Map<string, Villages>();

  constructor(private world: World) {}

  patternsIn(name: string): ReadyPattern[] {
    const n = name.toUpperCase();
    return this.world.patterns.filter(p => p.re.test(n));
  }

  /** The first pattern in this name that holds for the region. */
  patternFor(name: string, region: RegionId): ReadyPattern | null {
    return this.patternsIn(name).find(p => p.regions.includes(region)) ?? null;
  }

  /** A name points away when it carries a pattern counted for other regions. Such names are
   * kept off signs, since the sign would teach the wrong place. */
  pointsAway(name: string, region: RegionId): boolean {
    return this.patternsIn(name).some(p => !p.regions.includes(region));
  }

  private regionsByName: Map<string, Set<RegionId>> | null = null;

  /** A village or district name found in one region only says where it is on its own. */
  inOneRegion(name: string): boolean {
    if (!this.regionsByName) {
      const m = new Map<string, Set<RegionId>>(), { districts, regencies } = this.world.places;
      for (const d of Object.values(districts)) {
        const r = regencies[d.regency].region;
        for (const n of [d.name, ...d.villages]) (m.get(n) ?? m.set(n, new Set()).get(n)!).add(r);
      }
      this.regionsByName = m;
    }
    return (this.regionsByName.get(name)?.size ?? 0) === 1;
  }

  /** A district's villages, split once: names with a pattern of their own region, and plain names. */
  villagesOf(place: Place): Villages {
    let v = this.villageCache.get(place.code);
    if (!v) {
      v = { pattern: [], plain: [] };
      for (const name of place.district.villages) {
        const ps = this.patternsIn(name);
        if (ps.some(p => !p.regions.includes(place.region))) continue;
        if (ps.length) v.pattern.push({ name, pattern: ps[0] });
        else if (name.length <= MAX_PLAIN_VILLAGE) v.plain.push(name);
      }
      this.villageCache.set(place.code, v);
    }
    return v;
  }

  /** Reads a regency name as a description: direction words, landscape words, and island or
   * river names several regencies share. */
  glossOf(name: string): [string, string][] {
    const { words, anchors, joined_words: joined } = this.world.hints;
    const w = name.split(/[\s-]+/), out: [string, string][] = [];
    for (let i = 0; i < w.length; i++) {
      const two = `${w[i]} ${w[i + 1] ?? ''}`;
      if (anchors[two]) { out.push([two, anchors[two]]); i++; continue }
      if (anchors[w[i]]) { out.push([w[i], anchors[w[i]]]); continue }
      if (words[two]) { out.push([two, words[two]]); i++; continue }
      if (words[w[i]]) { out.push([w[i], words[w[i]]]); continue }
      const glued = joined.find(k => w[i].startsWith(k) && w[i].length > k.length + 2);
      if (glued) out.push([glued, words[glued]]);
    }
    return out;
  }
}

/** Longer plain village names make the sign hard to read. */
const MAX_PLAIN_VILLAGE = 18;

export interface Villages {
  pattern: { name: string; pattern: ReadyPattern }[];
  plain: string[];
}
