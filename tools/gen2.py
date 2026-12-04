"""Location-based questions: WorldGuessr Indonesia Street View points -> district
(via cahyadsn kecamatan polygons) -> sign candidates from that district's real
village / district / regency names, tagged with placename-pattern rules."""
import csv, glob, json, random, re, sys
from collections import defaultdict
from shapely.geometry import Polygon, Point, MultiPolygon
from shapely.strtree import STRtree

WG, WB, CSV, OUT = sys.argv[1:5]
random.seed(11)

# --- reuse rule definitions and helpers from items.py ---
src = open('/home/claude/build/items.py').read()
head = src[:src.index('def load(fn):')]
sys.argv = ['x', CSV, '/dev/null']
ns = {}
exec(head, ns)
RULES, region_of, title = ns['RULES'], ns['region_of'], ns['title']


def rule_of(name, level, reg):
    rg = region_of(reg)
    if not rg:
        return None
    n = re.sub(r'^(KELURAHAN|DESA|KEL\.) ', '', name.upper().strip())
    for i, R in enumerate(RULES):
        if level in R['levels'] and rg in R['regions'] and R['test'](n, reg):
            return i
    return None


def norm(s):
    return re.sub(r'[^A-Z0-9]', '', s.upper().replace("\\'", "'").replace("''", "'"))


# --- BPS names ---
regs = {int(r[0]): r[2] for r in csv.reader(open(f'{CSV}/regencies.csv'))}
dists = {}
dist_by = defaultdict(list)
for r in csv.reader(open(f'{CSV}/districts.csv')):
    code, reg, name = int(r[0]), int(r[1]), r[2]
    dists[code] = (reg, name)
    dist_by[(reg, norm(name))].append(code)
    dist_by[(reg // 100, norm(name))].append(code)
vills = defaultdict(list)
for r in csv.reader(open(f'{CSV}/villages.csv')):
    vills[int(r[1])].append(r[2])

# --- kecamatan polygons ---
ROW = re.compile(r"^\s*\('([\d.]+)','((?:[^'\\]|\\.|'')*)',(-?[\d.]+),(-?[\d.]+),'(\[.*\])'\)")


def rings(o):
    if isinstance(o, list) and o and isinstance(o[0], (int, float)):
        return None
    if isinstance(o, list) and o and isinstance(o[0], list) and o[0] and isinstance(o[0][0], (int, float)):
        return [o]
    out = []
    for x in o:
        r = rings(x)
        if r:
            out += r
    return out


polys, meta = [], []
for f in sorted(glob.glob(f'{WB}/db/kec/*.sql')):
    for line in open(f, encoding='utf-8'):
        m = ROW.match(line)
        if not m:
            continue
        code, name = m.group(1), m.group(2)
        try:
            path = json.loads(m.group(5))
        except Exception:
            continue
        ps = []
        for ring in rings(path) or []:
            if len(ring) >= 4:
                p = Polygon([(b, a) for a, b in ring]).buffer(0)
                if not p.is_empty:
                    ps.append(p)
        if not ps:
            continue
        polys.append(MultiPolygon([q for p in ps for q in (p.geoms if hasattr(p, 'geoms') else [p])]))
        meta.append((code, name.replace("\\'", "'")))
tree = STRtree(polys)
print('kec polygons', len(polys))

# --- locations ---
locs, seen = [], set()
for fn in ['world-main.json', 'world-pinpointable.json', 'world-arbitrary.json']:
    for x in json.load(open(f'{WG}/data/{fn}')):
        if x.get('country') != 'ID' or x['panoId'] in seen:
            continue
        seen.add(x['panoId'])
        locs.append(x)
print('ID locations', len(locs))

out, miss, nobps = [], 0, 0
for x in locs:
    pt = Point(x['lng'], x['lat'])
    idx = [i for i in tree.query(pt) if polys[i].contains(pt)]
    if not idx:
        idx = [i for i in tree.query(pt.buffer(0.01)) if polys[i].distance(pt) < 0.01]
    if not idx:
        miss += 1
        continue
    kcode, kname = meta[idx[0]]
    reg = int(kcode[:2]) * 100 + int(kcode[3:5])
    # polygon codes are Kemendagri codes; they differ from BPS codes in some provinces (e.g. NTT),
    # so the region must come from the matched BPS regency, not from the polygon code.
    dc = dist_by.get((reg, norm(kname))) or dist_by.get((reg // 100, norm(kname)))
    if not dc:
        nobps += 1
        continue
    dcode = dc[0]
    breg, dname = dists[dcode]
    region = region_of(breg)
    if not region:
        miss += 1
        continue
    cands = []
    for v in vills[dcode]:
        ri = rule_of(v, 'v', breg)
        if ri is not None:
            cands.append([title(re.sub(r'^(KELURAHAN|DESA) ', '', v)), ri, 'v'])
    random.shuffle(cands)
    cands = cands[:3]
    ri = rule_of(dname, 'd', breg)
    if ri is not None:
        cands.append([title(dname), ri, 'd'])
    rn = regs[breg]
    kind = 'k' if rn.startswith('KABUPATEN') else 'c'
    out.append([round(x['lat'], 5), round(x['lng'], 5), x['panoId'], int(x.get('heading', 0)), region, breg,
                title(re.sub(r'^(KABUPATEN|KOTA) ', '', rn if not re.search(r'\b\w \w \w\b', rn) else re.sub(r'(?<=\b\w) (?=\w\b)', '', rn))), kind, title(dname), cands, kcode])
print('kept', len(out), 'no polygon/region', miss, 'no BPS district', nobps,
      'with pattern', sum(1 for o in out if o[9]))
rules_out = json.load(open('/home/claude/build/items.json'))['rules']
assert [r['id'] for r in rules_out] == [R['id'] for R in RULES]
json.dump(dict(rules=rules_out, locs=out), open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
