"""data/hints.json: what a sign can tell you, and how sure it is.

patterns  Words (or sound features) from regional languages that show up in real village and
          district names. Each is scored on the districts that have Street View coverage,
          weighted by how many game locations each district holds, and grouped with up to three
          adjacent regions. Kept if the group holds at least 50% of the matches:
          'strong' from 85%, 'weak' below. A word spread over a whole language area (Malay Sungai
          over Sumatra and Kalimantan) that no small group holds at 85% is counted by one whole island,
          or by the Malay pair Sumatra + Kalimantan, if that holds 85%. The full table, dropped ones included, goes to
          research/patterns.tsv.
units     Village words fixed by regional law (Nagari, Gampong ...). The word alone names the region.
words     Common words in regency names, for reading a name as a description.
anchors   Islands, rivers and old regions that several regency names share.

A pattern earns its place by a stated meaning (Way = river in Lampungese), a stated sound rule
(Bugis double consonants), or by being concentrated in one place on its own (Du- in Gorontalo)."""
import itertools, json, re
from collections import Counter

from reference import ADJACENT, ISLANDS, REGIONS, UNIT_REGENCIES, region_of

STRONG, KEEP, MAX_GROUP = .85, .50, 3
ISLAND_OF = {r: v[2] for r, v in REGIONS.items()}

W = r'(?:^|[\s-])'                       # start of a word inside a name
def word(text, ko, rx=None):             # the word standing alone: "Way Kanan"
    return (text, ko, rx or W + text.upper() + r'\b')
def stem(text, ko, rx):                  # written joined to what follows: "Cibadak", "Hilimbowo"
    return (text, ko, W + rx)

