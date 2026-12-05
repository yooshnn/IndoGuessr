# Nusa Tenggara metas: report for group "nusa"

Regions: bali, lombok, sumbawa, sumba, flores, timor. Every number below comes from `tools/score_pattern.py`, which scores the same way the game build does.
"New" means names that no existing pattern matches yet, counted with `/tmp/meta/nusa/newcov.py`.
Regex fragment `W` = `(?:^|[\s-])`.

Data note: the timor region holds only Kupang, Belu, Malaka, TTS and TTU. Rote, Sabu and Alor have **no districts with game locations**, so their forms cannot be scored. Sumbawa holds Sumbawa, Sumbawa Barat, Bima, Kota Bima and Dompu.

## 1. Accepted candidates

| # | Shown to player | Korean gloss | Language (ko) | Regex | Share | Group | Names | Districts | Regencies | New names | Source |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A | Brang · Ai · Olat · Oi · Sori · Nae · Rasa · Wadu · -bou | 강·물·산 / 물·강·큰·마을·돌·새로운 | 숨바와(사마와)·비마(음보조)어 | `W(BRANG\|AI\|OLAT\|NAE)\b\|WOI(?:\b\|(?!N)(?=[A-Z]))\|WSORI(?!K)\|BOU\b\|WRASA(?![UN])\|WWADU(?![KN])` | **93%** | sumbawa | 50 | 23 | 5 | ~45 | samawarea.com toponymy; Bima word list; Wikipedia Brang Biji |
| B | Tanak · Montong · Bagik (added to Dasan · Lendang) | 땅·언덕·(Bagik 뜻 미확인) | 사삭어 | `W(DASAN\|LENDANG\|TANAK)\b\|WMONTONG\|WBAGIK` | **91%** (new words alone 97%) | lombok (was lombok+sumbawa) | 46 (new words alone 29) | 24 (18) | 4 (3) | 28 | lombokfm Sasak dictionary |
| C | Klod · Delod · Dauh · Dangin · Dajan · Tukad · Yeh (added to Kelod·Kaja·Kangin·Kauh) | 바다 쪽·서쪽·동쪽·산 쪽 / 강·물 | 발리어 | `W(KELOD\|KAJA\|KANGIN\|KAUH\|KLOD\|DELOD\|DAUH\|DANGIN\|DAJAN\|YEH)\b\|WTUKAD` | **100%** | bali | 65 (new words alone 32) | 25 (12) | 8 (6) | 23 | baliblog directions; whatsnewindonesia "tukad"; Wikipedia rivers of Bali (Yeh …) |
| D | Satar · Poco · Pong · Rana · Mese · Beo · Cunca | 평지?·산·(?)·호수·큰·마을·폭포? | 망가라이어 | `W(SATAR\|POCO\|PONG\|RANA\|MESE\|BEO)\b\|WCUNCA` | **99%** | flores | 51 | 22 | 3 | 46 | GNFI "Rana Mese = danau yang luas"; Unud Penjor "Beo/golo"; Poco = peak names |
| E | Noe- · Nai- · Nifu- · Nun- · Hau- | 강·주인(존칭)·호수·(?)·나무 | 다완어 (우압 메토, 티모르) | `W(NOE\|NIFU\|NAI(?=[A-Z])\|NUN(?=[BHKMS])\|HAU(?=[BKLMNT]))` | **97%** | timor | 65 | 34 | 6 | 57 | Wikipedia Mina River ("Noel Mina"), Noel Besi River; other meanings unconfirmed, accepted on spread |
| F | Prai · Wano · Loko · Luku · Lete · Umbu | 마을·마을·강·강·언덕·남자 귀족 존칭 | 숨바어 (캄베라·웨웨와) | `WPRAI\|W(UMBU\|LETE\|LOKO\|LUKU)\b\|WWANO(?![GJ])` | **94%** | sumba | 42 | 21 | 4 | 36 | CRCS UGM ("Praingu Wunga (Kampung Wunga)", Umbu as title); others partly confirmed |
| G | Ile (added to Lewo) | 산 (화산 이름) | 라마홀롯어 | `WLEWO\|WILE` | **92%** (Lewo alone 89%) | flores | 29 | 12 | 2 | 7 | volcano names Ile Boleng / Ile Ape / Ile Mandiri (gunungbagging) |

