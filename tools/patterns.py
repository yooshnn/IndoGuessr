"""Word-level placename patterns, scored on Street View covered districts (weighted by game locations),
grouped into the smallest set of up to 3 adjacent regions."""
import json, re, itertools
from collections import Counter, defaultdict
L = json.load(open('/home/claude/build/locs.json'))['locs']; db = json.load(open('/home/claude/build/signs_db.json'))
cnt = Counter(l[10] for l in L); reg = {l[10]: l[4] for l in L}
rows = []
for k, c in cnt.items():
    e = db['kec'].get(k)
    if not e: continue
    names = e['villages'] + [e['name']]
    for v in names: rows.append((v, reg[k], c / len(names), k))
ADJ = {'aceh':['sumut'],'sumut':['aceh','sumbar','riau'],'sumbar':['sumut','riau','jambi','bengkulu'],'riau':['sumut','sumbar','jambi','babel'],
 'jambi':['riau','sumbar','sumsel','bengkulu'],'sumsel':['jambi','bengkulu','lampung','babel'],'babel':['sumsel','riau'],'bengkulu':['sumbar','jambi','sumsel','lampung'],
 'lampung':['sumsel','bengkulu','banten'],'banten':['lampung','jabar'],'jabar':['banten','jateng'],'jateng':['jabar','diy','jatim'],'diy':['jateng'],
 'jatim':['jateng','bali'],'bali':['jatim','lombok'],'lombok':['bali','sumbawa'],'sumbawa':['lombok','flores','sumba'],'flores':['sumbawa','sumba','timor'],
 'sumba':['flores','sumbawa'],'timor':['flores'],'kalbar':['kalteng'],'kalteng':['kalbar','kalsel','kaltim'],'kalsel':['kalteng','kaltim'],
 'kaltim':['kalteng','kalsel'],'sulut':['gorontalo','malut'],'gorontalo':['sulut','sulteng'],'sulteng':['gorontalo','sulbar','sulsel','sultra'],
 'sulbar':['sulteng','sulsel'],'sulsel':['sulbar','sulteng','sultra'],'sultra':['sulsel','sulteng'],'malut':['sulut']}
for a, bs in ADJ.items():
    for b in bs: assert a in ADJ[b], (a, b)
def connected(s):
    s = list(s); seen = {s[0]}; st = [s[0]]
    while st:
        x = st.pop()
        for y in ADJ[x]:
            if y in s and y not in seen: seen.add(y); st.append(y)
    return len(seen) == len(s)
