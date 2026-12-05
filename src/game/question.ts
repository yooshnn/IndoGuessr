import type { Area } from './area';
import type { LocationRow, RegionId, Unit } from '../data/types';
import type { Place, World } from '../data/world';
import { chance, digit, pick, type Rng } from '../lib/random';
import type { HintReader } from './hints';
import * as W from './sign';

/** A piece of sign text and whether it is a place name. Names are marked after answering; village words like Nagari are hints, coloured from the clue list instead. */
export type Segment = [text: string, highlight: boolean];

/** Where a clue sits on the sign: characters [start, end) of a word or name that is on it. */
export interface Mark { in: string; start: number; end: number }

/** A line on the result card. */
export interface Clue {
  /** fact: the regency or province itself; meta: a hint with regions and a %; gloss: a word's meaning */
  kind: 'fact' | 'meta' | 'gloss';
  /** what the sign says (a name, a word, a sound feature) */
  text: string;
  /** what it is or means, in Korean */
  ko: string;
  /** metas: the regions it points to and how often it holds there */
  regions?: RegionId[];
  pct?: number;
  /** metas: % of names with it in each region, for shading the map */
  dist?: Record<RegionId, number>;
  /** metas counted by whole islands: shown by island names */
  islands?: string[];
  /** facts: which name it is */
  fact?: 'regency' | 'province';
  /** metas: where on the sign it is */
  marks?: Mark[];
  /** true when text is a list of pattern words (read word by word) */
  words?: boolean;
}

export interface Question {
  place: Place;
  /** small text above the name, and the big text */
  pre: Segment[];
  main: Segment[];
  /** what actually made it onto the sign */
  shown: { regency: boolean; province: string | null; district: string | null; village: string | null };
  /** where a pin counts as right */
  area: Area;
  clues: Clue[];
}

// Which place levels a sign shows follows a 100-location Street View survey (research/): when a
// place name was readable it was nearly always the regency/city (8 of 9), the province only next
// to it (3 of 9), district and village names often alongside. Island names never appeared.
const P_REGENCY = .82;
const P_VILLAGE = { withRegency: .4, without: .7, localWord: .5 };
const P_DISTRICT = { withRegency: .45, without: .75, pointsAway: .4 };
const P_PROVINCE = .33;
const P_SHORT_PROVINCE = .5;
const P_PATTERN_VILLAGE = .7;

/** What play mode asks of a sign. Unset fields follow the survey shares above. */
export interface Want {
  /** show the regency name */
  regency?: boolean;
  /** pick a village name with a meta (true) or a plain one (false) */
  meta?: boolean;
  /** regencies mode: the regency (or city) name and nothing else, no province */
  only?: boolean;
}

export function makeQuestion(world: World, reader: HintReader, row: LocationRow, rng: Rng, want: Want = {}): Question {
  const place = world.placeAt(row);
  const { region, regency, unit, province, provinceCode } = place;
  const city = regency.kind === 'kota';
  const kab = regency.name, kec = place.district.name;
  const localWord = !!unit.regions;
  const villages = reader.villagesOf(place);
  const kecAway = reader.pointsAway(kec, region);
  const kecPattern = !kecAway && !!reader.patternFor(kec, region);

  // which levels go on the sign
  const only = !!want.only;
  let K = only || (want.regency ?? chance(rng, P_REGENCY));
  const D = !only && (chance(rng, K ? P_VILLAGE.withRegency : P_VILLAGE.without) || (localWord && chance(rng, P_VILLAGE.localWord)));
  let C = !only && !kecAway && chance(rng, K ? P_DISTRICT.withRegency : P_DISTRICT.without);
  let desa: string | null = null, desaPattern = false;
  if (D) {
    const pPattern = want.meta == null ? P_PATTERN_VILLAGE : want.meta ? 1 : 0;
    const p = villages.pattern.length && chance(rng, pPattern) ? pick(rng, villages.pattern) : null;
    if (p) [desa, desaPattern] = [p.name, true];
    else if (villages.plain.length) desa = pick(rng, villages.plain);
    else if (villages.pattern.length) [desa, desaPattern] = [pick(rng, villages.pattern).name, true];
  }
  // without the regency, a sign needs something else that points somewhere. When play mode
  // asks for no regency, a name found in one region only is enough: that is the memorising part.
  const alone = want.regency === false;
  const points = desaPattern || (C && kecPattern) || (desa && localWord)
    || (alone && ((C && reader.inOneRegion(kec)) || (!!desa && reader.inOneRegion(desa))));
  if (!K && !points) K = true;
  // a district name that points away only goes next to its regency name
  if (kecAway && K && !only) C = chance(rng, P_DISTRICT.pointsAway);
  if (!K && !desa && !C) K = true;
  let provTxt: string | null = null;
  if (K && !only && chance(rng, P_PROVINCE)) {
    provTxt = province.short && chance(rng, P_SHORT_PROVINCE) ? province.short
      : provinceCode === 34 || provinceCode === 31 ? province.name   // DI Yogyakarta, DKI Jakarta
      : `Provinsi ${province.name}`;
  }

  const [pre, main, provShown] = frame(rng, { place, unit, city, kab, kec, K, C, desa, provTxt, only });
  const txt = [...pre, ...main].map(s => s[0]).join(' ');
  const shown = {
    regency: K && txt.includes(kab),
    province: provShown && txt.includes(provShown.replace('Provinsi ', '')) ? provShown : null,
    district: C && txt.includes(kec) ? kec : null,
    village: desa && txt.includes(desa) ? desa : null,
  };
  // the answer area: the smallest unit the sign names (a village counts as its district)
  const area: Area = shown.district || shown.village
    ? { kind: 'kec', code: place.code }
    : { kind: 'kab', code: place.code.slice(0, 5) };
  const q: Question = { place, pre, main, shown, area, clues: [] };
  q.clues = cluesOf(world, reader, q);
  return q;
}