Optional, borderline (H): add the voiceless prenasals **Mp- · Nt- · Nc-** to the existing `prenasal` pattern.
- Merged score: 86% flores+sumba+sumbawa (now 88%), 116 names, 53 districts, 12 regencies, +11 new names, all in Bima/Dompu (Ntobo, Ntoke, Ntori, Ncera, Ncandi, Mpili, Mpunda, Mpuri).
- Sound rule: the Bima consonant table lists voiceless prenasals ᵐp ⁿt ᶮtʃ (Wikipedia, Bima language).
- Cost: Kaili names such as Mpanau and Mpoa (sulteng) leak in.
- On their own, Mp·Nt·Nc score only 72% with 12 names, so they cannot stand alone.

Effect on the weak spots, counted as names not yet covered:
- **Sumbawa**: about 45 of 479 uncovered names gain a hint.
- **Lombok**: 28 of 504.

Sumbawa words are tied to place names on the island itself. The Samawa words alone (Brang, Ai, Olat) are not enough to stand apart: they give 18 names but only 2 regencies, because the Samawa area is only 2 regencies.

### Sources (meanings)
- Samawa *brang* = river, *ai* = water, *olat* (paired with Bima *doro*, mountain water); Mbojo *oi* = water, *sori* = river ("Sungai/sori Banggo di Bima"): https://www.samawarea.com/2025/02/toponimi-geospasial-sumbawa-dan-bima/
- "in Sumbawarese, 'Brang' means 'river'": https://en.wikipedia.org/wiki/Brang_Biji_River
- Bima *rasa* = desa, *wadu* = batu, *sori* = sungai, *oi* = air, *doro* = gunung, *tolo* = sawah, *dana* = tanah, *na'e* = besar: https://milzamrizaldi.weebly.com/kamus-bahasa-bima-dompu.html
- Mbojo *bou* = baru, *oi* = air; Samawa *ai* = air (Badan Bahasa, *Berkenalan dengan Sasambo*): https://badanbahasa.kemdikbud.go.id/resource/doc/files/13._Isi_dan_Sampul_Berkenalan_dengan_Sasambo.pdf
- Bima voiceless prenasals: https://en.wikipedia.org/wiki/Bima_language
- Sasak *montong* = bukit, *tanaq* = tanah (written Tanak in names), *dasan* = dusun, *lendang* = lapangan, *lauq* = selatan, *aiq* = air: https://lombokfm.com/kamus-bahasa-sasak.html
- Balinese *dauh* (west), *dangin* (east), *daja* (north), *delod* (south), *kelod*, *kaja*: https://baliblog.com/bali-travel/asking-directions-in-balinese
- Balinese *tukad* = river: https://whatsnewindonesia.com/bali/exploring-veritable-essence-tukad-significance-rivers-balinese-culture
- Balinese *yeh* = water, used in river names (Yeh …): https://en.wikipedia.org/wiki/List_of_rivers_in_Bali
- Manggarai "Rana Mese artinya danau yang luas" (rana = lake, mese = big/wide): https://www.goodnewsfromindonesia.id/2021/12/23/rana-mese-danau-serupa-cermin-raksasa-di-twa-ruteng
- *Beo/golo* is the Manggarai village unit: https://ojs.unud.ac.id/index.php/penjor/article/view/113621
- *Poco* = mountain, inferred: every peak is named Poco … (Poco Ranaka, Poco Mandasawu, Poco Ngandonalu). The meaning is not stated outright: https://www.gunungbagging.com/poco-ngandonalu/
- *Satar*, *Pong*, *Cunca*: meaning unconfirmed. Cunca Wulang is a well-known waterfall, so likely "waterfall"; this is not sourced.
- Dawan *Noel/Noe* = river ("The Mina River (Noel Mina)"): https://en.wikipedia.org/wiki/Mina_River_(Indonesia) and https://en.wikipedia.org/wiki/Noel_Besi_River
- Dawan *Nai*, *Nifu*, *Nun*, *Hau*: meaning unconfirmed. These are accepted on concentration: 97% in timor, 34 districts, all 6 regencies.
- Sumba *praing(u)* = kampung ("Praingu Wunga (Kampung Wunga)"), *Umbu* = title used for noblemen: https://crcs.ugm.ac.id/?p=1424
- Sumba *Wano*, *Loko/Luku*, *Lete*: meanings unconfirmed. The likely readings are village, river and hill (Wewewa/Kambera).
- Lamaholot *Ile/Ili* = mountain: every volcano in East Flores is named Ile/Ili … https://www.gunungbagging.com/ili-boleng/

## 2. Python tuples for PATTERNS in tools/hints.py

