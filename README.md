# IndoGuessr

Read an Indonesian roadside sign, guess where it is. A GeoGuessr region-guessing drill for Indonesian placenames.

Play: https://yooshnn.github.io/IndoGuessr/

## Data and licenses

- `items.json`: placenames from [Wilayah Administratif Indonesia](https://github.com/edwardsamuel/Wilayah-Administratif-Indonesia) (source: Badan Pusat Statistik, 2018), licensed ODbL 1.0. This derived file is shared under the same ODbL 1.0. Coordinates are district and regency centre points from [cahyadsn/wilayah_boundaries](https://github.com/cahyadsn/wilayah_boundaries) (MIT).
- `geo.json`: simplified from [superpikar/indonesia-geojson](https://github.com/superpikar/indonesia-geojson) (no license stated in that repository).
- Placename rules follow the r/geoguessr post "A guide to region guessing: Indonesia placenames".
- Street View images are loaded live from the Google Street View Static API. The key in `index.html` is restricted to this site.
