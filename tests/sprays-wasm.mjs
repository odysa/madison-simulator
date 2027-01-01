// The default sample includes shoreline vines, pines, small street trees,
// both index widths, a terrain survey rebind and a failed native batch.
// Pass --full to compare all of the game's 48 m tree cells.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,Grid} from '../src/geo.js';
import {stand} from '../src/foliage.js';
import {release} from '../src/mesh.js';
import {districtPacket,drawDistrict} from '../src/district-packets.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {districtKernels,terrainPacketBuilder} from '../src/terrain-kernel.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={solid:new T.MeshBasicMaterial(),plants:new T.MeshBasicMaterial(),u:{highQuality:{value:1}}};
await pavement().ready;
const client=nativeKernels('sprays'),worker=districtKernels(),grid=new Grid(48);
for(const t of w.trees)grid.insert(t,t[0],t[1]);
const cells=[...grid.cells.values()];
const samples=[
  cells.find(a=>a.length===1&&!a[0][3]),
  cells.find(a=>a.length===1&&a[0][3]),
  cells.find(a=>a.some(t=>t.crownScale)),
  cells.find(a=>a.some(t=>t.shore)),
  cells.find(a=>a.length>12&&a.some(t=>t[3])&&a.some(t=>!t[3])),
  Array.from({length:63},(_,i)=>w.trees[(i*673+1251)%w.trees.length])
];
const widths=new Set();
let calls=0,traps=0,trees=0,vertices=0;
function compare(ref,group){
  assert.equal(group.children.length,ref.children.length);
  for(const [i,a] of ref.children.entries()){
    const b=group.children[i],x=a.geometry,y=b.geometry;
    assert.equal(a.layers.mask,b.layers.mask);
    assert.equal(a.material,b.material);
    assert.deepEqual(y.boundingSphere,x.boundingSphere);
    assert.deepEqual(y.index.array,x.index.array);
    if(i===0)widths.add(y.index.array.BYTES_PER_ELEMENT);
    assert.deepEqual(Object.keys(y.attributes),Object.keys(x.attributes));
    for(const [key,attr] of Object.entries(x.attributes)){
      const other=y.attributes[key];
      assert.equal(other.itemSize,attr.itemSize);
      assert.equal(other.normalized,attr.normalized);
      assert.deepEqual(other.array,attr.array,key)
    }
  }
  release(group)
}
let branches=0,limbs=0;
function tracked(api){
  return {...api,bud_grow(n,seed){limbs++;return api.bud_grow(n,seed)},stem_mesh(n){branches++;return api.stem_mesh(n)},spray_mesh(slope){
    const layout=api.spray_mesh(slope);
    if(calls++===0)api.memory.grow(1);
    return layout
  }}
}
const apis=[tracked(client),tracked(worker)];
const check=process.argv.includes('--full')?cells:samples;
for(const [i,list] of check.entries()){
  const ref=stand(list,w,light,1);
  compare(ref,stand(list,w,light,1,null,apis[i%2]));
  trees+=list.length;
  for(const m of ref.children)vertices+=m.geometry.attributes.position.count;
  release(ref)
}
assert.equal(calls,check.length);
assert.equal(branches,check.length);
assert.equal(limbs,7*check.flat().filter(t=>!t[3]).length);
assert.deepEqual(widths,new Set([2,4]));
for(const list of samples){
  const ref=stand(list,w,light,1);
  let broken=0;
  compare(ref,stand(list,w,light,1,null,{...client,stem_mesh(){
    broken++;client.memory.grow(1);throw Error('branch trap')
  }}));
  assert.equal(broken,1);
  release(ref)
}

// Match the worker's transferred bytes, even if a trap follows memory.grow.
const terrain=terrainPacketBuilder(w,worker);
const broken={...worker,spray_mesh(){
  traps++;
  worker.memory.grow(1);
  throw Error('after collecting the stand')
}};
const items=samples.slice(0,5).flat(),job={kind:'t',items,quality:1,lod:1};
const ref=stand(items,w,light,1);
for(const api of [apis[1],broken,broken]){
  const transfer=[];
  const packet=districtPacket(job,w,transfer,api);
  terrain.refresh();
  assert.equal(w.elevation.length,h.length/2);
  assert(!transfer.includes(worker.memory.buffer));
  const result=structuredClone(packet,{transfer});
  compare(ref,drawDistrict(job,result,w,light))
}
release(ref);
assert.equal(traps,1);
assert.equal(calls,check.length+1);
console.log({cells:check.length,trees,vertices,traps,branches})