interface FrameInput {
  place: Place; unit: Unit; city: boolean; kab: string; kec: string;
  K: boolean; C: boolean; desa: string | null; provTxt: string | null;
  /** regencies mode: only the signs that carry the regency (or city) name alone */
  only: boolean;
}

/** Picks a sign type that can show the chosen levels and lays the names out on it.
 * Returns the two lines and the province text as it appears on the sign. */
function frame(rng: Rng, f: FrameInput): [Segment[], Segment[], string | null] {
  const { place, unit, city, kab, kec, K, C, desa } = f;
  const { province } = place;
  let provTxt = f.provTxt;
  const KK = city ? 'Kota' : 'Kab.', KF = city ? 'Kota' : 'Kabupaten';
  const sKab = (long = false): Segment[] => [[`${long ? KF : KK} ${kab}`, true]];
  const sProv = (): Segment[] => provTxt ? [[provTxt, true]] : [];
  const sDesa = (bare = false): Segment[] => desa ? [...(bare ? [] : [[unit.village, false] as Segment]), [desa, true]] : [];
  const sKec = (): Segment[] => C ? [[unit.district, false], [kec, true]] : [];
  const kabProv = (): Segment[] => {
    const a = sKab(true);
    if (provTxt) { a[0] = [a[0][0] + ',', true]; a.push(...sProv()) }
    return a;
  };
  /** address line: village, district, regency, province, comma-separated */
  const address = (skip: { desa?: boolean; kec?: boolean; kab?: boolean; prov?: boolean; unit?: boolean } = {}): Segment[] => {
    const out: Segment[] = [];
    const push = (s: Segment[]) => { if (!s.length) return; if (out.length) out[out.length - 1][0] += ','; out.push(...s) };
    if (!skip.desa) push(sDesa(skip.unit));
    if (!skip.kec) push(sKec());
    if (K && !skip.kab) push(sKab());
    if (!skip.prov) push(sProv());
    return out;
  };
  const n = () => digit(rng);
  const street = () => `Jl. ${pick(rng, W.STREETS)} No. ${n()}${n()}`;

  /** `alone`: the sign carries the regency (or city) name and nothing else, for regencies mode */
  type Frame = [weight: number, usable: boolean, build: () => [Segment[], Segment[]], alone?: true];
  const frames: Frame[] = [
    [4, !!(desa || C || K), () => [[[W.worshipPlace(rng, place.regency.religion), false]], address()]],
    [3, !!desa, () => {
      const bare = unit.head.endsWith(unit.village);   // "Wali Nagari" already says the village word
      return [[[`Kantor ${unit.head}`, false]], address({ unit: bare })];
    }],
    [2, !!(desa || C), () => {
      const h = pick(rng, [`SD Negeri ${n()}`, `SD Inpres ${n()}`, `SMP Negeri ${n()}`, `MI ${pick(rng, W.MOSQUES)}`, 'Posyandu',
        ...(desa ? [`Balai ${unit.hall || unit.village}`] : [])]);
      const hall = h.startsWith('Balai');
      return [[[h, false]], address({ unit: hall })];
    }],
    [3, C && !desa, () => {
      const rest = address({ desa: true, kec: true });
      return [[[pick(rng, W.DISTRICT_OFFICES), false]], [[kec + (rest.length ? ',' : ''), true], ...rest]];
    }],
    [3, K && !desa && !C, () => [[[pick(rng, city ? W.CITY_SIGNS : W.REGENCY_SIGNS), false]], kabProv()], true],
    [2, K && !desa && !C, () => [[[`Dirgahayu ke-${10 + n() * 7}`, false]], kabProv()], true],
    [3, K && !desa, () => [[[pick(rng, W.SHOPS), false]], [[`${street()},`, false], ...address({ desa: true })]]],
    [2, K && city && !desa && !C && !provTxt, () => [[[pick(rng, W.BUSINESSES), false], [kab, true]], [[street(), false]]]],
    // election banner for the regency council: the electoral district (Dapil) and the district in it
    [4, K && C && !desa && !provTxt, () => [
      [['Calon Anggota DPRD', false], [`${KK} ${kab}`, true]],
      [[`Dapil ${n()}:`, false], [unit.district, false], [kec, true]],
    ]],
    // regional bank: the province (or its short form) inside the bank's name
    [2, K && !!provTxt && !!province.bank && !desa && !C, () => {
      provTxt = province.short && province.bank.includes(province.short) ? province.short : province.name;
      const bw = province.bank.split(' '), pw = provTxt.split(' ');
      const at = bw.findIndex((_, i) => pw.every((x, j) => bw[i + j] === x));
      const after = bw.slice(at + pw.length).join(' ');
      return [
        [[bw.slice(0, at).join(' '), false], [provTxt, true], ...(after ? [[after, false] as Segment] : [])],
        [['Kantor Cabang', false], [kab, true]],
      ];
    }],
    [1, K && !!provTxt && !!province.short && !desa && !C, () => {
      provTxt = province.short;
      return [[[province.short, true], [pick(rng, W.SHOP_WORDS), false]], sKab()];
    }],
  ];
  // regencies mode: the regency's own signs (welcome, anniversary), no street or shop to read
  const usable = frames.filter(x => x[1] && (!f.only || x[3]));
  let r = rng() * usable.reduce((a, f) => a + f[0], 0), chosen = usable[0];
  for (const f of usable) { if ((r -= f[0]) < 0) { chosen = f; break } }
  const [pre, main] = chosen[2]();
  return [pre, main, provTxt];
}

