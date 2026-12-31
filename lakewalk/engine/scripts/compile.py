"""Convert extracted OSM + Dane County lidar to the compact browser world.

Geometry is kept in east/south meters. The binary elevation grid carries delta
coded 2 m samples in centimeters above the modeled water surface.
"""
from grid import *
import json, gzip, re, random, math, sys
from collections import Counter,defaultdict
from scipy.ndimage import gaussian_filter, maximum_filter, distance_transform_edt, minimum_filter
import shapely as S
from rasterio.features import rasterize
from rasterio.transform import Affine
from shapely.geometry.polygon import orient
random.seed(1977)
rng=np.random.default_rng(620)
q=json.load(open(src/'campus.json'))
data=np.load(src/'cloud.npz')
y0=259.04
ground=data['dtm']-y0
trees=np.maximum(data['trees']-y0-ground,0)
roofs=data['roofs']-y0
ways={i:p for i,t,p in q['ways']}
area=S.box(x0,z0,x1,z1)
total=S.box(x0-260,z0-300,x1+550,z1+260)
def flat(points, n=1):
    return [round(v,n) for pt in points for v in pt]
def coords(poly):
    poly=orient(poly,sign=1)
    return [flat(poly.exterior.coords[:-1])]+[flat(r.coords[:-1]) for r in poly.interiors if S.Polygon(r).area>6]
def polygons(g):
    if g.geom_type=='Polygon' and not g.is_empty:
        yield g
    elif g.geom_type in ('GeometryCollection','MultiPolygon'):
        for a in g.geoms:yield from polygons(a)
def rings(p,role):
    lines=[ways[k] for k,r in p if r==role and k in ways and len(ways[k])>=2]
    if not lines:return []
    return list(S.polygonize([S.line_merge(S.MultiLineString(lines))]).geoms)
def raster(shapes):
    return rasterize(shapes,out_shape=ground.shape,fill=0,default_value=1,transform=Affine.translation(x0-.5,z0-.5),dtype='uint8')
def alt(x,z):
    return float(ground[min(h,max(0,round(z)-z0)),min(w,max(0,round(x)-x0))])
def size(v,default):
    if v is None:return default
    a=re.match('[0-9.]+',str(v))
    if not a:return default
    return round(float(a[0])*(.3048 if 'ft' in v or "'" in v else 1),2)
def inside(x,z):return x0<=x<=x1 and z0<=z<=z1
def point(p):return int(round(p[1]))-z0,int(round(p[0]))-x0
def emit(obj,name):
    b=json.dumps(obj,separators=(',',':'),ensure_ascii=False).encode()
    (dest/(name+'.gz')).write_bytes(gzip.compress(b,compresslevel=8,mtime=0))
    print(name,len(b),'bytes ->',(dest/(name+'.gz')).stat().st_size,flush=True)
def tag(t,k):
    return t.get(k,'')
forms=[]
rel_ways=set()
for i,t,p in q['relations']:
    if t.get('type')!='multipolygon':continue
    outer=rings(p,'outer')
    holes=rings(p,'inner')
    for a in outer:
        shape=S.make_valid(a)
        for inner in holes:
            if shape.contains(inner.representative_point()):shape=shape.difference(S.make_valid(inner))
        for poly in polygons(shape):
            if poly.intersects(total):
                forms.append((-i,t,poly))
                rel_ways.update(k for k,rl in p if rl=='outer')
for i,t,p in q['ways']:
    if not t or len(p)<4 or p[0]!=p[-1] or i in rel_ways:continue
    shp=S.Polygon(p)
    if not shp.intersects(total):continue
    for poly in polygons(S.make_valid(shp)):
        if poly.area>.35:forms.append((i,t,poly))
print('polygons',len(forms),flush=True)
lake=next(poly for i,t,poly in forms if t.get('name')=='Lake Mendota')
water=[lake]
for i,t,poly in forms:
    if t.get('natural')=='water' and poly.intersects(area) and t.get('name') not in ['Lake Monona','Lake Mendota'] and poly.area>12 and alt(poly.centroid.x,poly.centroid.y)<3.1:
        water.append(poly)
