# New metas for the sulsouth group: sulsel, sulbar, sultra

All numbers come from `python3 tools/score_pattern.py`. "New" means distinct names that no existing pattern in tools/hints.py matches. The mining scripts are in /tmp/meta/sulsouth/ (mine.py, mine2.py, sx.py, hits.py).

## 1. Accepted candidates

| shown to player | Korean gloss | language (ko) | regex | share | group | names | districts | regencies | new | meaning source |
|---|---|---|---|---|---|---|---|---|---|---|
| cc · bb · pp · kk · tt · **nn · mm · ngng** (extends existing `dbl`) | 겹자음 (단어 안) | 부기스·마카사르·만다르어 | `(?<=[A-Z])(CC\|BB\|PP\|KK\|TT\|NN\|MM\|NGNG)` | 87% (same as today) | sulsel+sulbar | 557 (was 446) | 203 | 30 | +77 | Makassarese allows gemination of every consonant except the glottal stop and voiced stops: https://en.wikipedia.org/wiki/Makassarese_language |
| -nr- | 모음 사이 n+r (-nrejo 제외) | 마카사르·부기스어 소리 | `(?<=[AEIOU])NR(?!EJO)(?=[AEIOU])` | 86% | **sulsel alone** | 138 | 76 | 18 | 104 | Makassarese has [nr] as a separate cluster across syllables (Anrong, Enrekang, Cenrana, Tonra): https://en.wikipedia.org/wiki/Makassarese_language |
| -oe · -ie (word end, word of 5+ letters) | 정관사 -e | 부기스어 | `[A-Z]{3,}(OE\|IE)\b` | 87% | sulsel+sultra (sulsel alone 82%) | 108 | 63 | 20 | 57 | Bugis definite marker -e (kaluku-e "the coconut", bola-e "the house"): https://www.ejournal.unma.ac.id/index.php/jell/article/download/5542/2985 ; Tellumpocco(e) = "three peaks": https://en.wikipedia.org/wiki/Wajoq |
| Riaja · Rilau · Riase · Riawa · Riattang | 방향어 (ri = ~에) | 부기스어 | `(?:^\|[\s-])RI(AJA\|LAU\|ASE\|AWA\|T?TENGNGA\|ATTANG)\b` | 99% | **sulsel alone** | 30 | 21 | 7 | 15 | partly confirmed: ri is the Bugis locative "at" (di bola-e, same source as the row above); awa = below (Awa Bola = lowest floor of the house, https://www.detik.com/sulsel/budaya/d-7355391/mengenal-rumah-adat-suku-bugis-sejarah-arsitektur-dan-makna-filosofisnya). No source found for aja, lau, ase or attang, so treat those meanings as unconfirmed. The words come in sets of paired districts (Lalabata Riaja/Rilau, Lamatti Riaja/Rilau/Riattang, Liliriaja/Lilirilau, Pitu Riase/Riawa) across 7 regencies |
| Salu- (not Salun-, Salut-) | 강·개울 | 토라자·마마사·카일리어 | `(?:^\|[\s-])SALU(?![NT])` | 89% | sulbar+sulteng+sulsel | 47 | 34 | 16 | 43 | salu = "brook, tributary" in Lindu, a Kaili-Pamona language: https://kaikki.org/dictionary/Lindu/meaning/s/sa/salu.html (Bugis has salo' "river": Kemdikbud Kamus Bahasa Bugis 2017, https://luk.staff.ugm.ac.id/bahasa/2017-KemdikbudKamusBahasaBugis-Indonesia.pdf). Sulbar has the largest share (35%) |
| a'b · ka'do (an apostrophe followed by a consonant) | 성문 폐쇄음 (' 뒤 자음) | 토라자·마카사르·만다르어 소리 | `[AEIOU]['\`][B-DF-HJ-NP-TV-Z]` | 99% | sulsel+sulbar | 36 | 22 | 10 | 19 | The glottal stop is written as an apostrophe (ana' "child"): https://www.wikiwand.com/en/articles/Bugis_language and https://en.wikipedia.org/wiki/Makassarese_language |

What each candidate tells the player:
- **Only South Sulawesi:** -nr- (86%), Riaja/Rilau/Riase/Riawa/Riattang (99%), and mostly -oe/-ie (82% sulsel; Bugis migrant villages carry the rest to Sultra).
- **West Sulawesi and the highlands:** Salu- is the only candidate whose largest share is Sulbar (35%), shared with Sulteng (34%). It separates the Toraja/Mamasa/Kaili highlands from the Bugis/Makassar lowlands, which say Salo.
- **Not Southeast Sulawesi:** the apostrophe and the double consonants (now with nn, mm and ngng) reach Sultra at about 1%. A name with doubled letters or an apostrophe therefore points away from Sultra. Sultra is recognised by the existing Lalo-, Lamo-, Puu-, Wawo- and Wonua.
- Weak point: -oe/-ie is only just strong (87%). The -oe ending alone scores 92% on sulsel+sultra with 60 names, 39 districts, 18 regencies and 39 new names, if you prefer the safer version.
- Note for the player: -oe is a word ending. It must not be confused with the Timor word start Oe-, and the regex needs at least 3 letters before the ending.

## 2. Python tuples for PATTERNS in tools/hints.py

```python
    # replaces the existing 'dbl' entry (all consonants geminate in Makassarese/Bugis; nn/mm/ngng keep 87%)
    ('dbl', '부기스·마카사르·만다르어', [('cc · bb · pp · kk · tt · nn · mm · ngng', '겹자음 (단어 안)',
                                     r'(?<=[A-Z])(CC|BB|PP|KK|TT|NN|MM|NGNG)')]),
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
```

## 3. Rejected candidates

| candidate | score | why rejected |
|---|---|---|
| -ae, -ue, -nge (rest of the Bugis -e article) | -ae 60%, -ue 86% (but on sulsel+sulteng+sultra), -nge 41% | Wae, Jae, Nae and Sumbawa/Timor -ae spoil -ae; -ue is half Sulteng; -nge is in Malut and Sumbawa |
| -eng (Bugis word ending) | 31% | Sundanese/Javanese -eng (Ciseeng, Dieng). Only -ngeng is clean (100%, 18 names), and too few |
| ll, ss, dd inside a word (more double consonants) | ll 67%, ss 53%, dd 79% | Timor Mollo/Bello; Arabic -ussalam; Madurese dd (Jaddih). Adding ll or ss to dbl pulls it down to 80-81% |
| Loe (Makassar, Borongloe/Bululoe) | 100%, 28 names | Already a subset of -oe. Meaning not found |
| Aiya / -aya (Makassar definite -a) | -aiya 85% with 9 names; -aya 22% | -aiya has too few names; -aya is Jaya/Raya everywhere |
| Buntu (Toraja "mountain") | 72% | Gang Buntu ("dead end" in Malay), Batak Buntu names; Gorontalo |
| Binanga (river mouth) | 75% | Batak Binanga in Sumut |
| Banua (house/village) | 34% | Banjar Banua in Kalsel, Batak names in Sumut |
| Bulu (mountain) | 24% (alone 59%) | Malay Buluh "bamboo"; Javanese Bulu- |
| Salo (Bugis river) | 65% (Salo plus Salu 74%) | Salo in Kaltim, Riau and Sumbar; Nias Saloo |
| Balang · Borong · Biring · Romang (Makassar stream / forest / edge / forest) | 80-100% | Each has 6-16 names. Together they still have too few names and districts, and Balang and Borong occur in Sumut and Flores |
| Lompo · Caddi · Beru · Towa/Toa (Makassar big / small / new / old) | 66% | Sumbawa Beru; too few names |
| Tellu, Kassi, Sumpang, Lappa, Karaeng, Manurung | about 100%, 3-9 names each | too little spread |
| Bone- (bone = sand) | 83%; written joined 89% with 25 names | Shared by 3 regions (sultra, sulsel, sulteng) and Gorontalo; the regency-name trap (Bone, Bone Bolango) |
| Polewali | 89% | a toponym repeated (Polewali regency and its namesakes) |
| Mario | 86% | a repeated local name (Mario Riawa etc.), meaning not found |
| Bahari | 82% | Indonesian word "marine" |
| Iwoi / -woi (Tolaki iwoi "water") | 87%, 20 names, 16 districts | Only 9 true Iwoi names; meaning not confirmed (no source reachable). Could join the existing 'sultra' Tolaki pattern if a source is found |
| Wundu-, Anggo- (Tolaki) | 96-97% | 8-9 names each; meaning unknown |
| Amo-, Rano-, Tete-, One-, Wu-, Watu- (Sultra starts) | 42-90% | Rano is Minahasa (Sulut) "water"; Tete is in Nias and Lombok; One- has 14 names; Wu- and Watu- are Javanese and Flores too; Amo- 59% |
| double vowels aa · ee · oo · uu; word end -aa; -ea | 21-75% | Gorontalo (-daa), Nias (-anaa), Sulut, Aceh -ee |
| gh · bh · dh (Muna/Cia-Cia implosive spelling) | 51-56% | Sanskrit Bhakti/Dharma everywhere; Flores and Sumba gh |
| open syllables plus medial mb/nd/ngg (Tolaki phonotactics) | 15-44% | Javanese and Sundanese names have the same shape |
| Pamb- · Pamm- · Tamm- · Bamba- · Tande (Mandar) | 45-100% | Pamm- has only 8 names; the others are Sumba, Riau or Javanese Bambang |
| Pole- prefix | 86% | Pole is mostly Polewali (toponym) and Poleang (one Sultra river area) |
| Tall-/Tell- prefixes | 87-94%, 19-20 names, about 15 new | Close to the line, but they are fragments: mostly Tellu ("three") and Tallu compounds. ll as a general rule scores only 67% (Timor Mollo/Bello), so it cannot join dbl |

## 4. Regions still without a usable meta of their own

- **Sulbar (Mandar, Mamasa, Mamuju):** no meta points to Sulbar alone. Sulbar names share the Bugis-Makassar sound rules (double consonants, apostrophe; sulsel+sulbar) and the highland Salu- (sulbar+sulteng+sulsel). Sulbar carries little game weight, so every sub-pattern's best group is led by Sulsel or Sulteng. Tried without success: Pamm-/Pamb-/Tamm-, Bamba-, Banua, Binanga, Tande, Kalu-, Lembang+Salu, Tappa-/Tapa-, Manurung.
- **Sultra (Tolaki, Muna, Buton, Moronene, Wakatobi):** besides the existing Lalo-, Lamo-, Puu-, Wawo- and Wonua, no new strong meta passed both the spread and the source tests. Prefix, suffix and whole-word mining limited to Sultra (sx.py) found nothing above 85% with 20 or more names except the existing metas. Sultra names are varied (Tolaki, Muna, Wolio, Bajo and Bugis migrants). Tried without success: Iwoi, Wundu, Anggo, Amo-, Ando-, Rano, Tete, One, Wu-, Watu-, Bone-, double vowels, -aa, -ea, -oha/-aha, -osu, -ohu, -uga, gh/bh/dh, A+prenasal starts, open-syllable shape.
- **How to tell the three apart:** -nr- and Riaja/Rilau/Riase/Riawa/Riattang say Sulsel. Salu- says the Sulbar/Sulteng highlands. An apostrophe or a double consonant rules out Sultra. Lalo-, Puu-, Wawo- and Wonua say Sultra.
