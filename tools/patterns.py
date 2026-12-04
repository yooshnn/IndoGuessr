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
P = [  # id, pattern shown, regex, Korean meaning
 ('batak','Aek · Dolok · Huta · Lumban',W+r'(AEK|DOLOK|HUTA|LUMBAN)\b','바탁어 물·산·마을·마을'),
 ('batak2','Julu · Jae · Nauli · Janji',W+r'(JULU|JAE|NAULI|JANJI|TONGA|PAGARAN|PARDOMUAN)\b','바탁어 위·아래·좋은 등'),
 ('karo','Lau · Bah',W+r'(LAU|BAH)\b','카로·시말룽운어 물'),
 ('nias','Hili-',r'^HILI','니아스어 언덕(마을)'),
 ('aceh','Alue · Blang · Lhok · Krueng · Cot',W+r'(ALUE|BLANG|BUKET|SEUNEUBOK|LHOK|KRUENG|COT|MEUNASAH)\b','아체어 개울·들·만·강·언덕'),
 ('minang','Koto · Gadang · Jorong',W+r'(KOTO|GADANG|JORONG|KAMPUANG)\b','미낭어 마을·큰'),
 ('talang','Talang · Lubuk · Dusun',W+r'(TALANG|LUBUK|DUSUN)\b','남부 수마트라 말레이어 마을·웅덩이'),
 ('pematang','Pematang · Tebing',W+r'(PEMATANG|TEBING)\b','논둑·벼랑'),
 ('malayriver','Sungai · Muara · Kuala · Teluk',r'^(SUNGAI|MUARA|KUALA|TELUK)\b','강·강어귀·만 (말레이어)'),
 ('way','Way',W+r'WAY\b','람풍어 강'),
 ('lampung','Negara · Ratu · Gedung',W+r'(NEGARA|RATU|GEDUNG)\b','람풍 지명 단어'),
 ('ci','Ci-',r'^(CI|TJI)[A-Z]','순다어 물'),
 ('sunda','Bojong · Ranca · Curug · Leuwi · Sirna-',W+r'(BOJONG|RANCA|CURUG|LEUWI|SIRNA)','순다어 곶·늪·폭포·웅덩이'),
 ('jawa_ng','Ng- · Tl- · Ml- · Kedung-',r'^(NG[A-Z]|TL|ML|KEDUNG)','자와어 첫소리'),
 ('jawa_o','Suko- · Wono- · Mojo- · -rejo · -harjo',r'^(SUKO|WONO|MOJO|PURWO)|(REJO|HARJO)$','자와어 o 표기'),
 ('kali','Kali-',r'^KALI[A-Z]','자와어 강 (붙여 씀)'),
 ('madura','Laok · Daja',W+r'(LAOK|DAJA)\b','마두라어 남·북'),
 ('bali','Kelod · Kaja · Kangin · Kauh',W+r'(KELOD|KAJA|KANGIN|KAUH)\b','발리어 남·북·동·서'),
 ('sasak','Dasan · Lendang · Gubuk',W+r'(DASAN|LENDANG|GUBUK)\b','사삭어 마을·들'),
 ('bima','Doro · Rasa',W+r'(DORO|RASA)\b','비마어 산·마을'),
 ('golo','Golo · Compang · Wae',W+r'(GOLO|COMPANG|WAE)','망가라이어 언덕·마을·물'),
 ('wolo','Wolo-',W+r'WOLO','엔데어 언덕'),
 ('wai','Wai-',r'^WAI','숨바·플로레스 동부어 물'),
 ('oe','Oe-',W+r'OE[A-Z]','티모르어 물'),
 ('fatu','Fatu- · Fat-',W+r'FAT','티모르어 돌'),
 ('nanga','Nanga',W+r'NANGA','강 합류점'),
 ('tumbang','Tumbang',W+r'TUMBANG\b','다약어 강 합류점'),
 ('long','Long',r'^LONG\b','다약어 강'),
 ('riam','Riam',W+r'RIAM\b','급류'),
 ('handil','Handil · Anjir',W+r'(HANDIL|ANJIR)\b','반자르어 수로'),
 ('bonto','Bonto',W+r'BONTO','마카사르어 언덕'),
 ('bugis','Patt- · Matt- · Pall-',r'^(PATT|MATT|PALL|LAPP)','부기스어 접두'),
 ('dbl','cc · bb · pp',r'(CC|BB|PP)','부기스·마카사르어 겹자음'),
 ('toraja','Lembang · Rante',W+r'(LEMBANG|RANTE)','토라자어 마을·평지'),
 ('sultra','Puu- · Lalo- · Lamo- · Wawo-',W+r'(PUU|LALO|LAMO|WAWO)','톨라키·무나어 지명'),
 ('sulteng','Ogo- · Bulu-',r'^(OGO|BULU)','카일리어 지명'),
 ('gor','Mol- · Bulango',r'^(MOL|BULANGO|HULUDU)','고론탈로어 지명'),
 ('minahasa','Tomb- · Kinali',r'^(TOMB|KINALI|TUMALUNTUNG)','미나하사어 지명'),
 ('malut','Gam- · Soa',r'^(GAM[A-Z]|SOA\b)','북말루쿠어 마을'),
]
G = [('Air','물'),('Lebak','저지대'),('Batu','돌'),('Baru','새'),('Bukit','언덕'),('Tanah','땅'),('Padang','들판'),('Gunung','산'),
     ('Lama','옛'),('Raya','큰'),('Tinggi','높은'),('Mas','금'),('Danau','호수'),('Rawa','늪'),('Pulau','섬'),('Hulu','상류'),('Hilir','하류'),
     ('Ulu','상류'),('Ilir','하류'),('Sungai','강'),('Muara','강어귀'),('Kuala','강어귀'),('Teluk','만'),('Simpang','갈림길'),
     ('Labuhan','항구'),('Bandar','항구·시장'),('Pasir','모래'),('Banyu','물(자와어)'),('Watu','돌(자와·동부어)'),('Ujung','끝'),('Kampung','마을'),
     ('Makmur','번영'),('Jaya','영광'),('Sari','정수'),('Mulya','고귀'),('Karang','산호·바위'),('Sumber','샘'),('Sido','되다(자와어)'),('Suka','좋아하다(순다어)')]
P += [('w_' + w.lower(), w, r'(?:^|[\s-])' + w.upper(), m) for w, m in G]
out = []
for pid, pat, rx, ko in P:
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
    tier = 'EXPL' if cov >= .85 else 'TIP' if cov >= .6 else 'DROP'
    out.append(dict(id=pid, pat=pat, rx=rx, ko=ko, regions=list(s), pct=round(cov * 100), n=n, kec=len(ks), tier=tier))
    print(f"{tier:4s} {pid:10s} {cov*100:4.0f}%  {'+'.join(s):30s} n={n:4d} kec={len(ks):4d}  top: " + ', '.join(f'{g} {v/tot*100:.0f}%' for g, v in c.most_common(4)))
json.dump(out, open('/home/claude/build/patterns.json', 'w'), ensure_ascii=False, indent=1)
