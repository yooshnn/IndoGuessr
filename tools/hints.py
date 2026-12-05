"""data/hints.json: what a sign can tell you, and how sure it is.

patterns  Words (or sound features) from regional languages that show up in real village and
          district names. Each is scored on the districts that have Street View coverage,
          weighted by how many game locations each district holds, and grouped with up to three
          adjacent regions. Kept if the group holds at least 50% of the matches:
          'strong' from 85%, 'weak' below. Each also keeps how its names spread over all regions
          (dist), which the game shades on the map. A word spread over a whole language area (Malay Sungai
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
                         word('Tonga', '가운데'), word('Pardomuan', '만나는 곳'),
                         word('Janji', '약속'), word('Pagaran', '마을'), word('Onan', '장터')]),
    ('karo', '카로·시말룽운어', [word('Lau', '물'), word('Bah', '물'), word('Namo', '깊은 웅덩이')]),
    ('nias', '니아스어', [('Hili', '언덕 (Hilir·Hilia·Hilie 제외)', r'HILI(?![RAE])'),
                        stem('Ono-', '자손', r'ONO(?=[A-Z])'), stem('Bawo-', '언덕', r'BAWO')]),
    ('aceh', '아체어', [word('Alue', '개울'), word('Blang', '들판'), word('Buket', '언덕'), word('Seuneubok', '개간지'),
                      word('Lhok', '만·깊은 곳'), word('Krueng', '강'), word('Cot', '언덕'), word('Meunasah', '마을 기도소'),
                      word('Keude', '시장'), word('Teungoh', '가운데'), word('Rayeuk', '큰'), word('Baro', '새'),
                      word('Baroh', '해안 쪽'), word('Tunong', '내륙 쪽'), word('Teupin', '나루'), word('Ie', '물'),
                      word('Lhee', '3'), word('Drien', '두리안'), word('Tanoh', '땅'), word('Buloh', '대나무'),
                      word('Ujong', '끝')]),
    ('minang', '미낭어', [word('Koto', '마을'), word('Gadang', '큰'), word('Kampuang', '마을')]),
    ('talang', '남부 수마트라 말레이어', [word('Talang', '개간 마을'), word('Lubuk', '깊은 웅덩이'), word('Dusun', '마을')]),
    ('renah', '잠비 말레이어', [word('Renah', '강가 단구')]),   # KBBI: a terrace a few metres high along a river
    ('pematang', '말레이어', [word('Pematang', '둔덕·논둑'), word('Tebing', '벼랑')]),
    ('way', '람풍어', [word('Way', '강')]),
    ('lampung', '람풍 지명에 흔한 말', [('Negara', '나라 (지명 맨 앞일 때)', r'^NEGARA\s'), word('Ratu', '왕·여왕'), word('Gedung', '건물·궁'),
                                     word('Balak', '큰'), word('Lunik', '작은')]),
    ('ci', '순다어', [stem('Ci-', '물', r'(CI|TJI)(?=[A-Z])')]),
    ('sunda', '순다어', [stem('Bojong', '곶·돌출지', r'BOJONG'), stem('Ranca', '늪', r'RANCA'), stem('Curug', '폭포', r'CURUG'),
                       stem('Leuwi', '깊은 웅덩이', r'LEUWI'),
                       stem('Sirna-', '사라진', r'SIRNA')]),
    ('jawa_ng', '자와어', [stem('Ng-', '비음 첫소리 (Ngg·Ngk 제외)', r'NG(?![GK])(?=[A-Z])'), stem('Tl- · Ml-', '자음 겹친 첫소리', r'(TL|ML)'),
                         stem('Kedung', '깊은 웅덩이', r'KEDUNG')]),
    ('jawa_o', '자와어', [stem('Suko-', '기쁨', r'SUKO(?=[A-Z])'), stem('Wono-', '숲', r'WONO(?=[A-Z])'),
                        stem('Mojo-', '마자나무 열매', r'MOJO(?=[A-Z])'), stem('Purwo-', '처음', r'PURWO(?=[A-Z])'),
                        ('-rejo · -harjo', '번영 (붙여 쓴 것만)', r'(?<=[A-Z])(REJO|HARJO)\b')]),
    ('kali', '자와어', [stem('Kali-', '강', r'KALI(?=[A-Z])')]),
    ('madura', '마두라어', [word('Laok', '남'), word('Daja', '북')]),
    # REPLACE existing 'bali' entry
    ('bali', '발리어', [word('Kelod', '바다 쪽'), word('Kaja', '산 쪽'), word('Kangin', '동'), word('Kauh', '서'),
                      word('Klod', '바다 쪽'), word('Delod', '바다 쪽'), word('Dauh', '서쪽'), word('Dangin', '동쪽'),
                      word('Dajan', '산 쪽'), stem('Tukad', '강', r'TUKAD'), word('Yeh', '물')]),
    # REPLACE existing 'sasak' entry (group becomes lombok alone, 91%)
    ('sasak', '사삭어', [word('Dasan', '마을'), word('Lendang', '들판'), word('Tanak', '땅'),
                       stem('Montong', '언덕', r'MONTONG'), stem('Bagik', '(뜻 미확인)', r'BAGIK')]),
    ('golo', '망가라이어', [stem('Golo', '언덕', r'GOLO'), stem('Compang', '마을 돌제단', r'COMPANG'), stem('Wae', '물', r'WAE')]),
    ('wolo', '리오·엔데어', [stem('Wolo', '언덕', r'WOLO')]),
    ('wai', '숨바·플로레스 동부어', [stem('Wai', '물', r'WAI')]),
    ('oe', '다완어 (티모르)', [stem('Oe-', '물', r'OE(?=[A-Z])')]),
    ('fatu', '다완어 (티모르)', [stem('Fatu-', '돌', r'FATU')]),
    ('nanga', '다약·이반어', [stem('Nanga', '강 합류점', r'NANGA')]),
    ('tumbang', '응아주 다약어', [word('Tumbang', '강 합류점')]),
    ('long', '켄야·카얀어', [('Long', '강 합류점', r'^LONG\b')]),
    ('riam', '다약어', [word('Riam', '급류')]),
    # replace the existing 'handil' entry: Tatah = another name for handil, Antasan = another name for anjir (UNDAS 2018)
    ('handil', '반자르어', [word('Handil', '수로'), word('Anjir', '운하'), word('Tatah', '수로'), word('Antasan', '운하')]),
    ('bonto', '마카사르어', [stem('Bonto', '언덕', r'BONTO')]),
    ('bugis', '부기스어', [('Patt- · Matt- · Pall- · Lapp-', '겹자음 접두사', r'^(PATT|MATT|PALL|LAPP)')]),
    # replaces the existing 'dbl' entry (all consonants geminate in Makassarese/Bugis; nn/mm/ngng keep 87%)
    ('dbl', '부기스·마카사르·만다르어', [('cc · bb · pp · kk · tt · nn · mm · ngng', '겹자음 (단어 안)',
                                     r'(?<=[A-Z])(CC|BB|PP|KK|TT|NN|MM|NGNG)')]),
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
    # replaces the existing ake line: Ternate gam 'village, land' (Kie Gam Lamo), soa 'ward, hamlet'
    ('ake', '테르나테·할마헤라어', [stem('Ake', '물', r'AKE'), stem('Gam-', '마을·나라 (Gam 뒤 모음·b·p 제외)', r'GAM(?![AEIOUBP])'),
                                 stem('Soa', '마을 구역 (Soak·Soal 제외)', r'SOA(?![KL])')]),
    ('wee', '숨바어 (서부)', [stem('Wee', '물', r'WEE')]),
    # REPLACE existing 'lewo' entry
    ('lewo', '라마홀롯어 (플로레스 동부)', [stem('Lewo', '마을', r'LEWO'), stem('Ile', '산', r'ILE')]),
    # Sumba, Flores and Bima languages have prenasalised stops, written Mb, Nd, Ngg at the start
    ('prenasal', '숨바·플로레스·비마어 소리', [stem('Mb-', '비음 붙은 첫소리', r'MB(?=[AEIOU])'), stem('Nd-', '비음 붙은 첫소리', r'ND(?=[AEIOU])'),
                                       stem('Ngg-', '비음 붙은 첫소리', r'NGG(?=[AEIOU])')]),
    # ---- round 2 (2026-12): mined per region by name, kept at >= 85% with spread over >= 8 districts
    # and 3 regencies; meanings sourced where noted, otherwise the concentration is the evidence ----
    # Banjar: Hanyar "new", Guntung "side stream", Lok "bay", Murung "point of a river bend"
    # (BRIN Naditira Widya, Banjar toponymy; Hapip 1993)
    ('banjar', '반자르어', [word('Hanyar', '새로운'), word('Guntung', '샛강'), word('Lok', '만'),
                          word('Murung', '강굽이 곶')]),
    # Ngaju place words, meaning unconfirmed; concentrated in Kalteng (18 districts, 8 regencies)
    ('ngaju', '응아주 다약어', [word('Tewang', '응아주 지명 말'), word('Natai', '응아주 지명 말'), word('Dirung', '응아주 지명 말'),
                              word('Hurung', '응아주 지명 말'), word('Kereng', '응아주 지명 말')]),
    # Benuaq, Tunjung and Paser write the final glottal stop as q (Sasak in Lombok does too)
    ('dayak_q', '브누아크·툰중·파세르어 소리', [('-q', '끝소리 q (성문 폐쇄음)', r'Q\b')]),
    # Kutai Malay (Mahakam): Tepian "riverbank landing"; Loa, Rapak meaning unconfirmed
    ('kutai', '쿠타이 말레이어', [word('Loa', '쿠타이 지명 말'), word('Tepian', '강가 나루터'), word('Rapak', '쿠타이 지명 말')]),
    # West Kalimantan Dayak/Malay: Tapang (Koompassia tree), Tembawang (forest garden on an old village site)
    ('kalbar_dayak', '서칼리만탄 다약어', [word('Tapang', '나무 이름'), word('Landau', '서칼리만탄 지명 말'),
                                        word('Tembawang', '옛 마을 숲밭'), word('Mungguk', '서칼리만탄 지명 말')]),
    # Ibanic names starting en-/eng- (Entikong, Engkadu, Entabuk); concentration is the evidence
    ('iban_en', '이반계 다약어', [stem('Engk- · Ent-', '첫소리', r'(ENGK|ENT)')]),
    # NEW: Sumbawa island (Samawa in the west, Mbojo/Bima in the east)
    ('sumbawa', '숨바와·비마어', [word('Brang', '강'), word('Ai', '물'), word('Olat', '산'), word('Nae', '큰'),
                              ('Oi', '물 (Oin- 제외)', W + r'OI(?:\b|(?!N)(?=[A-Z]))'),
                              stem('Sori', '강 (Sorik 제외)', r'SORI(?!K)'),
                              ('-bou', '새로운 (끝에 붙음)', r'BOU\b'),
                              stem('Rasa', '마을 (Rasau·Rasan 제외)', r'RASA(?![UN])'),
                              stem('Wadu', '돌 (Waduk·Wadung 제외)', r'WADU(?![KN])')]),
    # NEW: more Manggarai words (kept apart from 'golo' so the Wae leaks to Bugis names do not drag it down)
    ('manggarai', '망가라이어', [word('Satar', '평지 (뜻 미확인)'), word('Poco', '산'), word('Pong', '(뜻 미확인)'),
                               word('Rana', '호수'), word('Mese', '큰'), word('Beo', '마을'), stem('Cunca', '폭포 (뜻 미확인)', r'CUNCA')]),
    # NEW: Dawan (Uab Meto), West Timor
    ('dawan', '다완어 (티모르)', [stem('Noe-', '강', r'NOE'), stem('Nai-', '주인·존칭 (붙여 쓴 것)', r'NAI(?=[A-Z])'),
                              stem('Nifu-', '호수 (뜻 미확인)', r'NIFU'),
                              stem('Nun-', '(뜻 미확인; 자음 B·H·K·M·S 앞)', r'NUN(?=[BHKMS])'),
                              stem('Hau-', '나무 (뜻 미확인; Haur 제외)', r'HAU(?=[BKLMNT])')]),
    # NEW: Sumba
    ('sumba', '숨바어', [stem('Prai', '마을', r'PRAI'), stem('Wano', '마을 (Wanogara·Wanoja 제외)', r'WANO(?![GJ])'),
                       word('Loko', '강'), word('Luku', '강'), word('Lete', '언덕'), word('Umbu', '남자 귀족 존칭')]),
    # Central Sulawesi: the word for water in four languages (Totoli ogo, Pamona uwe, Bungku baho, Banggai paisu)
    ('sulteng_water', '중부 술라웨시 여러 언어', [stem('Ogo-', '물 (톨리톨리)', r'OGO'), stem('Ue- · Uwe-', '물 (파모나·모리)', r'(UE|UWE)'),
                                            stem('Baho-', '물 (붕쿠)', r'BAHO'), stem('Paisu-', '물 (방가이)', r'PAISU')]),
    # Gorontalo -il- / Mongondow -in- past forms at the start of joined names
    ('gor_ilo', '고론탈로·몽온도우어', [stem('Ilo- · Pilo- · Ino- · Pino-', '과거형 접사 첫소리 (붙여 쓴 것만)', r'P?(ILO|INO)(?=[A-Z])')]),
    ('gor_words', '고론탈로어', [stem('Botu', '돌 (Botuh·Botun 제외)', r'BOTU(?![HN])'), stem('Bongo', '코코야자', r'BONGO'),
                                stem('Huidu', '산', r'HUIDU'), stem('Bulalo', '호수', r'BULALO')]),
    # final diphthongs spelt the Dutch way in Minahasa and Bolaang Mongondow names (Mongondow, Kinilow, Kalasey)
    ('sulut_ow', '미나하사·몽온도우 지명 철자', [('-ow · -ey', '끝소리 철자 (Ci- 낱말 제외)', W + r'(?!CI)[A-Z]*(OW|EY)\b')]),
    ('minahasa', '미나하사어', [('Wangko', '큰', r'WANGKO'), ('Weru', '새 (이름 맨 앞 제외)', r'[A-Z\s]WERU\b'), word('Amian', '북')]),
    # Makassarese/Bugis n+r cluster (Anrong, Enrekang, Cenrana); Javanese -nrejo (Mangunrejo) is excluded
    ('nr', '마카사르·부기스어 소리', [('-nr-', '모음 사이 n+r (-nrejo 제외)', r'(?<=[AEIOU])NR(?!EJO)(?=[AEIOU])')]),
    # Bugis definite marker -e after a stem in -o/-i (Bululoe, Dua Boccoe, Bulie)
    ('bugis_e', '부기스어', [('-oe · -ie', '정관사 -e (다섯 글자 이상 단어 끝)', r'[A-Z]{3,}(OE|IE)\b')]),
    # Bugis ri- + direction, standing as its own word (Lalabata Riaja / Rilau, Pitu Riase / Riawa)
    ('bugis_ri', '부기스어', [('Riaja · Rilau · Riase · Riawa · Riattang', '방향어 (ri = ~에)',
                             W + r'RI(AJA|LAU|ASE|AWA|T?TENGNGA|ATTANG)\b')]),
    ('salu', '토라자·마마사·카일리어', [stem('Salu-', '강·개울 (Salun·Salut 제외)', r'SALU(?![NT])')]),
    # glottal stop written as an apostrophe before a consonant (Toraja, Makassar, Mandar)
    ('glottal', '토라자·마카사르·만다르어 소리', [("a'b · ka'do", "' 뒤에 자음 (성문 폐쇄음)", r"[AEIOU]['`][B-DF-HJ-NP-TV-Z]")]),
    # Javanese/Sundanese cardinal directions as the last word of a village name: Ajibarang Kulon, Bantar Kidul
    ('jawa_arah', '자와·순다어', [word('Kulon', '서'), word('Wetan', '동'), word('Lor', '북'), word('Kidul', '남')]),
    # Javanese hamlet/quarter names (Kauman = mosque quarter; https://wikiwand.com/en/Kauman)
    ('jawa_desa', '자와어', [word('Kauman', '모스크 마을'), word('Krajan', '마을 중심'), word('Kepatihan', '파티 관저 마을'),
                           word('Wates', '경계'), word('Jetis', '마을 이름'), word('Banaran', '마을 이름'),
                           word('Dawuhan', '보·둑'), word('Babadan', '개간지'), word('Gedangan', '바나나 마을')]),
    # Javanese stop + l/r onsets. Option: move Tl-/Ml- here from jawa_ng (combined 92%, 284 names), but jawa_ng then drops 76% -> 73%
    ('jawa_cl', '자와어', [stem('Gl- · Wr- · Jr- · Cl- · Jl-', '자음+l·r 첫소리', r'(GL|WR|JR|CL|JL)(?=[AEIOU])')]),
    ('curah', '동부 자와 지명', [stem('Curah', '쏟아지는 물', r'CURAH')]),
    ('sunda2', '순다어', [stem('Babakan', '새 분촌', r'BABAKAN'), stem('Parakan', '완만한 여울', r'PARAKAN'),
                        stem('Bantar', '평탄한 여울', r'BANTAR'), stem('Negla', '탁 트인 곳', r'NEGLA'),
                        stem('Pabuaran', '마을 이름', r'PABUARAN')]),
    ('sunda_end', '순다어', [('-manah · -luyu · -mekar', '마음 · 어울림 · 피어남 (붙여 쓴 것만)', r'(?<=[A-Z])(MANAH|LUYU|MEKAR)\b')]),
    ('reja', '반유마스·순다어', [('-reja', '번영 (붙여 쓴 것만)', r'(?<=[A-Z])REJA\b')]),
    ('udik', '람풍·순다 지명', [word('Udik', '상류')]),
    ('mudik', '미낭·잠비 말레이어', [word('Mudik', '상류 쪽'), word('Mudiak', '상류 쪽')]),
    # Minang/Jambi Malay: final -a became -o (muara > muaro); Minang numerals
    ('minang_o', '미낭·잠비 말레이어', [word('Muaro', '강어귀'), word('Tuo', '옛'), word('Mudo', '새'), word('Duo', '2'),
                                    word('Tigo', '3'), word('Ampek', '4'), word('Limo', '5'), word('Anam', '6'),
                                    word('Tujuah', '7'), word('Salapan', '8'), word('Nan', '~인 (관계사)')]),
    ('taba', '븡쿨루·남수마트라 고지대어', [word('Taba', '마을'), word('Tebat', '둑·양어 못'), word('Keban', '마을 이름'),
                                        word('Bingin', '반얀나무')]),
    ('riau_bagan', '리아우 말레이어', [word('Bagan', '어로 기지'), word('Sialang', '꿀벌 나무')]),
    ('batak_par', '바탁어', [stem('Par-', '접두사 (자음 앞)', r'PAR(?=[BCDFGHJKLMNPSTW])')]),
    ('pakpak', '팍팍·싱킬어', [('Lae', '물·강 (뒤에 이름이 이어질 때)', W + r'LAE\s')]),
    # ---- 75-85% (weak, shown with their %): cut in round 2 only for falling short of 85%, with the
    # spread rule met (>= 20 names, 8 districts, 3 regencies) ----
    ('wangi', '자와·순다어', [('-wangi', '향기로운 (붙여 쓴 것만)', r'(?<=[A-Z])WANGI\b')]),
    ('jawa_kampung', '자와어', [word('Pakis', '고사리'), word('Dukuh', '촌락'), word('Bakalan', '자와 마을 말'),
                              word('Gondang', '자와 마을 말'), word('Gayam', '가얌 나무')]),
    ('simalungun', '시말룽운 씨족명', [word('Purba', '씨족명'), word('Saragih', '씨족명'), word('Damanik', '씨족명'),
                                   word('Sinaga', '씨족명'), word('Girsang', '씨족명')]),
    ('baringin', '미낭·바탁어', [word('Baringin', '반얀나무')]),
    ('iah', '미낭·아체어 소리', [('-iah', '끝소리', r'IAH\b')]),
    ('pekan', '말레이어 (북수마트라·리아우)', [word('Pekan', '장터')]),
    ('ulak', '남부 수마트라 말레이어', [word('Ulak', '소용돌이')]),
    ('kemang', '남부 수마트라 말레이어', [word('Kemang', '크망 망고나무')]),
    ('pagar', '남부 수마트라 말레이어', [word('Pagar', '울타리')]),
    ('menang', '남부 수마트라 말레이어', [word('Menang', '이긴')]),
    ('aun', '다완어 (티모르) 지명', [('-aun', '끝소리 (Daun 같은 낱말도 걸림)', r'AUN\b')]),
    ('gor_aa', '고론탈로 지명', [('-aa', '끝소리', r'AA\b')]),
    ('lango', '고론탈로·북술라웨시 지명', [('-lango', '끝소리', r'LANGO\b')]),
    ('dd', '부기스·카일리어 소리', [('dd', '겹자음 (단어 안)', r'(?<=[A-Z])DD')]),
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
        # where the names with it are, region by region (% of the weight, 1% and up): the map shades these
        dist = {g: round(v / total * 100) for g, v in weights.most_common() if v / total >= .005}
        table.append((pid, tier, round(share * 100), '+'.join(islands or group), n,
                      ', '.join(f'{g} {v / total * 100:.0f}%' for g, v in weights.most_common(5))))
        if tier != 'dropped':
            patterns.append(dict(id=pid, lang=lang, words=[dict(text=t, ko=k, rx=r) for t, k, r in words],
                                 regions=list(group), pct=round(share * 100), tier=tier, names=n, dist=dist,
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
