"""Score a candidate pattern the way tools/hints.py does.

  python3 tools/score_pattern.py 'REGEX' [more regexes...]     (regex runs on UPPERCASE names)
  python3 tools/score_pattern.py --names REGION [N]             (sample N names of a region not matched by any existing pattern)

Prints: share of the best group (<=3 adjacent regions; >=85% is strong), the group, how many names match,
how many districts and regencies those names come from (spread), the top regions, existing patterns it
overlaps with, and sample matches OUTSIDE the group (the false positives a player would be misled by)."""
import json, re, sys
from collections import Counter, defaultdict
sys.path.insert(0, __import__('os').path.dirname(__file__))
from hints import best_group, PATTERNS
places = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'public', 'data', 'places.json')))
count = Counter(row[4] for row in places['locations']['rows'])
rows = []
for code, n in count.items():
    d = places['districts'][code]
    reg = places['regencies'][str(d['regency'])]
    names = d['villages'] + [d['name']]
    rows += [(name.upper(), reg['region'], n / len(names), code, d['regency']) for name in names]
existing = [(pid, re.compile('|'.join(f'(?:{w[2]})' for w in ws))) for pid, _, ws in PATTERNS]

def score(rx):
    r = re.compile(rx); wts = Counter(); hits = []
    for row in rows:
        if r.search(row[0]): wts[row[1]] += row[2]; hits.append(row)
    if not hits: print(rx, '-> no match'); return
    share, group = best_group(wts); tot = sum(wts.values())
    inside = [h for h in hits if h[1] in group]
    over = Counter(pid for h in hits for pid, e in existing if e.search(h[0]))
    print(f'{rx}\n  share {share*100:.0f}% group {"+".join(group)}  names {len(hits)}  districts {len({h[3] for h in inside})}  regencies {len({h[4] for h in inside})}')
    print('  top', ', '.join(f'{g} {v/tot*100:.0f}%' for g, v in wts.most_common(6)))
    if over: print('  overlaps existing', dict(over.most_common(5)))
    print('  inside e.g.', ', '.join(sorted({h[0] for h in inside})[:12]))
    out = [h for h in hits if h[1] not in group]
    if out: print('  OUTSIDE e.g.', ', '.join(f'{h[0]} ({h[1]})' for h in out[:12]))

if sys.argv[1] == '--names':
    reg = sys.argv[2]; n = int(sys.argv[3]) if len(sys.argv) > 3 else 80
    ns = sorted({r[0] for r in rows if r[1] == reg and not any(e.search(r[0]) for _, e in existing)})
    print(len(ns), 'uncovered names in', reg); print(', '.join(ns[:n]))
else:
    for rx in sys.argv[1:]: score(rx)