```python
    # REPLACE existing 'bali' entry
    ('bali', '발리어', [word('Kelod', '바다 쪽'), word('Kaja', '산 쪽'), word('Kangin', '동'), word('Kauh', '서'),
                      word('Klod', '바다 쪽'), word('Delod', '바다 쪽'), word('Dauh', '서쪽'), word('Dangin', '동쪽'),
                      word('Dajan', '산 쪽'), stem('Tukad', '강', r'TUKAD'), word('Yeh', '물')]),
    # REPLACE existing 'sasak' entry (group becomes lombok alone, 91%)
    ('sasak', '사삭어', [word('Dasan', '마을'), word('Lendang', '들판'), word('Tanak', '땅'),
                       stem('Montong', '언덕', r'MONTONG'), stem('Bagik', '(뜻 미확인)', r'BAGIK')]),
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
    # REPLACE existing 'lewo' entry
    ('lewo', '라마홀롯어 (플로레스 동부)', [stem('Lewo', '마을', r'LEWO'), stem('Ile', '산', r'ILE')]),
    # NEW: Dawan (Uab Meto), West Timor
    ('dawan', '다완어 (티모르)', [stem('Noe-', '강', r'NOE'), stem('Nai-', '주인·존칭 (붙여 쓴 것)', r'NAI(?=[A-Z])'),
                              stem('Nifu-', '호수 (뜻 미확인)', r'NIFU'),
                              stem('Nun-', '(뜻 미확인; 자음 B·H·K·M·S 앞)', r'NUN(?=[BHKMS])'),
                              stem('Hau-', '나무 (뜻 미확인; Haur 제외)', r'HAU(?=[BKLMNT])')]),
    # NEW: Sumba
    ('sumba', '숨바어', [stem('Prai', '마을', r'PRAI'), stem('Wano', '마을 (Wanogara·Wanoja 제외)', r'WANO(?![GJ])'),
                       word('Loko', '강'), word('Luku', '강'), word('Lete', '언덕'), word('Umbu', '남자 귀족 존칭')]),
    # OPTIONAL (H): extend existing 'prenasal' with voiceless prenasals of Bima (86% instead of 88%)
    # stem('Mp- · Nt- · Nc-', '비음 붙은 첫소리 (무성)', r'(MP|NT|NC)(?=[AEIOU])'),
```

Notes:
- **Oi**: `W + OI` with "not followed by N" keeps out Timor Oinlasi and Oinbit, which are Dawan *oe* forms that the Oe- meta already serves.
- **-bou**: deliberately not word-initial, so that it matches Rasabou and Dadibou. Its leaks are Ujumbou (sulteng) and Simbou (sumut).
- **Dawan Noe-**: "Oe-" already exists for timor. Noe- does not overlap it, because Oe- needs the name to *start* with OE.

## 3. Rejected candidates

