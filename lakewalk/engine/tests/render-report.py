"""Compare three render-parity runs. Requires numpy and Pillow. No resampling.
python3 tests/render-report.py ../qa/gl ../qa/previous ../qa/native
"""
from pathlib import Path
import sys, json
import numpy as np
from PIL import Image

folders = [Path(p) for p in sys.argv[1:4]]
assert len(folders) == 3, 'pass WebGL, previous native, candidate native folders'
runs = [json.loads((p/'samples.json').read_text()) for p in folders]
assert [r['backend'] for r in runs] == ['webgl2', 'native', 'native']
assert not any(r.get('benchmark') for r in runs)
assert len({r['software'] for r in runs}) == 1
frames = [[v['id'] for v in r['results']] for r in runs]
assert frames[0] == frames[1] == frames[2] and len(set(frames[0])) == 25
results, regions, changes, drift = {}, {}, {}, {}
groups = {
    'lawn': [('tree', (70,125,256,185)), ('edge', (212,148,262,185)), ('turf',(300,120,402,184))],
    'lake': [('lake', (155,117,282,144)), ('near', (68,127,135,148))],
    'pier': [('reflections',(50,133,371,160)), ('glint',(125,179,198,212)), ('planks',(10,280,404,349))],
    'kayak': [('sky',(140,81,360,128)), ('sails',(125,159,352,184))],
}
def image(path):
    with Image.open(path) as im:
        return np.asarray(im.convert('RGB'), dtype=np.float32)
def mae(a,b):
    return round(float(np.abs(a-b).mean()),3)
def measure(images):
    ref,old,new=images
    return [mae(ref,old),mae(ref,new)]
for shot, triplet in zip(frames[0], zip(*(r['results'] for r in runs))):
    for key in ('eye','rot','fov','time','hour','mode','weather','quality','pixels','scene','scale'):
        assert all(t[key] == triplet[0][key] for t in triplet), (shot,key)
    assert all(t['scene']==t['pixels'] and not t['errs'] and t['quality']==2 and t['scale']==1 for t in triplet)
    images = [image(folder/(shot+'.png')) for folder in folders]
    w,h=triplet[0]['pixels']
    assert all(a.shape==(h,w,3) and a.std()>6 for a in images), shot
    results[shot] = measure(images)
    diff = np.abs(images[1]-images[2]).max(axis=2)
    drift[shot] = dict(pixels=diff.size,changed=int(np.count_nonzero(diff)),
                       max=int(diff.max()),mae=float(np.abs(images[1]-images[2]).mean()))
    for name,(l,t,r,b) in groups.get(shot,[]):
        roi = [a[round(t*h/360):round(b*h/360),round(l*w/416):round(r*w/416)] for a in images]
        luminance = [p @ [.2126,.7152,.0722] for p in roi]
        regions[name] = dict(error=measure(roi),luma=[round(x.mean(),2) for x in luminance],
                             dark=[round(100*(x<60).mean(),2) for x in luminance])
    if shot.endswith(('-still','-move')):
        anchor = shot.split('-')[0]
        changes[shot]=[round(100*(np.max(abs(a-image(folder/(anchor+'.png'))),axis=-1)>6).mean(),4)
                       for a,folder in zip(images,folders)]
primary = [v for k,v in results.items() if not k.endswith(('-still','-move'))]
avg = np.mean(primary,axis=0).round(3).tolist()
flags = [k for k,(a,b) in results.items() if b>a]
summary = dict(mean=avg,frames=results,review=flags,regions=regions,changes=changes,drift=drift)
print(json.dumps(summary,indent=2))
# Fixed historical defects. These are guardrails for these particular views,
# not evidence of overall equivalence. Always review the flagged frame pairs.
ref,_,candidate=regions['edge']['dark']
assert abs(ref-candidate)<15, 'tree card returned'
for key,limit in dict(tree=15, turf=14, lake=16, reflections=25, glint=22, planks=23, sky=22, sails=24).items():
    assert regions[key]['error'][1]<limit, (key,regions[key])
for name,delta in changes.items():
    if name.endswith('-still'):
        assert delta[2]<.25, (name,'paused image unstable')
    else:
        assert delta[2]>.5, (name,'frozen image after move')
if '--preserve' in sys.argv:
    # A performance-only revision targets the prior native image directly.
    # Reject changes in >0.1% of a view or beyond 3/255 in any channel.
    for name,d in drift.items():
        assert d['changed'] <= d['pixels']*.001 and d['max']<=3, (name,d)
    assert avg[1]<=avg[0], 'increased mean error vs WebGL'
else:
    assert avg[1]<avg[0], 'mean error vs WebGL did not improve'
if '--strict' in sys.argv:
    assert not flags, ('increased error',flags)
