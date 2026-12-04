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

## Sign database (work in progress)

`data/signs_db.json` collects what realistic Street View signs need, per regency and district:

- phone area code per regency (from id.wikipedia "Daftar kode telepon di Indonesia", gaps filled by hand)
- majority religion per regency (Islam / Hindu / Catholic / Protestant / mixed) and the local church (HKBP, GMIT, GMIM, Gereja Toraja, ...), hand-tagged and approximate
- every village name per district and the nearest district seats with distances
- a catalog of sign templates (gates, offices, schools, places of worship, shops, address banners, direction and route signs, election banners)

`tools/` holds the scripts that build the map, question and boundary data.
