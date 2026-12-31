// CPU-only A/B replay of the same survey, jobs and LOD changes as forest-route.
// Compare the indexed vertex streams and exact culling spheres, not just counts.
// These are typed-array and dirty-range bytes, not FPS or measured GPU time.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
import {stand} from '../src/foliage.js';
import {prepareGeometry} from '../src/webgpu/game-materials.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={solid:new T.MeshBasicMaterial(),crowns:new T.MeshBasicMaterial(),u:{highQuality:{value:2}}};
const scene=new T.Scene(),stream=new WorldStream(scene,world,light,2);
const buffers=g=>[g.index,...new Set(Object.values(g.attributes).map(a=>a.data||a))];
const size=g=>buffers(g).reduce((n,a)=>n+a.array.byteLength,0);
function verify(forest,wide=false){
  const trees=[...forest.tiles.values()].flat();
  const reference=stand(trees,world,light,2).children[0].geometry;
  const {node}=forest;
  assert.equal(node.parent,scene);
  assert.equal(node.children.length,1);
  const mesh=node.children[0],g=mesh.geometry;
  assert.equal(mesh.material,light.crowns);
  assert(mesh.frustumCulled);
  assert.equal(g.drawRange.count,Infinity);
  assert.equal(g.index.count,reference.index.count);
  assert.deepEqual(g.boundingSphere,reference.boundingSphere);
  assert.deepEqual(Object.keys(g.attributes),Object.keys(reference.attributes));
  if(wide){
    prepareGeometry(g,mesh);
    prepareGeometry(reference);
    assert(g.attributes.uv.array instanceof Float32Array)
  }
  // Compare all packed data in actual submission order, including the two
  // signed shape records per vertex and the normalized tint's fourth byte.
  const current=buffers(g),expected=buffers(reference);
  for(let k=1;k<current.length;k++){
    const a=current[k],b=expected[k],stride=a.stride||a.itemSize;
    assert.equal(a.usage,T.StaticDrawUsage);
    assert.equal(a.array.constructor,b.array.constructor);
    assert.equal(stride,b.stride||b.itemSize);
    for(let j=0;j<g.index.count;j++){
      const src=g.index.array[j]*stride,dst=reference.index.array[j]*stride;
      for(let v=0;v<stride;v++)
        assert.equal(a.array[src+v],b.array[dst+v],'draw vertex '+j+' in stream '+k)
    }
  }
  reference.dispose();
  return size(reference)
}
function apply(g,mirror){
  let bytes=0;
  for(const a of buffers(g)){
    const target=mirror.get(a);
    assert(target,'buffer replaced');
    assert(a.updateRanges.length<=(a===g.index?1:9),'pending writes must be bounded while culled');
    for(const {start,count} of a.updateRanges){
      assert(start>=0&&count>0&&start+count<=a.array.length);
      assert.equal(start*a.array.BYTES_PER_ELEMENT%4,0);
      assert.equal(count*a.array.BYTES_PER_ELEMENT%4,0);
      target.set(a.array.subarray(start,start+count),start);
      bytes+=count*a.array.BYTES_PER_ELEMENT
    }
    assert.deepEqual(target,a.array,'stale bytes outside upload ranges');
    a.clearUpdateRanges()
  }
  return bytes
}
const snapshot=g=>new Map(buffers(g).map(a=>[a,a.array.slice()]));
const cache=new Map(),disposed=new Set();
let trees=0,baseline=0,baselineBytes=0,created=0,createdBytes=0,rangeBytes=0;
let peak=0,peakBaseline=0,cold=0,coldBaseline=0,draws=0;
for(let i=0;i<=96;i++){
  const d=16*Math.min(i,96-i);
  stream.schedule(45-d,28-.205*d);
  for(const job of stream.jobs)if(job.kind==='t'&&job.lod!==2){
    const old=stream.active.get(job.id);
    if(old)stream.drop(job.id,old)
  }
  for(const j of stream.jobs)if(j.kind==='t'&&j.lod===2)stream.build(j);
  stream.jobs=[];
  const dirty=[...stream.dirtyForests];
  stream.flushCanopy();
  for(const f of dirty){
    const old=cache.get(f.key);
    if(!f.tiles.size){
      assert(!stream.forests.has(f.key));
      assert.equal(f.node.parent,null);
      assert(disposed.has(old.g));
      cache.delete(f.key);
      continue
    }
    const bytes=verify(f),g=f.node.children[0].geometry;
    if(i){baseline++;baselineBytes+=bytes}else coldBaseline+=bytes;
    if(!old){
      g.addEventListener('dispose',()=>{assert(!disposed.has(g));disposed.add(g)});
      cache.set(f.key,{g,bytes,mirror:snapshot(g)});
      if(i){created++;createdBytes+=size(g)}else cold+=size(g)
    }else{
      assert.equal(g,old.g);
      old.bytes=bytes;
      rangeBytes+=apply(g,old.mirror)
    }
  }
  assert.equal(cache.size,stream.forests.size);
  let resident=0,prior=0;
  for(const {g,bytes} of cache.values()){
    assert(!disposed.has(g));
    resident+=size(g);prior+=bytes;
    trees+=g.index.count/6;
    draws++
  }
  peak=Math.max(peak,resident);peakBaseline=Math.max(peakBaseline,prior)
}
stream.clear();
for(const {g} of cache.values())assert(disposed.has(g));
assert(created<baseline);
assert(createdBytes+rangeBytes<baselineBytes);
console.log({trees,draws,baseline:{coldBaseline,baseline,baselineBytes,peakBaseline},
  streamed:{cold,created,createdBytes,rangeBytes,peak}});

