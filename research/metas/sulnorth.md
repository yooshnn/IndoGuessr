# sulnorth: sulut · gorontalo · sulteng · malut

Method: I loaded the names from places.json the same way score.py does, then mined every word, word-initial 2-5-gram, word-final 2-5-gram and internal 2-4-gram (`/tmp/meta/sulnorth/mine.py`). I ran best_group on each and kept anything at 60% or more that touched my regions with at least 5 districts and 3 regencies. I also read through the uncovered-name lists for all four regions (`unc_*.txt`). I tested hand-built rules (infixes, Dutch-era spellings, final consonants, reduplication) and checked the words for water, river, stone, mountain, lake, village, big, new and north in each language. Every finalist was run through score.py. Final numbers come from `/tmp/meta/sulnorth/final.py`.

Data note: the game data has **no Sangihe or Talaud districts**. sulut is only Minahasa, Bolaang Mongondow, Manado, Bitung and Tomohon. malut has only 5 regencies (Ternate, Tidore, Halbar, Halut, Haltim), so the 3-regency spread rule is hard to meet there.

## 1. Accepted candidates

"New" means names inside the group that no existing pattern already matches.

| shown to player | Korean gloss | language (ko) | regex | share | group | names | districts | regencies | new | source |
|---|---|---|---|---|---|---|---|---|---|---|
| Ogo- · Ue- · Uwe- · Baho- · Paisu- | 물 | 중부 술라웨시 여러 언어 (토톨리·파모나·붕쿠·방가이) | `W(OGO\|UE\|UWE\|BAHO\|PAISU)` | **94.7%** strong | sulteng | 69 (63 in) | 41 | 11 | 63 | Totoli ogo = air: https://id.wikipedia.org/wiki/Bahasa_Totoli ; Bare'e (Pamona) uwe = air (also "uwe bangke"; the data has Uebangke): https://sukubaree.wordpress.com/2020/06/25/kamus-orang-to-ampana-baree-taa/ ; Bungku baho = "water", a geographic marker: https://spaj.ukm.my/ajehh/index.php/ajehh/article/view/390 ; Banggai paisu = water: https://kaweah.freedombox.rocks/kiwix/wiktionary_en_all_maxi_2023-04/paisu |
| Gam- · Soa (merge into existing `ake`) | 마을·나라 / 마을 구역 | 테르나테·할마헤라어 | `W(GAM(?![AEIOUBP])\|SOA(?![KL]))` | **97.9%** strong (ake+Gam+Soa together 97.85%, 49 names) | malut | 28 (27 in) | 14 | 3 (Tidore, Halbar, Halut) | 27 | "Kie Gam Lamo" = "negeri yang besar" in Ternate: https://www.goodnewsfromindonesia.id/2023/02/23/keagungan-gunung-gamalama-yang-memeluk-pulau-ternate ; soa = "ward, quarter, hamlet": https://encyclopedia.com/humanities/encyclopedias-almanacs-transcripts-and-maps/ternatantidorese |
| Ilo- · Pilo- · Ino- · Pino- (joined only) | 과거형 접사 첫소리 | 고론탈로·몽온도우어 | `W P?(ILO\|INO)(?=[A-Z])` | **89.7%** strong | gorontalo+sulut | 57 (47 in) | 29 | 8 | 46 | In Gorontalo the infix -il- means past time and l-prefixes mark completed action: https://ejurnal.ung.ac.id/index.php/JPI/article/download/596/547 . That Ilo-/Pilo- are the past forms of o-/po-, and Ino-/Pino- the Mongondow -in- forms, is my inference (no direct source found). The concentration is strong and wide even without it. |
| -ow · -ey (word end; Ci- words excluded) | 끝소리 철자 (이중모음) | 미나하사·몽온도우 지명 | `W(?!CI)[A-Z]*(OW\|EY)\b` | **87.4%** strong | sulut | 34 (30 in) | 20 | 11 (all Minahasa and all Bolmong regencies) | 26 | Sound/spelling rule: final diphthongs written Dutch-style (Mongondow, Kinilow, Kalasey, Makawidey). No written source found. The evidence is spread: 11 of 11 sulut regencies with data, and nowhere else except Kaltim (Telemow, Sandeley). Without the Ci- exclusion it drops to 82% because of Sundanese Cijurey and Ciwidey. |
| Wangko · Weru (not at name start) · Amian | 큰 · 새 · 북 | 미나하사어 | `WANGKO\|[A-Z\s]WERU\b\|\bAMIAN\b` | **87.9%** strong | sulut | 26 (23 in) | 19 | 5 | 23 | Tombulu: Amian = North; "Opo Wailan Wangko" = God Almighty (wangko = great): https://en.wikipedia.org/wiki/Tombulu_language ; Tonsea weru = new: https://acd.clld.org/values/1081-22af645d1859cb5ca6da0c484f1f37ea-1 . The exception is a letter rule: Javanese Weru stands first (Weru Kidul, Weru Lor), while Minahasa uses it as a following word (Tateli Weru, Girian Weru). Remaining outside hits: Kwangko (Sumbawa), Tlogoweru, Tegalweru. |
| Botu · Bongo · Huidu · Bulalo | 돌 · 코코야자 · 산 · 호수 | 고론탈로어 | `W(BOTU(?![HN])\|HUIDU\|BULALO\|BONGO)` | **91.3%** strong | gorontalo | 26 (23 in) | 15 | 5 | 20 | botu = stone: https://asjp.clld.org/languages/GORONTALO.txt ; bongo = coconut: https://en.wikipedia.org/wiki/Gorontalo_language ; Danau Limboto = "Bulalo lo Limutu": https://www.goodnewsfromindonesia.id/indonesiana/legenda/legenda-bulalo-lo-limutu-dari-gorontalo-yang-menjadi-asal-usul-danau-limboto ; huidu = mountain is not confirmed by a dictionary (peaks are named "Huidu …", e.g. https://www.gunungbagging.com/?p=608). Botuh and Botun are excluded because of Kalbar Botuh and Sumut Botung. |

