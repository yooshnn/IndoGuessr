"""Add sign material to each location: a few plain village names (vs) and
neighbouring districts in the same regency (nb), from signs_db.json."""
import json, random, re, sys

random.seed(5)
# placename rules from items.py; a plain name must not look like it belongs to another region
src = open('/home/claude/build/items.py').read()
ns = {}
sys_argv = sys.argv
sys.argv = ['x', '/home/claude/data/wilayah/csv', '/dev/null']
exec(src[:src.index('def load(fn):')], ns)
sys.argv = sys_argv
UNIT = {'gampong', 'nagari', 'kapanewon', 'bali'}
LETTER = {'aceh_eu', 'nias', 'sunda_eu', 'madura', 'bugis', 'malut_f', 'gorontalo'}
TESTS = [R for R in ns['RULES'] if R['id'] not in UNIT | LETTER]


def foreign(name, reg):
    """True if the name matches a pattern rule that is not valid for this regency's region."""
    rg = ns['region_of'](reg)
    n = name.upper()
    for R in TESTS:
        try:
            hit = R['test'](n, reg)
        except Exception:
            hit = False
        if hit and rg not in R['regions']:
            return True
    return False


L = json.load(open(sys.argv[1]))
db = json.load(open(sys.argv[2]))
kec = db['kec']
norm = lambda s: re.sub(r'[^a-z]', '', s.lower())
by_reg = {}
for code, k in kec.items():
    by_reg.setdefault(k['reg'], {})[norm(k['name'])] = k['name']

miss = 0
for loc in L['locs']:
    reg, name, cands, kcode = loc[5], loc[8], loc[9], loc[10]
    k = kec.get(kcode)
    used = {c[0] for c in cands}
    vs = [v for v in (k['villages'] if k else []) if v not in used and len(v) <= 18 and not foreign(v, reg)]
    random.shuffle(vs)
    names = by_reg.get(reg, {})
    nb = []
    for n, d in (k['near'] if k else []):
        m = names.get(norm(n))
        if m and m != name and d <= 30 and not foreign(m, reg):
            nb.append(m)
    if not k:
        miss += 1
    # 13: 1 if the district's own name looks like another region (show it only next to the regency name)
    # 14: main religion of the regency (I/P/K/H/X) for the worship-place sign
    loc += [vs[:3], nb[:2], 1 if foreign(name, reg) else 0, (db['kab'].get(str(reg)) or {}).get('rel') or 'I']
json.dump(L, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('locs', len(L['locs']), 'no kec entry', miss,
      'with nb', sum(1 for l in L['locs'] if l[12]), 'with vs', sum(1 for l in L['locs'] if l[11]))

# regency names read like place names too: tag the first pattern rule valid for the regency's region
rule_ids = [r['id'] for r in L['rules']]
kab_rule = {}
for loc in L['locs']:
    reg, kab = loc[5], loc[6]
    if str(reg) in kab_rule:
        continue
    rg = ns['region_of'](reg)
    for R in ns['RULES']:
        if R['id'] in UNIT or rg not in (R['regions'] or ()):
            continue
        try:
            hit = R['test'](kab.upper(), reg)
        except Exception:
            hit = False
        if hit:
            kab_rule[str(reg)] = rule_ids.index(R['id'])
            break
L['kabRule'] = kab_rule
json.dump(L, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('regencies with a pattern', len(kab_rule), sorted({L['locs'][0][6]}) and [k for k in list(kab_rule)[:0]])
