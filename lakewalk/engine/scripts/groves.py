"""Recover lower trees missed by the city-scale peak detector.
The raster support gives candidate crowns, not surveyed trunk positions.
Run after shore-returns.py and compile.py in the game directory.
"""
from grid import *
import math,json,gzip,random
from shapely.geometry import LineString
from scipy.spatial import cKDTree
from collections import defaultdict
raw=np.load(src/'temin.npz')
high=raw['high']
brush=raw['brush']
low=raw['nlow']
dtm=np.load(src/'cloud.npz')['dtm']-259.04
city=json.load(gzip.open(dest/'campus.gz'))
prior=np.array(city['trees'])
crowns=cKDTree(prior[:,:2])
rng=random.Random(4381)
points=[]
plants=[]
seen=set()
for kind,width,surface,name,xy in city['roads']:
    if name!='Howard Temin Lakeshore Path' or len(xy)<6:continue
    line=LineString(np.array(xy).reshape((-1,2)))
    for d in np.arange(.5,line.length,1.44):
        at=line.interpolate(d)
        if at.x>-206 or -1764<at.x<-1716:continue
        a=line.interpolate(max(0,d-.5))
        b=line.interpolate(d+.5)
        k=math.atan2(b.y-a.y,b.x-a.x)
        for sign in [-1,1]:
            for radius in [3.28,4.73,6.47,8.19]:
                r=sign*(radius+rng.uniform(-.18,.18))
                x,z=round(at.x+r*math.sin(k),1),round(at.y-r*math.cos(k),1)
                i,j=int(round(x))-x0,int(round(z))-z0
                if (i,j) in seen or dtm[j,i]<.265:continue
                seen.add((i,j))
                # A small supported grouping of lower returns. Isolated
                # points can represent riders or walkers on nearby trails.
                pixels=np.s_[j-1:j+2,i-1:i+2]
                n=int(low[pixels].sum())
                short=brush[pixels]
                if n>=2 and np.count_nonzero(short)>1:
                    top=round(float(np.quantile(short[short>0],.72)),1)
                    plants.append((n,x,z,top))
                local=high[j-2:j+3,i-2:i+3]
                count=np.count_nonzero(local)
                if count<9:continue
                peak=round(float(np.quantile(local[local>0],.79)),1)
                if peak<5.15 or peak>28:continue
                # Keep the trees already represented on the same bank.
                neighbors=prior[crowns.query_ball_point([x,z],14)]
                vis=0
                reject=False
                for X,Z,h,p in neighbors:
                    u=math.hypot(X-x,Z-z)
                    if u<max(4.95,.339*h,.35*peak):
                        reject=True
                        break
                    if u<.437*h:vis=max(vis,h*(.62+.34*math.sqrt(max(0.,1-(u/(.437*h))**2))))
                if reject or vis>peak*.845:continue
                score=peak*(.56+.021*count)*(.989+.027*rng.random())/(1+radius*.027)
                points.append((score,x,z,peak))
def thin(seeds,trees):
    result=[]
    close=defaultdict(list)
    for _,x,z,v in sorted(seeds,reverse=True):
        sx,sz=int(x//12),int(z//12)
        if any(math.hypot(a-x,c-z)<(max(6.28,.46*h,.43*v) if trees else 2.54)
           for i in range(sx-1,sx+2) for j in range(sz-1,sz+2)
           for a,c,h in close[i,j]):continue
        close[sx,sz].append((x,z,v))
        result.append([x,z,v])
    return sorted(result)
d=dict(canopy=thin(points,True),brush=thin(plants,False))
print('Groves',len(d['canopy']),'brush',len(d['brush']))
for key in ['canopy','brush']:print(key,[v for v in d[key] if -743<v[0]<-682][:17])
raw=json.dumps(d,separators=(',',':'))+'\n'
Path('src/groves.json').write_text(raw)
(dest/'groves.gz').write_bytes(gzip.compress(raw.encode(),mtime=0))

