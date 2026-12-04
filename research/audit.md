# Pattern audit (2026-12-04)

Every word of every kept pattern was checked against all the names it matched (village, district
and regency names), split over four reviewers. Only matches of a *different word* were fixed;
the same word turning up in another region is what the % already measures, so it stays.

Fixed (regex in tools/hints.py):

| pattern | wrongly matched | why |
|---|---|---|
| nias Hili- | Hilir, Hiliran, Hilihintir | Malay "downstream"; Flores name |
| jawa_ng Ng- | Nggesa, Nggoang, Ngkari … | eastern Indonesian prenasalised g/k, not the Javanese nasal |
| jawa_ng Tl- | Tluk, Tliu | contracted Teluk; Timor name |
| jawa_o Suko-, Mojo- | Sukon (Aceh), Mojong (Sulawesi) | other words |
| sunda Bojong, Ranca, Curug, Leuwi | (missed) Bojongsari, Rancaekek, Leuwiliang … | written joined; now matched. Rancang excluded |
| ci Ci- | Cinta, Cipta, Cina, Cita, Cindai, Cincin | Sanskrit/Malay words, not Sundanese cai |
| kali Kali- | Kalimantan, Kalis, Kalian, Kalianda, Kaliang | other words |
| talang Dusun | Dusun Selatan/Utara/Timur/Tengah (Kalteng) | the Dusun people, not "hamlet" |
| lampung Negara | Purwa Negara, Bangun Negara … | Sanskrit compound; only name-initial Negara is Lampung |
| minang Jorong | (dropped) | one West Sumatra name, two others |
| sasak Gubuk | (dropped) | never matched a Sasak name |
| golo Golo | Golong, Golokan | other words |
| wolo Wolo | Woloan (Minahasa) | other word |
| wai Wai | Wailan, Wailang (Minahasa) | other words |
| fatu Fatu- | Fataatu, Fatamari (Flores) | other words |
| bonto Bonto | Bontong (Sumbawa) | other word |
| dbl cc·bb·pp | "Pp Merdeka" | abbreviation |
| toraja Lembang, Rante | bare Lembang (Sundanese valley), Ranterejo (Javanese chain) | other words |
| gor_sound | Hula, Bhuwana, Sholah; Hu and o in different words | other words |
| gor_du Du- | Dulang | Malay "tray" |
| gor_mol Mol- | Mollo (Timor), Mole | other words |
| sultra Lalo-, Lamo-, Puu- | Lalong, Lalow; bare Lamo (Malay "old"), Lamongan; Puuk (Aceh) | other words |

Glosses corrected: Long 강 → 강 합류점, Ratu 왕 → 왕·여왕, Mojo 마자 열매 → 마자나무 열매.
