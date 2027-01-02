"""blender -b -t 2 -P scripts/blender/capitol-stone.py from the repository root.
Build the turned stonework once and export a small indexed mesh to Batch.
Coordinates are metres. Positive Blender Z is up; the camera faces +Y.
"""
import bpy, bmesh, math, json
from math import pi, sin, cos
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
mesh=bpy.data.meshes.new('West portico order')
bm=bmesh.new()

def ring(z,r,n=16):
    return [bm.verts.new((r*cos(i*2*pi/n),r*sin(i*2*pi/n),z)) for i in range(n)]

def strip(a,b):
    for i in range(len(a)):
        bm.faces.new((a[i-1],a[i],b[i],b[i-1]))

# Photograph 075. The shaft tapers above a double torus base.
last=None
for z,r in [(5.02,1.07),(5.23,1.07),(5.28,.93),(5.37,.98),(5.46,.96),
            (5.51,.83),(5.68,.83),(5.73,.89),(5.81,.86),(5.86,.78),
            (9,.76),(17.6,.646),(17.65,.72),(17.78,.72),(17.81,.65),
            (18.24,.72),(18.67,.94),(18.74,1.04),(18.83,1.04)]:
    row=ring(z,r)
    if last: strip(last,row)
    last=row

# Two staggered tiers of folded acanthus leaves, curled at their tips.
for tier in range(2):
    for j in range(10):
        a=(j+tier*.5)*pi/5
        def leaf(t,w,d,z):
            return bm.verts.new((d*cos(a)-w*sin(a),d*sin(a)+w*cos(a),17.78+tier*.32+z))
        last=None
        for z,r,w in [(0,.63,.075),(.24,.755,.187),(.44,.86,.143),(.395,.965,.045)]:
            row=[leaf(a,w*k,r+(.092 if k==0 else 0)+tier*.06,z) for k in [-1,0,1]]
            if last:
                for k in range(2):bm.faces.new((last[k],last[k+1],row[k+1],row[k]))
            last=row
# Scrolls on the corners of the abacus
for j in range(4):
    a=(j+.5)*pi/2
    last=None
    for i in range(11):
        t=i*.63
        r=.31-.021*i
        u=.99+r*sin(t)
        z=18.49-r*cos(t)
        row=[bm.verts.new((d*cos(a)-w*sin(a),d*sin(a)+w*cos(a),z+h)) for d,w,h in
             [(u-.065*sin(t),-.12,.065*cos(t)),(u+.065*sin(t),-.12,-.065*cos(t)),
              (u+.065*sin(t),.12,-.065*cos(t)),(u-.065*sin(t),.12,.065*cos(t))]]
        if last:strip(last,row)
        last=row
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
bm.to_mesh(mesh)
bm.free()
obj=bpy.data.objects.new('Granite column',mesh)
bpy.context.collection.objects.link(obj)
# Store one column in mm. The runtime instantiates it on each wing.
xyz=[round(t*1000) for v in mesh.vertices for t in (v.co.x,v.co.z,-v.co.y)]
idx=[i for p in mesh.polygons for i in p.vertices]
Path('src/capitol-order.json').write_text(json.dumps([xyz,idx],separators=(',',':'))+'\n')
print(len(mesh.vertices),len(mesh.polygons))
