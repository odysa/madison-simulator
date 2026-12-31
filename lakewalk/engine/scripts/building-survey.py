"""Build the optional offline input for campus-buildings.mjs.

Use the same campus.json and cloud.npz as scripts/compile.py. Supply one or
more caches of UW Campus Map .geojson files keyed by map object number, or
pass --fetch to fill a local cache. Only measurements, reference identifiers
and names are retained. No web requests are made by default.
"""
import argparse
import gzip
import json
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely as S
from shapely.affinity import affine_transform
from shapely.geometry import shape

out = Path('scripts/campus-buildings.json')
parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path, help='folder with campus.json and cloud.npz')
parser.add_argument('--cache', type=Path, action='append')
parser.add_argument('--fetch', action='store_true')
args = parser.parse_args()

with gzip.open('public/world/campus.gz') as source:
    world = json.load(source)
x0, z0, x1, z1 = world['bounds']
survey = json.loads((args.source / 'campus.json').read_text())
ways = {i: p for i, _, p in survey['ways']}
members = next(p for i, _, p in survey['relations'] if i == 7144092)
campus = S.build_area(S.MultiLineString([ways[i] for i, _ in members]))
S.prepare(campus)
roof = np.load(args.source / 'cloud.npz')['roofs'] - 259.04


def references():
    paths = args.cache or [args.source / 'uw-buildings']
    ids = json.loads(out.read_text())['references'] if out.exists() else {}
    if args.fetch:
        paths[0].mkdir(parents=True, exist_ok=True)
        if not ids:
            raise SystemExit('--fetch needs the reference IDs from the checked-in snapshot')
    result = {}
    for p in paths:
        for path in sorted([*p.glob('*.geojson'), *p.glob('map-*.json'), *p.glob('[0-9]*.json')]):
            item = json.loads(path.read_text())
            if item.get('object_type') == 'building':
                result[str(item['id'])] = item
    for key in ids:
        if key not in result and args.fetch:
            url = f'https://map.wisc.edu/api/v1/map_objects/{key}.geojson'
            with urllib.request.urlopen(url, timeout=30) as response:
                data = response.read()
            result[key] = json.loads(data)
            (paths[0] / f'{key}.geojson').write_bytes(data)
            time.sleep(.7)
    missing = set(ids).difference(result)
    if missing:
        raise SystemExit(f'{len(missing)} UW features missing. Supply the full cache or use --fetch.')
    if not result:
        raise SystemExit('No UW Campus Map polygons available.')
    for k in sorted(result, key=int):
        v = result[k]
        p = shape(v['geojson'])
        if p.area <= 0:
            continue
        geo = affine_transform(p, [81440, 0, 0, -111100, 89.4 * 81440, 43.077 * 111100])
        yield k, v, S.make_valid(geo)


def polygon(rings):
    first, *others = [list(zip(p[::2], p[1::2])) for p in rings]
    return S.make_valid(S.Polygon(first, others))


def sample(p, base):
    a, b, c, d = p.bounds
    x, z = np.meshgrid(np.arange(max(x0, int(np.floor(a))), min(x1, int(np.ceil(c))) + 1),
                       np.arange(max(z0, int(np.floor(b))), min(z1, int(np.ceil(d))) + 1))
    S.prepare(p)
    mask = S.contains_xy(p, x, z)
    xx, zz = x[mask], z[mask]
    heights = roof[zz - z0, xx - x0] - base
    valid = (heights > 2) & (heights < 120)
    coverage = round(valid.sum() / max(1, len(heights)), 3)
    if valid.sum() < 8:
        return [0, 0, 0, []]
    med, high = np.quantile(heights[valid], [.5, .97])
    # A fixed nine-metre grid, one metre clear of the facade, so a
    # nearby tree, soil return or adjoining building is less likely to
    # contaminate a probe. Use the local 3 x 3 median, not the peak.
    points = []
    interior = p.buffer(-1)
    good = valid & (xx % 9 == 0) & (zz % 9 == 0) & S.contains_xy(interior, xx, zz)
    for x, z in zip(xx[good], zz[good]):
        ix, iz = int(x - x0), int(z - z0)
        patch = roof[iz-1:iz+2, ix-1:ix+2] - base
        patch = patch[(patch > 2) & (patch < 120)]
        if len(patch) >= 4:
            points.extend((int(x), int(z), round(float(np.median(patch)), 1)))
    return [float(coverage), round(float(med), 1), round(float(high), 1), points]

features = list(references())
tree = S.STRtree([f[2] for f in features])
groups = defaultdict(list)
rows = []
for index, b in enumerate(world['buildings']):
    osm, _, kind, base, _, _, rings, *_ = b
    p = polygon(rings)
    if p.is_empty:
        continue
    inside = campus.covers(p.representative_point())
    matches = []
    for j in tree.query(p):
        key, item, official = features[j]
        area = p.intersection(official).area
        a, f = area / official.area, area / max(p.area, .001)
        if max(a, f) > .3 and area > 9:
            matches.append([int(key), round(a, 3), round(f, 3)])
            groups[key].append(p)
    if not (inside or matches or kind.startswith('university')):
        continue
    matches.sort(key=lambda m: (m[1] + .48 * m[2], m[0]), reverse=True)
    rows.append([index, osm, round(p.area, 1), int(inside), matches, *sample(p, base)])


def line(row):
    return json.dumps(row, ensure_ascii=False, separators=(',', ':'))


# A campus-map feature can include several disconnected OSM buildings.
# Compare their union with the official outline once per reference.
refs = []
for key, item, p in features:
    if not groups[key]:
        continue
    total = S.union_all(groups[key])
    iou = p.intersection(total).area / p.union(total).area
    refs.append('  ' + line(key) + ':' + line([item['name'], item['building_number'], round(iou, 3)]))

out.write_text('{"references":{\n' + ',\n'.join(refs) + '\n},"buildings":[\n'
               + ',\n'.join('  ' + line(r) for r in rows) + '\n]}\n')
print(f'{len(rows)} campus footprints, {len(refs)} UW references, '
      f'{sum(len(r[-1])//3 for r in rows)} roof probes')
