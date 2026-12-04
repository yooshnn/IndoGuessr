"""Build quiz items from real Indonesian admin names + placename pattern rules."""
import csv, json, random, re, sys
from collections import defaultdict

W = sys.argv[1]  # wilayah csv dir
OUT = sys.argv[2]
random.seed(7)

PROV_REGION = {11: 'aceh', 12: 'sumut', 13: 'sumbar', 14: 'riau', 21: 'riau', 15: 'jambi',
               16: 'sumsel', 19: 'sumsel', 17: 'bengkulu', 18: 'lampung',
               36: 'banten', 32: 'jabar', 31: 'jabar', 33: 'jateng', 34: 'diy', 35: 'jatim',
               51: 'bali', 61: 'kalbar', 62: 'kalteng', 63: 'kalsel', 64: 'kaltim', 65: 'kaltim',
               71: 'sulut', 75: 'gorontalo', 72: 'sulteng', 76: 'sulbar', 73: 'sulsel', 74: 'sultra', 82: 'malut'}
NUSA_REG = {}
for c in (5201, 5202, 5203, 5208, 5271): NUSA_REG[c] = 'lombok'
for c in (5204, 5205, 5206, 5207, 5272): NUSA_REG[c] = 'sumbawa'
for c in (5301, 5302, 5316, 5317): NUSA_REG[c] = 'sumba'
for c in (5309, 5310, 5311, 5312, 5313, 5315, 5318, 5319): NUSA_REG[c] = 'flores'
for c in (5303, 5304, 5305, 5306, 5321, 5371): NUSA_REG[c] = 'timor'
NIAS = {1201, 1214, 1224, 1225, 1278}
MADURA = {3526, 3527, 3528, 3529}
DIY_KAB = {3401, 3402, 3403, 3404}
FLORES_E = {5309, 5310}
ACEH_CORE = {1103, 1105, 1107, 1108, 1109, 1110, 1111, 1112, 1115, 1116, 1118, 1171, 1172, 1174}


