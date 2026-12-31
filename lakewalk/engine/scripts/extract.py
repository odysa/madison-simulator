"""Read a Wisconsin OSM PBF and extract a small local metric coordinate dataset."""
import osmium, json, os
from pathlib import Path
from collections import Counter
src = Path(os.getenv('MENDOTA_DATA','../scratch/sources'))
def project(n):
    return [round((n.lon+89.4)*81440,2),round((43.077-n.lat)*111100,2)]
def nearby(pt):
    return pt.valid() and -89.463 < pt.lon < -89.370 and 43.057 < pt.lat < 43.105
keep = ['building','building:part','amenity','shop','tourism','leisure','natural','landuse','highway','water','waterway','man_made','barrier','place','railway','historic','public_transport','area:highway','traffic_calming','aeroway','artwork_type']
def records():
    yield from osmium.FileProcessor(str(src/'madison.osm.pbf'),osmium.osm.NODE).with_filter(osmium.filter.KeyFilter(*keep))
    yield from osmium.FileProcessor(str(src/'madison.osm.pbf')).with_locations('flex_mem').with_filter(osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.RELATION))
reader = records()
results={'points':[],'ways':[],'relations':[]}
for ob in reader:
    if ob.is_node():
        if nearby(ob.location):
            results['points'].append([ob.id,dict(ob.tags),project(ob.location)])
    elif ob.is_way():
        if not len(ob.nodes):continue
        if nearby(ob.nodes[0].location) or (len(ob.nodes)>2 and nearby(ob.nodes[-1].location)) or (len(ob.nodes)>50 and any(nearby(n.location) for n in list(ob.nodes)[::35])):
            results['ways'].append([ob.id,dict(ob.tags),[project(n) for n in ob.nodes if n.location.valid()]])
    elif ob.is_relation() and ob.tags.get('type')=='multipolygon' and any(k in ob.tags for k in keep):
        results['relations'].append([ob.id,dict(ob.tags),[[m.ref,m.role] for m in ob.members if m.type=='w']])
wids={o[0] for o in results['ways']}
results['relations']=[r for r in results['relations'] if any(m[0] in wids for m in r[2])]
need = {m[0] for r in results['relations'] if r[1].get('type')=='multipolygon' for m in r[2] if m[0] not in wids}
print('missing',len(need),flush=True)
if need:
    reader=osmium.FileProcessor(str(src/'madison.osm.pbf')).with_locations('flex_mem').with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.IdFilter(need))
    for ob in reader:
        results['ways'].append([ob.id,dict(ob.tags),[project(n) for n in ob.nodes if n.location.valid()]])
for k,v in results.items():print(k,len(v))
json.dump(results,open(src/'campus.json','w'),separators=(',',':'))
