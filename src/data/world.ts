import type {
  DistrictCode, Geo, Hints, IslandId, LocationRow, Pattern, Places, RegionId, District, Regency, Province, Unit,
} from './types';

/** A location resolved through district -> regency -> province and region. */
export interface Place {
  lat: number;
  lng: number;
  pano: string;
  heading: number;
  code: DistrictCode;
  district: District;
  regency: Regency;
  regencyCode: number;
  provinceCode: number;
  province: Province;
  region: RegionId;
  unit: Unit;
}

/** A pattern with its regular expressions compiled once. */
export interface ReadyPattern extends Pattern {
  re: RegExp;
  wordRes: RegExp[];
}

/** Everything the game knows: the loaded data plus lookups. Facts come from the data;
 * the judgements built on them live in hints/reader.ts and game/. */
export class World {
  readonly patterns: ReadyPattern[];

  constructor(readonly places: Places, readonly hints: Hints, readonly geo: Geo) {
    this.patterns = hints.patterns.map(p => ({
      ...p,
      re: new RegExp(p.words.map(w => `(?:${w.rx})`).join('|')),
      wordRes: p.words.map(w => new RegExp(w.rx)),
    }));
  }

  get rows(): LocationRow[] { return this.places.locations.rows }
  get regionIds(): RegionId[] { return Object.keys(this.places.regions) }
  get islandIds(): IslandId[] { return Object.keys(this.places.islands) }

  islandName(i: IslandId): string { return this.places.islands[i] }
  regionName(r: RegionId): string { return this.places.regions[r].name }
  islandOf(r: RegionId): IslandId { return this.places.regions[r].island }
  regionsOn(i: IslandId): RegionId[] { return this.regionIds.filter(r => this.islandOf(r) === i) }
  districtName(code: DistrictCode): string { return this.places.districts[code].name }

  /** The regions a province's regencies lie in (NTT is Flores, Sumba and Timor). */
  regionsOfProvince(code: number): RegionId[] {
    return [...new Set(Object.entries(this.places.regencies).filter(([c]) => Math.floor(+c / 100) === code).map(([, r]) => r.region))];
  }

  regionOfRow(row: LocationRow): RegionId {
    return this.places.regencies[this.places.districts[row[4]].regency].region;
  }

  placeAt(row: LocationRow): Place {
    const [lat, lng, pano, heading, code] = row;
    const district = this.places.districts[code];
    const regency = this.places.regencies[district.regency];
    const provinceCode = Math.floor(district.regency / 100);
    return {
      lat, lng, pano, heading, code, district, regency,
      regencyCode: district.regency, provinceCode,
      province: this.places.provinces[provinceCode],
      region: regency.region,
      unit: this.hints.units[regency.unit],
    };
  }
}

export async function loadWorld(base = 'data'): Promise<World> {
  const get = async <T>(name: string): Promise<T> => {
    const r = await fetch(`${base}/${name}.json`);
    if (!r.ok) throw new Error(`could not load ${name}.json (${r.status})`);
    return r.json() as Promise<T>;
  };
  const [geo, places, hints] = await Promise.all([get<Geo>('geo'), get<Places>('places'), get<Hints>('hints')]);
  return new World(places, hints, geo);
}
