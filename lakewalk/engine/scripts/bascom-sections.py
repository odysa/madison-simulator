"""Examine the two Bascom Hill paths using USGS 3DEP ground returns.

Run after the LAZ subset in lidar.py. Pass --fetch for the highest level
over the two walks. Additional tiles stay outside the general height
pipeline, so this analysis cannot silently change the campus elevation grid.
"""
import sys
import json
import gzip
import laspy
import requests
import numpy as np
from scipy.interpolate import LSQUnivariateSpline
from pyproj import Transformer
from grid import project, src, dest
from lidar import nodes, bounds, base

inverse = Transformer.from_crs(3857, 4326, always_xy=True).transform
path = src / 'ground-detail'
path.mkdir(exist_ok=True)
bbox = -325, -112, 131, 254
xmin, xmax, zmin, zmax = bbox
samples = []
for files in nodes.values():
    for name, _ in files:
        k, i, j, _ = map(int, name.split('-'))
        size = (bounds[3] - bounds[0]) / (1 << k)
        x = bounds[0] + i*size
        y = bounds[1] + j*size
        a, b = project(*inverse(x, y+size))
        c, d = project(*inverse(x+size, y))
        if a>xmax or c<xmin or b>zmax or d<zmin:
            continue
        source = src / 'lidar' / (name+'.laz')
        if not source.exists():
            source = path / (name+'.laz')
        if not source.exists() and '--fetch' in sys.argv:
            response = requests.get(base+'ept-data/'+source.name, timeout=45)
            response.raise_for_status()
            source.write_bytes(response.content)
        cloud = laspy.read(source, laz_backend=laspy.LazBackend.Lazrs)
        X, Z = project(*inverse(cloud.x, cloud.y))
        hit = ((cloud.classification==2) & (X>xmin) & (X<xmax)
               & (Z>zmin) & (Z<zmax))
        if np.any(hit):
            samples.append(np.c_[X[hit],Z[hit],np.array(cloud.z)[hit],cloud.intensity[hit]])

x, z, height, strength = np.concatenate(samples).T
print(len(x), 'classified ground points')
roads = json.loads(gzip.decompress((dest/'campus.gz').read_bytes()))['roads']
for label, start in [('South',[-78.6,247.3]), ('North',[-138.2,185.6]),
                     ('Lower',[-196.3,229.4]), ('Upper',[-258.8,219.4])]:
    path = next(r[-1] for r in roads if r[4][:2]==start)
    points = np.array(path).reshape(-1, 2)
    lateral = label in ['Lower','Upper']
    if lateral:
        points = points[:2]
    at = 0
    parts = []
    for (a,b),(c,d) in zip(points, points[1:]):
        distance = np.hypot(c-a, d-b)
        u,v = (c-a)/distance, (d-b)/distance
        s = (x-a)*u + (z-b)*v
        t = (z-b)*u - (x-a)*v
        use = (s>=0) & (s<distance) & (np.abs(t)<6) & (x>-292) & (x<-153)
        if lateral:
            use &= (s>4) & (s<distance-4)
        parts.append(np.c_[at+s[use],t[use],strength[use],height[use]])
        at += distance
    s, t, power, h = np.concatenate(parts).T
    # Remove longitudinal grade so a cross slope or a shallow gutter
    # appears on the same scale as the flat middle of the path.
    idx = np.where(abs(t)<.82)[0]
    idx = idx[np.argsort(s[idx])]
    knots = np.arange(s[idx[0]]+4, s[idx[-1]]-2, 4)
    baseline = LSQUnivariateSpline(s[idx], h[idx], knots)
    dh = (h-baseline(s))*100
    print(label, 'offset_m height_cm std_cm intensity points')
    for j in range(-10, 10):
        bucket = (t>=.5*j) & (t<.5*(j+1))
        print('%5.2f %5.1f %5.1f %5d %4d' % (
            j*.5+.25, np.median(dh[bucket]), np.std(dh[bucket]),
            np.median(power[bucket]), np.sum(bucket)))
