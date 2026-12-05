"""data/lessons.json: the study curriculum. Chapters of lessons, a lesson a handful of words.

Every pattern word in hints.json is scored on its own, the way hints.py scores a pattern (names in
covered districts, weighted by game locations; the best group of up to three adjacent regions, or a
whole island / the Malay pair when no small group holds 85%). Words holding at least MIN_PCT with at
least MIN_NAMES names make the cut. Village words fixed by law (Gampong, Nagari ...) are words too.

Chapters are hand-made themes (CHAPTERS below), grouped by island for the big picture; the Malay
words shared by Sumatra and Kalimantan are one chapter of their own. Within a chapter the most useful
pattern comes first, its words together, cut into lessons of at most four words.

Each word carries the real names that have it (up to MAX_POINTS), each placed inside its own district
outline: the lesson shows them on the map and draws its questions from them. Names that would read
badly on a sign (abbreviations, slashes, single letters) are left out.

  python3 tools/lessons.py"""
import glob, json, math, os, random, re, sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(__file__))
from hints import UNITS, best_group, best_islands, PATTERNS  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'public', 'data')
MIN_PCT, MIN_NAMES, PER_LESSON, MAX_POINTS = 70, 5, 4, 160

# island key ('malay' for the shared Malay chapter), English name, pattern ids ('u_' + unit id for village words)
CHAPTERS = [
    ('sumatra', 'Aceh', ['aceh', 'u_gampong', 'pakpak']),
    ('sumatra', 'Batak · Nias', ['batak', 'batak2', 'batak_par', 'karo', 'simalungun', 'nias', 'u_nagori']),
    ('sumatra', 'Minang · Jambi', ['minang', 'minang_o', 'mudik', 'renah', 'u_nagari', 'iah', 'baringin']),
    ('sumatra', 'Sumatran Malay', ['talang', 'pagar', 'ulak', 'kemang', 'menang', 'riau_bagan', 'pekan', 'pematang', 'w_bandar', 'w_tinggi']),
    ('sumatra', 'Lampung · Bengkulu', ['way', 'lampung', 'u_pekon', 'u_tiuh', 'taba', 'udik']),
    ('malay', 'Common Malay', ['w_sungai', 'w_padang', 'w_air', 'w_muara', 'w_simpang', 'w_teluk', 'w_pulau', 'w_bukit', 'w_ilir', 'w_hilir', 'w_hulu', 'w_ulu', 'w_kuala', 'w_danau']),
    ('kalimantan', 'Dayak', ['ngaju', 'tumbang', 'long', 'riam', 'nanga', 'iban_en', 'kalbar_dayak']),
    ('kalimantan', 'Banjar · Kutai', ['banjar', 'handil', 'kutai', 'dayak_q']),
    ('java', 'Sunda', ['ci', 'sunda', 'sunda2', 'sunda_end', 'wangi', 'w_lebak']),
    ('java', 'Javanese Sounds', ['jawa_o', 'jawa_ng', 'jawa_cl', 'kali', 'reja']),
    ('java', 'Javanese Villages', ['jawa_arah', 'jawa_desa', 'jawa_kampung', 'u_kalurahan', 'madura', 'curah']),
    ('bali', 'Bali', ['bali', 'u_adat']),
    ('nusa', 'Lombok · Sumbawa', ['sasak', 'sumbawa']),
    ('nusa', 'Flores · Sumba', ['golo', 'manggarai', 'prenasal', 'wolo', 'lewo', 'wai', 'sumba', 'wee']),
    ('nusa', 'Timor', ['oe', 'fatu', 'dawan', 'aun']),
    ('sulawesi', 'Bugis · Makassar', ['dbl', 'bugis', 'nr', 'bugis_e', 'bugis_ri', 'bonto', 'tanete', 'glottal', 'dd']),
    ('sulawesi', 'Toraja · Southeast', ['toraja', 'u_lembang', 'salu', 'sultra', 'sultra_lalo', 'sultra_lamo', 'wonua']),
    ('sulawesi', 'Central · Gorontalo', ['sulteng_water', 'gor_sound', 'gor_du', 'gor_ilo', 'gor_mol', 'gor_words', 'gor_aa', 'lango']),
    ('sulawesi', 'Minahasa', ['tou', 'minahasa', 'sulut_ow']),
    ('maluku', 'North Maluku', ['ake']),
]

# abbreviations seen at the start of names (Mns Blang, Kmp Drien): such names are skipped
ABBR = {'MNS', 'KMP', 'KP', 'DS', 'DSN', 'SP', 'TG', 'KEL', 'DK', 'LR', 'JL'}


def readable(name):
    if re.search(r'[/\d.()]', name):
        return False
    toks = name.split()
    return bool(toks) and toks[0].upper() not in ABBR and all(len(t) > 1 or t.upper() in 'IV' for t in toks)


def outlines():
    """Each district's outline as a polygon (its largest ring), in map units."""
    out = {}
    for f in glob.glob(os.path.join(DATA, 'bnd', '*.json')):
        for code, d in json.load(open(f))['kec'].items():
            rings = [[tuple(map(float, p.split(','))) for p in re.findall(r'-?[\d.]+,-?[\d.]+', sub)] for sub in re.findall(r'M[^M]+', d)]
            rings = [r for r in rings if len(r) > 2]
            if rings:
                out[code] = max(rings, key=len)
    return out


def inside(p, ring):
    x, y, c = p[0], p[1], False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def spot(ring, rnd, centre):
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    if not centre:
        for _ in range(40):
            q = (x0 + rnd.random() * (x1 - x0), y0 + rnd.random() * (y1 - y0))
            if inside(q, ring):
                return q
    return ((x0 + x1) / 2, (y0 + y1) / 2)


