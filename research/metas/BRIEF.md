# Find name metas for IndoGuessr — brief for every researcher

IndoGuessr shows an Indonesian sign (village / district / regency names) and the player drops a pin.
The player's goal: memorise as few province/regency names as possible and instead read *letter patterns
in names* ("metas") that point to a region, then guess roughly. Your job: find as many good new metas
as you can for your assigned regions. You do not edit the repo; you write a report file.

## Data and tools
- Names: public/data/places.json (districts -> villages; only districts with game
  locations count). Regions (31): aceh sumut sumbar riau jambi sumsel babel bengkulu lampung banten jabar
  jateng diy jatim bali lombok sumbawa sumba flores timor kalbar kalteng kalsel kaltim sulut gorontalo
  sulteng sulbar sulsel sultra malut. Adjacency is in tools/reference.py (ADJACENT).
- Existing metas: tools/hints.py (PATTERNS, GENERIC, UNITS). Read it first. research/patterns.tsv shows
  their scores. research/audit.md has earlier lessons.
- Scoring harness (use it for every candidate; it scores exactly like the game build):
    python3 tools/score_pattern.py 'REGEX' ['REGEX2' ...]
    python3 tools/score_pattern.py --names REGION 300      # names in a region no existing meta covers
  The regex runs on the UPPERCASE name. Word start is written (?:^|[\s-]) (hints.py calls it W).
  It prints share of the best group of <=3 adjacent regions, names matched, how many districts and
  regencies those come from, overlaps with existing metas, and examples OUTSIDE the group.
- You may write your own Python for mining (n-grams, prefixes, suffixes, letter clusters, word-final
  shapes, vowel patterns, two-word structures), reading places.json directly. Work in /tmp/meta/<you>/.
- Web search to confirm meanings (dictionaries, Wiktionary, ABVD, linguistics papers, toponymy studies).

## What makes a meta acceptable (all must hold)
1. Score: >= 85% of matches inside a group of at most 3 adjacent regions ("strong"). 50-85% only worth
   reporting if the meaning/sound rule is solid and it covers many names ("weak").
2. Mechanical: a person who reads no Indonesian must be able to apply it by letters alone. Exceptions are
   allowed only as letter rules (e.g. Hili- but not Hilir; Ng- but not Ngg-/Ngk-) and must be in the regex.
3. Evidence beyond the count: a stated meaning in the regional language (Way = river in Lampung), a stated
   sound rule (Bugis double consonants, prenasalised Mb/Nd/Ngg in Sumba-Flores), or a concentration so
   strong and wide on its own that it cannot be one place (then say so). Cite a source URL for meanings.
4. Spread: it must come from many places, not one. Require roughly >= 20 matching names AND >= 8 districts
   AND >= 3 regencies inside the group. Check this in the harness output.
5. Adds coverage: prefer metas that match names no existing meta covers (use --names).

## Mistakes we already made or nearly made — avoid them
- Look-alike letters: Ng- (Javanese nasal start) vs Ngg-/Ngk- (common elsewhere); Hili- (Nias) vs Hilir
  (Malay "downstream", everywhere); Ci- (Sundanese water) vs words like Cinta. Always look at the OUTSIDE
  examples and add letter exceptions to the regex when they are clean.
- A village word in one region is a common word elsewhere: Lembang (Toraja village unit) also exists as a
  plain name; Talang, Dusun, Padang, Sungai, Kuala are Malay and spread over Sumatra AND Kalimantan.
  A word that is "regional" in your area may be national vocabulary. Check its share across all 31 regions.
- Plain vocabulary is useless even when concentrated: Batu, Tanah, Gunung, Kota, Baru, Raya, Jaya, Makmur,
  Sari, Mulya, Indah, Utara/Selatan/Timur/Barat, Satu/Dua, Atas/Bawah. Transmigrant names (Javanese-style
  Sido-, Margo-, Tri-, -rejo, -mulyo in Sumatra/Kalimantan/Sulawesi) look Javanese but are not in Java:
  note this trap; never let a Java meta's regex claim them as Java unless the score says so.
- One local toponym repeated is not a meta: a district called Tombatu whose villages are Tombatu Satu,
  Tombatu Dua, Tombatu Tiga scores 100% but teaches nothing. Same for a regency name repeated in its
  villages (Polewali, Bone, Kolaka). Prefer pieces that recur across many unrelated names.
- Prefix/suffix fragments without a rule (e.g. "-ow", "Bula-") are weak evidence; only keep if the
  spread is wide and you can state why (language, sound law).
- Overlap: a new meta that only re-covers names an existing meta already covers adds little; say so.
- Do not invent meanings. If you cannot find a source, say "meaning unconfirmed" and rely on spread.

## Report: write /tmp/meta/out_<your-group>.md containing
1. A summary table of ACCEPTED candidates: text shown to the player (e.g. "Wee", "Mb- · Nd- · Ngg-"),
   Korean gloss (short, like '물', '마을', '언덕', '비음 붙은 첫소리'), language name in Korean if known,
   regex, share %, group, names, districts, regencies, new names covered (not covered by existing metas),
   meaning source URL.
2. The same accepted candidates as Python tuples ready to paste into PATTERNS in tools/hints.py, using the
   file's helpers: word(text, ko), stem(text, ko, RX) or (text, ko, full_regex). Group words of one
   language into one pattern only when they point to the same regions.
3. REJECTED candidates with one line each on why (spread, look-alike, vocabulary, toponym, overlap...).
   These matter: they stop us from trying them again.
4. Regions in your area that still have no usable meta, and what you tried.
Be thorough: mine systematically, then verify each finalist with the harness and a source.
