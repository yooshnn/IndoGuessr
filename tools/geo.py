"""Map shapes, in the game's map units: x = (lon - 94.5) * 40, y = (6.5 - lat) * 40.

data/geo.json        islands (title art, area picker), regions (answer highlight, hint zoom),
                     other land for context, and island bounding boxes.
data/bnd/{prov}.json regency and district outlines for the result screen, only for areas that
                     have game locations; one file per province so a round loads only one.

Sources: provinces.geojson (province shapes), wilayah_boundaries (regency and district shapes)."""
import glob, json, os, re
from collections import defaultdict
from shapely.geometry import shape, Polygon, MultiPolygon
from shapely.ops import unary_union

from reference import ISLANDS, REGIONS, GEO_SLUG

LON0, LAT0, K = 94.5, 6.5, 40.0
SQL_ROW = re.compile(r"^\s*\('([\d.]+)','((?:[^'\\]|\\.|'')*)',(-?[\d.]+),(-?[\d.]+),'(\[.*\])'\)")


def proj(lon, lat):
    return (lon - LON0) * K, (LAT0 - lat) * K


def parts(g):
    if isinstance(g, Polygon):
        return [g]
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]


def path(g, tol, min_area):
    out = []
    for p in parts(g.simplify(tol, preserve_topology=True)):
        if p.is_empty or p.area < min_area:
            continue
        pts = [proj(x, y) for x, y in p.exterior.coords]
        out.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts[:-1]) + 'Z')
    return ''.join(out)


def nusa_island(p):
    """Nusa Tenggara provinces span several islands; the regions follow the islands."""
    lon, lat = p.centroid.x, p.centroid.y
    if 115.0 < lon < 116.75:
        return 'lombok'
    if 116.75 <= lon < 119.3 and lat > -9.2:
        return 'sumbawa'
    if 118.9 < lon < 120.95 and -10.5 < lat < -9.2:
        return 'sumba'
    if 119.3 <= lon < 123.35 and lat > -9.0:
        return 'flores'
    if lon >= 123.4 and -10.4 < lat < -8.9:
        return 'timor'
    return None


def build_map(src, out_path):
    by_code, context = {}, []
    for f in json.load(open(f'{src}/provinces.geojson'))['features']:
        g = shape(f['geometry']).buffer(0)
        code = GEO_SLUG.get(f['properties']['slug'])
        (context.append(g) if code is None else by_code.__setitem__(code, g))

    # the source map predates North Kalimantan (65); its land is inside East Kalimantan (64)
    island_provs = defaultdict(set)
    for _, _, island, provs, regs in REGIONS.values():
        island_provs[island] |= set(provs) | {r // 100 for r in regs}
    res = dict(islands={}, bbox={}, regions={})
    for island in ISLANDS:
        u = unary_union([by_code[c] for c in sorted(island_provs[island]) if c in by_code]).buffer(0.01).buffer(-0.01)
        res['islands'][island] = path(u, .012, .0008)
        b = u.bounds
        res['bbox'][island] = [round(v, 1) for v in (*proj(b[0], b[3]), *proj(b[2], b[1]))]

    nusa, rest = defaultdict(list), []
    for c in (52, 53):
        for p in parts(by_code[c]):
            n = nusa_island(p)
            (nusa[n] if n else rest).append(p)
    for rid, (_, _, _, provs, _) in REGIONS.items():
        if provs:
            u = unary_union([by_code[c] for c in provs if c in by_code]).buffer(0.005).buffer(-0.005)
            res['regions'][rid] = path(u, .008, .0004)
        else:
            res['regions'][rid] = path(unary_union(nusa[rid]), .006, .0002)
    res['other_land'] = path(unary_union(rest), .006, .0002)        # small Nusa Tenggara islands outside the regions
    res['context'] = path(unary_union(context), .02, .003)          # neighbouring countries, Maluku, Papua
    json.dump(res, open(out_path, 'w'), separators=(',', ':'))
    print(f'geo: {len(res["regions"])} regions, {len(res["islands"])} islands, {os.path.getsize(out_path) // 1024} KB')


def geom(raw):
    def rings(o):
        if isinstance(o, list) and o and isinstance(o[0], list) and o[0] and isinstance(o[0][0], (int, float)):
            return [o]
        return [r for x in (o if isinstance(o, list) else []) for r in rings(x)]
    ps = [Polygon([(lng, lat) for lat, lng in ring]).buffer(0) for ring in rings(json.loads(raw)) if len(ring) >= 4]
    ps = [p for p in ps if not p.is_empty]
    return unary_union(ps) if ps else None


def build_outlines(src, places, out_dir):
    need = {'kec': set(places['districts']), 'kab': {c[:5] for c in places['districts']}}
    files = defaultdict(lambda: {'kab': {}, 'kec': {}})
    for level, tol, min_area in (('kab', .004, .00002), ('kec', .0015, .000005)):
        for f in glob.glob(f'{src}/wilayah_boundaries/db/{level}/*.sql'):
            for line in open(f, encoding='utf-8'):
                m = SQL_ROW.match(line)
                if not m or m.group(1) not in need[level]:
                    continue
                g = geom(m.group(5))
                d = path(g, tol, min_area) if g is not None else ''
                if d:
                    files[m.group(1)[:2]][level][m.group(1)] = d
    os.makedirs(out_dir, exist_ok=True)
    for old in glob.glob(f'{out_dir}/*.json'):
        os.remove(old)
    for prov, data in files.items():
        json.dump(data, open(f'{out_dir}/{prov}.json', 'w'), separators=(',', ':'))
    print(f'outlines: {len(files)} provinces, {sum(len(v["kab"]) for v in files.values())}/{len(need["kab"])} regencies,',
          f'{sum(len(v["kec"]) for v in files.values())}/{len(need["kec"])} districts')