def build():
    places = json.load(open(os.path.join(DATA, 'places.json')))
    hints = json.load(open(os.path.join(DATA, 'hints.json')))
    geo = json.load(open(os.path.join(DATA, 'geo.json')))
    island_of = {r: v['island'] for r, v in places['regions'].items()}
    rnd = random.Random(3)

    # scoring rows, as in hints.py
    count = Counter(row[4] for row in places['locations']['rows'])
    rows = []
    for code, n in count.items():
        d = places['districts'][code]
        names = d['villages'] + [d['name']]
        rows += [(nm.upper(), places['regencies'][str(d['regency'])]['region'], n / len(names)) for nm in names]

    langs = {pid: lang for pid, lang, _ in PATTERNS}
    words = defaultdict(list)   # pattern id -> scored words
    for p in hints['patterns']:
        for w in p['words']:
            rx = re.compile(w['rx'])
            weights, n = Counter(), 0
            for name, region, wt in rows:
                if rx.search(name):
                    weights[region] += wt
                    n += 1
            if not n:
                continue
            share, group = best_group(weights)
            islands = None
            if share < .85:
                wide = best_islands(weights)
                if wide and wide[0] > share:
                    share, islands = wide
                    group = tuple(r for r in places['regions'] if island_of[r] in islands)
            total = sum(weights.values())
            dist = {g: round(v / total * 100) for g, v in weights.most_common() if v / total >= .005}
            words[p['id']].append(dict(text=w['text'], ko=w['ko'], lang=langs.get(p['id'], p['lang']), pct=round(share * 100),
                                       regions=list(group), islands=list(islands) if islands else None, dist=dist, names=n, rx=[w['rx']]))
    for uid, u in hints['units'].items():
        if u.get('regions'):
            rs = u['regions']
            words['u_' + uid].append(dict(text=u['village'], ko=u.get('ko', '마을 명칭'), lang='마을 명칭', pct=100, regions=rs, islands=None,
                                          dist={r: round(100 / len(rs)) for r in rs}, names=40, rx=[], unit=True))

    # every village and district name, for the points on the map
    kec = outlines()
    named = []   # (code, name, unit label, is district, region, regency name)
    for code, d in places['districts'].items():
        r = places['regencies'].get(str(d['regency']))
        if not r or code not in kec:
            continue
        named.append((code, d['name'], 'Kec.', True, r['region'], r['name']))
        named += [(code, v, hints['units'][r['unit']]['village'], False, r['region'], r['name']) for v in d['villages']]
    named = [n for n in named if readable(n[1])]

    def points(w):
        if w.get('unit'):
            pool = [n for n in named if not n[3] and n[2] == w['text']]
        else:
            rs = [re.compile(x) for x in w['rx']]
            pool = [n for n in named if any(x.search(n[1].upper()) for x in rs)]
        pool = rnd.sample(pool, min(MAX_POINTS, len(pool)))
        return [[round(q[0], 1), round(q[1], 1), nm, reg, kab, label] for code, nm, label, isk, reg, kab in pool
                for q in [spot(kec[code], rnd, isk)]]

    region_box = {}
    for r, d in geo['regions'].items():
        xy = [tuple(map(float, p.split(','))) for p in re.findall(r'-?[\d.]+,-?[\d.]+', d)]
        region_box[r] = [min(x for x, _ in xy), min(y for _, y in xy), max(x for x, _ in xy), max(y for _, y in xy)]

    chapters, used = [], set()
    for isl, name, pids in CHAPTERS:
        ws = []
        for pid in pids:
            for w in sorted(words.get(pid, []), key=lambda x: -x['names']):
                if w['pct'] >= MIN_PCT and w['names'] >= MIN_NAMES and w['text'] not in {x['text'] for x in ws}:
                    ws.append(dict(w, pid=pid))
            used.add(pid)
        use = lambda x: x['names'] * x['pct'] / 100 / math.sqrt(len(x['regions']))
        puse = defaultdict(float)
        for x in ws:
            puse[x['pid']] += use(x)
        ws.sort(key=lambda x: (-puse[x['pid']], x['pid'], -use(x)))
        k = max(1, math.ceil(len(ws) / PER_LESSON))
        sizes = [len(ws) // k + (1 if j < len(ws) % k else 0) for j in range(k)]
        lessons, at = [], 0
        for sz in sizes:
            lessons.append(ws[at:at + sz])
            at += sz
        for w in ws:
            w.pop('pid')
            w['pts'] = points(w)
        # the chapter's box: the regions its own words point to; island-wide words only when it has no others
        # (then where 10%+ of their names are)
        own = [w for w in ws if not w['islands']] or ws
        cover = {r for w in own for r in (w['regions'] if not w['islands'] else [r for r, v in w['dist'].items() if v >= 10])}
        bs = [region_box[r] for r in cover if r in region_box]
        box = [min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)]
        chapters.append(dict(island=isl, name=name, box=[round(v, 1) for v in box], lessons=lessons))

    out = dict(chapters=chapters, regionIsland=island_of, regionBox={r: [round(v, 1) for v in b] for r, b in region_box.items()})
    json.dump(out, open(os.path.join(DATA, 'lessons.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    left = sorted({pid for pid, ws in words.items() if any(w['pct'] >= MIN_PCT and w['names'] >= MIN_NAMES for w in ws)} - used)
    print(f'lessons: {len(chapters)} chapters, {sum(len(c["lessons"]) for c in chapters)} lessons,',
          f'{sum(len(l) for c in chapters for l in c["lessons"])} words; patterns in no chapter: {", ".join(left) or "none"}')
    return out


if __name__ == '__main__':
    build()
