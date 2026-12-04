"""Per-province boundary files for the result screen: simplified regency (kab) and
district (kec) outlines, only for areas that appear in locs.json. Projected to the
game's map units (x=(lon-94.5)*40, y=(6.5-lat)*40)."""
import glob, json, os, re, sys
from collections import defaultdict
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union

WB, LOCS, OUT = sys.argv[1:4]
ROW = re.compile(r"^\s*\('([\d.]+)','((?:[^'\\]|\\.|'')*)',(-?[\d.]+),(-?[\d.]+),'(\[.*\])'\)")
locs = json.load(open(LOCS))['locs']
need_kec = {l[10] for l in locs}
need_kab = {k[:5] for k in need_kec}


def rings(o):
    if isinstance(o, list) and o and isinstance(o[0], list) and o[0] and isinstance(o[0][0], (int, float)):
        return [o]
    out = []
    for x in o if isinstance(o, list) else []:
        r = rings(x)
        if r:
            out += r
    return out


def geom(path):
    ps = []
    for ring in rings(path):
        if len(ring) >= 4:
            p = Polygon([(b, a) for a, b in ring]).buffer(0)
            if not p.is_empty:
                ps.append(p)
    return unary_union(ps) if ps else None


def to_d(g, tol, min_area):
    g = g.simplify(tol, preserve_topology=True)
    parts = list(g.geoms) if hasattr(g, 'geoms') else [g]
    out = []
    for p in parts:
        if p.is_empty or p.area < min_area or not hasattr(p, 'exterior'):
            continue
        pts = [((x - 94.5) * 40, (6.5 - y) * 40) for x, y in p.exterior.coords]
        out.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in pts[:-1]) + 'Z')
    return ''.join(out)


files = defaultdict(lambda: {'kab': {}, 'kec': {}})
for kind, need, tol, mn in (('kab', need_kab, .004, .00002), ('kec', need_kec, .0015, .000005)):
    for f in glob.glob(f'{WB}/db/{kind}/*.sql'):
        for line in open(f, encoding='utf-8'):
            m = ROW.match(line)
            if not m or m.group(1) not in need:
                continue
            g = geom(json.loads(m.group(5)))
            if g is None:
                continue
            d = to_d(g, tol, mn)
            if d:
                files[m.group(1)[:2]][kind][m.group(1)] = d
os.makedirs(OUT, exist_ok=True)
tot = 0
for prov, data in files.items():
    fn = f'{OUT}/{prov}.json'
    json.dump(data, open(fn, 'w'), separators=(',', ':'))
    tot += os.path.getsize(fn)
print('provinces', len(files), 'kab', sum(len(v['kab']) for v in files.values()), '/', len(need_kab),
      'kec', sum(len(v['kec']) for v in files.values()), '/', len(need_kec), 'total KB', tot // 1024,
      'largest KB', max(os.path.getsize(f'{OUT}/{p}.json') for p in files) // 1024)
