// Repeatable CPU-only replay. Isolate far canopy churn from ground painting,
// browser scheduling and GPU time. Use the same real survey and LOD rings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const scene=new T.Scene(),q=2;
const light={solid:new T.MeshBasicMaterial(),crowns:new T.MeshBasicMaterial(),u:{highQuality:{value:q}}};
const stream=new WorldStream(scene,w,light,q);
let rebuilt=0,elapsed=[],trees=0,bytes=0;
for(let i=0;i<=96;i++){
  const d=16*Math.min(i,96-i),x=45-d,z=28-.205*d;
  stream.schedule(x,z);
  const jobs=stream.jobs.filter(j=>j.kind==='t'&&j.lod===2);
  // Simulate promotions without allocating detailed branch meshes.
  for(const job of stream.jobs)if(job.kind==='t'&&job.lod!==2){
    const old=stream.active.get(job.id);
    if(old)stream.drop(job.id,old)
  }
  stream.jobs=[];
  const start=performance.now();
  for(const j of jobs)stream.build(j);
  stream.flushCanopy();
  if(i)elapsed.push(performance.now()-start);
  assert.equal(stream.dirtyForests.size,0);
  for(const forest of stream.forests.values()){
    const geo=forest.node.children[0].geometry;
    if(!geo.userData.measured){
      geo.userData.measured=true;
      if(i){rebuilt++;bytes+=geo.index.array.byteLength}
    }
    let count=0;
    for(const tile of forest.tiles.values())for(const t of tile){
      const index=geo.index.getX(6*count++);
      assert.equal(geo.attributes.position.getX(index),Math.fround(t[0]));
      assert.equal(geo.attributes.position.getZ(index),Math.fround(t[1]))
    }
    assert.equal(geo.index.count,6*count);
    trees+=count
  }
}
elapsed.sort((a,b)=>a-b);
console.log({trees,rebuilt,newIndexBytes:bytes,p95Ms:elapsed[Math.ceil(.95*elapsed.length)-1],maxMs:elapsed.at(-1)});
stream.clear();
assert.equal(stream.forests.size,0)

// A cold addition can wait for the next frame. Replacing a live stand
// must stay atomic even if a previous job used up the entire budget.
const job={kind:'t',id:'budget',x:0,z:0,lod:2,items:w.trees.slice(0,3)};
stream.build(job);
stream.flushCanopy(-1);
assert.equal(stream.dirtyForests.size,1);
stream.flushCanopy();
assert.equal(stream.dirtyForests.size,0);
stream.clear();
stream.active.set(job.id,{node:new T.Group(),lod:1});
stream.build(job);
stream.flushCanopy(-1);
assert.equal(stream.dirtyForests.size,0);
stream.clear();