Coverage of each region's names, weighted like the game (existing patterns, then existing plus the accepted ones):
- sulut: 4.4% to 10.0%
- gorontalo: 13.5% to 18.5%
- sulteng: 3.4% to 6.4% (7.8% with the optional Kaili v below)
- malut: 9.4% to 16.4%

These are my own name-weighted figures. They will not match the percentages in the brief.

### Optional / near-miss (strong share, spread a little short)
| shown | gloss | regex | share | names | in-group names | districts | regencies | source |
|---|---|---|---|---|---|---|---|---|
| v (between vowels, or v+a/o/u/e at word start) · Ngata | v 소리 · 마을 | `(?<=[AEIOU])V[AEIOU]\|W V[AOUE]\|W NGATA` | 89.5% sulteng | 23 | **16** (< 20) | 13 | 5 | Kaili has a real [v] (no f); ngata = kampung; uve = air; vatu = batu: https://www.kaililedo.org/sites/www.kaililedo.org/files/uploads/tata-bahasa-kamus.pdf |

Kaili v keeps V-I out on purpose, so that Roman numerals (VI, IV) are not caught. Adding Boya and Oge (Boyaoge, Jono Oge, Loli Oge) raises it to 31 names at 92%. But the Kaili-Ledo grammar glosses na-oge as 'banyak' and na-boya as 'gemuk', so the meanings of those two as place words are unconfirmed. I left them out. Recommendation: add only if the lead accepts 16 in-group names.

## 2. Python tuples for PATTERNS

