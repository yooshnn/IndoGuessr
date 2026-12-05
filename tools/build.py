"""Build the data the game loads (public/data). The page itself is built with Vite (npm run build).

  python3 tools/build.py --sources DIR

DIR holds the source datasets (see README): worldguessr/, wilayah_boundaries/, bps/,
provinces.geojson."""
import argparse, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import geo, hints, lessons, places  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--sources', required=True)
a = ap.parse_args()
data = os.path.join(ROOT, 'public', 'data')

p = places.build(a.sources, f'{data}/places.json')
hints.build(p, f'{data}/hints.json', os.path.join(ROOT, 'research', 'patterns.tsv'))
geo.build_map(a.sources, f'{data}/geo.json')
geo.build_outlines(a.sources, p, f'{data}/bnd')
lessons.build()
