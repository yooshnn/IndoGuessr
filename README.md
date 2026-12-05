# IndoGuessr

Read an Indonesian roadside sign, drop a pin where you think it is. A GeoGuessr-style drill for
Indonesian placenames.

Play: https://yooshnn.github.io/indoguessr/

- **Play** opens two modes, then the medals (PLAY again goes back to the modes; the mode played last has
  a yellow dot and is kept between visits). **Signs** reads whole signs and gets harder round by round
  (below). **Regencies** shows only the regency or city name (Kab. Sleman, Kota Medan, on signs that
  carry just that), drawn as the game's locations fall, so busy regencies come up more; its answer area
  is that regency. Everything else is the same: the island picked, the medals, HP, the breakdown.
- **HP**: 6,000 (also the cap). Every sign has an answer area: the smallest unit it names (a
  district, or a village's district; the regency when it names only that). Always one area. A pin inside heals 1,000. Outside, the straight line from the pin to the spot counts only where it
  runs outside the area (the result draws that part dark, the part inside yellow): the medal
  sets where that costs nothing — Silver 200 km, Gold 50 km (about the average miss for that
  GeoGuessr Explorer medal on a map our size), Platinum none (anything outside costs). On one island these
  scale with its size, as GeoGuessr's do with a map's (the diagonal of its locations' box over all of
  Indonesia's, 4,030 km): Sumatra about half (Gold 24 km), Java a quarter (13 km), Bali a twenty-fifth (2 km). Every 10x farther costs
  1,000 HP (up to −2,000), every 10x closer heals up to 1,000. Outlines are simplified to about
  300 m, so a pin within 1.5 km of the edge counts as inside. 15 seconds per round.
- **Lessons** (the title's second button) open over slabs like a run starts: the word stamps in over all of
  Indonesia lighting up, then the camera flies to the first chapter as the list rises. 20 chapters, 67 lessons of up to four words each, grouped by island.
  The chapters most worth learning are marked Recommended: the top 40% by score (the use of their words),
  so never more than half; inside an island they come first. The list
  shows on a map strip what the chosen chapter covers; a chapter shows its lessons as a road over its area
  and the chosen lesson's words below (tap one to shade where it points). A lesson teaches each word on
  the map: its real names where they really are (dots, and a few as small signs), with how likely each
  region is shaded. Then a quiz: a region lights up, and of four real names one is from there with a
  word of the lesson; the other three are from elsewhere, without any of its words (one from the same
  island, two from anywhere, none more than 5 letters longer or shorter). After answering, the four
  names show where they are, the ones off screen as speech bubbles on the edge pointing their way.
  A third right earns one pip, two thirds two, all three. Pips last the session only for now
  (`research/progress.md` has the plan for keeping them).
- **GAME OVER** is the run's breakdown: HP round by round; by island, what was won and lost there
  and which island was taken for which (Mix-ups); a replay of every round; the clues as a
  dictionary, missed first; the regency names that were on the sign while the pin went outside them,
  as cards; the meta to watch for next run. Any round opens over the page.
- **Where**: the tag at the top left of the title opens the island list (All Indonesia first); the
  camera moves to the pick. The start screen names it too: after the medal stamps in, the camera
  flies from all of Indonesia to the island, which lights up, and a road sign names it. The map can also be tapped and dragged. Land without Street View coverage is drawn darker.

Colour on the map means the same everywhere: yellow is the truth and how close to it (the answer and
its area in full, with a dark edge; how likely each region is given the signs, from pale to strong
yellow), red is the player (the pin, what was lost), white is what is picked. The red outlines are just
the coastline; green is only the signs themselves.

## How it runs

The app is one state machine (`src/app/machine.ts`). Every state carries what it needs and no more,
so a combination that should not exist cannot be written down:

```
loading → title (licenses over it) → starting → run → over → starting (AGAIN) | title (HOME)
             │                                    └ round: loading → aiming → answering → reveal → done
             └ lessons → title (HOME)
```

`step(state, event)` is pure and ignores events that mean nothing in the current state (a second
GUESS, a NEXT before the answer). It also scores: a run's stats (HP, rounds, distances) are
values held in the state, and `scoreRound` (game/session.ts) turns a measured guess into new stats
and a result. The UI measures where the pin lies against the answer area (that needs the outlines)
and sends that; it never decides a score. A `Deck` draws the run's signs. Components render the
state and send events; they hold nothing of their own beyond what is on screen (an open list, a
running count).

GAME OVER keeps the run's log (`Stats.log`: every round's sign, pin and result) and takes it apart in
`game/breakdown.ts`, pure: each clue on a sign is judged by where the answer and the pin lie against
the clue's own area (the regency, the province, the regions a meta points to). Answer inside and pin
inside is *used*, answer inside and pin outside is *missed*, answer outside and pin inside is
*fooled* (a meta that was wrong this time, and was believed); both outside says nothing. The region
and regency lookups come from the outlines (`map/where.ts`). The round opened over the breakdown is
the machine's `inspect`.

Effects belong to the state that started them. Every round phase the machine enters gets the next
`seq` number; the `RoundDirector` (ui/round-director.ts) runs a phase's effects on an `AbortSignal`
for as long as that number is on screen, and aborts them when it changes. The clock, loading the answer area, the reveal
(map, count, the chip flying to the bar) all run on that signal, so nothing from a round that was
skipped can draw on the next one. Landing effects are one-shot Web Animations (`ui/fx.ts`) that
leave no classes behind (the round title stamp too). The director drives the scene only through a
small `Stage` interface; `ig-game` renders and provides it.

The lessons are one state of the machine; what they have open (the list, a chapter, a lesson and its
step) is theirs (`ui/ig-lessons.ts`), as nothing in them changes the rest of the app. The rules are
in `game/lessons.ts`, pure and tested: which names a lesson learns by, how a question picks its four
names, the pips. Their map (`map/lesson-map.ts`) fits every view into the part above the bottom sheet,
so what matters is never under it. Both maps share one gesture state machine (`lib/gestures.ts`:
idle → pressed → dragging ⇄ pinching).

## Layout

```
index.html              page shell (Vite entry)
src/
  main.ts               styles + <ig-app>
  app/machine.ts        the app state machine: states, events, step(), keys (pure)
  data/                 types of the data files, World (loading and lookups)
  game/                 rules, no DOM: hints.ts reads names, question.ts builds a sign and its
                        clues, sign.ts holds the made-up wording, session.ts (Deck, Stats,
                        scoreRound), breakdown.ts, scoring.ts, area.ts, difficulty.ts, settings.ts,
                        lessons.ts
  map/                  map-view.ts the SVG map (pan, pinch, pins, answer animation);
                        outlines.ts loads district and regency outlines; where.ts
                        finds the region or regency a point lies in; lesson-map.ts the lessons' map
  ui/                   Lit components: ig-app, ig-title (+ title-map.ts), ig-dialogs, ig-game
                        (+ round-director.ts), ig-result, ig-game-over (+ replay.ts, breakdown-text.ts), ig-lessons;
                        fx.ts one-shot effects; text.ts renders signs,
                        Korean readings and clue chips
  lib/                  anim.ts (cancellable animation), gestures.ts, hangul.ts, geo.ts,
                        random.ts, format.ts
  styles/               one stylesheet per screen
public/data/            places.json, hints.json, geo.json, lessons.json, bnd/ (built by tools/)
tools/                  Python: builds public/data from the source datasets
tests/unit/             Vitest: question rules over every location, scoring, the state machine, lessons
tests/e2e/check.py      Playwright: plays the built site on phone sizes
research/               Street View survey and the full hint score table
```

Facts and judgements are kept apart. `places.json` holds only facts (names, codes, which district a
location is in). `hints.json` holds what those names suggest. The game combines the two at run time;
nothing like "this name points to another region" is stored with a location. Game rules (`src/game`)
do not touch the DOM, so they are tested in Node against the real data.

Components render into the light DOM (no Shadow DOM), so the stylesheets in `src/styles` apply as
plain CSS. Reactive properties use `static properties` with `declare` fields; no decorators.

## Data

### public/data/places.json

```
islands     {id: name}                              title map and area picker, in order
regions     {id: {name, ko, island}}                the areas a player picks; hints are counted per region
provinces   {BPS code: {name, short, ko, bank}}     short form on signs ("Sumut"), regional bank name
regencies   {BPS code: {name, kind, region, religion, unit}}
              kind      kab | kota
              religion  I H K P X (main religion, for the worship-place sign)
              unit      key into hints.units: what villages are called there
districts   {Kemendagri code: {name, regency, villages, near}}
              villages  all village names (BPS)
              near      covered districts of the same regency within 30 km, nearest first
locations   {fields: [lat, lng, pano, heading, district], rows: [...]}
```

A location names only its district; district → regency → province and region. Districts are keyed by
the code of their boundary polygon (Kemendagri), which is also the key of the outlines in `public/data/bnd/`;
names and regency membership come from BPS, matched by name, because the two code systems differ in
some provinces.

### public/data/hints.json

```
patterns    [{id, lang, words: [{text, ko, rx}], regions, pct, tier, names}]
units       {id: {village, head, district, hall?, label?, head_clue?, ko?, district_ko?, regions?}}
words       {word: meaning}       common words in regency names (Utara = 북)
joined_words [word]               also read when joined to the rest of a name (Gunungkidul)
anchors     {name: meaning}       islands, rivers and old regions several regency names share
```

A unit with `regions` is itself a clue (Nagari is only used in West Sumatra); `desa` and `kelurahan`
are national defaults and are not.

### public/data/lessons.json

```
chapters      [{island, name, box, score, lessons: [[word]]}]      island: an island id, or 'malay'
  word        {text, ko, lang, pct, regions, islands, dist, names, rx: [regex], unit?, pts: [point]}
  point       [x, y, name, region, regency name, label]      x, y in map units; label: Desa, Gampong, Kec. ...
regionIsland  {region: island}
regionBox     {region: [x0, y0, x1, y1]}
```

Built by `tools/lessons.py` from hints.json, places.json, geo.json and bnd/: each pattern word scored on
its own the way hints.py scores a pattern (kept from 70%, 5 names); chapters are hand-made themes listed
there, kept with their island, and inside them everything goes by use (how often a word shows up in the
game, times how sure it is, over the square root of the regions it points to): the words of a chapter
in that order, four to a lesson, and the chapters of an island by score; up to 160 real names per word, each placed at a random point inside its own district's outline
(districts at their middle). Names with abbreviations, slashes or single letters are left out.
Loaded only when Study is opened (about 760 kB).

## How questions are made

Each round is a real WorldGuessr Street View location. The sign text is a made-up frame (mosque board,
village office, school, shop, bank, anniversary or election banner); the place names on it are the real
village, district, regency and province of that location.

How often each level of name appears follows a survey of 100 random game locations on Street View
(`research/streetview_survey.json`): 63 had no readable text, 9 showed place names. Of those 9, the
regency or city name appeared in 8, the province in 3 (always next to a regency), districts in 5 and
villages in 3. Island names never appeared, so they are never used. Phone area codes, church names and
direction signs were not seen and are not used.

A village name that carries a pattern counted for another region is never put on a sign; a district
name like that appears only next to its regency name. So a sign never teaches the wrong place.

Play mode gets harder round by round (`src/game/difficulty.ts`):
the share of signs with a meta and the share with the regency name both start at 100%, ease down along
S-curves (meta first, centred on round 12; regency later, centred on round 21) to 50% at round 30, then
lose 1% a round to 0% at round 80. Each round decides both, then draws places until a sign fits. A sign
with no regency name and no meta still carries a district or village name found in one region only.

## How hints are scored

A pattern is a word from a regional language with a stated meaning (Way = river in Lampungese), a sound
feature with a stated reason (Bugis double consonants), or a start concentrated in one place on its own
(Du- in Gorontalo, 91%). Spelling-format clues (spacing, hyphens, numerals) are left out until they are
confirmed on Street View.

Each pattern is scored on every village and district name in districts that have game locations,
weighted so each district counts as much as the locations in it, and grouped with up to 3 adjacent
regions (`tools/reference.py`). The smallest group holding at least 85% makes a strong hint (red badge).
A word spread over a whole language area that no small group holds at 85% is counted by one whole
island, or by the Malay pair Sumatra + Kalimantan (Sungai, Hulu, Teluk …), if that holds 85%.
Otherwise 50–85% makes a weak hint (grey badge); below 50% is dropped. `research/patterns.tsv` lists every pattern with
its top regions, dropped ones included. The result screen lists every hint a sign offers, most reliable
first, and shows only the words that are on the sign. A hint is listed whenever its words are on the sign,
also when this answer lies outside its regions: a 56% hint is wrong almost half the time.

## Building

```
npm install
npm run dev            # local server with reload
npm run check          # type check + unit tests
npm run build          # dist/, with the Street View key from .env.production
python3 tests/e2e/check.py --shots /tmp/shots   # after a build; needs playwright
```

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`). Without
`VITE_SV_KEY` the game runs without photos.

The data in `public/data` is built from source datasets (not in this repository), in one folder:

```
worldguessr/data/world-*.json          github.com/codergautam/worldguessr
wilayah_boundaries/db/{kab,kec}/*.sql  github.com/cahyadsn/wilayah_boundaries
bps/{regencies,districts,villages}.csv github.com/edwardsamuel/Wilayah-Administratif-Indonesia
provinces.geojson                      indonesia-en.geojson from github.com/superpikar/indonesia-geojson
```

```
pip install shapely
python3 tools/build.py --sources SOURCES
```

`tools/reference.py` holds the hand-kept tables (regions, provinces, religion, village words);
`tools/hints.py` holds the pattern list. `tools/score_pattern.py REGEX` scores a candidate the same way;
`research/metas/` has the second round of mining, with what was rejected and why. Types in `src/data/types.ts` follow the files they write.

## Data and licenses

- Locations: Street View locations in Indonesia from [WorldGuessr](https://github.com/codergautam/worldguessr), used under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0). Required Notice: Copyright Gautam Anand (https://worldguessr.com). This project is non-commercial.
- Names: real village, district and regency names from [Wilayah Administratif Indonesia](https://github.com/edwardsamuel/Wilayah-Administratif-Indonesia) (source: Badan Pusat Statistik, 2018), licensed ODbL 1.0; `data/places.json`, `data/hints.json` and `data/lessons.json` are derived and shared under the same ODbL 1.0.
- Districts and outlines: [cahyadsn/wilayah_boundaries](https://github.com/cahyadsn/wilayah_boundaries) (MIT).
- Map: simplified from [superpikar/indonesia-geojson](https://github.com/superpikar/indonesia-geojson) (no license stated in that repository).
- Hints: first ideas from the r/geoguessr post "A guide to region guessing: Indonesia placenames"; Gorontalo sound rules after J. Noorduyn, *Sound changes in the Gorontalo language* (Pacific Linguistics).
- Street View is shown through the Google Maps Embed API (see the [Google Privacy Policy](https://policies.google.com/privacy)). The key in `.env.production` is restricted to this site.
