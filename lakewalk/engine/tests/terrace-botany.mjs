// Run with node tests/terrace-botany.mjs. No DOM or WebGL context required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {garden} from '../src/terrace-garden.js';
import {flights} from '../src/waterfront.js';

const raw=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=raw('height');
const campus=new Campus(JSON.parse(raw('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const root=new T.Group(),batch=new Batch();
const light={u:{highQuality:{value:0}},software:true};
const planters=[],posts=[],original=campus.circle.bind(campus);
campus.circle=(x,z,r,kind)=>{
  (kind==='planter'?planters:posts).push([x,z,r]);
  original(x,z,r,kind)
};
const update=garden(root,campus,light,batch);
const nodes=root.children,shared=batch.geometry();
const crowns=[0,1,2,3].map(i=>root.getObjectByName('Garden mums '+i));
const shadow=root.getObjectByName('Terrace mum shadows');
const blades=root.getObjectByName('Switchgrass blades');
assert.equal(planters.length,203);
assert.equal(posts.length,12);
assert.equal(shadow.layers.mask,2);
assert.equal(shadow.geometry,crowns[3].geometry);
assert.equal(shadow.count,69);
assert(!crowns.some(m=>m.layers.mask!==1||m.material!==shadow.material));
for(const f of flights){
  const z=f.z+f.n*f.run/2;
  const row=planters.filter(p=>Math.abs(p[1]-z)<1e-6);
  assert.equal(row.filter((p,i)=>!i||p[0]-row[i-1][0]>1).length,4);
  for(let x=38.85;x<41.58;x+=.091)assert(!campus.collide(x,z,.308));
}
const unique=new Set([...nodes.map(o=>o.geometry),shared]);
let memory=0;
for(const g of unique){
  assert(Number.isFinite(g.boundingSphere.radius));
  const {position,normal}=g.attributes;
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,position.count);
    assert(a.array.every(Number.isFinite));
    memory+=a.array.byteLength
  }
  for(let i=0;i<normal.count;i++){
    assert(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1.)<.001)
  }
  const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3();
  for(let i=0;i<g.index.count;i+=3){
    A.fromBufferAttribute(position,g.index.getX(i));
    B.fromBufferAttribute(position,g.index.getX(i+1));
    C.fromBufferAttribute(position,g.index.getX(i+2));
    assert(B.sub(A).cross(C.sub(A)).lengthSq()>1e-16)
  }
  memory+=g.index.array.byteLength;
  g.addEventListener('dispose',()=>assert.fail('Replaced a shared garden mesh'))
}
for(const m of nodes)memory+=(m.instanceMatrix?.array.byteLength||0)+(m.instanceColor?.array.byteLength||0);
const tex=shadow.material.uniforms.florets.value,{width,height,depth,data}=tex.image;
assert(tex.generateMipmaps);
assert.deepEqual([width,height,depth],[128,128,4]);
for(let i=0;i<depth;i++){
  const tile=data.subarray(i*width*height*4,(i+1)*width*height*4);
  const count=tile.reduce((s,n,j)=>s+(j%4===3&&n===255?1:0),0);
  assert(count>width*height*.34&&count<width*height*.76)
}
assert(memory<(typeof Float16Array==='undefined'?2900000:1970000));

const reference=shadow.instanceMatrix.array,dyes=shadow.instanceColor.array;
const indices=new Map(),version=shadow.instanceMatrix.version;
for(let i=0;i<shadow.count;i++){
  const x=reference[i*16+12],z=reference[i*16+14];
  assert.equal(campus.collide(x,z,.01),'planter');
  indices.set(x,i)
}
assert.equal(indices.size,shadow.count);
const seen=new Int32Array(shadow.count),shapes=nodes.map(m=>m.geometry);
let frame=0;
function visit(x,z){
  update(x,z);
  frame++;
  let tris=shared.index.count/3,total=0;
  assert.equal(shadow.instanceMatrix.version,version);
  assert.equal(nodes.length,shapes.length);
  for(let i=0;i<nodes.length;i++){
    const mesh=nodes[i];
    assert.equal(mesh.geometry,shapes[i]);
    assert.equal(mesh.count!==0,mesh.visible);
    if(mesh.layers.mask&1)tris+=mesh.geometry.index.count*mesh.count/3
  }
  for(const mesh of crowns){
    if(!mesh.count)continue;
    const poses=mesh.instanceMatrix.array,colors=mesh.instanceColor.array;
    for(let j=0;j<mesh.count;j++){
      const id=indices.get(poses[j*16+12]);
      assert.notEqual(seen[id],frame);
      seen[id]=frame;
      for(let k=0;k<16;k++)assert.equal(poses[j*16+k],reference[id*16+k]);
      for(let c=0;c<3;c++)assert.equal(colors[j*3+c],dyes[id*3+c]);
      total++
    }
  }
  assert.equal(total,shadow.count);
  return tris
}

// The two most detailed meshes must not shift any flowers when their
// geometry changes. Compare both the centres and the cultivar IDs.
function centers(mesh){
  const a=mesh.geometry.attributes;
  const out=[];
  for(let i=0;i<a.position.count;i++){
    const id=a.tile.getX(i);
    if(id<72||id>=73||a.uv.getX(i)!==.5||a.uv.getY(i)!==.5)continue;
    out.push([a.position.getX(i),a.position.getY(i),a.position.getZ(i),id])
  }
  return out
}
const detailed=centers(crowns[0]);
assert.equal(detailed.length,127);
assert.deepEqual(detailed,centers(crowns[1]));

// Brief reversals must not bounce repeatedly between levels of detail.
function lodAt(radius){
  visit(reference[12],reference[14]+radius);
  return crowns.findIndex(mesh=>{
    for(let i=0;i<mesh.count;i++)if(mesh.instanceMatrix.array[i*16+12]===reference[12])return true
  })
}
for(const [i,r] of [2.73,7.86,18].entries()){
  assert.equal(lodAt(r-.14),i);
  assert.equal(lodAt(r+.14),i);
  assert.equal(lodAt(r+1.1),i+1);
  assert.equal(lodAt(r+.14),i+1);
  assert.equal(lodAt(r-.14),i)
}

const profiles=[];
for(const quality of [0,1,2]){
  light.software=quality===0;
  light.u.highQuality.value=quality;
  const far=visit(134,83);
  assert(!blades.visible&&crowns[3].count===shadow.count);
  const arrival=visit(41.15,30.75);
  const revisions=nodes.map(n=>n.instanceMatrix?.version);
  for(let i=0;i<9;i++)visit(41.15+.003*i,30.75);
  assert.deepEqual(nodes.map(n=>n.instanceMatrix?.version),revisions);
  const start=frame;
  let peak=0,sum=0;
  for(let row=0;row<57;row++)for(let j=0;j<98;j++){
    const tris=visit(8.3+(row%2?97-j:j)*.571,18.3+row*.411);
    peak=Math.max(tris,peak);sum+=tris
  }
  assert(peak<(quality===0?90000:112000));
  assert(arrival<(quality===0?62000:84000));
  profiles.push({quality,arrival,far,peak,mean:Math.round(sum/(frame-start))})
}
assert.equal(shadow.instanceColor.version,version);
let textureBytes=0;
for(let side=width;side>0;side>>=1)textureBytes+=side*side*4*depth;
console.log({beds:12,shrubs:shadow.count,frames:frame,bytes:memory,textureBytes,profiles});
