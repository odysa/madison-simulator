"""Collect canopy and understory returns around the Temin Path corridor.
Run after cloud.py. Pass --fetch for the additional level-ten LAZ tiles
inside the lakeshore envelope. Only the small processed grove list ships.
"""
import sys
from grid import *
from lidar import nodes, bounds, cache
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
import laspy
inverse = Transformer.from_crs(3857,4326,always_xy=True).transform
near=[]
for level,files in nodes.items():
    for name,N in files:
        depth,i,j,k=map(int,name.split('-'))
        d=(bounds[3]-bounds[0])/(1<<depth)
        x=bounds[0]+i*d
        z=bounds[1]+j*d
        a,b=project(*inverse(x,z+d))
        c,e=project(*inverse(x+d,z))
        if a<-124 and b<3 and e>-1450 and c>-3100:
            near.append(name)
print('Tiles',len(near),flush=True)
if '--fetch' in sys.argv:
    with ThreadPoolExecutor(max_workers=3) as pool:
        for i,p in enumerate(pool.map(lambda n:cache('ept-data/'+n+'.laz'),near)):
            if i%100==0:print('Loaded',i,flush=True)
ground=np.load(src/'cloud.npz')['dtm']
high=np.zeros_like(ground,dtype=np.float32)
brush=np.zeros_like(high)
nlow=np.zeros_like(high,dtype=np.uint16)
ncanopy=np.zeros_like(nlow)
taken=0
for name in near:
    path=src/'lidar'/(name+'.laz')
    if not path.exists():continue
    f=laspy.read(path,laz_backend=laspy.LazBackend.Lazrs)
    taken+=1
    x,z=project(*inverse(f.x,f.y))
    c=np.asarray(f.classification)
    a=(x>-3100)&(x< -124)&(z>-1450)&(z<3)&(c>=3)&(c<=5)
    i=np.rint(x[a]-x0).astype(np.int32)
    j=np.rint(z[a]-z0).astype(np.int32)
    y=np.asarray(f.z)[a]-ground[j,i]
    b=(y>=.44)&(y<4.21)
    np.maximum.at(brush,(j[b],i[b]),y[b])
    np.add.at(nlow,(j[b],i[b]),1)
    b=(y>=4.21)&(y<=33)
    np.maximum.at(high,(j[b],i[b]),y[b])
    np.add.at(ncanopy,(j[b],i[b]),1)
print(taken,'tiles,',nlow.sum(),'low vegetation returns,',ncanopy.sum(),'canopy returns')
np.savez_compressed(src/'temin.npz',high=high,brush=brush,nlow=nlow,ncanopy=ncanopy)

