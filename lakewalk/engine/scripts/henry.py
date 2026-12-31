"""Build the N Henry Street addition from Overpass JSON and a DEM tile.
Run from the repository root. See tests/henry-references.md for the inputs.
"""
import gzip
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from shapely.geometry import box, LineString, Polygon
from grid import project, unproject

block = json.loads(Path(sys.argv[1]).read_text())
dem = np.asarray(Image.open(sys.argv[2]))
assert dem.shape == (512, 512)
city = json.loads(gzip.decompress(Path('public/world/campus.gz').read_bytes()))
seams = [(p[i], p[i+1]) for *_, p in city['roads'] for i in [0, len(p)-2] if p[i] == 768]
extent = box(768, 0, 1024, 512)
roads, areas, trees, props, crossings = [], [], [], [], []

def point(p):
    return project(p['lon'], p['lat'])

def flat(points, snap=False):
    result = []
    for a, b in points:
        x, z = round(a, 1), round(b, 1)
        if snap and x == 768:
            near = min(seams, key=lambda p: abs(z-p[1]))
            if abs(near[1]-z) < .35:
                z = near[1]
        if result[-2:] != [x, z]:
            result.extend((x, z))
    return result

def parts(shape):
    if shape.is_empty:
        return
    if hasattr(shape, 'geoms'):
        for piece in shape.geoms:
            yield from parts(piece)
    else:
        yield shape

for o in block['elements']:
    t = o['tags']
    kind = t.get('highway')
    if o['type'] == 'node':
        x, z = flat([point(o)])
        if x <= 768 or x > 1024 or not 0 < z < 512:
            continue
        if t.get('natural') == 'tree':
            # Scale estimates are stable between exports.
            height = round(5.2 + (o['id'] % 47)*.1, 1)
            # Keep the canopy clear of signage along the diner's narrow front.
            if (x, z) == (796.2, 213.2):
                height = 14.2
            trees.append([x, z, height, 0])
        elif kind or t.get('amenity'):
            props.append([kind or t['amenity'], x, z, -1])
        continue
    coords = [point(p) for p in o['geometry']]
    if t.get('area') == 'yes' or t.get('amenity') == 'parking':
        surface = 2 if t.get('amenity') == 'parking' else 1
        for poly in parts(Polygon(coords).buffer(0).intersection(extent)):
            if poly.area > .3:
                areas.append([surface, [flat(list(poly.exterior.coords)[:-1])]])
        continue
    if t.get('tunnel') or t.get('indoor') == 'yes' or t.get('access') == 'no':
        continue
    if kind in ('secondary', 'tertiary'):
        code, width = 1, 7
    elif kind == 'residential':
        code, width = 2, 5 if t.get('oneway') == 'yes' else 7.5
    elif kind == 'service':
        code, width = 3, 3.4 if t.get('service') == 'driveway' else 4.7
    elif t.get('footway') == 'crossing':
        code, width = 5, 2.5
    elif kind == 'pedestrian':
        code, width = 4, 3.5
    elif kind == 'steps':
        code, width = 6, 2.7
    elif kind == 'footway':
        code, width = 0, 2.3
    else:
        continue
    surface = 2 if 1 <= code <= 3 else 3 if t.get('surface') in ('bricks','paving_stones') else 1
    for line in parts(LineString(coords).intersection(extent)):
        if line.length > .15:
            p = flat(line.coords, True)
            roads.append([code, width, surface, t.get('name', ''), p])
            # Use the same 5 cm midpoint key as scripts/crossings.py.
            if code == 5:
                style = 'no' if t.get('crossing') == 'unmarked' else t.get('crossing:markings')
                if style in ('lines', 'ladder', 'no'):
                    key = round((p[0]+p[-2])*10) + 131072*round((p[1]+p[-1])*10)
                    crossings.append([key, style])

# Tile 14/4123/6015 is in Web Mercator. Sample the decimetre field on
# eight-metre centres, relative to the same lake level as compile.py.
z, x = np.mgrid[0:513:8, 768:1025:8]
lon, lat = unproject(x, z)
c = ((lon + 180)/360*16384 - 4123)*512 - .5
r = ((1 - np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*16384 - 6015)*512 - .5
assert min(r.min(), c.min()) > 0 and max(r.max(), c.max()) < 511
meters = map_coordinates(gaussian_filter(dem, 1), [r,c], order=1) - 259.04
grade = np.rint(meters*10).astype(int).tolist()
out = dict(grade=grade, roads=roads, areas=areas, trees=trees, props=props, crossings=crossings)
with open('src/henry.json','w') as f:
    groups = ['"'+k+'":[\n'+',\n'.join(json.dumps(row, separators=(',',':')) for row in rows)+'\n]' for k,rows in out.items()]
    f.write('{\n'+',\n'.join(groups)+'\n}\n')
Path('public/world/henry.gz').write_bytes(gzip.compress(Path('src/henry.json').read_bytes(), mtime=0))
print({k:len(v) for k,v in out.items()})