PATTERNS = [  # id, language, words
    ('batak', '바탁어', [word('Aek', '물'), word('Dolok', '산'), word('Huta', '마을'), word('Lumban', '마을')]),
    ('batak2', '바탁어', [word('Julu', '위쪽'), word('Jae', '아래쪽'), word('Nauli', '아름다운'),
                         word('Tonga', '가운데'), word('Pardomuan', '만나는 곳')]),
    ('karo', '카로·시말룽운어', [word('Lau', '물'), word('Bah', '물')]),
    ('nias', '니아스어', [('Hili-', '언덕 (Hilir 제외)', r'^HILI(?!R)')]),
    ('aceh', '아체어', [word('Alue', '개울'), word('Blang', '들판'), word('Buket', '언덕'), word('Seuneubok', '개간지'),
                      word('Lhok', '만·깊은 곳'), word('Krueng', '강'), word('Cot', '언덕'), word('Meunasah', '마을 기도소')]),
    ('minang', '미낭어', [word('Koto', '마을'), word('Gadang', '큰'), word('Kampuang', '마을')]),
    ('talang', '남부 수마트라 말레이어', [word('Talang', '개간 마을'), word('Lubuk', '깊은 웅덩이'), word('Dusun', '마을')]),
    ('renah', '잠비 말레이어', [word('Renah', '강가 단구')]),   # KBBI: a terrace a few metres high along a river
    ('pematang', '말레이어', [word('Pematang', '둔덕·논둑'), word('Tebing', '벼랑')]),
    ('way', '람풍어', [word('Way', '강')]),
    ('lampung', '람풍 지명에 흔한 말', [('Negara', '나라 (지명 맨 앞일 때)', r'^NEGARA\s'), word('Ratu', '왕·여왕'), word('Gedung', '건물·궁')]),
    ('ci', '순다어', [stem('Ci-', '물', r'(CI|TJI)(?=[A-Z])')]),
    ('sunda', '순다어', [stem('Bojong', '곶·돌출지', r'BOJONG'), stem('Ranca', '늪', r'RANCA'), stem('Curug', '폭포', r'CURUG'),
                       stem('Leuwi', '깊은 웅덩이', r'LEUWI'),
                       stem('Sirna-', '사라진', r'SIRNA')]),
    ('jawa_ng', '자와어', [stem('Ng-', '비음 첫소리 (Ngg·Ngk 제외)', r'NG(?![GK])(?=[A-Z])'), stem('Tl- · Ml-', '자음 겹친 첫소리', r'(TL|ML)'),
                         stem('Kedung', '깊은 웅덩이', r'KEDUNG')]),
    ('jawa_o', '자와어', [stem('Suko-', '기쁨', r'SUKO'), stem('Wono-', '숲', r'WONO'), stem('Mojo-', '마자나무 열매', r'MOJO'),
                        stem('Purwo-', '처음', r'PURWO'), ('-rejo · -harjo', '번영', r'(REJO|HARJO)\b')]),
    ('kali', '자와어', [stem('Kali-', '강', r'KALI(?=[A-Z])')]),
    ('madura', '마두라어', [word('Laok', '남'), word('Daja', '북')]),
    ('bali', '발리어', [word('Kelod', '바다 쪽'), word('Kaja', '산 쪽'), word('Kangin', '동'), word('Kauh', '서')]),
    ('sasak', '사삭어', [word('Dasan', '마을'), word('Lendang', '들판')]),
    ('golo', '망가라이어', [stem('Golo', '언덕', r'GOLO'), stem('Compang', '마을 돌제단', r'COMPANG'), stem('Wae', '물', r'WAE')]),
    ('wolo', '리오·엔데어', [stem('Wolo', '언덕', r'WOLO')]),
    ('wai', '숨바·플로레스 동부어', [stem('Wai', '물', r'WAI')]),
    ('oe', '다완어 (티모르)', [stem('Oe-', '물', r'OE(?=[A-Z])')]),
    ('fatu', '다완어 (티모르)', [stem('Fatu-', '돌', r'FATU')]),
    ('nanga', '다약·이반어', [stem('Nanga', '강 합류점', r'NANGA')]),
    ('tumbang', '응아주 다약어', [word('Tumbang', '강 합류점')]),
    ('long', '켄야·카얀어', [('Long', '강 합류점', r'^LONG\b')]),
    ('riam', '다약어', [word('Riam', '급류')]),
    ('handil', '반자르어', [word('Handil', '수로'), word('Anjir', '운하')]),
    ('bonto', '마카사르어', [stem('Bonto', '언덕', r'BONTO')]),
    ('bugis', '부기스어', [('Patt- · Matt- · Pall- · Lapp-', '겹자음 접두사', r'^(PATT|MATT|PALL|LAPP)')]),
    ('dbl', '부기스·마카사르·만다르어', [('cc · bb · pp · kk · tt', '겹자음 (단어 안)', r'(?<=[A-Z])(CC|BB|PP|KK|TT)')]),
    ('tanete', '부기스어', [word('Tanete', '언덕 지대')]),
    ('toraja', '토라자어', [('Lembang', '마을 (뒤에 이름이 이어질 때)', W + r'LEMBANG\s'), stem('Rante', '평지·의례장', r'RANTE')]),
    # Gorontalo: old final consonants gained -o and b before u became h, so words with Hu that end in o
    # (Noorduyn, Sound changes in the Gorontalo language; Usup 1986)
    ('gor_sound', '고론탈로어 소리', [('Hu…o', 'Hu가 들어가고 o로 끝남', r'\b[A-Z]*HU[A-Z]*O\b'),
                                    ('-huwa · -hulawa', 'Hu 소리', r'HUWA|HULAWA')]),
    # concentrated starts without a known meaning: the concentration is the evidence
    ('gor_du', '고론탈로 지명', [('Dula- · Dulo- · Dutu-', '첫소리', r'^DU(LA|LO|TU)')]),
    ('gor_mol', '고론탈로·북술라웨시 지명', [('Mol-', '첫소리', r'^MOL')]),
    ('sultra_lalo', '남동술라웨시 지명', [stem('Lalo-', '첫소리', r'LALO')]),
    ('sultra_lamo', '남동술라웨시 지명', [stem('Lamo-', '첫소리 (붙여 쓴 것만)', r'LAMO(?=[A-Z])')]),
    ('sultra', '톨라키·무나어', [stem('Puu-', '밑동·근원', r'PUU'), stem('Wawo-', '위쪽', r'WAWO')]),
    ('wonua', '톨라키어', [('Wonua', '땅·마을', r'WONUA')]),
    ('tou', '미나하사어', [stem('Tou-', '사람들', r'TOU(?=[A-Z])')]),
    ('ake', '테르나테·할마헤라어', [stem('Ake', '물', r'AKE')]),
    ('wee', '숨바어 (서부)', [stem('Wee', '물', r'WEE')]),
    ('lewo', '라마홀롯어 (플로레스 동부)', [stem('Lewo', '마을', r'LEWO')]),
    # Sumba, Flores and Bima languages have prenasalised stops, written Mb, Nd, Ngg at the start
    ('prenasal', '숨바·플로레스·비마어 소리', [stem('Mb-', '비음 붙은 첫소리', r'MB(?=[AEIOU])'), stem('Nd-', '비음 붙은 첫소리', r'ND(?=[AEIOU])'),
                                       stem('Ngg-', '비음 붙은 첫소리', r'NGG(?=[AEIOU])')]),
]
# everyday words; most are spread everywhere and get dropped by the score, which is the point
GENERIC = [('Air', '물·개울', '말레이어'), ('Lebak', '저지대', '순다·자와어'), ('Padang', '들판', '말레이어'),
           ('Tinggi', '높은', '말레이어'), ('Hulu', '상류', '말레이어'), ('Hilir', '하류', '말레이어'), ('Ulu', '상류', '말레이어'),
           ('Ilir', '하류', '말레이어'), ('Teluk', '만', '말레이어'), ('Banyu', '물', '자와어'), ('Sungai', '강', '말레이어'),
           ('Muara', '강어귀', '말레이어'), ('Kuala', '강어귀', '말레이어'), ('Simpang', '갈림길', '말레이어'),
           ('Bandar', '항구', '말레이어'), ('Pulau', '섬', '말레이어'), ('Bukit', '언덕', '말레이어'), ('Danau', '호수', '말레이어'),
           ('Rawa', '늪', '말레이어'), ('Labuhan', '항구', '말레이어'), ('Pasir', '모래', '말레이어'), ('Watu', '돌', '자와·동부어'),
           ('Ujung', '끝', '말레이어'), ('Karang', '산호·바위', '말레이어'), ('Sumber', '샘', '자와어'), ('Suka', '좋아하는', '순다어')]