shore=raster(water)
# Clear submerged lidar returns and shape the shore. Preserve the measured
# inland grade. A continuous level lake cuts the sloped shoreline mesh.
d=distance_transform_edt(1-shore)
ground[shore>0]=-.48
ground[(d>0)&(d<6)]=np.maximum(ground[(d>0)&(d<6)],.36)
a=ground[0:1680]
a[(a<-.7)]=.22
# Smooth the terrace's seating tiers. Lidar in the 2017 survey also contains
# ongoing renovation work and missed ground beneath the shade trees.
for z in range(-18,68):
    for x in range(-9,74):
        if shore[z-z0,x-x0]:continue
        near=np.interp(x,[-32,55,65,74],[-14.1,3.1,2.69,.48])
        y=float(np.interp(z,[near,near+4.1,near+7.3,17,21,22.5,28,30,35,38,60],[1.04,1.1,2.14,2.17,2.26,2.89,2.92,3.54,3.56,4.24,4.26]))
        f=max(0,min(1,(x+9)/11,(74-x)/9,(68-z)/9))
        ground[z-z0,x-x0]=(1-f)*alt(x,z)+y*f
# Keep stadium field level
for z in range(692,845):
    for x in range(-1080,-986):
        ground[z-z0,x-x0]=alt(-1033,790)
elevation=np.rint(ground[::2,::2]*100).astype('<i2')
elevation[:,1:]=np.diff(elevation,axis=1)
(dest/'height.gz').write_bytes(gzip.compress(elevation.tobytes(),compresslevel=7,mtime=0))
print('height',(dest/'height.gz').stat().st_size,flush=True)
city=dict(bounds=[x0,z0,x1,z1],shore=coords(lake.simplify(2.2)),water=[],buildings=[],roads=[],areas=[],trees=[],props=[],piers=[],walls=[],gardens=[])
city['water']=[coords(c.simplify(.33)) for p in water for c in polygons(p.intersection(area))]
# Material codes for ground raster: lawn, concrete, asphalt, brick, crushed
# limestone, mulched garden, forest litter, athletics, sand, plaza.
def ground_type(i,t):
    a=t.get('amenity')
    n=t.get('natural')
    l=t.get('leisure')
    h=t.get('highway')
    surf=t.get('surface')
    if i==-18940001 or a=='biergarten' or l=='outdoor_seating':return 9
    if l in ('pitch','track','stadium'):
        if t.get('sport') in ['tennis','basketball'] or l=='track':return 7
        return 0
    if n in ('wood','scrub') or t.get('landuse')=='forest':return 6
    if l in ('garden','flowerbed') and i!=37965201:return 5
    if n=='beach' or surf=='sand':return 8
    if a=='parking' and t.get('parking','surface') in ('surface','yes','lane'):return 2
    if h in ['pedestrian','footway','steps','path','cycleway','service'] and t.get('area','').startswith(('yes','highway')):
        if surf in ('paving_stones','bricks','brick'):return 3
        if surf in ('gravel','dirt','fine_gravel','compacted'):return 4
        if surf=='asphalt':return 2
        return 1
    if t.get('area:highway') in ['footway','pedestrian','cycleway'] or a in ('bicycle_parking','fountain'):return 1
    if t.get('man_made')=='bridge':return 1
    if t.get('landuse')=='grass' and surf is None:return 0
    return -1
