// Shapes of the files in public/data, written by tools/ (see README). Keep in step with
// tools/places.py, tools/hints.py and tools/geo.py.

/** BPS regency code, e.g. 1101. Province code is Math.floor(code / 100). */
export type RegencyCode = number;
/** Kemendagri district code, e.g. "11.01.01"; also the key of district outlines in data/bnd. */
export type DistrictCode = string;
export type RegionId = string;
export type IslandId = string;

export interface Region { name: string; ko: string; island: IslandId }

export interface Province {
  name: string;
  /** short form used on signs ("Sumut"); '' if none */
  short: string;
  ko: string;
  /** regional development bank whose name carries the province; '' if none */
  bank: string;
}

/** I Islam, H Hindu, K Catholic, P Protestant, X mixed */
export type Religion = 'I' | 'H' | 'K' | 'P' | 'X';

export interface Regency {
  name: string;
  kind: 'kab' | 'kota';
  region: RegionId;
  religion: Religion;
  /** key into Hints.units */
  unit: string;
}

export interface District {
  name: string;
  regency: RegencyCode;
  villages: string[];
  /** covered districts of the same regency within 30 km, nearest first */
  near: DistrictCode[];
}

/** [lat, lng, pano, heading, district] */
export type LocationRow = [number, number, string, number, DistrictCode];

export interface Places {
  islands: Record<IslandId, string>;
  regions: Record<RegionId, Region>;
  provinces: Record<string, Province>;
  regencies: Record<string, Regency>;
  districts: Record<DistrictCode, District>;
  locations: { fields: string[]; rows: LocationRow[] };
}

export interface PatternWord { text: string; ko: string; rx: string }

export interface Pattern {
  id: string;
  /** language or source the words come from */
  lang: string;
  words: PatternWord[];
  /** the smallest group of adjacent regions holding pct% of names with this pattern */
  regions: RegionId[];
  pct: number;
  /** set when the hint is counted by whole islands (Sungai: Sumatra and Kalimantan) */
  islands?: IslandId[];
  tier: 'strong' | 'weak';
  /** how many covered names carry it */
  names: number;
  /** % of its names in each region (1% and up, rounded): where a sign with it is likely to be */
  dist: Record<RegionId, number>;
}

export interface Unit {
  village: string;
  head: string;
  district: string;
  /** word on "Balai ..." if not the village word */
  hall?: string;
  /** how the clue row shows it, if not the village word */
  label?: string;
  /** the head's title is itself a clue (Keuchik, Perbekel) */
  head_clue?: boolean;
  ko?: string;
  district_ko?: string;
  /** set when the word itself names the region */
  regions?: RegionId[];
}

export interface Hints {
  patterns: Pattern[];
  units: Record<string, Unit>;
  words: Record<string, string>;
  joined_words: string[];
  anchors: Record<string, string>;
}

/** [x0, y0, x1, y1] in map units */
export type BBox = [number, number, number, number];

export interface Geo {
  islands: Record<IslandId, string>;
  bbox: Record<IslandId, BBox>;
  regions: Record<RegionId, string>;
  other_land: string;
  context: string;
}

export interface Outlines { kab: Record<string, string>; kec: Record<DistrictCode, string> }

/** A real name with a lesson word, where it is: [x, y] in map units (inside its own district),
 * the name, its region, its regency's name, and the label above it on a sign (Desa, Gampong, Kec. ...). */
export type NamePoint = [number, number, string, RegionId, string, string];

/** A word of a lesson (data/lessons.json, from tools/lessons.py), scored on its own. */
export interface LessonWord {
  text: string;
  /** its meaning, in Korean */
  ko: string;
  /** the language, in Korean */
  lang: string;
  /** how often the best group holds it */
  pct: number;
  regions: RegionId[];
  /** counted by whole islands, when no small group holds it */
  islands: IslandId[] | null;
  /** % of its names per region */
  dist: Record<RegionId, number>;
  names: number;
  /** the word's regular expressions (on UPPERCASE names); none for village words */
  rx: string[];
  /** a village word fixed by law (Gampong, Nagari ...): it is the label above the name */
  unit?: boolean;
  pts: NamePoint[];
}

export interface Chapter {
  /** island, or 'malay' for the Malay words of Sumatra and Kalimantan */
  island: string;
  name: string;
  /** where its words point, [x0, y0, x1, y1] */
  box: BBox;
  /** what knowing all its words is worth: each word's use (how often it shows up in the game, times how
   * sure it is, over the square root of its regions), summed */
  score: number;
  lessons: LessonWord[][];
}

export interface Lessons {
  chapters: Chapter[];
  regionIsland: Record<RegionId, IslandId>;
  regionBox: Record<RegionId, BBox>;
}