JOINED = {'Lebak', 'Banyu', 'Sumber', 'Suka', 'Karang'}
# Rules are mechanical: someone who reads no Indonesian applies them by letters alone. An exception
# is kept only when it is a letter rule (Hilir, Ngg-) and then shown with the hint; words that need
# knowing (Cinta beside Ci-) count, since the player cannot tell them apart. research/audit.md   # Javanese/Sundanese, often written joined: Lebakwangi
PATTERNS += [('w_' + t.lower(), lang, [stem(t, ko, t.upper()) if t in JOINED else word(t, ko)]) for t, ko, lang in GENERIC]

# village words; 'desa' and 'kelurahan' are the national defaults and say nothing about place
UNITS = {
    'desa':      dict(village='Desa', head='Kepala Desa', district='Kec.'),
    'kelurahan': dict(village='Kelurahan', head='Lurah', district='Kec.'),
    'gampong':   dict(village='Gampong', head='Keuchik', district='Kec.', head_clue=True, ko='마을 명칭'),
    'nagari':    dict(village='Nagari', head='Wali Nagari', district='Kec.', ko='마을 명칭'),
    'nagori':    dict(village='Nagori', head='Pangulu', district='Kec.', ko='마을 명칭 (시말룽운군)'),
    'pekon':     dict(village='Pekon', head='Kepala Pekon', district='Kec.', ko='마을 명칭 (람풍 서부)'),
    'tiuh':      dict(village='Tiuh', head='Kepala Tiuh', district='Kec.', ko='마을 명칭 (툴랑바왕바랏군)'),
    'kalurahan': dict(village='Kalurahan', head='Lurah', district='Kapanewon',
                      ko='마을 명칭 (Kelurahan 아님)', district_ko='면 명칭'),
    'lembang':   dict(village='Lembang', head='Kepala Lembang', district='Kec.', ko='마을 명칭 (토라자)'),
    'adat':      dict(village='Desa Adat', head='Perbekel', hall='Desa', district='Kec.', head_clue=True, label='Desa Adat · Perbekel',
                      ko='전통 마을 · 촌장 명칭'),
}

