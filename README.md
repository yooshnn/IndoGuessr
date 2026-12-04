# IndoGuessr

Read an Indonesian roadside sign, drop a pin where you think it is. A GeoGuessr-style drill for Indonesian placenames.

Play: https://yooshnn.github.io/indoguessr/

- **Play**: 5,000 HP. A pin 50 km from the spot costs nothing; every 10x farther costs 1,000 HP (up to −2,000), every 10x closer heals 1,000 (up to +1,000). 15 seconds per round.
- **Study**: no HP, no timer, clues shown up front. Optionally limited to one island.

## Data and licenses

- `locs.json`: Street View locations in Indonesia from [WorldGuessr](https://github.com/codergautam/worldguessr), used under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0). Required Notice: Copyright Gautam Anand (https://worldguessr.com). This project is non-commercial.
- Sign text in `locs.json` uses real village, district and regency names from [Wilayah Administratif Indonesia](https://github.com/edwardsamuel/Wilayah-Administratif-Indonesia) (source: Badan Pusat Statistik, 2018), licensed ODbL 1.0; the derived names are shared under the same ODbL 1.0. Districts were matched with boundaries from [cahyadsn/wilayah_boundaries](https://github.com/cahyadsn/wilayah_boundaries) (MIT).
- `bnd/*.json`: simplified regency and district outlines per province from [cahyadsn/wilayah_boundaries](https://github.com/cahyadsn/wilayah_boundaries) (MIT), shown when you tap a place name on the result.
- `geo.json`: simplified from [superpikar/indonesia-geojson](https://github.com/superpikar/indonesia-geojson) (no license stated in that repository).
- Placename rules follow the r/geoguessr post "A guide to region guessing: Indonesia placenames".
- Street View is shown through the Google Maps Embed API (see the [Google Privacy Policy](https://policies.google.com/privacy)). The key in `index.html` is restricted to this site.

## How questions are made

Each round is a real WorldGuessr Street View location. The sign text is a made-up frame (mosque board,
village office, school, shop, bank, anniversary or election banner); the place names on it are the real
village, district, regency and province of that location.

How often each level of name appears follows a survey of 100 random game locations on Street View
(`data/streetview_survey.json`): 63 had no readable text, 9 showed place names. Of those 9, the
regency or city name appeared in 8, the province in 3 (always next to a regency), districts in 5 and
villages in 3. Island names never appeared, so they are never used. Phone area codes, church names and
direction signs were not seen and are not used.

Names that look like another region (for example a Javanese-style name in Lampung) are only shown next
to the regency name, so a sign never points somewhere else.

Placename patterns (`data/patterns.json`, built by `tools/patterns.py`) are words from a regional language
with a stated meaning (Way = river in Lampungese), or a sound feature with a stated reason (Bugis double
consonants), or a start that is itself heavily concentrated in one region (Du- in Gorontalo, 91%), as written in real village and district names. The result shows only the words the sign has. Each pattern is scored on the districts that have
Street View coverage, weighted by how many game locations each holds, and grouped with up to 3 adjacent
regions. A pattern that lands in its group 85% of the time or more is shown as an explanation; 50–85% goes
with a grey badge; below 50% is not used. Every pattern a sign offers is listed, most reliable first. Spelling-format clues (spacing, hyphens, numerals) are left out until
they are confirmed on Street View.

`data/signs_db.json` holds the per-district village lists and neighbouring districts used for the signs.

`tools/` holds the scripts that build the map, question and boundary data.
