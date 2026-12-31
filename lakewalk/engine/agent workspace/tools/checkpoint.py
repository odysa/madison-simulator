"""Build a private, cumulative checkpoint without changing the developer index."""
import argparse, hashlib, json, os, subprocess, tempfile, zipfile
from pathlib import Path
from datetime import datetime, timezone
p=argparse.ArgumentParser()
p.add_argument('--base',required=True)
p.add_argument('--sequence',type=int,required=True)
p.add_argument('--parent',required=True,help='Previous checkpoint SHA-256 or root')
p.add_argument('--paths',nargs='+',required=True,help='All reviewed source paths relative to repository root')
p.add_argument('--evidence',nargs='*',default=[],help='Small evidence files relative to local workspace')
a=p.parse_args()
repo=Path.cwd()
local=repo/'local workspace'
for name in ('tmp','reports'): (local/name).mkdir(parents=True,exist_ok=True)
def git(*args,env=None,raw=False):
    result=subprocess.check_output(['git',*args],env=env)
    return result if raw else result.decode().strip()
def check(root,s):
    path=Path(s)
    if path.is_absolute() or '..' in path.parts or not path.parts or (root/path).resolve()!=root/path:
        raise SystemExit('Unsafe path '+s)
    if any(c.startswith('.env') or c in {'.git','node_modules','dist','local workspace'} for c in path.parts):
        raise SystemExit('Excluded path '+s)
    return root/path
base=git('rev-parse','--verify',a.base+'^{commit}')
if a.sequence<0 or a.sequence>999999:raise SystemExit('Bad sequence')
if not ((a.sequence==0 and a.parent=='root') or (a.sequence>0 and len(a.parent)==64 and all(c in '0123456789abcdef' for c in a.parent))):raise SystemExit('Bad parent digest')
for s in a.paths: check(repo,s)
with tempfile.TemporaryDirectory(dir=local/'tmp') as t:
    env=dict(os.environ,GIT_INDEX_FILE=t+'/index',GIT_LITERAL_PATHSPECS='1')
    git('read-tree',base,env=env)
    git('add','-A','--',*a.paths,env=env)
    git('diff','--cached','--check',base,env=env)
    patch=git('diff','--cached','--binary','--full-index',base,env=env,raw=True)
    names=git('diff','--cached','--name-only','-z',base,env=env,raw=True).decode().split(chr(0))[:-1]
    for name in names:check(repo,name)
    tree=git('write-tree',env=env)
if not patch:raise SystemExit('No source changes')
files={'changes.patch':patch}
for s in ['handoff.md','backlog.md','docs/qa-decisions.md',*a.evidence]:
    f=check(local,s)
    if not f.is_file() or f.suffix.lower() not in {'.md','.json','.png','.webp','.patch','.jpg'}:
        raise SystemExit('Invalid evidence '+s)
    files['local workspace/'+s]=f.read_bytes()
if sum(map(len,files.values()))>8*1024*1024:raise SystemExit('Select fewer evidence files')
digest=lambda b:hashlib.sha256(b).hexdigest()
manifest=dict(sequence=a.sequence,parent=a.parent,base=base,tree=tree,paths=names,
              utc=datetime.now(timezone.utc).isoformat(),files={s:digest(b) for s,b in files.items()})
out=local/'reports'/('graphics-%06d.zip'%a.sequence)
with zipfile.ZipFile(out,'x',compression=zipfile.ZIP_DEFLATED) as z:
    z.writestr('manifest.json',json.dumps(manifest,indent=2))
    for s,b in files.items():z.writestr(s,b)
print(out,digest(out.read_bytes()))