def region_of(reg):
    if reg // 100 in (52, 53):
        return NUSA_REG.get(reg)
    return PROV_REGION.get(reg // 100)


def title(s):
    s = s.strip().replace('  ', ' ')
    return ' '.join(w[:1].upper() + w[1:].lower() if not re.fullmatch(r'[IVX]+', w) else w for w in s.split(' '))


DOUBLE = re.compile(r'(BB|DD|GG|JJ|KK|LL|MM|NN|PP|RR|SS|TT|NGNG)')

# rule: id, test(name_upper, reg_code) -> bool, regions allowed, hint (pattern, meaning, where), weight
RULES = []


def rule(rid, pat, meaning, where, test, regions=None, regs=None, levels=('v', 'd'), cap=400):
    RULES.append(dict(id=rid, pat=pat, meaning=meaning, where=where, test=test,
                      regions=regions, regs=regs, levels=levels, cap=cap))


w = lambda name, words: any(t in words for t in name.split(' '))
starts = lambda name, *ps: any(name.startswith(p) or (' ' + p) in name for p in ps)

rule('aceh_eu', 'eu · oe · ee', '아체어 모음 조합', '아체 (수마트라 북단)',
     lambda n, r: bool(re.search(r'EU|OE|EE', n)), regions={'aceh'})
rule('gampong', 'Gampong · Keuchik', '아체에서는 마을을 desa 대신 gampong, 이장을 keuchik이라 부름', '아체 (수마트라 북단)',
     lambda n, r: r in ACEH_CORE, regions={'aceh'}, levels=('v',), cap=250)
rule('batak', 'Aek · Dolok · Huta', '바탁어 (물·산·마을)', '북수마트라 본토',
     lambda n, r: w(n, {'AEK', 'DOLOK', 'HUTA'}), regions={'sumut'})
rule('nias', 'f · z', 'f, z를 많이 쓰는 니아스어', '니아스섬 (북수마트라)',
     lambda n, r: r in NIAS and bool(re.search(r'[FZ]', n)), regions={'sumut'})
rule('nagari', 'Nagari · Wali Nagari', '서수마트라에서는 마을 단위를 nagari라 부름', '서수마트라',
     lambda n, r: True, regions={'sumbar'}, levels=('v',), cap=250)
rule('talang', 'Talang', '수마트라 남부에 흔한 마을 이름 요소', '남수마트라·븡쿨루·잠비·리아우',
     lambda n, r: w(n, {'TALANG'}), regions={'sumsel', 'bengkulu', 'jambi', 'riau'})
rule('way', 'Way', '람풍어로 강·물', '람풍 (수마트라 남단)',
     lambda n, r: w(n, {'WAY'}), regions={'lampung'})
rule('malay', 'Sungai · Tanjung · Muara · Kuala · Padang · Rantau · Hulu · Hilir', '말레이식 지명 — 수마트라와 칼리만탄 공통이라 외워야 함', '수마트라·칼리만탄 공통',
     lambda n, r: n.split(' ')[0] in {'SUNGAI', 'TANJUNG', 'MUARA', 'KUALA', 'PADANG', 'RANTAU', 'HULU', 'HILIR'},
     regions={'riau', 'jambi', 'sumsel', 'kalbar', 'kalteng', 'kalsel', 'kaltim'}, cap=300)
rule('sunda_ci', 'Ci-', "순다어로 cai = '물'", '서자바·반텐 (순다어권)',
     lambda n, r: bool(re.match(r'(CI|TJI)[A-Z]', n)), regions={'jabar', 'banten'})
rule('sunda_eu', 'eu', '순다어 모음 (아체에도 있음)', '서자바·반텐 (순다어권)',
     lambda n, r: 'EU' in n and not re.match(r'(CI|TJI)[A-Z]', n), regions={'jabar', 'banten'})
rule('sunda_w', 'Bojong · Curug · Ranca · Kaler', '순다어 (곶·폭포·늪·북쪽)', '서자바·반텐 (순다어권)',
     lambda n, r: w(n, {'BOJONG', 'CURUG', 'RANCA', 'KALER'}) or n.startswith('RANCA'), regions={'jabar', 'banten'})
rule('sunda_a', 'Suka- · Purwa- · Wana- · -harja · -reja', 'o 대신 a로 쓰는 서쪽식 표기', '서자바·반텐',
     lambda n, r: bool(re.match(r'(SUKA|PURWA|WANA)', n) or re.search(r'(HARJA|REJA)$', n)), regions={'jabar', 'banten'})
rule('jawa_o', 'Suko- · Purwo- · Wono- · -harjo · -rejo', 'o로 쓰는 자바어 표기', '중·동부 자바 (자바어권)',
     lambda n, r: r not in MADURA and bool(re.match(r'(SUKO|PURWO|WONO)', n) or re.search(r'(HARJO|REJO)$', n)),
     regions={'jateng', 'jatim', 'diy'})
rule('jawa_lor', 'Lor', "자바어로 '북쪽' (순다어는 Kaler)", '중·동부 자바 (자바어권)',
     lambda n, r: r not in MADURA and w(n, {'LOR'}), regions={'jateng', 'jatim', 'diy'})
rule('kapanewon', 'Kapanewon', '욕야카르타에서만 쓰는 군(郡) 단위 이름', '욕야카르타 특별구',
     lambda n, r: r in DIY_KAB, regions={'diy'}, levels=('d',))
rule('madura', '이중자음 (kk·pp·dd…)', '마두라어 특징', '마두라섬 (동부 자바)',
     lambda n, r: r in MADURA and bool(DOUBLE.search(n)), regions={'jatim'})
rule('bali', 'Desa Adat · Perbekel · Yeh', '발리 전통 마을(desa adat)과 촌장(perbekel)', '발리',
     lambda n, r: True, regions={'bali'}, levels=('v',), cap=250)
rule('gili', 'Gili', '작은 섬 (항구 표지에 등장)', '롬복',
     lambda n, r: w(n, {'GILI'}), regions={'lombok'})
rule('doro', 'Doro', '숨바와 동부(돔푸·비마) 지명 요소', '숨바와',
     lambda n, r: w(n, {'DORO'}) or n.startswith('DORO'), regions={'sumbawa'})
rule('wae', 'Wae-', '플로레스 서부 지명 요소 (물)', '플로레스',
     lambda n, r: n.startswith('WAE') or ' WAE' in n, regions={'flores'})
rule('wolo', 'Wolo-', '엔데 일대 지명 요소 (언덕)', '플로레스 (엔데 일대)',
     lambda n, r: n.startswith('WOLO') or ' WOLO' in n, regions={'flores'})
rule('nanga_f', 'Nanga', '플로레스에도, 서칼리만탄에도 있음 (H가 붙으면 칼리만탄)', '플로레스 또는 서칼리만탄',
     lambda n, r: n.startswith('NANGA ') or n.startswith('NANGA'), regions={'flores'})
rule('wai', 'Wai- · Wair-', '숨바·플로레스 동부 지명 요소 (물)', '숨바·플로레스 동부',
     lambda n, r: bool(re.match(r'WAI', n)) or ' WAI' in n, regions={'sumba', 'flores'})
rule('oe', 'Oe-', "티모르 지명 요소 (물), 플로레스의 Wae에 해당", '티모르',
     lambda n, r: n.startswith('OE') or ' OE' in n, regions={'timor'})
rule('nanga_k', 'Nanga(h)', '서칼리만탄 내륙 강 합류점 (플로레스에도 있음)', '서칼리만탄 내륙',
     lambda n, r: n.startswith('NANGA'), regions={'kalbar'})
rule('long', 'Long', '칼리만탄 내륙 다약어 지명 요소 (강)', '동·북칼리만탄 내륙',
     lambda n, r: n.split(' ')[0] == 'LONG', regions={'kaltim'})
rule('bugis', '이중자음 (kk·ll·pp·ngng)', '부기스어·마카사르어 특징', '남·서술라웨시',
     lambda n, r: bool(DOUBLE.search(n)), regions={'sulsel', 'sulbar'})
rule('rante', 'Rante', '토라자어 지명 요소', '남술라웨시 북부 (토라자)',
     lambda n, r: w(n, {'RANTE'}) or n.startswith('RANTE'), regions={'sulsel'})


def gorontalo(n, r):
    letters = re.sub(r'[^A-Z]', '', n)
    v = [c for c in letters if c in 'AEIOU']
    return len(letters) >= 5 and n[-1] in 'AEIOU' and v and v.count('O') >= 2 and v.count('O') / len(v) >= 0.4


rule('malut_f', 'f', '할마헤라 등 작은 섬 지명에 흔한 f', '북말루쿠 (할마헤라)',
     lambda n, r: 'F' in n, regions={'malut'})
rule('gorontalo', 'o가 많고 모음으로 끝남', '고론탈로어 특징', '고론탈로 (북술라웨시 서쪽)',
     gorontalo, regions={'gorontalo'})


def load(fn):
    return list(csv.reader(open(f'{W}/{fn}', encoding='utf-8')))


regs = {int(r[0]): r[2] for r in load('regencies.csv')}
dists = {int(r[0]): (int(r[1]), r[2]) for r in load('districts.csv')}

pool = defaultdict(list)


def add(name, level, reg, extra):
    reg_region = region_of(reg)
    if not reg_region:
        return
    name = re.sub(r'^(KELURAHAN|DESA|KEL\.) ', '', name.strip(), flags=re.I)
    n = name.upper().strip()
    for i, R in enumerate(RULES):
        if level not in R['levels'] or reg_region not in R['regions']:
            continue
        if R['test'](n, reg):
            pool[i].append([title(name), level, reg_region, extra, reg])
            return


for code, (reg, name) in dists.items():
    add(name, 'd', reg, title(regs[reg].replace('KABUPATEN ', 'Kab. ').replace('KOTA ', 'Kota ')))
for r in load('villages.csv'):
    dcode = int(r[1])
    reg, dname = dists[dcode]
    add(r[2], 'v', reg, title(dname))

items = []
for i, R in enumerate(RULES):
    lst = pool[i]
    random.shuffle(lst)
    lst = lst[:R['cap']]
    print(f"{R['id']:10s} {len(pool[i]):6d} -> {len(lst)}", [x[0] for x in lst[:4]])
    for it in lst:
        items.append([it[0], i, it[1], it[2], it[3], it[4]])

# regency (kabupaten/kota) names: memorization items, no pattern
kab = []
for code, name in regs.items():
    rg = region_of(code)
    if not rg:
        continue
    kind = 'k' if name.startswith('KABUPATEN') else 'c'
    nm = title(name.replace('KABUPATEN ', '').replace('KOTA ', ''))
    kab.append([nm, kind, rg, code])
print('kabupaten', len(kab))

rules_out = [dict(id=R['id'], pat=R['pat'], meaning=R['meaning'], where=R['where']) for R in RULES]
json.dump(dict(rules=rules_out, items=items, kab=kab), open(OUT, 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
