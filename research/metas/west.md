# West group (Sumatra + Java): new name metas

Researcher: west. Regions: aceh, sumut, sumbar, riau, jambi, sumsel, babel, bengkulu, lampung, banten, jabar, jateng, diy, jatim.
Method: I mined whole words, word prefixes (3–6 letters) and word suffixes (3–5 letters) over every name in places.json. For each one I scored the best group of ≤3 adjacent regions with `hints.best_group`. I kept those that point into the west group with ≥85% share and spread of ≥8 districts and ≥3 regencies, then ranked them by names that no existing pattern covers. I followed up with targeted lists per language (Acehnese, Gayo/Alas, Batak sub-groups, Nias, Minang, Kerinci, Rejang/Besemah, Komering/Lampung, Riau, Bangka, Sundanese, Banyumasan, Javanese, Madurese/Pendalungan, Tengger). Every finalist below was re-run through `tools/score_pattern.py`. Scripts are in /tmp/meta/west/ (lib.py, mine.py, final.py, island.py).

"new" means names that no existing PATTERNS entry matches. Overlap between my own candidates is not removed from it.

## 1. Accepted candidates

| # | shown to player | Korean gloss | language (KO) | regex | share | group | names | dist | regencies | new | meaning source |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Kulon · Wetan · Lor · Kidul | 서 · 동 · 북 · 남 | 자와·순다어 | `W(KULON\|WETAN\|LOR\|KIDUL)\b` | 95% | jatim+jateng+jabar | 629 | 291 | 66 | 515 | https://www.idntimes.com/life/education/arti-arah-mata-angin-dalam-bahasa-jawa-00-98756-h110m2 (lor/ler north, wetan east, kidul south, kulon west) |
| 2 | Kauman · Krajan · Kepatihan · Wates · Jetis · Banaran · Dawuhan · Babadan · Gedangan | 자와 마을 구역 이름 | 자와어 | `W(KAUMAN\|KRAJAN\|KEPATIHAN\|DAWUHAN\|BABADAN\|JETIS\|BANARAN\|WATES\|GEDANGAN)\b` | 95% | jatim+jateng+diy | 163 | 130 | 54 | 160 | Kauman: https://wikiwand.com/en/Kauman ("a village name used ... in Central and East Java" for the pious-Muslim quarter by the mosque). Others: meaning unconfirmed; the evidence is concentration (130 districts, 54 regencies). |
| 3 | Gl- · Wr- · Jr- · Cl- · Jl- | 자음+l·r 첫소리 | 자와어 | `W(GL\|WR\|JR\|CL\|JL)(?=[AEIOU])` | 92% | jatim+jateng | 129 | 104 | 40 | 120 | Sound rule: Javanese native words allow a stop + l/r onset (Glagah, Wringin, Jrebeng, Clumprit, Jlagran), which Malay names lack. No source fetched; the concentration is wide (104 districts). |
| 4 | Curah | 쏟아지는 물(골짜기) | 동부 자와(판달룽안) 지명 | `W CURAH` | 100% | jatim | 22 | 18 | 8 | 21 | KBBI curah = "banyaknya air ... yang turun (tercurah)" https://kbbi.web.id/curah. Its sense as a toponym is unconfirmed. All hits are in the Tapal Kuda (Probolinggo 5, Jember 5, Situbondo 5, Bondowoso 3, Pasuruan, Lumajang), so it narrows Jatim to its eastern horn. |
| 5 | Babakan · Parakan · Bantar · Negla · Pabuaran | 새 분촌 · 여울 · 여울 · 탁 트인 곳 · (뜻 미확인) | 순다어 | `W(BABAKAN\|PARAKAN\|BANTAR\|NEGLA\|PABUARAN)` | 93% | jabar+banten+jateng | 171 | 119 | 41 | 169 | Rigg, A Dictionary of the Sunda Language https://en.wikisource.org/wiki/A_Dictionary_of_the_Sunda_language/B ("Babakan, a sub-village ... come off as a colony from some other village"; "Bantar, a fall in the course of a river where the water runs over a smooth bottom"), …/P ("Parakan, a place in a river which has a gentle slope ..."), …/N ("Négla, visible from a distance"). KBBI babakan (Sd) "dusun yang baru" https://kbbi.web.id/babakan. Pabuaran: meaning unconfirmed. |
| 6 | -manah · -luyu · -mekar (붙여 쓴 것만) | 마음 · 어울림 · 피어남 | 순다어 | `(?<=[A-Z])(MANAH\|LUYU\|MEKAR)\b` | 97% | jabar+banten | 140 | 108 | 24 | 89 | saluyu = "in agreement" https://kaikki.org/dictionary/Sundanese/meaning/k/ka/kateusaluyuan.html. manah (lemes "heart") and mekar ("bloom"): meaning not confirmed from a fetched source. The joined-ending rule carries the evidence: Sukamanah, Margaluyu, Wanamekar. Note that Mekar- at the START is national (41%), so only the joined ending works. |
| 7 | -reja (붙여 쓴 것만) | 번영 (-rejo의 a형) | 반유마스·순다어 | `(?<=[A-Z])REJA\b` | 95% | jateng+jabar | 51 | 32 | 13 | 35 | Sound/spelling rule: Banyumasan and Sundanese keep a where Javanese writes o (-reja vs -rejo). Hits: Cilacap 17, Brebes, Purbalingga, Tegal, Subang, Kebumen, so it narrows to western Jateng / eastern Jabar. Meaning per jawa_o (-rejo). |
| 8 | Udik | 상류 | 람풍·순다·브타위 지명 | `W UDIK\b` | 100% | lampung+jabar+banten | 28 | 21 | 12 | 21 | KBBI udik = "bagian hulu sungai" https://kbbi.web.id/udik |
| 9 | Mudik · Mudiak | 상류 쪽 | 미낭·잠비·븡쿨루 말레이어 | `W(MUDIK\|MUDIAK)\b` | 92% | sumbar+jambi+bengkulu | 31 | 21 | 10 | 25 | KBBI mudik = "(berlayar, pergi) ke udik (hulu sungai, pedalaman)" https://kbbi.web.id/mudik. Udik and Mudik split cleanly: Udik is Lampung or Sunda, Mudik is Minang, Jambi (Kerinci) or Bengkulu. |
| 10 | Muaro · Tuo · Mudo · Duo · Tigo · Ampek · Limo · Anam · Tujuah · Salapan · Nan | 강어귀 · 옛 · 새 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · ~인(관계사) | 미낭·잠비 말레이어 (a→o) | `W(MUARO\|TUO\|MUDO\|TIGO\|DUO\|LIMO\|AMPEK\|ANAM\|TUJUAH\|SALAPAN\|NAN)\b` | 91% | sumbar+jambi | 113 | 60 | 22 | 76 | Minang numerals duo, tigo, ampek, limo, anam, tujuah, salapan https://www.languagesandnumbers.com/how-to-count-in-minangkabau/en/min/. Sound rule: final Malay -a becomes -o in Minang and Jambi Malay (muara→muaro, tua→tuo, muda→mudo). |
| 11 | Taba · Tebat · Keban · Bingin | 마을(?) · 둑·양어 못 · (뜻 미확인) · 반얀나무(?) | 븡쿨루·남수마트라 고지대어 (르장·스라와이·브스마) | `W(TABA\|TEBAT\|KEBAN\|BINGIN)\b` | 91% | bengkulu+sumsel+sumbar | 81 | 51 | 20 | 69 | KBBI tebat = "bendungan / kolam ikan" https://kbbi.web.id/tebat. Taba appears in Rejang village names (Taba Anyar, Taba Penanjung) https://en.wikipedia.org/wiki/Rejang_people, but its meaning is unconfirmed. Keban and Bingin: meaning unconfirmed (Bingin is probably a short form of beringin). The concentration is wide on its own: Bengkulu Tengah, Kepahiang, Lubuklinggau, Lahat, Bengkulu Selatan/Utara, Musi Rawas, Rejang Lebong, Seluma. |
| 12 | Bagan · Sialang | 어로 기지·선착장 · 꿀벌 나무 | 리아우 말레이어 | `W(BAGAN\|SIALANG)\b` | 89% | riau+jambi+sumut | 83 | 46 | 24 | 72 | KBBI bagan (ark.) "pangkalan; tempat berlabuh" and drying-rack poles https://kbbi.web.id/bagan. KBBI sialang = "sarang lebah di hutan" / pokok sialang = "pohon yang disukai lebah" https://kbbi.web.id/sialang. Weighted toward Rokan Hilir (Bagansiapiapi coast). |
| 13 | Par- (자음 앞) | 바탁어 접두사 | 바탁어 | `W PAR(?=[BCDFGHJKLMNPSTW])` | 88% | sumut | 145 | 68 | 15 | 102 | Toba/Angkola prefix par- (Pardomuan "meeting place", already in batak2; Parbaju, Parsoburan, Parlombuan). No separate source fetched; it is spread over 68 districts. The rule needs no exception. Outside hits: Lampung Pardasuka (≈7%), Madura Parseh. |
| 14 | Janji · Pagaran · Onan | (뜻 미확인) · 마을(미확인) · 장터 | 바탁어 (토바·만다일링) | `W(JANJI\|PAGARAN\|ONAN)\b` | 100% | sumut | 75 | 36 | 11 | 64 | Onan = market (Balige "onan (market)") https://www.scitepress.org/PublishedPapers/2018/100808/100808.pdf. Janji and Pagaran: meaning unconfirmed, but they score 100% in sumut across 11 regencies. Best added to batak2 (combined 99%, 333 names). Caution: Onan is mostly Onan Runggu. |
| 15 | Lae (뒤에 이름이 이어질 때) | 물·강 | 팍팍·싱킬어 | `W LAE\s` | 96% | aceh+sumut | 29 | 14 | 4 | 28 | Dairi-Pakpak "bataŋ laé" = river (water, river), ACD https://acd.clld.org/values/18147-8e1b91e96ee29677a2379daf95936563-1. It narrows to Dairi, Aceh Singkil and Subulussalam. A bare "Lae" (Sulsel Lae-Lae) is excluded by the space rule. |
| 16 | Hili (Hilir·Hilia·Hilie 제외) · Ono- · Bawo- | 언덕 · 자손 · 언덕 | 니아스어 | `HILI(?![RAE])\|W(ONO\|BAWO)(?=[A-Z])` | 99% | sumut | 216 | 37 | 5 | 102 | Bawomataluo = "Sun Hill" https://en.wikipedia.org/wiki/Bawomataluo_village. Ono Niha = "descendants of humans" https://en.wikipedia.org/wiki/Nias_people. This REPLACES the nias regex: Hili anywhere in the word catches Orahili, Sisarahili, Lahusa-style joins (+51). The A/E exceptions drop Minang Hilia/Hilie (hilir). Spread: all 5 Nias regencies. |
| 17 | Keude · Teungoh · Rayeuk · Baro · Baroh · Tunong · Teupin · Ie · Lhee · Drien · Tanoh · Buloh · Ujong | 시장 · 가운데 · 큰 · 새 · 해안 쪽 · 내륙 쪽 · 나루 · 물 · 3 · 두리안 · 땅 · 대나무 · 끝 | 아체어 | `W(KEUDE\|TEUNGOH\|RAYEUK\|BARO\|BAROH\|TUNONG\|TEUPIN\|IE\|LHEE\|DRIEN\|TANOH\|BULOH\|UJONG)\b` | 99% | aceh | 102 | 25 | 8 | 73 | GATITOS ace–en list https://huggingface.co/datasets/FrancophonIA/gatitos/raw/main/data/ace_en.tsv: rayeuk "big", baroh "north", tunong "south", ie "water", lhee "three", tanoh "land". Sound rule: Malay -ah → Acehnese -oh (tanah→tanoh, buluh→buloh, tengah→teungoh), -ung → -ong (ujung→ujong). Keude, teupin, drien: meaning unconfirmed. Can be appended to `aceh` (combined 100%, 326 names). |
| 18 | (add to `lampung`) Balak · Lunik | 큰 · 작은 | 람풍어 | `W(BALAK\|LUNIK)\b` | 89% alone; `lampung` goes 85%→86% with them | lampung | 15 | 11 | 7 | 13 | Meaning unconfirmed from a fetched source (Lampung balak "big" / lunik "small" is widely cited, but I could not open a dictionary). Small add-on only. |
| 19 | (add to `karo`) Namo | 깊은 웅덩이(미확인) | 카로어 | `W NAMO\b` | 97% alone; `karo` 95%→96% | sumut | 21 | 7 | 2 | 16 | Meaning unconfirmed. Only 2 regencies (Deli Serdang, Langkat), so it is acceptable only as an add-on to karo, not on its own. |
| 20 | (fix to `jawa_o`) joined forms only | — | 자와어 | `W(SUKO\|WONO\|MOJO\|PURWO)(?=[A-Z])\|(?<=[A-Z])(REJO\|HARJO)\b` | 66% → 77% | jatim+jateng | 1791 | 616 | 67 | 0 | Transmigrant trap fix (see §5): written separately ("Sido Rejo", "Margo Mulyo"), the same elements are mostly outside Java. Show it as "(붙여 쓴 것만)", like Lamo-. |

