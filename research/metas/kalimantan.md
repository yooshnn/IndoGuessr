# Kalimantan name metas (kalbar, kalteng, kalsel, kaltim)

Method: I mined every word, first word, and 2-4 letter prefix/suffix in places.json for features whose
weight sits mostly in the four Kalimantan regions (/tmp/meta/kalimantan/mine.py, mined.tsv). I read the
uncovered-name lists for each region (uncov_*.txt), then checked each finalist with tools/score_pattern.py
and counted the names no existing meta covers (newcov.py). The data set is small (only districts with
game locations), so most single words fall below the spread bar. Words of one language that point to the
same regions are therefore grouped.

## 1. Accepted candidates

| # | shown to player | ko gloss | language (ko) | regex | share | group | names | districts | regencies | new names | source |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Hanyar · Guntung · Lok · Murung | 새로운 · 샛강 · 만 · 강굽이 곶 | 반자르어 | `W(HANYAR\|GUNTUNG\|LOK\|MURUNG)\b` | 88% | kalsel+kaltim (kalsel alone 82%) | 56 | 33 | 14 | 42 | BRIN Naditira Widya, Banjar toponymy: https://ejournal.brin.go.id/nw/article/view/5621/4084 (hanyar "baru", guntung "anak sungai", lok "teluk", murung "tepi sungai yang menjorok ke tengah ... berlawanan dengan teluk"). Murung also in https://ejournal.brin.go.id/purbawidya/article/download/4894/6858/24213 (citing Hapip 1993) |
| 2 | Tatah · Antasan (add to existing Handil · Anjir) | 수로 · 운하 | 반자르어 | `W(HANDIL\|ANJIR\|TATAH\|ANTASAN)\b` | 91% (was 89%) | kalsel+kalteng+kaltim | 52 (was 36) | 21 | 11 | 16 | UNDAS, water words in Banjarmasin toponyms: https://ojs.badanbahasa.kemdikbud.go.id/jurnal/index.php/undas/article/download/1146/668 ("Tatah merupakan sebutan lain dari handil"; "Antasan merupakan nama lain dari anjir") |
| 3 | Tewang · Natai · Dirung · Hurung · Kereng | 응아주 지명 말 (뜻 미확인) | 응아주 다약어 | `W(TEWANG\|NATAI\|DIRUNG\|HURUNG\|KERENG)\b` | 96% | kalteng | 35 | 18 | 8 | 33 | Meanings unconfirmed (checked Ngaju sources and ACD). The evidence is the concentration: 18 districts, 8 regencies, only Natai also in Ketapang (kalbar). Merged with Tumbang: 93% kalteng, 89 names, 30 districts, 9 regencies |
| 4 | -q (word ending in q) | 끝 성문 폐쇄음을 q로 씀 | 브누아크·툰중·파세르 다약어 소리 | `Q\b` | 89% | kaltim | 42 | 16 | 3 | 32 | Benuaq phonology, Loa journal: https://ojs.badanbahasa.kemdikbud.go.id/jurnal/index.php/loa/article/download/1669/901 (glottal stop is a phoneme; words written baruuq, kalaq, jauq). The 11% outside are Sasak in Lombok (Lauq, Dareq), which writes q the same way |
| 5 | Loa · Tepian · Rapak | 쿠타이 지명 말 (Tepian 강가 나루터) | 쿠타이 말레이어 | `W(LOA\|TEPIAN\|RAPAK)\b` | 96% | kaltim | 30 | 13 | 6 | 25 | Tepian = riverbank/landing (Malay tepi "edge"). Loa and Rapak: meaning unconfirmed. The evidence is the concentration in the Mahakam basin (Loa Janan, Loa Kulu, Loa Duri, Loa Ipuh ...; Rapak in 4 regencies) |
| 6 | Tapang · Landau · Tembawang · Mungguk | 나무 이름 · (뜻 미확인) · 옛 마을 숲밭 · (뜻 미확인) | 서칼리만탄 다약·말레이어 | `W(TAPANG\|LANDAU\|TEMBAWANG\|MUNGGUK)\b` | 95% | kalbar | 28 | 22 | 6 | 26 | Tapang = Koompassia excelsa: https://forestry.sarawak.gov.my/web/subpage/webpage_view/714 ; Tembawang = Dayak forest garden on an old village site: https://mongabay.co.id/2015/03/30/nasib-pilu-tembawang-yang-mulai-tergerus-sawit-dan-tambang/ ; Landau, Mungguk: meaning unconfirmed. Without Landau: 100%, but only 15 names |
| 7 | Engk- · Ent- | 첫소리 | 이반계 다약어 | `W(ENGK\|ENT)` | 89% | kalbar | 21 | 16 | 6 | 17 | Ibanic vocabulary starts with en-/eng- often (Iban engkabang = Shorea macrophylla: https://en.wikipedia.org/wiki/Shorea_macrophylla ; Entikong, Entabuk, Engkadu, Engkersik). The evidence is mainly the concentration. Outside: Entak, Entalsewu (Java), Engkuni Pasek (kaltim). Weakest of the accepted set |

`W` = `(?:^|[\s-])`. All rows are strong (at least 85%) and pass the spread bar (at least 20 names, 8 districts and 3 regencies inside the group). #4 only just passes: it has exactly 3 regencies. #1 scores 88% on kalsel+kaltim because Lok is also in Kaltim (Lok Bahu, Lok Tuan). Murung appears 4 times in Kalteng.

## 2. Python tuples for PATTERNS (tools/hints.py)

```python
    # Banjar: Hanyar "new", Guntung "side stream", Lok "bay", Murung "point of a river bend"
    # (BRIN Naditira Widya, Banjar toponymy; Hapip 1993)
    ('banjar', '반자르어', [word('Hanyar', '새로운'), word('Guntung', '샛강'), word('Lok', '만'),
                          word('Murung', '강굽이 곶')]),
    # replace the existing 'handil' entry: Tatah = another name for handil, Antasan = another name for anjir (UNDAS 2018)
    ('handil', '반자르어', [word('Handil', '수로'), word('Anjir', '운하'), word('Tatah', '수로'), word('Antasan', '운하')]),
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
```

Option: merge `ngaju` into the existing `tumbang` pattern, which scores 93% kalteng with 89 names. I kept
them separate so that the confirmed gloss for Tumbang does not lend weight to the unconfirmed Ngaju words.

## 3. Rejected

- **Banua / Benua** (Banjar "kampung"): 44% / 42%. Banua is also Batak (sumut) and appears in sulbar, bali and sultra. Adding it to #1 drops that pattern to 75%.
- **Kertak** (kalsel 100%): only 6 names and 2 regencies, meaning not sourced. It can join #1 (89%, 59 names) if a meaning is found.
- **Saka** (Banjar tertiary canal): 45%. Saka Jaya (sumsel) and Negara Saka (lampung) dilute it, and adding it to handil drops that pattern to 87%.
- **Tamban** (100% kalsel+kalteng): 4 districts, 2 regencies. One canal area.
- **Alalak, Halat, Antasan alone, Ulin, Paring, Bangkal**: fewer than 20 names each. Ulin (ironwood) is 100% kalsel with 12 names but is plain vocabulary for a tree. Bangkal reaches 90% across 3 regions with 11 names.
- **Banjar Ba- prefix** (Babirik, Bajayau, Bakarangan): 30% at best. Ba- starts names everywhere.
- **Ngaju / Banjar initial Ha-** (Hampatung, Hanjalipan): 24%. Javanese Hargo-/Harjo- swamp it.
- **Hulu/Hilir with H** (as opposed to Ulu/Ilir): 57% Kalimantan. These are already generic patterns.
- **Petak** (Ngaju "land"): 53%. Petak is also a common name in Bali and Jatim.
- **Datah, Lewu, Lamin, Kereng alone, Hurung alone, Dirung alone**: fewer than 7 names each (Lewu: 0).
- **Asa** (Tunjung "one"? kaltim 95%): 12 names, but all from 1 district (Barong Tongkok). Only one place.
- **Punan** (kaltim 100%): an ethnonym, 8 names, 3 regencies.
- **Loa alone**: 97% but only 2 regencies inside, so I kept it only inside #5.
- **Kapuas, Malinau, Samarinda, Jongkong, Olong, Serapat**: regency, river or district names repeated in their own villages.
- **Em-/En- initial (general)**: 36-47% kalbar. Empoang (sulsel), Ende (flores), Embacang (sumsel), Enggal (lampung) and Simpang Empat dilute it. Ens- (56%) and Emb- (36%) fail on their own, so only Engk-/Ent- is kept.
- **Kanayatn pre-stopped final nasals -tn / -kng / -pm** (Babatn, Caokng): a real sound rule, but only 4 names in the data (1 district). Adding them to -q gives 83%.
- **Parit** (kalbar coastal canal): 47%. Riau, Babel and Jambi share it.
- **Sei** (written for Sungai): 61% sumut+riau. Kalbar has only 20%.
- **Kubu, Kampung, Teluk, Darat, Laut, Jawi, Pal, Rasau, Layang, Kajang**: Malay vocabulary or below the spread bar (Jawi: 3 districts; Pal: 2).
- **Bugis settlers on the east coast**: the existing `dbl` and `bugis` patterns put only 5% of their weight on kaltim (Sangatta, and Sangatta is not even Bugis). No double-consonant or Bugis-prefix signal is specific to Kalimantan. Doubled consonants still point to Sulawesi, which is correct.
- **Transmigrant names (the Java trap)**: I checked whether any pattern is reliably Kalimantan. None is.
  - Javanese elements written joined (Sidorejo, Margomulyo, -rejo/-harjo/-mulyo): 75% Java, 3% Kalimantan.
  - The same elements written as separate words (Sido Mulyo, Karang Rejo, X Rejo): only 14-22% Java. They are mostly Lampung, Sumsel and Sumut, with Kalimantan at 17%. So a split spelling says "probably NOT Java, a transmigration area", not Kalimantan.
  - Indonesian development words (Makmur, Sejahtera, Karya, Bhakti, Maju, Harapan): 3% Java, but only 29% Kalimantan.
  - Bumi + word: 1% Java, 24% Kalimantan, Lampung 42%.
  - Dwi/Tri/Catur/Panca + word: 2% Java, 25% Kalimantan.
  - Transmigration-unit codes (SP, KM, UPT): 44% sumbawa at best.
  Conclusion: these are good "not Java" warnings but none clears 50% for Kalimantan. Do not let a Java meta claim the split forms.

## 4. Regions still lacking a usable meta

- **kalbar coastal Malay** (Pontianak, Sambas, Mempawah, Kubu Raya, Ketapang coast): still covered only by the
  shared Malay words (Sungai, Kuala, Teluk, Parit). I tried Parit, Sei, Jawi, Pal, Kubu, Rasau, Darat/Laut and
  found nothing at least 85% with spread. The Kalbar interior now has Nanga (weak), Riam, #6 and #7.
- **kalteng**: Tumbang plus #3 cover the Ngaju rivers. The Ma'anyan and Lawangan east (Barito Timur, Barito
  Selatan) still has nothing: Ampah, Dayu and the Ha-/Pa- initials are too few or too scattered.
- **kalsel**: #1 and the extended handil cover the Banjar lowlands. The Meratus/Tanah Bumbu/Kotabaru coast
  (Bugis-Banjar mix) has nothing specific.
- **kaltim**: Long (Kenyah/Kayan), #4 (Benuaq/Tunjung/Paser) and #5 (Kutai). The north (Bulungan, Tarakan,
  Nunukan; Tidung) is weakly covered: Nunu- reaches 92% but only from 12 names, and Malinau is a toponym.

Working files: /tmp/meta/kalimantan/ (mine.py, mined.tsv, uncov_*.txt, trans.py, newcov.py).
