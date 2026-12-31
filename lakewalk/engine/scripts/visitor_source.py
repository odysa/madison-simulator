"""Download only the adult character assets used by the game.

The models and source textures are MIT licensed by Microsoft. The cache
is outside the project. See public/credits.txt for the complete notice.
"""
from pathlib import Path
import os

root=Path(__file__).resolve().parents[1]
cache=Path(os.environ.get('MENDOTA_ACTORS',root.parent/'scratch/sources/actors')).resolve()
revision='0943055db6ec570bcef9f2c8b41c9e5467c808f9'
# Folder identifiers differ from the original texture numbers.
cast={'f04':'f004','f05':'f005','f07':'f007','f09':'f009','f14':'f017',
      'm04':'m006','m06':'m011','m07':'m013','m09':'m017','m11':'m001',
      'm16':'m019','m17':'m022','m20':'m027'}
def actor_name(code):
    return ('Female' if code[0]=='f' else 'Male')+'_Adult_'+code[1:]
def folder(code):
    return cache/'Assets/Avatars/Adults'/actor_name(code)
def files():
    yield cache/'LICENSE.md'
    for code,texture in cast.items():
        source=folder(code)
        yield source/'Export'/(actor_name(code)+'.fbx')
        for part in ('body','head'):
            for suffix in ('color','normal','specular'):
                yield source/'Textures'/(texture+'_'+part+'_'+suffix+'.tga')
        if code not in ('m11','m16','m17','m20'):
            yield source/'Textures'/(texture+'_opacity_color.tga')

if __name__=='__main__':
    import hashlib, json, urllib.request, concurrent.futures, shutil
    cache.mkdir(exist_ok=True,parents=True)
    raw='https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/'+revision+'/'
    api='https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/'+revision+'?recursive=1'
    with urllib.request.urlopen(api,timeout=60) as response:
        entries=json.load(response)['tree']
    blobs={e['path']:e for e in entries if e['type']=='blob'}
    def get(path):
        key=path.relative_to(cache).as_posix()
        data=blobs[key]
        def matches(p):
            if not p.exists() or p.stat().st_size!=data['size']:return False
            header=('blob %d'%data['size']).encode()+b'\0'
            return hashlib.sha1(header+p.read_bytes()).hexdigest()==data['sha']
        if matches(path):return
        path.parent.mkdir(exist_ok=True,parents=True)
        tmp=path.with_name(path.name+'.part')
        with urllib.request.urlopen(raw+key,timeout=150) as response,tmp.open('wb') as out:
            shutil.copyfileobj(response,out)
        if not matches(tmp):raise ValueError('Incorrect source file '+key)
        tmp.replace(path)
    items=list(files())
    print('Checking',len(items),'MIT-licensed source files for',len(cast),'visitors.')
    with concurrent.futures.ThreadPoolExecutor(4) as workers:
        list(workers.map(get,items))
    print('All source assets verified.')
