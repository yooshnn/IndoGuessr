"""For each gloss word, where it appears in real Indonesian place names (villages, districts, regencies)."""
import csv, json, re, sys
from collections import Counter, defaultdict
src = open('items.py').read(); ns = {}
sys.argv = ['x', '/home/claude/data/wilayah/csv', '/dev/null']
exec(src[:src.index('def load(fn):')], ns)
region_of = ns['region_of']
C = '/home/claude/data/wilayah/csv'
dist_reg = {int(r[0]): int(r[1]) for r in csv.reader(open(f'{C}/districts.csv'))}
names = []  # (name, regency)
for r in csv.reader(open(f'{C}/regencies.csv')): names.append((re.sub(r'^(KABUPATEN|KOTA) ', '', r[2]), int(r[0])))
for r in csv.reader(open(f'{C}/districts.csv')): names.append((r[2], int(r[1])))
for r in csv.reader(open(f'{C}/villages.csv')): names.append((r[2], dist_reg[int(r[1])]))
WORDS = sys.argv_words = ['Utara','Selatan','Timur','Barat','Tengah','Tenggara','Barat Daya','Timur Laut','Hulu','Hilir','Ulu','Ilir','Sungai','Muara','Kuala',
  'Tanjung','Teluk','Pulau','Kepulauan','Pesisir','Pantai','Laut','Tanah','Gunung','Bukit','Batu','Air','Banyu','Danau','Lebak','Padang','Rawa',
  'Kota','Baru','Lama','Raya','Besar','Kecil','Tinggi','Mas','Lima Puluh','Seribu','Tiga','Dua']
PREFIX = {'Banyu','Batu','Kota','Gunung','Tanah','Padang','Sungai','Muara','Kuala','Tanjung'}
cnt = defaultdict(Counter)
for n, reg in names:
    rg = region_of(reg)
    if not rg: continue
    t = n.upper(); w = re.split(r'[\s-]+', t)
    for W in WORDS:
        U = W.upper()
        hit = (' ' + U + ' ') in (' ' + ' '.join(w) + ' ') or (W in PREFIX and any(x.startswith(U) and len(x) > len(U) + 2 for x in w))
        if hit: cnt[W][rg] += 1
REGKO = {'aceh':'아체','sumut':'북수마트라','sumbar':'서수마트라','riau':'리아우','jambi':'잠비','sumsel':'남수마트라','bengkulu':'븡쿨루','lampung':'람풍','banten':'반텐','jabar':'서자바','jateng':'중부 자바','diy':'욕야카르타','jatim':'동부 자바','bali':'발리','lombok':'롬복','sumbawa':'숨바와','sumba':'숨바','flores':'플로레스','timor':'티모르','kalbar':'서칼리만탄','kalteng':'중부 칼리만탄','kalsel':'남칼리만탄','kaltim':'동칼리만탄','sulut':'북술라웨시','gorontalo':'고론탈로','sulteng':'중부 술라웨시','sulbar':'서술라웨시','sulsel':'남술라웨시','sultra':'남동 술라웨시','malut':'북말루쿠'}
ISL = {'aceh':'수마트라','sumut':'수마트라','sumbar':'수마트라','riau':'수마트라','jambi':'수마트라','sumsel':'수마트라','bengkulu':'수마트라','lampung':'수마트라','banten':'자바','jabar':'자바','jateng':'자바','diy':'자바','jatim':'자바','bali':'발리','lombok':'누사틍가라','sumbawa':'누사틍가라','sumba':'누사틍가라','flores':'누사틍가라','timor':'누사틍가라','kalbar':'칼리만탄','kalteng':'칼리만탄','kalsel':'칼리만탄','kaltim':'칼리만탄','sulut':'술라웨시','gorontalo':'술라웨시','sulteng':'술라웨시','sulbar':'술라웨시','sulsel':'술라웨시','sultra':'술라웨시','malut':'말루쿠'}
out = {}
for W in WORDS:
    c = cnt[W]; tot = sum(c.values())
    if tot < 15: out[W] = ''; continue
    top = c.most_common(); acc = 0; pick = []
    for rg, k in top[:3]:
        pick.append(rg); acc += k
        if acc / tot >= .6: break
    if acc / tot >= .6:
        out[W] = '·'.join(REGKO[r] for r in pick); continue
    ic = Counter(); [ic.update({ISL[r]: k}) for r, k in c.items()]
    acc = 0; pick = []
    for i, k in ic.most_common(2):
        pick.append(i); acc += k
        if acc / tot >= .7: break
    out[W] = '·'.join(pick) if acc / tot >= .7 else '전국'
    print(W, tot, out[W], c.most_common(4))
for W in WORDS:
    if out[W] and out[W] != '전국' and W not in ('Utara',): pass
print(json.dumps(out, ensure_ascii=False, indent=0))
json.dump(out, open('wordwhere.json', 'w'), ensure_ascii=False)
