"""Download a limited subset of the 2017 Dane County 3DEP point cloud.
Arguments: estimated counts by depth with no args, fetch selected depths e.g. 1 8."""
import sys, os, math, json, requests, time
from pathlib import Path
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
src=Path(os.getenv('MENDOTA_DATA','../scratch/sources'))/'lidar'
src.mkdir(exist_ok=True)
base='https://usgs-lidar-public.s3.amazonaws.com/WI_DaneCo_2017/'
def cache(name):
    path=src/name.split('/')[-1]
    if not path.exists():
        for trial in range(4):
            try:
                r=requests.get(base+name,timeout=35)
                r.raise_for_status()
                path.write_bytes(r.content)
                break
            except Exception as e:
                print('Retry',name,str(e)[:100],flush=True)
                if trial==3:raise
                time.sleep(trial+1)
    return path
def get(name):return json.loads(cache(name).read_text())
bounds=get('ept.json')['bounds']
proj=Transformer.from_crs(4326,3857,always_xy=True).transform
x0,y0=proj(-89.446,43.064)
x1,y1=proj(-89.390,43.094)
nodes=defaultdict(list)
def query(key):
    for name,num in get('ept-hierarchy/'+key+'.json').items():
        depth,i,j,k=map(int,name.split('-'))
        step=(bounds[3]-bounds[0])/(1<<depth)
        x,y,z=bounds[0]+i*step,bounds[1]+j*step,bounds[2]+k*step
        if x>x1 or x+step<x0 or y>y1 or y+step<y0 or z>385 or z+step<245:continue
        if num<0:
            query(name)
        elif num:
            nodes[depth].append((name,num))
query('0-0-0-0')
print('layers',[(k,len(v),sum(t[1] for t in v)) for k,v in sorted(nodes.items())],flush=True)
if len(sys.argv)>2:
    jobs=[i[0] for k,v in nodes.items() if int(sys.argv[1])<=k<=int(sys.argv[2]) for i in v]
    print('get',len(jobs),flush=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        for i,p in enumerate(pool.map(lambda n:cache('ept-data/'+n+'.laz'),jobs)):
            if i%50==0:print(i,p,flush=True)