## 2. Python tuples for tools/hints.py PATTERNS

```python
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
    ('aceh2', '아체어', [word('Keude', '시장'), word('Teungoh', '가운데'), word('Rayeuk', '큰'), word('Baro', '새'),
                       word('Baroh', '해안 쪽'), word('Tunong', '내륙 쪽'), word('Teupin', '나루'), word('Ie', '물'),
                       word('Lhee', '3'), word('Drien', '두리안'), word('Tanoh', '땅'), word('Buloh', '대나무'),
                       word('Ujong', '끝')]),
```
Edits to existing patterns:
```python
    # nias: replace
    ('nias', '니아스어', [('Hili', '언덕 (Hilir·Hilia·Hilie 제외)', r'HILI(?![RAE])'),
                        stem('Ono-', '자손', r'ONO(?=[A-Z])'), stem('Bawo-', '언덕', r'BAWO')]),
    # batak2: append
    word('Janji', '약속'), word('Pagaran', '마을'), word('Onan', '장터'),
    # lampung: append
    word('Balak', '큰'), word('Lunik', '작은'),
    # karo: append
    word('Namo', '깊은 웅덩이'),
    # jawa_ng: optionally drop Tl-·Ml- (into jawa_cl); jawa_ng falls 76% -> 73% (Ng + Kedung alone)
    # jawa_o: joined forms only
    ('jawa_o', '자와어', [stem('Suko-', '기쁨', r'SUKO(?=[A-Z])'), stem('Wono-', '숲', r'WONO(?=[A-Z])'),
                        stem('Mojo-', '마자나무 열매', r'MOJO(?=[A-Z])'), stem('Purwo-', '처음', r'PURWO(?=[A-Z])'),
                        ('-rejo · -harjo', '번영 (붙여 쓴 것만)', r'(?<=[A-Z])(REJO|HARJO)\b')]),
```
(aceh2 can instead be appended to `aceh`: combined 100% aceh, 326 names. minang_o and mudik can merge: 90% sumbar+jambi, 144 names.)