W = r'(?:^|[\s-])'
# Every pattern is a word (or a sound feature) with a stated meaning in a regional language.
# Each word: (shown, Korean meaning, regex). Default regex: the word standing alone.
W = r'(?:^|[\s-])'
def w(shown, ko, rx=None): return (shown, ko, rx or W + shown.upper() + r'\b')
def pre(shown, ko, stem): return (shown, ko, W + stem)          # glued in front: Ci-, Hili-
P = [  # id, language, words
 ('batak','바탁어',[w('Aek','물'),w('Dolok','산'),w('Huta','마을'),w('Lumban','마을')]),
 ('batak2','바탁어',[w('Julu','위쪽 (상류)'),w('Jae','아래쪽 (하류)'),w('Nauli','아름다운'),w('Tonga','가운데'),w('Pardomuan','만나는 곳')]),
 ('karo','카로·시말룽운어',[w('Lau','물 (카로어)'),w('Bah','물 (시말룽운어)')]),
 ('nias','니아스어',[('Hili-','언덕',r'^HILI')]),
 ('aceh','아체어',[w('Alue','개울'),w('Blang','들판'),w('Buket','언덕'),w('Seuneubok','개간지'),w('Lhok','만·깊은 곳'),w('Krueng','강'),w('Cot','언덕'),w('Meunasah','마을 기도소')]),
 ('minang','미낭어',[w('Koto','마을'),w('Gadang','큰'),w('Jorong','마을 (하위 단위)'),w('Kampuang','마을')]),
 ('talang','남부 수마트라 말레이어',[w('Talang','개간 마을'),w('Lubuk','깊은 웅덩이'),w('Dusun','마을')]),
 ('pematang','말레이어',[w('Pematang','둔덕·논둑'),w('Tebing','벼랑')]),
 ('way','람풍어',[w('Way','강')]),
 ('lampung','람풍 지명에 흔한 말',[w('Negara','나라'),w('Ratu','왕'),w('Gedung','건물·궁')]),
 ('ci','순다어',[pre('Ci-','물 (cai)',r'(CI|TJI)[A-Z]')]),
 ('sunda','순다어',[w('Bojong','곶·돌출지'),w('Ranca','늪'),w('Curug','폭포'),w('Leuwi','깊은 웅덩이'),pre('Sirna-','사라진',r'SIRNA')]),
 ('jawa_ng','자와어',[pre('Ng-','비음 첫소리 (말레이어 지명엔 드묾)',r'NG[A-Z]'),pre('Tl- · Ml-','자음 연속 첫소리',r'(TL|ML)'),pre('Kedung','깊은 웅덩이',r'KEDUNG')]),
 ('jawa_o','자와어',[pre('Suko-','기쁨',r'SUKO'),pre('Wono-','숲',r'WONO'),pre('Mojo-','마자 열매',r'MOJO'),pre('Purwo-','처음',r'PURWO'),('-rejo · -harjo','번영',r'(REJO|HARJO)\b')]),
 ('kali','자와어',[pre('Kali-','강 (붙여 씀)',r'KALI[A-Z]')]),
 ('madura','마두라어',[w('Laok','남'),w('Daja','북')]),
 ('bali','발리어',[w('Kelod','바다 쪽 (남)'),w('Kaja','산 쪽 (북)'),w('Kangin','동'),w('Kauh','서')]),
 ('sasak','사삭어',[w('Dasan','마을'),w('Lendang','들판'),w('Gubuk','작은 마을')]),
 ('golo','망가라이어',[pre('Golo','언덕',r'GOLO'),pre('Compang','마을 돌제단',r'COMPANG'),pre('Wae','물',r'WAE')]),
 ('wolo','리오·엔데어',[pre('Wolo','언덕',r'WOLO')]),
 ('wai','숨바·플로레스 동부어',[pre('Wai','물',r'WAI')]),
 ('oe','다완어 (티모르)',[pre('Oe-','물',r'OE[A-Z]')]),
 ('fatu','다완어 (티모르)',[pre('Fatu-','돌',r'FAT')]),
 ('nanga','다약·이반어',[pre('Nanga','강 합류점',r'NANGA')]),
 ('tumbang','응아주 다약어',[w('Tumbang','강 합류점')]),
 ('long','켄야·카얀어',[('Long','강',r'^LONG\b')]),
 ('riam','다약어',[w('Riam','급류')]),
 ('handil','반자르어',[w('Handil','수로'),w('Anjir','운하')]),
 ('bonto','마카사르어',[pre('Bonto','언덕',r'BONTO')]),
 ('bugis','부기스어',[('Patt- · Matt- · Pall- · Lapp-','접두사 뒤 겹자음',r'^(PATT|MATT|PALL|LAPP)')]),
 ('dbl','부기스·마카사르어',[('cc · bb · pp','겹자음 (말레이어엔 없음)',r'(CC|BB|PP)')]),
 ('toraja','토라자어',[pre('Lembang','마을',r'LEMBANG'),pre('Rante','평지·의례장',r'RANTE')]),
 # Gorontalo: no word ends in a consonant, final consonants gained -o, and b before u became h (Noorduyn; Usup)
 ('gor_sound','고론탈로어 소리',[('Hu… -o','b→h 바뀐 Hu + 끝소리 o, 자음으로 끝나는 단어 없음',r'^(?=.*HU)(?=.*O\b)(?!.*[B-DF-HJ-NP-TV-Z]\b)'),
   ('-huwa · -hulawa','b→h 바뀐 Hu',r'H[UO][WL]A')]),
 ('gor_du','고론탈로 지명',[('Dula- · Dulo- · Dutu-','고론탈로 지명에 몰린 첫소리',r'^DU(LA|LO|TU)')]),
 ('gor_mol','고론탈로·북술라웨시 지명',[('Mol-','고론탈로·북술라웨시 지명에 몰린 첫소리',r'^MOL')]),
 ('sultra_lalo','남동술라웨시 지명',[('Lalo-','남동술라웨시 지명에 몰린 첫소리',r'(?:^|[\s-])LALO')]),
 ('sultra_lamo','남동술라웨시 지명',[('Lamo-','남동술라웨시 지명에 몰린 첫소리',r'(?:^|[\s-])LAMO')]),
 ('sultra','톨라키·무나어',[pre('Puu-','밑동·근원',r'PUU'),pre('Wawo-','위쪽',r'WAWO')]),
]
G = [('Air','물·개울','말레이어'),('Lebak','저지대','순다·자와어'),('Padang','들판','말레이어'),('Tinggi','높은','말레이어'),
     ('Hulu','상류','말레이어'),('Hilir','하류','말레이어'),('Ulu','상류','말레이어'),('Ilir','하류','말레이어'),('Teluk','만','말레이어'),
     ('Banyu','물','자와어'),('Sungai','강','말레이어'),('Muara','강어귀','말레이어'),('Kuala','강어귀','말레이어'),('Simpang','갈림길','말레이어'),
     ('Bandar','항구','말레이어'),('Pulau','섬','말레이어'),('Bukit','언덕','말레이어'),('Danau','호수','말레이어'),('Rawa','늪','말레이어'),
     ('Labuhan','항구','말레이어'),('Pasir','모래','말레이어'),('Watu','돌','자와·동부어'),('Ujung','끝','말레이어'),('Karang','산호·바위','말레이어'),
     ('Sumber','샘','자와어'),('Suka','좋아하는','순다어')]
