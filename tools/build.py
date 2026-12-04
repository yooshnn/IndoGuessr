"""Build everything the game loads.

  python3 tools/build.py --sources DIR [--key STREET_VIEW_KEY] [--only data|page]

DIR holds the source datasets (see README): worldguessr/, wilayah_boundaries/, bps/,
provinces.geojson. The page step needs no sources."""
import argparse, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import geo, hints, page, places  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--sources')
ap.add_argument('--key', default=os.environ.get('SV_KEY', ''))
ap.add_argument('--only', choices=['data', 'page'])
a = ap.parse_args()
data = os.path.join(ROOT, 'data')

if a.only != 'page':
    if not a.sources:
        ap.error('--sources is needed to build data')
    p = places.build(a.sources, f'{data}/places.json')
    hints.build(p, f'{data}/hints.json', os.path.join(ROOT, 'research', 'patterns.tsv'))
    geo.build_map(a.sources, f'{data}/geo.json')
    geo.build_outlines(a.sources, p, f'{data}/bnd')
if a.only != 'data':
    page.build(ROOT, os.path.join(ROOT, 'index.html'), a.key)
