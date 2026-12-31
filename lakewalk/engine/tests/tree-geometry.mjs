// Run with --path to include every mature tree along the Temin Path.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest} from '../src/geo.js';
import {stand} from '../src/foliage.js';
import {PLACES} from '../src/places.js';
import {updateCanopy} from '../src/near-canopy.js';
import {insertion} from '../src/petiole.js';
import {onWood,through} from '../src/arbor.js';

const get=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=get('height');
const world=new Campus(JSON.parse(get('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
const V=(p,i)=>new T.Vector3().fromBufferAttribute(p,i);
const point=id=>PLACES.find(p=>p.id===id);
const cam=new T.PerspectiveCamera(64,16/9,.065,11200);
const knot=[[1,2,3],[2,-1,5],[4,2,6],[4,5,5]];
for(const n of [1,2]){
  const a=through(knot,1),b=through(knot,1+1/n);
  const mid=onWood(knot,1+.5/n,n);
  for(let j=0;j<3;j++)assert(Math.abs(mid[j]-(a[j]+b[j])*.5)<1e-7);
  assert.deepEqual(onWood(knot,3,n),knot[3])
}

// Measure actual attachment at the petiole rather than an edge of the quad.
const tri=new T.Triangle(),nearest=new T.Vector3();
function supported(bark,pt){
  const pos=bark.attributes.position,j=bark.index.array;
  for(let i=0;i<j.length;i+=3){
    tri.a.fromBufferAttribute(pos,j[i]);
    if(tri.a.distanceToSquared(pt)>.9)continue;
    tri.b.fromBufferAttribute(pos,j[i+1]);tri.c.fromBufferAttribute(pos,j[i+2]);
    if(tri.closestPointToPoint(pt,nearest).distanceToSquared(pt)<.012**2)return true
  }
  return false
}

for(const id of ['lakeshore','terrace','bascom']){
  const {x,z,yaw,pitch}=point(id);
  cam.position.set(x,world.floor(x,z)+1.71,z);
  cam.rotation.set(pitch*Math.PI/180,-yaw*Math.PI/180,0,'YXZ');
  cam.updateMatrixWorld(true);
  let blades=0,projected=0,open=0,fringe=0,angles=0,details=0,attachments=0;
  const trees=world.trees.filter(t=>!t[3]&&Math.hypot(t[0]-x,t[1]-z)<31);
  for(const tree of trees){
    const node=stand([tree],world,light,0);
    const [c,b]=node.children;
    const {position:p,normal:n,tile,uv}=c.geometry.attributes;
    const roots=new Set();
    for(let i=0;i<p.count;){
      const slot=tile.getX(i),which=Math.floor(slot);
      if(slot%1===.125){
        assert(which>=48&&which<=60);
        const [u,v]=insertion(which);
        const root=V(p,i).lerp(V(p,i+1),u);
        assert.equal(uv.getY(i),v);
        const tip=V(p,i+2).lerp(V(p,i+3),.5);
        assert(tip.distanceTo(root)>.08&&tip.distanceTo(root)<.166);
        if(blades%9===0)assert(supported(b.geometry,root),'Detached leaf');
        const centre=root.lerp(tip,.5).project(cam);
        // A twig formerly ended in a bare cutoff in the upper left of
        // the initial Temin view. It now carries real, connected leaves.
        if(centre.z>0&&centre.z<1&&centre.x>=-1&&centre.x<-.683&&centre.y>.741&&centre.y<1)fringe++;
        blades++;i+=4;continue
      }
      if(which>=61&&which<=69){
        projected++;
        assert.equal(tile.getX(i+7),slot);
        assert([.03125,.09375,.28125,.34375,.265625,.328125].includes(slot%1));
        if(slot%.25>.0625)open++;
        const o=V(p,i+1),end=V(p,i+2);
        assert(o.equals(V(p,i+4))&&end.equals(V(p,i+7)));
        assert.equal(uv.getX(i+1),.5);assert.equal(uv.getY(i+1),0);
        assert(o.distanceTo(end)>.15);
        assert(V(p,i+5).distanceTo(V(p,i))>.1);
        if(V(n,i).dot(V(n,i+6))<.9)angles++;
        roots.add(o.toArray().map(v=>Math.round(v*200)).join(','))
      }
      i+=8
    }
    attachments+=roots.size;
    const scene=new Map([[tree.id,{lod:0,node}]]);
    updateCanopy(scene,x,z,2,cam);
    for(const m of node.children)if(m.isInstancedMesh){
      assert(m.instanceMatrix.array.every(Number.isFinite));
      details+=m.count;
      const a=m.geometry.attributes.position;
      assert(V(a,0).lerp(V(a,1),.5).length()<1e-7,'Twig must start at its support')
    }
    updateCanopy(scene,x+170,z+163,2,cam);
    assert.equal(node.children.length,2)
  }
  assert(projected>100);
  assert(open>projected*.16&&open<projected*.52);
  assert(angles>projected*.81,'A folded shoot needs distinct orientations');
  assert(attachments>projected*.877,'Several shoots share the same anchor');
  if(id==='lakeshore')assert(blades>250&&fringe>=4,'Temin fringe is bare');
  if(id==='terrace')assert(details>120);
  console.log(id,{trees:trees.length,blades,fringe,projected,open,angles,attachments,details})
}

const all=process.argv.includes('--path');
let checked=0;
for(const t of world.trees){
  const [x,z,h,pine]=t;
  if(!pine&&h<8.37||x> -224||z>32)continue;
  if(!all&&Math.hypot(x+697,z+100.7)>38&&![9867,11025,19767].includes(t.id))continue;
  const paths=[...world.street.near(x,z,12)].filter(r=>r[3]==='Howard Temin Lakeshore Path');
  let center;
  for(const r of paths){
    const c=closest(r[4],x,z);
    if(!center||c.dist<center.dist)center=c
  }
  if(!center||center.dist>8.75)continue;
  checked++;
  const floor=world.altitude(center.x,center.z);
  for(const lod of [0,1]){
    const g=stand([t],world,light,lod);
    const {position:p,tile}=g.children[0].geometry.attributes;
    for(let i=0;i<p.count;i++){
      if(p.getY(i)>floor+3.6||!pine&&tile.getX(i)<60.5&&tile.getX(i)%1!==.125)continue;
      for(const road of paths){
        const c=closest(road[4],p.getX(i),p.getZ(i));
        if(c.dist<1.22)assert(p.getY(i)-world.altitude(c.x,c.z)>2.51,'Path clearance at tree '+t.id)
      }
    }
  }
}
assert(checked>(all?410:8));
console.log('Checked path clearance on both detail levels for',checked,'trees');