```python
    # Central Sulawesi: the word for water in four languages (Totoli ogo, Pamona uwe, Bungku baho, Banggai paisu)
    ('sulteng_water', '중부 술라웨시 여러 언어', [stem('Ogo-', '물 (톨리톨리)', r'OGO'), stem('Ue- · Uwe-', '물 (파모나·모리)', r'(UE|UWE)'),
                                            stem('Baho-', '물 (붕쿠)', r'BAHO'), stem('Paisu-', '물 (방가이)', r'PAISU')]),
    # replaces the existing ake line: Ternate gam 'village, land' (Kie Gam Lamo), soa 'ward, hamlet'
    ('ake', '테르나테·할마헤라어', [stem('Ake', '물', r'AKE'), stem('Gam-', '마을·나라 (Gam 뒤 모음·b·p 제외)', r'GAM(?![AEIOUBP])'),
                                 stem('Soa', '마을 구역 (Soak·Soal 제외)', r'SOA(?![KL])')]),
    # Gorontalo -il- / Mongondow -in- past forms at the start of joined names
    ('gor_ilo', '고론탈로·몽온도우어', [stem('Ilo- · Pilo- · Ino- · Pino-', '과거형 접사 첫소리 (붙여 쓴 것만)', r'P?(ILO|INO)(?=[A-Z])')]),
    ('gor_words', '고론탈로어', [stem('Botu', '돌 (Botuh·Botun 제외)', r'BOTU(?![HN])'), stem('Bongo', '코코야자', r'BONGO'),
                                stem('Huidu', '산', r'HUIDU'), stem('Bulalo', '호수', r'BULALO')]),
    # final diphthongs spelt the Dutch way in Minahasa and Bolaang Mongondow names (Mongondow, Kinilow, Kalasey)
    ('sulut_ow', '미나하사·몽온도우 지명 철자', [('-ow · -ey', '끝소리 철자 (Ci- 낱말 제외)', W + r'(?!CI)[A-Z]*(OW|EY)\b')]),
    ('minahasa', '미나하사어', [('Wangko', '큰', r'WANGKO'), ('Weru', '새 (이름 맨 앞 제외)', r'[A-Z\s]WERU\b'), word('Amian', '북')]),
    # optional (spread short: 16 in-group names)
    # ('kaili', '카일리어', [('v', 'v 소리 (모음 사이·첫소리)', r'(?<=[AEIOU])V[AEIOU]|' + W + r'V[AOUE]'), stem('Ngata', '마을', r'NGATA')]),
```

## 3. Rejected (do not retry)

| candidate | result | why rejected |
|---|---|---|
| Rano- (Minahasa/Kaili/Tolaki water) | 42–55% sulut | Equally Tolaki/SE Sulawesi (Ranomeeto, Ranooha), plus Flores Ranokolo. sulut and sultra are not adjacent. |
| Minahasa -in- infix (Kina-/Pina-/Wina-/Rine-…) | 48–52% | Pinang, Kinantan, Winong (Java), Sinar, Kinali (Sumbar). No clean letter exception. |
| -aan / double vowels aa·oo·uu | 21–42% | Javanese/Banjar -aan (Pembataan, Undaan), Kalteng Baamang, Sundanese -oo-. |
| -aa word-final (Gorontalo Batudaa…) | 75% | Nias -anaa, Minang Rabaa, sultra. Not clean. |
| -hu final (Gorontalo Biluhu, Datahu) | 40–45% | Sultra, Kaltim, Sundanese Cidahu. Gorontalo is mostly covered by gor_sound already. |
| -lango | 78% | Meaning unknown, and Jatim/Kaltim hits. |
| Mo- verb prefix (Moto-/Mopo-/Moko-/Mogo-/Moo-) | 56–69% | Strong in sultra and Sumbawa (Motong, Mokong). Mol- is already gor_mol. |
| Mongondow final -g/-d/-ag (Modayag, Molobog, Togid) | 32–55% | Sundanese/Javanese -ag/-og/-ug (Grabag, Cigadog), Bali Kelod. |
| Ton-/Tom- (Tonsea, Tondano, Tompaso) | 61–71% | Toraja Tondok, Javanese Tondowulan. Ton[STW] is 100% but only 11 names. |
| Tum[ao]- (Tumaluntung, Tumobuy) | 59% | Sulsel, Riau, Nias. |
| Wale (house), Walewangko | 60% | Bugis Walenrang, Javanese Waled/Walen. |
| Sendangan, Kakas, Lembean/Kolongan, Paslaten, Tombatu, Motoling | 87–100% | One local toponym repeated (1–3 regencies). |
| Satu/Dua as Minahasa village split | 64% sulut | Plain vocabulary (banned). |
| Jiko (Ternate bay) | 100% sulut+malut | 5 names. |
| Kie (mountain), Ici (small), Dehe (cape), Sungi (new), Hate | 72–100% | 1–10 names each, and Kie also occurs in Timor. Kept out to keep Gam·Soa clean. |
| Gam- unrestricted | 32–46% | Aceh Gampong, Javanese Gambir/Gamping, Banjar Gambah. Kept only as Gam + consonant (not b/p). |
| F (Halmahera/Tidore) | 69% Timor | Timor dominates (Fatu, Oefeto). malut is only 9% of F names. |
| Ngofa- (Ternate "child") | malut 100%, 3 names | Too few. **Trap:** the existing jawa_ng regex Ng- claims Ngofabobawa, Ngofagita, Ngofakiaha, Ngidiho, Ngoali, Ngawet, Ngaon (malut) and Ngatabaru, Ngovi (sulteng). It is harmless overall (jawa_ng stays Java-heavy), but the lead may want to know. |
| Togo-/Toga-, Tugu-, Gura- (Halmahera) | 29–79% | Sultra Togo, Javanese Tugu, Sundanese Gura-. Spread is small. |
| Salu- (river, Kaili/Mandar/Toraja) | 76% sulbar+sulteng+sulsel | Belongs to sulbar/sulsel more than sulteng, and Kalimantan Saluang/Salumang. Could suit the sulsel/sulbar group. |
| Binanga/Binangga (river) | 79% | Batak Binanga is common in Sumut. |
| Lipu (village, Banggai/Gorontalo) | 61% | Sultra/Aceh Liput, Javanese Lipursari. |
| Bone- (sand) | 74–90% | It is the Bone regency name (Sulsel) plus Kaili Bone-. Toponym and look-alike. |
| Lemba(h), Tana-, Watu/Vatu, Tomb-, Tomp-, Pom- | 22–83% | Plain vocabulary, or Sulsel/Sultra/Flores-heavy. |
| Boya (Kaili village?), Oge (big?), Kodi | 71–83% | Few names. Kalbar Boyan, Sumba Kodi. Meanings unconfirmed (the grammar has na-oge 'banyak', na-boya 'gemuk'). |
| -nyo (Saluan/Banggai) | 83% | 8 names, 2 regencies. |
| Mp- initial (Kaili Mpanau) | 52% | Bima Mpili/Mpunda. 5 names. |
| Baho- alone | 89% | 2 regencies only (Morowali, Morowali Utara). Accepted inside sulteng_water instead. |
| Botu alone | 69% | Kalbar Botuh, Sumut Botung. Accepted inside gor_words with the H/N letter exception. |
| -oe (Bugis definite -e after o: Bajoe, Allesalewoe) | 88% sulsel+sultra+sulteng | Not my area, and mostly Sulsel. Handing it to the sulsel group: 75 names, 48 districts, 22 regencies, 48 new. Worth scoring there. |
| -ow · -ey · -oy · -uy | 70–76% | -oy/-uy bring in Sundanese -euy and Kaltim Maloy. Accepted only as -ow·-ey. |