GLUE = {'Lebak','Banyu','Sumber','Suka','Karang'}  # Javanese/Sundanese words often written joined: Lebakwangi
P += [('w_' + x.lower(), lang, [pre(x, m, x.upper()) if x in GLUE else w(x, m)]) for x, m, lang in G]
out = []
for pid, lang, words in P:
    rx = '|'.join('(?:%s)' % x[2] for x in words); pat = ' · '.join(x[0] for x in words)
    ko = ' · '.join(x[1] for x in words)
    R = re.compile(rx)
    c = Counter(); ks = set(); n = 0
    for name, g, w, k in rows:
        if R.search(name.upper()): c[g] += w; ks.add(k); n += 1
    tot = sum(c.values())
    if not n: print(pid, 'no match'); continue
    top = [g for g, _ in c.most_common(8)]
    bests = {}
    for size in (1, 2, 3):
        cands = [(sum(c[g] for g in t) / tot, t) for t in itertools.combinations(top, size) if connected(t)]
        if cands: bests[size] = max(cands)
    hit = [z for z in (1, 2, 3) if z in bests and bests[z][0] >= .85]
    if hit: z = hit[0]
    else:
        mx = max(v[0] for v in bests.values())
        z = min(k for k in bests if bests[k][0] >= mx - .08)
    cov, s = bests[z]
    tier = 'EXPL' if cov >= .85 else 'TIP' if cov >= .5 else 'DROP'
    out.append(dict(id=pid, pat=pat, rx=rx, ko=ko, lang=lang, words=[[x[0], x[1], x[2]] for x in words], regions=list(s), pct=round(cov * 100), n=n, kec=len(ks), tier=tier))
    print(f"{tier:4s} {pid:10s} {cov*100:4.0f}%  {'+'.join(s):30s} n={n:4d} kec={len(ks):4d}  top: " + ', '.join(f'{g} {v/tot*100:.0f}%' for g, v in c.most_common(4)))
json.dump(out, open('/home/claude/build/patterns.json', 'w'), ensure_ascii=False, indent=1)