// Start with a single tile. Upload, widen UVs, then leave the mesh off
// screen through multiple promotions and demotions before its next draw.
stream.schedule(45,28);
const groups=new Map();
for(const j of stream.jobs)if(j.kind==='t'&&j.lod===2){
  const id=Math.floor(j.x/144)+Math.floor(j.z/144)*65536;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(j)
}
const jobs=[...groups.values()].find(set=>set.length===9);
assert(jobs);
const add=i=>{stream.build(jobs[i]);stream.flushCanopy()};
const remove=i=>{
  const {id}=jobs[i];
  stream.drop(id,stream.active.get(id));stream.flushCanopy()
};
add(6);
const forest=stream.active.get(jobs[6].id).forest;
verify(forest,true);
const g=forest.node.children[0].geometry,mirror=snapshot(g);
for(const i of [5,1,3,2,0,8,4,7])add(i);
for(const i of [6,5,3,7])remove(i);
for(let i=0;i<20;i++){
  remove(1);add(1);remove(0);add(0)
}
verify(forest,true);
assert(apply(g,mirror)>0);
const version=g.attributes.position.version,index=g.index.version;
remove(0);
verify(forest,true);
assert.equal(g.index.version,index,'tail trim changed indices');
assert.equal(apply(g,mirror),0);
add(6);add(0);
verify(forest,true);
assert.equal(g.attributes.position.version,version,'repacked a returning surveyed tree');
assert.equal(apply(g,mirror),12*(jobs[6].items.length+jobs[0].items.length));
stream.clear();

// Make publishing a cell consume the rest of a simulated 4 ms frame. A
// post-loop flush would either publish all nine at once or expose a stale
// index list. Keep the ordinary job queue and scheduler's refresh window.
stream.schedule(45,28);
stream.jobs=jobs.slice();
const clock=globalThis.performance,flush=stream.flushCanopy;
let now=0;
try{
  globalThis.performance={now:()=>now};
  stream.flushCanopy=function(){
    if(this.dirtyForests.size)now+=4;
    flush.call(this)
  };
  for(let i=1;i<=3;i++){
    stream.step(45,28);
    assert.equal(stream.jobs.length,9-i);
    assert.equal(stream.active.size,i);
    assert.equal(stream.dirtyForests.size,0);
    verify(stream.active.get(jobs[0].id).forest)
  }
  // A scheduled removal alone can spend the frame. Pending jobs must
  // survive and a synchronous capture must still drain the entire queue.
  stream.drop(jobs[0].id,stream.active.get(jobs[0].id));
  stream.step(45,28);
  assert.equal(stream.jobs.length,6);
  verify(stream.active.get(jobs[1].id).forest);
  stream.step(45,28,true);
  assert.equal(stream.jobs.length,0);
  assert.equal(stream.active.size,8);
  verify(stream.active.get(jobs[1].id).forest)
}finally{
  globalThis.performance=clock;
  stream.flushCanopy=flush;
  stream.clear()
}
