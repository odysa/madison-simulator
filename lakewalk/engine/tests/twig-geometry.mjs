// Render-independent checks for the near hardwoods and their supporting wood.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {grow,through,onWood} from '../src/arbor.js';
import {profile} from '../src/twig-profile.js';
import {Batch} from '../src/mesh.js';
import {stand} from '../src/foliage.js';
import {Campus} from '../src/geo.js';

const axis=(a,b)=>new T.Vector3(...b).sub(new T.Vector3(...a));
const close=(x,y,tolerance=1e-6)=>assert(Math.abs(x-y)<tolerance,x+' != '+y);

// A sharp elbow has no lower-order shoots at the bend. Its last chord,
// which supports two laterals and the leader, must remain exactly fixed.
const spur=[[0,0,0],[.5,.91,.088],[1.5,.94,-.11]];
const seed=1177519,radii=[.062,.037,.013];
const rows=profile(spur,radii,seed,5,2,false,through);
const oldAngle=axis(spur[0],spur[1]).angleTo(axis(spur[1],spur[2]));
const angles=rows.slice(2).map((r,j)=>axis(rows[j].p,rows[j+1].p).angleTo(axis(rows[j+1].p,r.p)));
assert(Math.max(...angles)<oldAngle*.45);
assert.deepEqual(rows[0].p,spur[0]);
assert.deepEqual(rows.at(-1).p,spur[2]);
assert.deepEqual(rows.at(-2).p,through(spur,1.5));
const [a,b]=rows.slice(-2);
onWood(spur,1.89,2).forEach((v,i)=>close(v,a.p[i]*.22+b.p[i]*.78));

// Check the taper, UV winding around each closed section and all internal
// edges of a stitched branch. A shared edge must occur in both directions.
function verify(mesh,start,offset,rings,period=1){
  const edge=new Map(),weld=new Map();
  let k=start,first,last;
  for(const {n} of rings){
    if(n){
      for(const values of [mesh.pos,mesh.ns,mesh.col]){
        for(let i=0;i<3;i++)close(values[k*3+i],values[(k+n)*3+i])
      }
      close(mesh.uv[(k+n)*2]-mesh.uv[k*2],period);
      close(mesh.uv[(k+n)*2+1],mesh.uv[k*2+1]);
      weld.set(k+n,k)
    }
    if(k===start)first=k+n;
    last=k;k+=n+1
  }
  assert.equal(k,mesh.tile.length);
  for(let i=start;i<k;i++)close(Math.hypot(...mesh.ns.slice(i*3,i*3+3)),1);
  for(let i=offset;i<mesh.idx.length;i+=3){
    const ids=mesh.idx.slice(i,i+3).map(x=>weld.get(x)??x);
    for(let j=0;j<3;j++){
      const u=ids[j],v=ids[(j+1)%3];
      assert(u>=start&&u<k&&u!==v);
      const key=Math.min(u,v)*k+Math.max(u,v);
      edge.set(key,(edge.get(key)??0)+(u<v?1:-1))
    }
  }
  for(const [key,n] of edge){
    const u=Math.floor(key/k),v=key%k;
    if(u<first&&v<first||u>=last&&v>=last)continue;
    assert.equal(n,0,'Open seam or winding error')
  }
}
const wood=new Batch();
grow(wood,spur,radii,seed,5,2,false,11.1);
verify(wood,0,0,rows);
const path=[[0,-.44,0],[0,0,0],[.01,.4,0],[.04,1,.1],[.05,2,.14],
  [.11,4,.16],[.26,8,.22],[.51,10,.35]];
const widths=[.621,.491,.435,.371,.338,.297,.229,.151];
const t0=wood.tile.length,i0=wood.idx.length;
const trunk=grow(wood,path,widths,421,24,2,true,11.1);
verify(wood,t0,i0,trunk,2);
const limb=[through(path,4.36),[.47,3.25,.24],[1.18,3.9,.11],[2.4,4.1,.15],
  [3.64,4.82,.17],[4.64,4.94,.23],[5.39,4.87,.79]];
const r=[.213,.172,.135,.118,.081,.054,.027],join={trunk,at:4.36};
const t1=wood.tile.length,i1=wood.idx.length;
grow(wood,limb,r,123,9,2,false,11.1,join);
verify(wood,t1,i1,profile(limb,r,123,9,2,false,through,join));
for(const a of [wood.pos,wood.uv,wood.ns,wood.col])assert(a.every(Number.isFinite));

// Check the real mature tree by the Temin Path. Each individual vine
// leaf, even a blade held away from the trunk, needs a physical petiole.
const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
const totals=[];
let joined=0;
// Triangle counts before the adaptive sweep, including the upper tail
// of the distribution. Keep every sampled tree within the 20% allowance.
for(const [id,baseline] of [[5911,7140],[1251,4382],[4089,4376],[8584,4274]]){
  const tree=w.trees.find(t=>t.id===id);
  const target=stand([tree],w,light,0),repeat=stand([tree],w,light,0);
  assert.equal(target.children.length,2);
  const [leaves,bark]=target.children;
  const g=bark.geometry;
  assert.equal(bark.material,light.solid);
  assert.deepEqual(g.index.array,repeat.children[1].geometry.index.array);
  assert.deepEqual(g.attributes.position.array,repeat.children[1].geometry.attributes.position.array);
  const triangles=g.index.count/3;
  assert(triangles<=baseline*1.2,id+' exceeded bark budget');
  totals.push({id,triangles,vertices:g.attributes.position.count});
  if(id!==5911)continue;
  const {tile,position}=leaves.geometry.attributes;
  const attached=new Set();
  const key=(p,i)=>[p.getX(i),p.getY(i),p.getZ(i)].join(',');
  for(let i=0;i<g.attributes.position.count;i++)attached.add(key(g.attributes.position,i));
  for(let i=0;i<tile.count;){
    const v=tile.getX(i);
    if(v<61&&v%1===0){
      assert(attached.has(key(position,i+1)),'Missing woodbine support');
      joined++
    }
    i+=v%1===.125?4:8
  }
}
assert(joined>50);
console.log({totals,joined,elbowDegrees:Math.round(Math.max(...angles)*180/Math.PI)});