# Indonesian words that recur in regency names; reading them turns a name into a description
WORDS = {
    'Utara': '북', 'Selatan': '남', 'Timur': '동', 'Barat': '서', 'Tengah': '중부', 'Tenggara': '남동', 'Barat Daya': '남서',
    'Timur Laut': '북동', 'Hulu': '상류', 'Hilir': '하류', 'Ulu': '상류(Hulu)', 'Ilir': '하류(Hilir)', 'Sungai': '강',
    'Muara': '강어귀', 'Kuala': '강어귀', 'Teluk': '만', 'Pulau': '섬', 'Kepulauan': '제도', 'Pesisir': '해안',
    'Bukit': '언덕', 'Air': '물', 'Banyu': '물(자와어)', 'Danau': '호수', 'Lebak': '저지대', 'Padang': '들판', 'Tinggi': '높은',
}
# Plain vocabulary (Batu, Tanah, Gunung, Kota, Raya...) is left out: like 산 in 용산구, its meaning says nothing about where.
JOINED_WORDS = ['Banyu', 'Padang', 'Sungai', 'Muara', 'Kuala']

# names several regencies share: an island, river or old region. Read on regency names only;
# the same word in a district name elsewhere (Way Serdang in Lampung) would mislead.
ANCHORS = {
    'Aceh': '아체(도)', 'Lampung': '람풍(도)', 'Bengkulu': '븡쿨루(도)', 'Lombok': '롬복섬', 'Sumbawa': '숨바와섬', 'Sumba': '숨바섬',
    'Flores': '플로레스섬', 'Timor': '티모르섬', 'Nias': '니아스섬', 'Bangka': '방카섬', 'Belitung': '블리퉁섬',
    'Halmahera': '할마헤라섬', 'Buton': '부톤섬', 'Muna': '무나섬', 'Selayar': '슬라야르섬', 'Bintan': '빈탄섬',
    'Karimun': '카리문섬', 'Lingga': '링가 제도', 'Natuna': '나투나 제도', 'Anambas': '아남바스 제도',
    'Simeulue': '시믈루에섬(아체)', 'Mentawai': '믄타와이 제도(서수마트라)', 'Sangihe': '상이헤 제도(북술라웨시)',
    'Talaud': '탈라우드 제도(북술라웨시)', 'Banggai': '방가이(중부 술라웨시 동부)', 'Minahasa': '미나하사(북술라웨시)',
    'Bolaang Mongondow': '볼랑몽온도우(북술라웨시)', 'Toraja': '토라자(남술라웨시 북부)', 'Tapanuli': '타파눌리(북수마트라)',
    'Serdang': '스르당(북수마트라 동해안)', 'Kutai': '쿠타이(동칼리만탄)', 'Barito': '바리토강(칼리만탄 남부)',
    'Kapuas': '카푸아스강(서·중부 칼리만탄)', 'Musi': '무시강(남수마트라)', 'Ogan': '오간강(남수마트라)',
    'Komering': '코므링강(남수마트라)', 'Indragiri': '인드라기리강(리아우)', 'Rokan': '로칸강(리아우)', 'Kampar': '캄파르강(리아우)',
    'Batang Hari': '바탕하리강(잠비)', 'Konawe': '코나웨(남동 술라웨시)', 'Kolaka': '콜라카(남동 술라웨시)',
    'Mamuju': '마무주(서술라웨시)', 'Manggarai': '망가라이(플로레스 서부)', 'Pasaman': '파사만(서수마트라)',
    'Solok': '솔록(서수마트라)', 'Gayo': '가요 고원(아체)', 'Kotawaringin': '코타와링인(중부 칼리만탄)',
}


