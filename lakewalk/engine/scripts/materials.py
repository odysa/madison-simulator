"""Download the selected CC0 PBR materials from the Poly Haven public CDN."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
import requests
from concurrent.futures import ThreadPoolExecutor
import os
from grid import src
tex=src/'textures'
tex.mkdir(exist_ok=True)
def fetch(pair):
    url,path=pair
    if path.exists():return
    try:
        res=requests.get(url,timeout=40)
        res.raise_for_status()
        path.write_bytes(res.content)
    except Exception as e:print('error',path, str(e)[:160], flush=True)
def ph(key,channel='diff'):
    suffix='' if channel=='diff' else '_'+channel
    url=f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{key}/{key}_{channel}_1k.jpg'
    return url,tex/(key+suffix+'.jpg')
def lawn():
    key='Grass004'
    if (tex/(key+'_Color.jpg')).exists(): return
    r=requests.get('https://ambientcg.com/get?file='+key+'_1K-JPG.zip',timeout=60)
    r.raise_for_status()
    with ZipFile(BytesIO(r.content)) as archive:
        for k in ['AmbientOcclusion','Displacement','NormalGL','Roughness','Color']:
            name=next(n for n in archive.namelist() if n.endswith(k+'.jpg'))
            (tex/(key+'_'+k+'.jpg')).write_bytes(archive.read(name))
if __name__=='__main__':
    lawn()
    materials='grass_ground concrete_floor_02 asphalt_02 brick_pavement_02 stadium_limestone_gravel_floor dry_decay_leaves leaf_scattered_gravel red_bricks_04 old_sandstone_02 large_sandstone_blocks_01 concrete_pavement_02 trident_maple_bark bark_willow_02 bark_brown_02 grey_roof_tiles_02 sandstone_blocks_04'.split()
    jobs=[ph(k,channel) for k in materials for channel in ['diff','nor_gl','arm','disp']]
    with ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(fetch,jobs))