| Candidate | Why rejected |
|---|---|
| Aik (Sasak water) | 70% babel and only 30% lombok: Bangka Malay also writes *aik*. |
| -Q word-final (Sasak Lauq, Beaq, Dareq) | 89% kaltim: Kutai and Dayak spelling also uses q. In lombok it is only 11%. |
| Lauq/Lauk, Daya (Sasak south/north) | Daya is everywhere ("Barat Daya", Madurese *daja*), 39% jatim; Lauk is also in kalbar. |
| Pringga- (Lombok) | 95% lombok, but only 4 districts; it is a single place cluster (Pringgabaya, Pringgasela, Pringgarata). |
| Gili | 85% lombok, but only 6 names; Madura (jatim) also has Gili. |
| Lenek, Embung, Bangket | Each comes from one district or one cluster. |
| Rea (Samawa "big") | Good fit (82% sumbawa, Samawa Rea = Sumbawa Besar), but the meaning is not sourced cleanly and the 6 names include a leak to sulbar ("Rea"). It is left out of A; adding it gives 92%, 55 names. |
| Orong (Samawa rice field?) | 2 names; Flores also has Orong. |
| Beru (Samawa "new") | 72%; Makassar *beru* (Tanah Beru, Balang Beru) leaks. |
| Doro (Bima mountain) | 67%; Javanese Doro-, Dororejo and Doropayung. Letter rules (Doro + space) leave only 2 names. |
| Tolo (Bima rice field) | 47%; Gorontalo and Sulawesi Tolo- names. |
| Toi (Bima small) | 3 names; also in timor and sulteng. |
| Dana, Kalo, Mada, Uma | Below 75% or national/other-language words (Suka Dana, Gajah Mada, Tanjung Uma). |
| -teh word-final (Batulanteh, Marenteh) | 49%; Malay *puteh*/*ateh* in Aceh and Sumbar. |
| Mp/Nt/Nc alone | 72% sumbawa, 12 names: too few on their own. See optional merge H. |
| Kaler (Balinese north) | 83%, but Sundanese *kaler* (Cibeunying Kaler, Tarogong Kaler) leaks, and the player cannot tell them apart. |
| Puri (Balinese palace) | 78% bali; Malay/Javanese Puri elsewhere. |
| Den- (Denpasar, Denbantas) | 100%, but only 6 names and mostly the Denpasar districts. |
| Banjar | 18% bali; national word. |
| Kuan (Dawan village) | 49%; Riau *Kuantan* and Malay *Kuang*. |
| Rai (Tetun land) | 80% timor, 12 names, 2 regencies; Raimuna (sultra), Raioi (sumbawa). |
| We- (Tetun water) | Javanese Wedi- and Wedo- swamp it (28%). |
| Uma- (Tetun house) | 49%; shared with Sumba (Umalulu) and Lampung (Uman). |
| Mau- (Maubesi, Maulafa, Maumere) | 89% timor+flores, 36 names, but meaning unconfirmed; leaks to Mauk (Banten) and Batak Mauli. Possible weak meta later. |
| Tua- (Tuapukan, Tuasene) | 43%; Malay Tualang and Tuan. |
| -baun word-final (Noebaun, Merbaun) | 96% timor, but 17 names and 7 districts; meaning unconfirmed; mostly overlaps E. |
| -aun word-final | 82%; Malay *daun*. |
| Mn-, Tn-, Sn-, Kn- (Dawan clusters) | 100%, but only 5 names. |
| Bi- (Biboki, Bikomi) | 37%; too generic. |
| Z (Ngada Zozozea, Malanuza) | Nias (sumut) uses Z far more (47% sumut against 44% flores). |
| Bh/Dh (Ngada Bhera, Dhawe) | 53%; Sanskrit Bhakti, Werdhi, Bhuana and Javanese Dhompo leak. |
| Nua (Lio village) | 54%; Kalbar Nanga Nuar. |
| Detu (Lio) | 9 names, 2 regencies; meaning unconfirmed. Adding it to Wolo keeps 85%; this is an optional tweak only. |
| Keli (Lio mountain, Kelimutu) | 26%; Keling and Kelian elsewhere. |
| Wato (Lamaholot stone) | 57% sultra (Watolo, Watonea). |
| Lama- (Lamaholot) | 42%; Bugis Lama- names. |
| Riang (Sikka/Lamaholot) | 50%; Lampung and Bengkulu Riang. |
| Natar- | 41%; Kalimantan Natai and Lampung Natar. |
| Rate (grave, Flores) | 7 names; malut and sultra leaks. |
| Tiwu (Ngada/Lio lake) | 73%, 7 names; Lombok Tiwugalih. |
| GH (Kodi Boghila, Righu) | 60%; Muna (sultra) also writes gh. |
| Kadi, Homba, Kalembu, Kambata (Sumba) | 100%, but each sits in 1–2 regencies and the meaning is unconfirmed. |
| Dana (Sumba) | Suka Dana in Lampung and Sumsel. |
| Lenang | Shared by Sumbawa and Sumba, 4 names. |

## 4. Regions still without a usable meta, and what was tried

- **Rote, Sabu, Alor**: not in the scored data; no districts with game locations. Nothing can be scored. Forms that would be worth trying if they are added later: Rote *Oe* (water, already in Oe-) and Rote *Nusa*; Sabu *Rae* (village) and *Ei* (water); Alor *Kabola*/*Kalabahi*-type names.
- **Tetun area (Belu, Malaka)**: covered only through Fatu-, Oe- and now Mau-adjacent names. Rai, We and Uma each fail (see above). Tetun is still the weakest part of timor.
- **Ngada/Nage and Ende-Lio (central Flores)**: covered by Wolo, Wai and prenasals. Z, Bh/Dh, Nua, Detu, Keli, Tiwu and Ae- were all tried and fail on leaks or size.
- **Sikka**: Natar, Riang and Wair were tried and none holds up. It relies on Wolo, Wai and the prenasals.
- **Bali, lombok, sumbawa, sumba, Manggarai and Dawan-timor** now each have at least one strong meta.
