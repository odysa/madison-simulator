"""Build the far terrain profile from the USGS 1/3 arc-second raster.
The shoreline distance field is for rendering shallows only. It is not a
bathymetric survey. Both outputs use the same local coordinates as campus."""
from grid import *
import json,gzip,rasterio
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy.ndimage import map_coordinates, distance_transform_edt
import shapely as S

doc=json.loads(gzip.decompress((dest/'campus.gz').read_bytes()))
def coords(r):
    return np.asarray(r).reshape((-1,2))
def polygon(p):
    return S.Polygon(coords(p[0]),holes=[coords(r) for r in p[1:]])
lake=polygon(doc['shore'])
def water(polys,x,z,n,m,step):
    t=Affine(step,0,x-step*.5,0,step,z-step*.5)
    return rasterize([(p,1) for p in polys],out_shape=(m,n),transform=t,dtype='uint8')

step=64
left,top=-8960,-10112
nx,nz=213,225
Z,X=np.mgrid[0:nz,0:nx]
lons,lats=unproject(X*step+left,Z*step+top)
with rasterio.open(src/'usgs.tif') as f:
    C,R=(~f.transform)*(lons,lats)
    c,r=int(C.min())-7,int(R.min())-7
    tile=f.read(1,window=((r,int(R.max())+8),(c,int(C.max())+8)))
    heights=np.maximum.reduce([map_coordinates(tile,[R-r-.5+i,C-c-.5+j],order=1) for i,j in [(0,0),(-2,-2),(-2,2),(2,-2),(2,2)]])-259.04
    data=np.clip(np.rint(heights),0,248).astype('uint8')
    data[water([lake],left,top,nx,nz,step)==1]=255
deg=2
wet=water([polygon(p) for p in doc['water']],x0,z0,w//deg+1,h//deg+1,deg)
shore=np.clip((distance_transform_edt(wet)-.5)*deg*6+6,0,255).astype('uint8')
body=data.tobytes()+shore.tobytes()
out=dest/'backdrop.gz'
out.write_bytes(gzip.compress(body,compresslevel=9,mtime=0))
print('Distant terrain',data.shape,'near-shore distance',shore.shape,'compressed bytes',out.stat().st_size)