no_trees=[]
forests=[]
blockers=[]
forced={
    -17672451:(16.4,4),-19355831:(17.9,4),37804098:(17.7,3),
    37723611:(16.9,4),39201163:(10.6,2),37751417:(6.2,1),
    37751913:(14.5,4),39201168:(14.5,4),158973590:(25.9,5),
    565832280:(3.05,1),565832283:(3.05,1),1292203496:(4.25,1),-21128419:(29,3)
}
for i,t,poly in forms:
    b=t.get('building','')
    cx,cz=poly.centroid.coords[0]
    if b and b not in ['no','construction','roof','bridge','carport','proposed','canopy','greenhouse:horticulture'] and t.get('location')!='underground' and poly.area>9 and t.get('layer')!='-1':
        if i==1292203496:continue
        p=poly.simplify(.32 if poly.area>850 else .23)
        if abs(cx)>5000 or abs(cz)>2300:continue
        name=t.get('name','')
        floorH=3.23 if b in ('house','apartments','residential','dormitory','detached') else 3.96
        floors=int(size(t.get('building:levels'),0))
        fixed=size(t.get('height'),0)
        base=np.median([alt(x,z) for x,z in p.exterior.coords])
        if base<.25:base=.25
        lo,top,ri,bot=p.bounds
        y=0
        if lo>=x0 and top>=z0 and ri<x1 and bot<z1:
            za,xa=point((lo,top));zb,xb=point((ri,bot))
            samples=roofs[za:zb+1,xa:xb+1]
            if samples.size:
                valid=(samples>base+2)&(samples<base+110)
                if valid.sum()>10:
                    iz,ix=np.where(valid)
                    keep=S.contains_xy(p,ix+xa+x0,iz+za+z0)
                    if keep.sum()>max(8,.05*p.area):
                        y=float(np.percentile(samples[valid][keep],46)-base)
        if fixed:y=fixed
        if floors and not fixed:
            if y<floors*2.6 or y>floors*5.2+3:y=floors*floorH+.6
        if not y:y=floorH*(floors or (1 if poly.area<125 or b in ('garages','garage','shed','service') else 2 if poly.area<340 or b=='house' else 3 if poly.area<900 else 4.25))+.28
        if not floors:floors=max(1,min(23,round((y-.4)/floorH)))
        if i in forced:y,floors=forced[i]
        name=t.get('name','') if poly.area>100 or i in forced else ''
        kind=t.get('building:material','') or t.get('building:colour','')
        roof=t.get('roof:shape','')
        city['buildings'].append([i,name,b,round(float(base),2),round(max(float(y),2.8),2),floors,coords(p),kind,roof])
        if poly.intersects(area):blockers.append(p.buffer(.55))
        continue
    if not poly.intersects(area):continue
    c=ground_type(i,t)
    if t.get('man_made')=='pier':
        city['piers'].append(coords(poly.simplify(.1)))
        continue
    if c<0 or poly.area<1:continue
    for p in polygons(poly.intersection(area)):
        if p.area<.8:continue
        p=p.simplify(.12 if c in (1,3,9) else .35)
        city['areas'].append([c,coords(p)])
        if c==5 and p.area<940:city['gardens'].append(coords(p)[0])
        if c==6:forests.append(p)
        if c in (1,2,7,3,9) and i!=-18940001:no_trees.append(p.buffer(-.18))
print('bldgs',len(city['buildings']),'areas',len(city['areas']),flush=True)
def road(t,way_id):
    h=tag(t,'highway')
    # Short public passages below the Southwest Path at North Park and
    # East Campus Mall. Preserve them in addition to the upper ways.
    if way_id in (1430066026,1430066028):return (1,8,2)
    if way_id in (1430066030,1430066032):return (0,2.3,1)
    if way_id==197322865:return (4,3.7,1)
    if not h and t.get('railway')=='rail':return (7,3,4)
    if not h or h in ('construction','proposed','platform','elevator','bus_stop','corridor','rest_area','raceway') or t.get('area','no')!='no':return
    if t.get('indoor')=='yes' or t.get('tunnel') in ('yes','building_passage') or t.get('location')=='underground' or t.get('layer') in ['-1','-2'] or t.get('access')=='no':return
    name=tag(t,'name')
    large=h in ('tertiary','secondary','primary','trunk','motorway')
    lanes=size(t.get('lanes'),0)
    # Way 182888668 incorrectly duplicates the 25 mph speed as a lane
    # count. Use the same lane layout as the two adjacent one-way links.
    if name=='Observatory Drive' and lanes==25:lanes=1
    if large:code,width=1,max(7,(lanes or (2 if h=='tertiary' else 3))*3.13+.55)
    elif h in ['residential','unclassified','living_street','primary_link','secondary_link','tertiary_link','trunk_link','motorway_link','busway']:code,width=2,7.45 if t.get('oneway')!='yes' else 5
    elif h=='service':code,width=3,3.35 if t.get('service')=='driveway' else 4.7
    elif t.get('footway')=='crossing' or t.get('cycleway')=='crossing':code,width=5,2.5
    elif h=='cycleway' or t.get('bicycle')=='designated':code,width=4,3.55
    elif h=='steps':code,width=6,2.75
    elif h in ('footway','path','pedestrian','bridleway'):
        code,width=(8,1.75) if h=='path' else (0,4.4 if h=='pedestrian' else 2.3)
    else:return
    surf=t.get('surface')
    mt=2 if code in (1,2,3,4) else 4 if code==8 else 1
    if surf in ['paving_stones','bricks','brick','sett','cobblestone']:mt=3
    if surf in ['dirt','gravel','compacted','earth','sand','ground','fine_gravel','unpaved','woodchips']:mt=4
    if surf in ['concrete','concrete:plates','concrete:lanes','stone'] and code not in [1,2]:mt=1
    if surf=='asphalt':mt=2
    if 'Lakeshore Path' in name:width=4.2;mt=2 if surf=='asphalt' else 4
    if t.get('width'):width=min(30,max(.9,size(t.get('width'),width)))
    return (code,round(width,1),mt)