def connected(group):
    seen, todo = {group[0]}, [group[0]]
    while todo:
        for y in ADJACENT[todo.pop()]:
            if y in group and y not in seen:
                seen.add(y)
                todo.append(y)
    return len(seen) == len(group)


def best_group(weights):
    """Smallest connected group (up to MAX_GROUP regions) that reaches STRONG; otherwise the
    smallest group within 8 points of the best share any group reaches."""
    total = sum(weights.values())
    top = [g for g, _ in weights.most_common(8)]
    best = {}
    for size in range(1, MAX_GROUP + 1):
        options = [(sum(weights[g] for g in t) / total, t) for t in itertools.combinations(top, size) if connected(t)]
        if options:
            best[size] = max(options)
    sure = [z for z in sorted(best) if best[z][0] >= STRONG]
    if sure:
        return best[sure[0]]
    peak = max(v[0] for v in best.values())
    return best[min(z for z in best if best[z][0] >= peak - .08)]


def best_islands(weights):
    """Whole islands as a fallback for words spread over a language area: one island, or the
    Malay pair Sumatra + Kalimantan (other pairs share no language). The first reaching STRONG."""
    total = sum(weights.values())
    by_island = Counter()
    for r, w in weights.items():
        by_island[ISLAND_OF[r]] += w
    options = [(by_island[i] / total, (i,)) for i in ISLANDS]
    best = max(options)
    if best[0] >= STRONG:
        return best
    malay = (by_island['sumatra'] + by_island['kalimantan']) / total
    return (malay, ('sumatra', 'kalimantan')) if malay >= STRONG else None


def build(places, out_path, table_path):
    # every village and district name in a covered district, weighted so that each district
    # counts as much as the game locations in it
    count = Counter(row[4] for row in places['locations']['rows'])
    rows = []
    for code, n in count.items():
        d = places['districts'][code]
        region = places['regencies'][str(d['regency'])]['region']
        names = d['villages'] + [d['name']]
        rows += [(name.upper(), region, n / len(names)) for name in names]

    patterns, table = [], []
    for pid, lang, words in PATTERNS:
        rx = re.compile('|'.join(f'(?:{w[2]})' for w in words))
        weights, n = Counter(), 0
        for name, region, w in rows:
            if rx.search(name):
                weights[region] += w
                n += 1
        if not n:
            continue
        share, group = best_group(weights)
        islands = None
        if share < STRONG:   # not narrow enough for a region hint: try whole islands
            wide = best_islands(weights)
            if wide:
                share, islands = wide
                group = tuple(r for r in REGIONS if ISLAND_OF[r] in islands and any(row[1] == r for row in rows))
        tier = 'strong' if share >= STRONG else 'weak' if share >= KEEP else 'dropped'
        total = sum(weights.values())
        table.append((pid, tier, round(share * 100), '+'.join(islands or group), n,
                      ', '.join(f'{g} {v / total * 100:.0f}%' for g, v in weights.most_common(5))))
        if tier != 'dropped':
            patterns.append(dict(id=pid, lang=lang, words=[dict(text=t, ko=k, rx=r) for t, k, r in words],
                                 regions=list(group), pct=round(share * 100), tier=tier, names=n,
                                 **({'islands': list(islands)} if islands else {})))

    units = {}
    for uid, u in UNITS.items():
        regions = sorted({region_of(r) for r in UNIT_REGENCIES.get(uid, [])})
        units[uid] = dict(u, regions=regions) if regions else dict(u)
    out = dict(patterns=patterns, units=units, words=WORDS, joined_words=JOINED_WORDS, anchors=ANCHORS)
    json.dump(out, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open(table_path, 'w', encoding='utf-8') as f:
        f.write('id\ttier\tpct\tregions\tnames\ttop regions\n')
        for r in sorted(table, key=lambda r: (-r[2], r[0])):
            f.write('\t'.join(map(str, r)) + '\n')
    print(f'hints: {len(patterns)} patterns kept ({sum(p["tier"] == "strong" for p in patterns)} strong),',
          f'{len(table) - len(patterns)} dropped; {len(units)} village words')
    return out
