import type { LocationRow, RegionId, Unit } from '../data/types';
import type { Place, World } from '../data/world';
import { chance, digit, pick, type Rng } from '../lib/random';
import type { HintReader } from './hints';
import * as W from './sign';

/** A piece of sign text; highlighted pieces are place names (shown after answering / in study). */
export type Segment = [text: string, highlight: boolean];

/** A line on the result card or in the study hint bar. */
export interface Clue {
  /** what the sign says (a name, a word, a sound feature) */
  text: string;
  /** what it means, in Korean */
  ko: string;
  /** short form for the study hint bar */
  hint: string;
  /** set for hints that point to regions: the regions and how often the hint holds there */
  regions?: RegionId[];
  pct?: number;
  /** true when text is a list of pattern words (read word by word) */
  words?: boolean;
}

export interface Question {
  place: Place;
  /** small text above the name, and the big text */
  pre: Segment[];
  main: Segment[];
  /** what actually made it onto the sign */
  shown: { regency: boolean; province: string | null; district: string | null; village: string | null; near: string[] };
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

export function makeQuestion(world: World, reader: HintReader, row: LocationRow, rng: Rng): Question {
  const place = world.placeAt(row);
  const { region, regency, unit, province, provinceCode } = place;
  const city = regency.kind === 'kota';
  const kab = regency.name, kec = place.district.name;
  const localWord = !!unit.regions;
  const villages = reader.villagesOf(place);
  const kecAway = reader.pointsAway(kec, region);
  const kecPattern = !kecAway && !!reader.patternFor(kec, region);
  const near = place.district.near.map(c => world.districtName(c)).filter(n => !reader.pointsAway(n, region)).slice(0, 2);

  // which levels go on the sign
  let K = chance(rng, P_REGENCY);
  const D = chance(rng, K ? P_VILLAGE.withRegency : P_VILLAGE.without) || (localWord && chance(rng, P_VILLAGE.localWord));
  let C = !kecAway && chance(rng, K ? P_DISTRICT.withRegency : P_DISTRICT.without);
  let desa: string | null = null, desaPattern = false;
  if (D) {
    const p = villages.pattern.length && chance(rng, P_PATTERN_VILLAGE) ? pick(rng, villages.pattern) : null;
    if (p) [desa, desaPattern] = [p.name, true];
    else if (villages.plain.length) desa = pick(rng, villages.plain);
    else if (villages.pattern.length) [desa, desaPattern] = [pick(rng, villages.pattern).name, true];
  }
  // without the regency, a sign needs something else that points somewhere
  if (!K && !(desaPattern || (C && kecPattern) || (desa && localWord))) K = true;
  // a district name that points away only goes next to its regency name
  if (kecAway && K) C = chance(rng, P_DISTRICT.pointsAway);
  if (!K && !desa && !C) K = true;
  let provTxt: string | null = null;
  if (K && chance(rng, P_PROVINCE)) {
    provTxt = province.short && chance(rng, P_SHORT_PROVINCE) ? province.short
      : provinceCode === 34 || provinceCode === 31 ? province.name   // DI Yogyakarta, DKI Jakarta
      : `Provinsi ${province.name}`;
  }

  const [pre, main, provShown] = frame(rng, { place, unit, city, kab, kec, K, C, desa, provTxt, near, localWord });
  const txt = [...pre, ...main].map(s => s[0]).join(' ');
  const shown = {
    regency: K && txt.includes(kab),
    province: provShown && txt.includes(provShown.replace('Provinsi ', '')) ? provShown : null,
    district: C && txt.includes(kec) ? kec : null,
    village: desa && txt.includes(desa) ? desa : null,
    near: txt.includes('Dapil') ? near : [],
  };
  const q: Question = { place, pre, main, shown, clues: [] };
  q.clues = cluesOf(world, reader, q);
  return q;
}

interface FrameInput {
  place: Place; unit: Unit; city: boolean; kab: string; kec: string;
  K: boolean; C: boolean; desa: string | null; provTxt: string | null; near: string[]; localWord: boolean;
}

/** Picks a sign type that can show the chosen levels and lays the names out on it.
 * Returns the two lines and the province text as it appears on the sign. */
function frame(rng: Rng, f: FrameInput): [Segment[], Segment[], string | null] {
  const { place, unit, city, kab, kec, K, C, desa, near, localWord } = f;
  const { province } = place;
  let provTxt = f.provTxt;
  const KK = city ? 'Kota' : 'Kab.', KF = city ? 'Kota' : 'Kabupaten';
  const sKab = (long = false): Segment[] => [[`${long ? KF : KK} ${kab}`, true]];
  const sProv = (): Segment[] => provTxt ? [[provTxt, true]] : [];
  const sDesa = (bare = false): Segment[] => desa ? [...(bare ? [] : [[unit.village, localWord] as Segment]), [desa, true]] : [];
  const sKec = (): Segment[] => C ? [[unit.district, !!unit.district_ko], [kec, true]] : [];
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

  type Frame = [weight: number, usable: boolean, build: () => [Segment[], Segment[]]];
  const frames: Frame[] = [
    [4, !!(desa || C || K), () => [[[W.worshipPlace(rng, place.regency.religion), false]], address()]],
    [3, !!desa, () => {
      const bare = unit.head.endsWith(unit.village);   // "Wali Nagari" already says the village word
      return [[[`Kantor ${unit.head}`, localWord && (bare || !!unit.head_clue)]], address({ unit: bare })];
    }],
    [2, !!(desa || C), () => {
      const h = pick(rng, [`SD Negeri ${n()}`, `SD Inpres ${n()}`, `SMP Negeri ${n()}`, `MI ${pick(rng, W.MOSQUES)}`, 'Posyandu',
        ...(desa ? [`Balai ${unit.hall || unit.village}`] : [])]);
      const hall = h.startsWith('Balai');
      return [[[h, hall && localWord]], address({ unit: hall })];
    }],
    [3, C && !desa, () => {
      const rest = address({ desa: true, kec: true });
      return [[[pick(rng, W.DISTRICT_OFFICES), false]], [[kec + (rest.length ? ',' : ''), true], ...rest]];
    }],
    [3, K && !desa && !C, () => [[[pick(rng, city ? W.CITY_SIGNS : W.REGENCY_SIGNS), false]], kabProv()]],
    [2, K && !desa && !C, () => [[[`Dirgahayu ke-${10 + n() * 7}`, false]], kabProv()]],
    [3, K && !desa, () => [[[pick(rng, W.SHOPS), false]], [[`${street()},`, false], ...address({ desa: true })]]],
    [2, K && city && !desa && !C && !provTxt, () => [[[pick(rng, W.BUSINESSES), false], [kab, true]], [[street(), false]]]],
    // election banner: the electoral district lists neighbouring districts
    [7, K && C && near.length > 0 && !desa && !provTxt, () => [
      [['Calon Anggota DPRD', false], [`${KK} ${kab}`, true]],
      [[`Dapil ${n()}:`, false], ...[kec, ...near].flatMap((k, i, a): Segment[] => [[unit.district, false], [k + (i < a.length - 1 ? ',' : ''), true]])],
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
  const usable = frames.filter(f => f[1]);
  let r = rng() * usable.reduce((a, f) => a + f[0], 0), chosen = usable[0];
  for (const f of usable) { if ((r -= f[0]) < 0) { chosen = f; break } }
  const [pre, main] = chosen[2]();
  return [pre, main, provTxt];
}

/** What the sign tells you: sure facts (regency, province) first, then village words and
 * name patterns, most reliable first. Patterns list only the words this sign shows. A pattern is
 * listed whenever its words are on the sign, also when this answer lies outside its regions:
 * a 56% hint is wrong almost half the time, and seeing that is part of learning it. */
export function cluesOf(world: World, reader: HintReader, q: Question): Clue[] {
  const { place, shown: s } = q;
  const { province: prov, unit } = place;
  const city = place.regency.kind === 'kota', kab = place.regency.name;
  const facts: Clue[] = [], metas: Clue[] = [];

  if (s.regency) {
    const kabPatterns = reader.patternsIn(kab), kind = city ? '시' : '군';
    // words a pattern row explains are not glossed again on the regency line
    const read = reader.glossOf(kab).filter(([w]) => !kabPatterns.some(p => p.re.test(w.toUpperCase())));
    const gloss = read.length ? ` · ${read.map(([w, m]) => `${w}=${m}`).join(', ')}` : '';
    facts.push({ text: `${city ? 'Kota' : 'Kab.'} ${kab}`, ko: `${prov.ko}의 ${kind}${gloss}`, hint: `${kind} 이름${gloss}` });
  }
  if (s.province) {
    const short = s.province === prov.short;
    if (s.regency) { if (short) facts[0].ko += ` · ${s.province} = ${prov.name}` }   // a full name is already on the regency line
    else facts.push({ text: s.province, ko: short ? `${prov.name} 줄임말 → ${prov.ko}` : `${prov.ko} (도 이름)`, hint: short ? '도 이름 줄임말' : '도 이름' });
  }

  // village words fixed by regional law name the region outright
  const unitClue = (text: string, ko = ''): Clue => ({ text, ko, hint: '마을을 부르는 말 (지역마다 다름)', regions: unit.regions, pct: 100 });
  if (s.village && unit.regions) metas.push(unitClue(unit.label || unit.village, unit.ko));
  else if (s.district && unit.district_ko && unit.regions) metas.push(unitClue(unit.district, unit.district_ko));

  const names = [s.regency ? kab : null, s.district, s.village, ...s.near].filter((n): n is string => !!n).map(n => n.toUpperCase());
  for (const p of world.patterns) {
    if (!names.some(n => p.re.test(n))) continue;
    const ws = p.words.filter((_, i) => names.some(n => p.wordRes[i].test(n)));
    metas.push({
      text: ws.map(w => w.text).join(' · '), ko: `${ws.map(w => w.ko).join(' · ')} (${p.lang})`, hint: p.lang,
      regions: p.regions, pct: p.pct, words: true,
    });
  }
  metas.sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0));
  return [...facts, ...metas];
}
