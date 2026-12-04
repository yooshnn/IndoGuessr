"""data/places.json: where every round is, and the real names around it.

Sources (see README):
  worldguessr/data/world-*.json        Street View points (lat, lng, pano, heading)
  wilayah_boundaries/db/kec/*.sql      district polygons and centroids (Kemendagri codes)
  bps/{regencies,districts,villages}.csv   official names (BPS codes)

Each Street View point is placed in the district polygon that contains it. Polygon codes are
Kemendagri codes; names and regency membership come from BPS, matched by district name inside
the regency, because the two code systems differ in some provinces (NTT).

Output is normalized: a location only names its district; the district names its regency;
the regency names its region. Nothing about hints is stored here."""
import csv, glob, json, math, re
from collections import defaultdict
from shapely.geometry import Point, Polygon, MultiPolygon
from shapely.strtree import STRtree

from reference import ISLANDS, REGIONS, PROVINCES, RELIGION, region_of, unit_of

NEAR_KM = 30          # neighbouring districts listed on election banners
NEAR_MAX = 4
SQL_ROW = re.compile(r"^\s*\('([\d.]+)','((?:[^'\\]|\\.|'')*)',(-?[\d.]+),(-?[\d.]+),'(\[.*\])'\)")


def title(s):
    """BPS names are upper case; roman numerals stay upper case. Spaced-out letters
    (BPS writes 'KOTA B A T A M') are joined first."""
    s = re.sub(r'\s+', ' ', s.strip())
    if re.search(r'\b\w \w \w\b', s):
        s = re.sub(r'(?<=\b\w) (?=\w\b)', '', s)
    return ' '.join(w if re.fullmatch(r'[IVX]+', w) else w[:1].upper() + w[1:].lower() for w in s.split(' '))


def norm(s):
    return re.sub(r'[^A-Z0-9]', '', s.upper().replace("\\'", "'").replace("''", "'"))


def km(a, b):
    r = math.pi / 180
    h = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def rings(o):
    if isinstance(o, list) and o and isinstance(o[0], list) and o[0] and isinstance(o[0][0], (int, float)):
        return [o]
    out = []
    for x in o if isinstance(o, list) else []:
        out += rings(x) or []
    return out


def load_bps(d):
    regencies = {int(r[0]): r[2] for r in csv.reader(open(f'{d}/regencies.csv'))}
    districts, by_name = {}, defaultdict(list)
    for r in csv.reader(open(f'{d}/districts.csv')):
        code, reg, name = int(r[0]), int(r[1]), r[2]
        districts[code] = (reg, name)
        by_name[(reg, norm(name))].append(code)
        by_name[(reg // 100, norm(name))].append(code)
    villages = defaultdict(list)
    for r in csv.reader(open(f'{d}/villages.csv')):
        villages[int(r[1])].append(title(re.sub(r'^(KELURAHAN|DESA) ', '', r[2])))
    return regencies, districts, by_name, villages


def load_polygons(d):
    polys, meta, centre = [], [], {}
    for f in sorted(glob.glob(f'{d}/db/kec/*.sql')):
        for line in open(f, encoding='utf-8'):
            m = SQL_ROW.match(line)
            if not m:
                continue
            code = m.group(1)
            centre[code] = (float(m.group(3)), float(m.group(4)))
            try:
                path = json.loads(m.group(5))
            except ValueError:
                continue
            parts = []
            for ring in rings(path):
                if len(ring) >= 4:
                    p = Polygon([(lng, lat) for lat, lng in ring]).buffer(0)
                    parts += list(p.geoms) if hasattr(p, 'geoms') else [p] if not p.is_empty else []
            if parts:
                polys.append(MultiPolygon(parts))
                meta.append((code, m.group(2).replace("\\'", "'")))
    return polys, meta, centre


def load_points(d):
    seen, out = set(), []
    for fn in ['world-main.json', 'world-pinpointable.json', 'world-arbitrary.json']:
        for x in json.load(open(f'{d}/data/{fn}')):
            if x.get('country') == 'ID' and x['panoId'] not in seen:
                seen.add(x['panoId'])
                out.append(x)
    return out


def build(src, out_path):
    regency_names, bps_districts, by_name, villages = load_bps(f'{src}/bps')
    polys, meta, centre = load_polygons(f'{src}/wilayah_boundaries')
    tree = STRtree(polys)
    points = load_points(f'{src}/worldguessr')

    locations, districts, regencies = [], {}, {}
    skipped = defaultdict(int)
    for x in points:
        pt = Point(x['lng'], x['lat'])
        hit = [i for i in tree.query(pt) if polys[i].contains(pt)] or \
              [i for i in tree.query(pt.buffer(0.01)) if polys[i].distance(pt) < 0.01]   # on the coastline
        if not hit:
            skipped['outside any district'] += 1
            continue
        code, poly_name = meta[hit[0]]
        guess = int(code[:2]) * 100 + int(code[3:5])
        match = by_name.get((guess, norm(poly_name))) or by_name.get((guess // 100, norm(poly_name)))
        if not match:
            skipped['district not in BPS list'] += 1
            continue
        reg, bps_name = bps_districts[match[0]]
        region = region_of(reg)
        if not region:
            skipped['regency outside the game regions'] += 1
            continue
        if reg not in regencies:
            raw = regency_names[reg]
            is_city = not raw.startswith('KABUPATEN')
            regencies[reg] = dict(name=title(re.sub(r'^(KABUPATEN|KOTA) ', '', raw)), kind='kota' if is_city else 'kab',
                                  region=region, religion=RELIGION.get(reg, 'I'), unit=unit_of(reg, is_city))
        if code not in districts:
            districts[code] = dict(name=title(bps_name), regency=reg, villages=sorted(set(villages[match[0]])))
        locations.append([round(x['lat'], 5), round(x['lng'], 5), x['panoId'], int(x.get('heading', 0)), code])

    # neighbours: other covered districts of the same regency, nearest first
    for code, d in districts.items():
        if code not in centre:
            d['near'] = []
            continue
        others = sorted((km(centre[code], centre[c]), c) for c, o in districts.items()
                        if c != code and o['regency'] == d['regency'] and c in centre)
        d['near'] = [c for dist, c in others if 4 <= dist <= NEAR_KM][:NEAR_MAX]

    used_regions = {r['region'] for r in regencies.values()}
    out = dict(
        islands=ISLANDS,
        regions={k: dict(name=v[0], ko=v[1], island=v[2]) for k, v in REGIONS.items() if k in used_regions},
        provinces={str(k): dict(name=v[0], short=v[1], ko=v[2], bank=v[3]) for k, v in PROVINCES.items()
                   if any(r // 100 == k for r in regencies)},
        regencies={str(k): regencies[k] for k in sorted(regencies)},
        districts={k: districts[k] for k in sorted(districts)},
        locations=dict(fields=['lat', 'lng', 'pano', 'heading', 'district'], rows=locations),
    )
    json.dump(out, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'places: {len(locations)} locations, {len(districts)} districts, {len(regencies)} regencies;',
          ', '.join(f'{v} {k}' for k, v in skipped.items()))
    return out