## 3. Rejected candidates

Java / Sunda / Madura
- Mekar- at the start: 41%. National vocabulary (Mekar Sari in Kalbar, Riau, Kalsel). Only the joined ending works (#6).
- joined -jaya: 74% jabar+banten. Sumsel/Lampung transmigrant Srijaya, Sukajaya.
- joined -mulya: 89% alone, but the brief lists Mulya as plain vocabulary; with #6 it falls to 88%. It overlaps w_suka 33 and appears in transmigrant Trimulya, Sukamulya (Lampung, Jambi).
- -wangi: 83%. Banyuwangi (jatim), Jatiwangi (Sumbawa).
- Sindang: 74%. Lampung and Kaltim Sindang Sari.
- Kadu (Banten durian): 59–61%. Sumba Kadu, Madura Kadur.
- Pasir- joined: 72% (Kalbar, Jatim).
- Marga-: 84% jabar+banten+lampung. Lampung "marga" is a clan unit; borderline, dropped.
- Sida- 51%, Wana- 69%, Purwa- 76% (Sunda a-forms): Bali and Lombok share Wana-/Sida-.
- Hurip/Galih/Asih/Rahayu/Hegar endings: 63%.
- Kaler (Sundanese north): 83% Bali. Balinese uses the same word, so it does not point to Sunda.
- EU digraph: 49%. Split between Aceh and Sunda, which are not adjacent. Aceh CVeu- start: 82%; 87% only with the non-letter exceptions REUH/LIS/SI.
- Madurese Daja/Daya: adding Daya drops `madura` from 100% to 63% (Lombok Sasak daya, Lampung Budi Daya). Apostrophe names (Ko'ol, Paka'an): 40%, Toraja/Sumbawa share it. Bh/Dh/Jh: 30%. Final -ih/-uh/-oh: 18%. -ean: 43% (Batak Pardamean). Geminates: already `dbl`, Bugis-dominated. Aeng (Madurese water): 59% Sulsel (-aeng). Contracted Bung-/Jung-/Lang-: 30%.
- Tengger (Tengger Kidul/Kulon...): 5 names, a toponym. Osing (Banyuwangi): no letter signal found.
- Other Javanese clusters: Pl- 64%, Bl- 64% (Aceh Blang, Bali), Kl- 68%, Kr- 57%, Gr- 64% (Kaltim Grogot), Br- 32%, Pr- 30%, Tr- 42% (Tri- transmigrant), Sr- 38% (Sri- transmigrant), Dr- 76%.
- Single Javanese words: Kebon 45%, Tambak 33%, Dukuh 86% (19 names), Gondang 72%, Gayam 68%, Pakis 100% (17 names), Sawahan 41%, Bakalan 82%. Too few or spread; Kauman/Krajan… are kept as set #2.
- Jati- 87% jabar+jatim+jateng: plain vocabulary (teak).
- Randu-, Pucang-, Kerto-, Plosok-, Wringin-/Bringin- (≈90–100%, 20–40 names each): fragments and vocabulary without a stated rule. Wr- is covered by #3.

Sumatra
- Si- (Batak article): 19–49%. Shared with Sido-/Simpang/Sindang.
- Sima-/Siman-/Sih-/Sibo-: Batak clan-name fragments with no rule, 86–100%. Par- (#13) is the rule-based version.
- Purba/Saragih/Damanik/Sinaga/Girsang (Simalungun clans): 75%. Purbalingga in Jateng.
- Sayur: a toponym (Sayur Matinggi) plus Pematang Siantar "Kebun Sayur".
- Lobu 60%, Banua 44%, Kuta 47% (Bali), Saba 48%, Baringin 78%, Paya 74%, Pulo 46%, Matang 63% (Kalbar), Lam- (Acehnese "in") 42%.
- Kwala (old spelling of Kuala): 100% sumut, but only 16–18 names. Near miss on spread, worth a retry if more districts get coverage.
- Nias Z / KH spelling: 47–67%. Ngada/Flores also writes Z; Javanese -kharjo matches KH.
- Gayo (Kute, Wih, Bur, Pegasing): there are NO game districts in Aceh Tengah, Bener Meriah or Gayo Lues. Alas Lawe/Kute: 9 names, 2 districts.
- Minang finals -uang/-uak/-uik: 38–72% (Bugis, Timor, Kaltim). -iah: 81% sumut. Ateh/Baruah/Tangah: too few.
- Pagar 75%, Pasar (first word) 53%, Durian 55%, Datar 40%, Pondok 34%, Napal 75%, Ulak 80%, Kemang 82%, Rantau 59%, Pangkalan 56%, Sei 61%, Pekan 79%, Parit 47% (Kalbar), Kubu 61%.
- Lebar: 98% sumsel+bengkulu+jambi, but plain vocabulary ("wide"). Sukarami: 97%, a toponym repeated. Ibul: 93%, 15 names. Punggung, Rena, Buay: <10 names.
- Batin/Bathin (Lampung title): 88% alone, but Riau/Jambi "Bathin" pulls `lampung` down to 75–77% when added.
- Negeri: 72%. Sinar: 72%. Bumi: 49%. Sugih: 70%. Tulung: 91% but 17 names, meaning unconfirmed. Menang: 86%, vocabulary.
- Meranti: 88%, vocabulary (tree). Bagan is kept with Sialang.
- Bangka: Aik 70–75% (Sasak aik in Lombok, only 2 districts in Babel). Pangkal: 66%. Kampong/Tanjong: 73% with Aceh.
- Kerinci: Siulak, Hiang, Kayu Aro, Lopak/Kasang/Kuamang/Debai are toponyms (88% jambi+riau, but they repeat local places).

## 4. Regions still without a narrowing meta
- **babel**: only `w_air` (Air 28% babel) and generic Malay words. Tried Aik, Pangkal, Kampong/Tanjong, Bangka -e finals, and the uncovered list (287 names). Nothing concentrated and spread.
- **Gayo/Alas (aceh interior)**: no Gayo regency in the game data. Alas (Aceh Tenggara) has too few names.
- **Kerinci (jambi)**: covered only through Koto (minang), Mudik (#9) and Renah. No Kerinci-only letter pattern.
- **Komering/Ogan/Palembang (sumsel)**: Taba/Tebat (#11) covers the western highlands (Lahat, Musi Rawas, Lubuklinggau). The OKU/OKI lowlands have only Buay (9 names) and Lampung-like Negeri/Gedung. They also hold many transmigrant Javanese names.
- **Madura vs mainland Jatim**: `madura` (Laok/Daja) stays the only clean Madurese signal. Curah (#4) gives the Pendalungan eastern horn. Osing and Tengger: nothing.
- **banten vs jabar**: Sundanese metas cover both. Kadu, the best Banten-leaning word, fails on Sumba Kadu.

## 5. Transmigrant trap: measured
- Joined Javanese elements are 80% Java: `(?<=[A-Z])(REJO|MULYO|HARJO)\b` gives java 80%, sumatra 15%.
- The SAME elements written as separate words are mostly outside Java: `\s(REJO|MULYO|HARJO)\b` gives sumatra 57%, kalimantan 17%, java 22%; `W(SIDO|MARGO|SUKO|WONO|PURWO|TRI)\s` gives sumatra 61%, kalimantan 19%, java 10%. Spellings like Margo Mulyo, Sido Rejo and Tri Karya Jaya are a transmigrant (Lampung, Sumsel, Jambi, Bengkulu, Kaltim) signal, not a Java signal.
- Per element: Sido- 35% (lampung 14%), Margo- 47% lampung+sumsel, Tri- 32% lampung+sumsel, -mulyo 61% (lampung 18%).
- None of the accepted Java metas is hurt by transmigrant names: Kulon/Wetan/Lor/Kidul has sumsel 2%, #2 has lampung 2% (Wates), #3 has no Lampung hits, and the Sundanese sets have ≤2% Lampung.
- Recommendation: make `jawa_o` joined-only (#20, 66%→77%). If the game ever shows a hint about it, add a player note: "Javanese words written apart (Sido Rejo) → probably a transmigrant village in Sumatra/Kalimantan".
