"""Build simplified SVG paths for island groups and in-island regions."""
import json, sys
from shapely.geometry import shape, MultiPolygon, Polygon
from shapely.ops import unary_union

SRC = sys.argv[1]
OUT = sys.argv[2]

SLUG = {
    'special-region-of-aceh': 11, 'north-sumatera': 12, 'west-sumatera': 13, 'riau': 14,
    'jambi': 15, 'south-sumatera': 16, 'bengkulu': 17, 'lampung': 18,
    'bangka-belitung-islands': 19, 'riau-islands': 21,
    'jakarta-special-capital-region': 31, 'west-java': 32, 'central-java': 33,
    'special-region-of-yogyakarta': 34, 'east-java': 35, 'banten': 36,
    'bali': 51, 'west-nusa-tenggara': 52, 'east-nusa-tenggara': 53,
    'west-kalimantan': 61, 'central-kalimantan': 62, 'south-kalimantan': 63, 'east-kalimantan': 64,
    'north-sulawesi': 71, 'central-sulawesi': 72, 'south-sulawesi': 73,
    'southeast-sulawesi': 74, 'gorontalo': 75, 'west-sulawesi': 76,
    'north-maluku': 82,
}

# island groups -> province codes
ISLANDS = {
    'sumatra': [11, 12, 13, 14, 15, 16, 17, 18, 19, 21],
    'java': [31, 32, 33, 34, 35, 36],
    'bali': [51],
    'nusa': [52, 53],
    'kalimantan': [61, 62, 63, 64],
    'sulawesi': [71, 72, 73, 74, 75, 76],
    'maluku': [82],
}
# in-island regions -> province codes (small ones merged)
REGIONS = {
    'aceh': [11], 'sumut': [12], 'sumbar': [13], 'riau': [14, 21], 'jambi': [15],
    'sumsel': [16], 'babel': [19], 'bengkulu': [17], 'lampung': [18],
    'banten': [36], 'jabar': [32, 31], 'jateng': [33], 'diy': [34], 'jatim': [35],
    'kalbar': [61], 'kalteng': [62], 'kalsel': [63], 'kaltim': [64],
    'sulut': [71], 'gorontalo': [75], 'sulteng': [72], 'sulbar': [76], 'sulsel': [73], 'sultra': [74],
    'malut': [82],
}

LON0, LAT0, K = 94.5, 6.5, 40.0


def proj(lon, lat):
    return ((lon - LON0) * K, (LAT0 - lat) * K)


def polys(g):
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]


def nusa_island(p):
    c = p.centroid
    lon, lat = c.x, c.y
    if 115.0 < lon < 116.75:
        return 'lombok'
    if 116.75 <= lon < 119.3 and lat > -9.2:
        return 'sumbawa'
    if 118.9 < lon < 120.95 and lat < -9.2 and lat > -10.5:
        return 'sumba'
    if 119.3 <= lon < 123.35 and lat > -9.0:
        return 'flores'
    if lon >= 123.4 and lat < -8.9 and lat > -10.4:
        return 'timor'
    return None


def to_path(g, tol=0.012, min_area=0.0008):
    g = g.simplify(tol, preserve_topology=True)
    out = []
    for p in polys(g):
        if p.area < min_area:
            continue
        for ring in [p.exterior]:
            pts = [proj(x, y) for x, y in ring.coords]
            s = 'M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts[:-1]) + 'Z'
            out.append(s)
    return ''.join(out)


def main():
    d = json.load(open(SRC))
    by_code = {}
    context = []
    for f in d['features']:
        g = shape(f['geometry']).buffer(0)
        code = SLUG.get(f['properties']['slug'])
        if code is None:
            context.append(g)
        else:
            by_code[code] = g

    res = {'islands': {}, 'regions': {}, 'context': '', 'bbox': {}}
    for k, codes in ISLANDS.items():
        u = unary_union([by_code[c] for c in codes]).buffer(0.01).buffer(-0.01)
        res['islands'][k] = to_path(u)
        b = u.bounds
        res['bbox'][k] = [*proj(b[0], b[3]), *proj(b[2], b[1])]
    for k, codes in REGIONS.items():
        u = unary_union([by_code[c] for c in codes]).buffer(0.005).buffer(-0.005)
        res['regions'][k] = to_path(u, tol=0.008, min_area=0.0004)
    # Nusa Tenggara islands
    parts = {}
    rest = []
    for c in (52, 53):
        for p in polys(by_code[c]):
            n = nusa_island(p)
            (parts.setdefault(n, []) if n else rest).append(p)
    for n, ps in parts.items():
        res['regions'][n] = to_path(unary_union(ps), tol=0.006, min_area=0.0002)
    res['nusa_rest'] = to_path(unary_union(rest), tol=0.006, min_area=0.0002)
    res['context'] = to_path(unary_union(context), tol=0.02, min_area=0.003)
    # bbox for Sulawesi-ish uses full extents; total map size
    allb = unary_union(list(by_code.values()) + context).bounds
    res['size'] = [*proj(allb[0], allb[3]), *proj(allb[2], allb[1])]
    json.dump(res, open(OUT, 'w'), separators=(',', ':'))
    print({k: len(v) for k, v in res['regions'].items()})
    print('islands', {k: len(v) for k, v in res['islands'].items()}, 'size', res['size'])


main()