## 4. Regions still without enough coverage, and what I tried

- **sulteng** is still the weakest even with the water words: about 6% of names, 8% with Kaili v. The region is a patchwork of a dozen languages (Kaili, Pamona, Bungku, Mori, Saluan, Banggai, Balantak, Totoli, Buol, Lauje), so no single sound law covers it. I tried:
  - the water/river/village/big words of each language: Uve and Binangga (Kaili), Salu, Ngata, Boya, Lipu, Oge, Kodi
  - the Kaili v spelling and initial Mp-
  - final -nyo, and To-/Ton-/Tomb-/Tomp- starts
  - Lemba, Tana, Bone, Lemo
  - word-final and internal n-grams

  Nothing else reaches 85% with enough spread. Sulteng names also share their shapes with sulsel, sulbar and sultra (Bugis transmigrants, Tolaki). The next best lead is Kaili v and Ngata, plus more Kaili words if someone can reach the SIL Kamus Kaili-Ledo PDF (the fetch failed).
- **sulut** (Minahasa and Bolmong): sulut now has -ow·-ey, Minahasa words (Wangko/Weru/Amian), Pino-/Ino- (shared with Gorontalo) and the existing Tou-. Minahasa names otherwise look like generic Austronesian. Rano (water) is the obvious word, but SE Sulawesi uses it too. Sangihe and Talaud cannot be tested (no data).
- **malut**: Ake + Gam + Soa now cover the Ternate, Tidore and West Halmahera names. The non-Austronesian Halmahera names (Tobelo, Galela, Kao) have no repeated piece with enough spread. F is swamped by Timor, and Ng- is claimed by Java.
- **gorontalo** was already covered by gor_sound, gor_du and gor_mol. It now also has gor_ilo and gor_words.

Files: `/tmp/meta/sulnorth/mine.py` (miner), `feats.tsv` and `feats60.tsv` (mined features), `unc_*.txt` (uncovered names), `final.py` (final scoring and coverage).
