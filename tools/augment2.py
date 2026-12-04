"""Re-tag each location with the survey-based word patterns (patterns.json, EXPL/TIP tiers):
which village/district names carry a pattern valid for that region, and which names would
point somewhere else (those are kept off the sign unless the regency is shown)."""
import json, re, random, sys
random.seed(9)
D = json.load(open(sys.argv[1])); db = json.load(open('signs_db.json'))
pats = [p for p in json.load(open('patterns.json')) if p['tier'] != 'DROP']
RX = [re.compile(p['rx']) for p in pats]
def match(name):
    n = name.upper(); return [i for i, r in enumerate(RX) if r.search(n)]
def classify(name, region):
    m = match(name)
    ok = [i for i in m if region in pats[i]['regions']]
    bad = [i for i in m if region not in pats[i]['regions']]
    return ok, bad
kab_pat = {}
for loc in D['locs']:
    region, reg, kab, kec, kcode = loc[4], loc[5], loc[6], loc[8], loc[10]
    e = db['kec'].get(kcode)
    villages = e['villages'] if e else [c[0] for c in loc[9]]
    cands, plain = [], []
    for v in villages:
        ok, bad = classify(v, region)
        if bad: continue
        if ok: cands.append([v, ok[0], 'v'])
        elif len(v) <= 18: plain.append(v)
    random.shuffle(cands); random.shuffle(plain)
    cands = cands[:3]
    ok, bad = classify(kec, region)
    if ok and not bad: cands.append([kec, ok[0], 'd'])
    loc[9] = cands
    loc[11] = plain[:3]
    loc[12] = [n for n in loc[12] if not classify(n, region)[1]]
    loc[13] = 1 if bad else 0
    if str(reg) not in kab_pat:
        ok, bad = classify(kab, region)
        if ok and not bad: kab_pat[str(reg)] = ok[0]
D['pats'] = [dict(id=p['id'], pat=p['pat'], ko=p['ko'], lang=p['lang'], words=p['words'], regions=p['regions'], pct=p['pct'], tier=p['tier'], rx=p['rx'], n=p['n']) for p in pats]
D['kabRule'] = kab_pat
D.pop('rules', None)
json.dump(D, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print('patterns', len(pats), 'locs with pattern cands', sum(1 for l in D['locs'] if l[9]), 'kab patterns', len(kab_pat))
print(Counter(pats[c[1]]['id'] for l in D['locs'] for c in l[9]).most_common(12))
