"""Build the compact rig library from the original FBX A-poses.

Run blender -b --factory-startup --python-exit-code 1 -P scripts/blender/visitor-rig.py
after python3 scripts/visitor_source.py and npm ci. Node generates the
distant index buffers in the last step. No animation is baked. The game
supplies all joint poses in metres, with Y up and +Z facing forward.
"""
import bpy
from collections import Counter,defaultdict
from pathlib import Path
from mathutils import Matrix
import gzip, json, struct, subprocess, sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from visitor_source import cache,root,cast,folder,actor_name

# Source characters face towards -Y in Blender. A positive X limb in this
# coordinate system maps to the game's positive lateral limb.
conversion=Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)))
def clean(name):
    return name.split(' ',1)[-1].strip() if name.startswith('Bip') else name.strip()
def channel(name):
    if name=='Pelvis':return 0
    if name.startswith(('Spine','Neck')):return 1
    if name.startswith(('L ','R ')):
        offset=5 if name.startswith('L ') else 0
        part=name[2:]
        if part=='Clavicle':return 1
        if part=='Thigh':return 3+offset
        if part=='Calf':return 4+offset
        if part.startswith(('Foot','Toe')):return 5+offset
        if part=='UpperArm':return 6+offset
        if part=='Forearm':return 7+offset
        if part.startswith(('Hand','Finger')):return 13+(offset>0)
        raise ValueError('Unknown limb '+name)
    return 2

def expression(name,lower):
    # Blink and brow groups do not reach the lips. Reuse those channels
    # below the orbital rim for the rig's corner, upper lip and cheek
    # controls, leaving one normalized byte per muscle on the GPU.
    if lower:
        if name.endswith('MouthCorner'):return 0
        if name in ('MUpperLip','LUpperlip','RUpperlip'):return 1
        if name in ('MJaw','MBottomLip','MTongue','LMouthBottom','RMouthBottom'):return 2
        if name.endswith(('Cheek','Caninus')):return 3
    else:
        if 'EyeBlinkTop' in name:return 0
        if 'EyeBlinkBottom' in name:return 1
        if 'brow' in name.lower():return 3
    return None

def weights(groups,names,lower):
    joints=defaultdict(float)
    mimic=[0.]*4
    for group in groups:
        name=names[group.group]
        c=channel(name)
        joints[c]+=group.weight
        index=expression(name,lower)
        if index is not None:mimic[index]+=group.weight
    active=sorted(joints.items(),key=lambda pair:-pair[1])[:4]
    total=sum(v for k,v in active)
    if total<.01:raise ValueError('Unskinned vertex')
    joint=[0]*4
    w=[0]*4
    for i,(k,value) in enumerate(active):
        joint[i]=k
        w[i]=round(255*value/total)
    w[0]+=255-sum(w)
    return tuple(joint),tuple(w),tuple(round(255*min(1.,e)) for e in mimic)

def read(code):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f=folder(code)/'Export'/(actor_name(code)+'.fbx')
    bpy.ops.import_scene.fbx(filepath=str(f),use_anim=False,use_image_search=False)
    objects=bpy.context.scene.objects
    body=max((o for o in objects if o.type=='MESH'),key=lambda o:len(o.data.polygons))
    rig=next(o for o in objects if o.type=='ARMATURE')
    trans=conversion@body.matrix_world
    m=body.data
    nmat=trans.to_3x3().inverted().transposed()
    m.calc_loop_triangles()
    # Align shoe soles to the supporting plane, independent of boot height.
    feet=min((trans@v.co).y for v in m.vertices)
    def point(v):return (round(v.x,6),round(v.y-feet,6),round(v.z,6))
    J={clean(b.name):point(conversion@rig.matrix_world@b.head_local) for b in rig.data.bones}
    assert J['R Thigh'][0]<0<J['L Thigh'][0]
    uv=m.uv_layers.active.data
    names=[clean(g.name) for g in body.vertex_groups]
    parts=[]
    for s in body.material_slots:
        label=s.name.lower()
        if 'opacity' in label:parts.append(2)
        elif 'head' in label:parts.append(1)
        elif 'body' in label:parts.append(0)
        else:raise ValueError((code,'unexpected material',label))
    referenced=set(l.vertex_index for l in m.loops)
    vertex={}
    for v in m.vertices:
        if v.index not in referenced or sum(g.weight for g in v.groups)<=.01:continue
        position=point(trans@v.co)
        lower=position[1]<J['REye'][1]-.022
        vertex[v.index]=(position,weights(v.groups,names,lower))
    # Some exports include unused vertices. Only repair coincident UV
    # seam vertices when a referenced copy lacks its skin weights.
    for i in referenced-set(vertex):
        v=m.vertices[i]
        nearest=min(vertex,key=lambda j:(m.vertices[j].co-v.co).length_squared)
        gap=(trans@m.vertices[nearest].co-trans@v.co).length
        if gap>.012:raise ValueError((code,'missing skin',i,point(trans@v.co),gap))
        vertex[i]=(point(trans@v.co),vertex[nearest][1])
    points={}
    triangles=[]
    stats=Counter()
    bounds=[1,0]
    for tri in sorted(m.loop_triangles,key=lambda t:t.material_index):
        region=parts[tri.material_index]
        for loop in tri.loops:
            n=(nmat@m.corner_normals[loop].vector).normalized()
            norm=tuple(round(127*max(-1.,min(1.,f))) for f in n)
            if norm==(0,0,0):norm=(0,127,0)
            st=tuple(round(float(v),6) for v in uv[loop].uv)
            bounds[0]=min(bounds[0],*st)
            bounds[1]=max(bounds[1],*st)
            i=m.loops[loop].vertex_index
            key=(i,norm,st,region)
            triangles.append(points.setdefault(key,len(points)))
            stats[region]+=1
    N=len(points)
    assert N<65536
    position=[];normal=[];uvs=[];regions=[];ids=[];influence=[];morph=[]
    for i,n,st,region in points:
        coord,(j,w,e)=vertex[i]
        position.extend(coord)
        normal.extend(n)
        uvs.extend(st)
        regions.append(region)
        ids.extend(j);influence.extend(w);morph.extend(e)
    print('Visitor',code,N,len(triangles)//3,dict(stats),bounds,'height',round(max(position[1::3]),3),flush=True)
    fields=[]
    for kind,data in (('f',position),('b',normal),('f',uvs),('B',regions),
                      ('B',ids),('B',influence),('B',morph),('H',triangles)):
        raw=struct.pack('<%d%s'%(len(data),kind),*data)
        fields.append(raw+bytes((-len(raw))%4))
    meta=dict(id=code,vertices=N,indices=len(triangles),joints=J,opacity=2 in parts)
    return meta,b''.join(fields)

meta=[]
binary=[]
for code in cast:
    header,payload=read(code)
    meta.append(header);binary.append(payload)
header=json.dumps(meta,separators=(',',':')).encode('utf-8')
header+=b' '*((-len(header))%4)
full=struct.pack('<I',len(header))+header+b''.join(binary)
dressed=subprocess.run(['node','scripts/visitor-tailor.mjs','--stdin'],cwd=root,
                       input=full,stdout=subprocess.PIPE,check=True).stdout
packed=subprocess.run(['node','scripts/visitor-distance.mjs','--stdin'],cwd=root,
                      input=dressed,stdout=subprocess.PIPE,check=True).stdout
target=root/'public/world/visitors.gz'
target.write_bytes(gzip.compress(packed,compresslevel=9,mtime=0))
print('Visitor library',len(packed),target.stat().st_size)
