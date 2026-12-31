"""Bin lidar returns on a 1 m grid to recover terrain, tree canopy and roof heights."""
from grid import *
import laspy, rasterio, rasterio.fill, pyproj
from scipy.ndimage import gaussian_filter, median_filter, map_coordinates
from collections import Counter
to_geo=pyproj.Transformer.from_crs(3857,4326,always_xy=True)
ground=np.zeros((h+1,w+1),dtype=np.float32)
count=np.zeros_like(ground)
trees=np.zeros_like(ground)
roofs=np.zeros_like(ground)
lake=[]
files=list(sorted((src/'lidar').glob('*.laz')))
print('Files',len(files),flush=True)
for i,f in enumerate(files):
    block=laspy.read(f,laz_backend=laspy.LazBackend.Lazrs)
    x,z=project(*to_geo.transform(block.x,block.y))
    x=np.rint(x-x0).astype(np.int32)
    z=np.rint(z-z0).astype(np.int32)
    y=np.array(block.z,dtype=np.float32)
    cl=np.array(block.classification)
    match=(x>=0)&(x<=w)&(z>=0)&(z<=h)&(y>230)&(y<405)
    g=match&(cl==2)
    np.add.at(ground,(z[g],x[g]),y[g])
    np.add.at(count,(z[g],x[g]),1)
    for a,num in [(trees,5),(roofs,6)]:
        r=match&(cl==num)
        np.maximum.at(a,(z[r],x[r]),y[r])
    lake.extend(y[match&(cl==9)&(z<-z0)][::10])
    if i%250==0:print(i,flush=True)
print('Water',np.quantile(lake,[.05,.25,.5,.75,.95]))
ground/=np.maximum(count,1)
print('ground samples',np.count_nonzero(count),int(count.sum()),np.mean(count))
ground=rasterio.fill.fillnodata(ground,mask=(count>0).astype('uint8'),max_search_distance=90,smoothing_iterations=2)
with rasterio.open(src/'usgs.tif') as ds:
    for zz in range(0,h+1,128):
        rz,rx=np.where(ground[zz:zz+128]==0)
        if len(rz):
            lons,lats=unproject(rx+x0,rz+zz+z0)
            c,r=(~ds.transform)*(lons,lats)
            top,left=int(r.min())-2,int(c.min())-2
            win=ds.read(1,window=((top,int(r.max())+3),(left,int(c.max())+3)))
            ground[rz+zz,rx]=map_coordinates(win,[r-top-.5,c-left-.5],order=1)
print('ground',np.quantile(ground,[0,.25,.5,.75,.99,1]))
ground=gaussian_filter(median_filter(ground,size=3),1.07)
np.savez(src/'cloud.npz',dtm=ground,trees=trees,roofs=roofs)
