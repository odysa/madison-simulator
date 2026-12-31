"""Fetch selected CC0 Poly Haven glTF sources for the woodland compiler."""
from pathlib import Path
import json, requests
from concurrent.futures import ThreadPoolExecutor
from grid import src

keys=['rock_moss_set_01','rock_moss_set_02','rock_09','fern_02','grass_medium_02','weed_plant_02','tree_stump_01']
base=src/'models'
base.mkdir(exist_ok=True,parents=True)
def fetch(pair):
    target,asset=pair
    if target.is_file() and target.stat().st_size==asset['size']:return
    target.parent.mkdir(exist_ok=True,parents=True)
    if not asset['url'].startswith('https://dl.polyhaven.org/file/ph-assets/Models/'):
        raise ValueError('Unexpected asset origin')
    r=requests.get(asset['url'],timeout=45);r.raise_for_status()
    if len(r.content)!=asset['size']:raise ValueError('Incomplete source material '+str(target))
    target.write_bytes(r.content)
    print(target,asset['size'],flush=True)
def model(key):
    file=base/(key+'.json')
    if not file.exists():
        res=requests.get('https://api.polyhaven.com/files/'+key,timeout=28)
        res.raise_for_status();file.write_text(json.dumps(res.json()))
    sources=json.loads(file.read_text())
    d=sources['gltf']['1k']['gltf']
    output=[(base/key/(key+'.gltf'),d)]
    for name,a in d['include'].items():
        if not (base/key/name).resolve().is_relative_to((base/key).resolve()):raise ValueError(name)
        output.append((base/key/name,a))
    for field in ['Alpha','dry_diff']:
        if field in sources:
            a=sources[field]['1k']['jpg']
            output.append((base/key/'textures'/a['url'].rsplit('/',1)[-1],a))
    return output
if __name__=='__main__':
    jobs=[q for key in keys for q in model(key)]
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(fetch,jobs))