/** What the sign tells you: facts (regency, province), then metas most reliable first, then the
 * meanings of words in the regency name. Patterns list only the words this sign shows. A pattern
 * is listed whenever its words are on the sign, also when this answer lies outside its regions:
 * a 56% hint is wrong almost half the time, and seeing that is part of learning it. */
export function cluesOf(world: World, reader: HintReader, q: Question): Clue[] {
  const { place, shown: s } = q;
  const { province: prov, unit } = place;
  const city = place.regency.kind === 'kota', kab = place.regency.name;
  const facts: Clue[] = [], metas: Clue[] = [], glosses: Clue[] = [];
  const signText = [...q.pre, ...q.main].map(x => x[0]).join(' ');

  if (s.regency) {
    facts.push({ kind: 'fact', fact: 'regency', text: `${city ? 'Kota' : 'Kab.'} ${kab}`, ko: `${prov.ko}의 ${city ? '시' : '군'}` });
    // words a pattern row explains are not glossed again
    const kabPatterns = reader.patternsIn(kab);
    for (const [w, m] of reader.glossOf(kab)) {
      if (!kabPatterns.some(p => p.re.test(w.toUpperCase()))) glosses.push({ kind: 'gloss', text: w, ko: m });
    }
  }
  // the province is its own line: on the sign it is a separate name (Bank NTT, Kab. Kupang)
  if (s.province) {
    const short = s.province === prov.short;
    facts.push({ kind: 'fact', fact: 'province', text: s.province, ko: short ? `${prov.name} 줄임말 → ${prov.ko}` : `${prov.ko} (도 이름)` });
  }

  // village words fixed by regional law name the region outright
  const whole = (w: string): Mark[] => signText.includes(w) ? [{ in: w, start: 0, end: w.length }] : [];
  if (unit.regions && (s.village || (s.district && unit.district_ko))) {
    const forVillage = !!s.village;
    const words = forVillage ? [unit.village, ...(unit.head_clue ? [unit.head] : [])] : [unit.district];
    const marks = words.flatMap(whole);
    // only when the word is on this sign ("Balai Desa" in Bali shows neither Desa Adat nor Perbekel)
    if (marks.length) metas.push({
      kind: 'meta', text: forVillage ? unit.label || unit.village : unit.district, ko: (forVillage ? unit.ko : unit.district_ko) ?? '',
      regions: unit.regions, pct: 100, marks, dist: Object.fromEntries(unit.regions.map(r => [r, Math.round(100 / unit.regions!.length)])),
    });
  }

  const names = [s.regency ? kab : null, s.district, s.village].filter((n): n is string => !!n);
  for (const p of world.patterns) {
    const marks: Mark[] = [], used = new Set<number>();
    for (const name of names) {
      const upper = name.toUpperCase();
      p.wordRes.forEach((re, i) => {
        for (const m of upper.matchAll(new RegExp(re.source, 'g'))) {
          used.add(i);
          const lead = /^[\s-]/.test(m[0]) ? 1 : 0;   // patterns may start at a space or hyphen before the word
          const start = m.index! + lead, end = m.index! + m[0].length;
          marks.push(end > start ? { in: name, start, end } : { in: name, start: 0, end: name.length });
          if (!m[0].length) break;
        }
      });
    }
    if (!used.size) continue;
    const ws = p.words.filter((_, i) => used.has(i));
    metas.push({ kind: 'meta', text: ws.map(w => w.text).join(' · '), ko: ws.map(w => w.ko).join(' · '), regions: p.regions, pct: p.pct, dist: p.dist, islands: p.islands, marks, words: true });
  }
  metas.sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0));
  return [...facts, ...metas, ...glosses];
}