for i,t,p in q['ways']:
    if not t or len(p)<2:continue
    line=S.LineString(p)
    if not line.intersects(area):continue
    if t.get('man_made')=='pier':
        if p[0]!=p[-1]:city['piers'].append(coords(line.buffer(size(t.get('width'),2)*.5,cap_style='flat')))
        continue
    if t.get('barrier') in ('wall','retaining_wall','hedge') and len(p)>1 and line.length>1:
        if line.length<200:city['walls'].append([{'wall':0,'retaining_wall':1,'hedge':2}[t['barrier']],flat(line.simplify(.17).coords)])
    rd=road(t,i)
    if not rd:continue
    code,width,mt=rd
    for seg in S.get_parts(line.intersection(area)):
        if seg.geom_type!='LineString' or seg.length<.12:continue
        if code!=5:no_trees.append(seg.buffer(width*.5+.26))
        name=tag(t,'name')
        if name in ['North Park Street','Langdon Street','Observatory Drive','Linden Drive','University Avenue','East Campus Mall'] and code in [1,2]:width=max(8,width)
        city['roads'].append([code,width,mt,name,flat(seg.coords)])
# Keep explicit tree points if they fall on plaza paving, reject actual obstructions.
for i,t,(x,z) in q['points']:
    if not inside(x,z):continue
    item=None
    for name,prop in [('highway','street_lamp'),('highway','traffic_signals'),('amenity','bench'),('amenity','bicycle_parking'),('amenity','waste_basket'),('leisure','picnic_table'),('highway','stop'),('highway','bus_stop'),('man_made','flagpole'),('amenity','bicycle_rental')]:
        if t.get(name)==prop:item=prop;break
    if item:city['props'].append([item,round(x,1),round(z,1),size(t.get('direction'),-1)])
occ=raster(blockers)
plaza=raster(no_trees)
treeTop=maximum_filter(trees,size=7)
used=defaultdict(list)
def plant(x,z,height,source=0,leaf=0):
    if not inside(x,z):return
    j,k=point((x,z))
    if occ[j,k] or shore[j,k] or (source>0 and plaza[j,k]) or ground[j,k]<.1:return
    a=int(x//8);b=int(z//8)
    if -40<x<73 and -22<z<70 and source:return
    if -321<x<-283 and 176<z<197:return
    if -1090<x<-970 and 660<z<850:return
    limit=1.15 if not source else min(6.8,max(3.8,height*.29))
    for aa in range(a-1,a+2):
        for bb in range(b-1,b+2):
            for xx,zz,hh in used.get((aa,bb),[]):
                if (x-xx)**2+(z-zz)**2<(max(limit,hh*.26 if source else 0))**2:return
    used[(a,b)].append((x,z,height))
    city['trees'].append([round(float(x),1),round(float(z),1),round(float(height),1),leaf])
for _,t,(x,z) in q['points']:
    if t.get('natural')!='tree' or not inside(x,z):continue
    ht=treeTop[point((x,z))]
    if ht<4 or ht>31:ht=random.uniform(7.8,14.7)
    if -270<x<-75 and 160<z<254:ht=max(ht,random.uniform(13,18))
    if -12<x<73 and 8<z<65:ht=random.uniform(10.5,15.9)
    plant(x,z,min(29,max(4.5,size(t.get('height'),ht))),0,int(t.get('leaf_type')=='needleleaved'))
# Cluster high vegetation returns into canopy maxima and fill woodland gaps.
peaks=gaussian_filter(maximum_filter(trees,size=3),1.4)
zz,xx=np.where((peaks==maximum_filter(peaks,size=9))&(peaks>4.3))
for n in np.argsort(peaks[zz,xx])[::-1]:
    j,k=zz[n],xx[n]
    v=treeTop[j,k]
    if 4.5<=v<=32:plant(x0+k,z0+j,v,1,int(random.random()<.079))
if forests:
    cover=raster(forests)
    for n in range(240000):
        j=random.randrange(h);k=random.randrange(w)
        if cover[j,k] and not occ[j,k] and not plaza[j,k]:
            plant(x0+k,z0+j,random.uniform(8.5,19),2,int(random.random()<.15))
print('sizes',[(k,len(v)) for k,v in city.items()],flush=True)
print('bounds',ground.min(),ground.max())
emit(city,'campus')
(src/'city.json').write_text(json.dumps(city,separators=(',',':')))
