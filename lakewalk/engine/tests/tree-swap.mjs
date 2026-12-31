// Billboard extraction/rejoining, including a camera turn mid-transition.
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
import {enableFade} from '../src/lod-fade.js';
const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const scene=new T.Scene();
const mat=()=>enableFade(new T.ShaderMaterial());
const light={compact:true,plants:mat(),solid:mat(),crowns:mat(),u:{highQuality:{value:2}}};
const stream=new WorldStream(scene,w,light,2);
const baseline=scene.children.length;
const [tree]=w.trees;
const [x,z]=tree;
stream.schedule(x+50,z);
const job=stream.jobs.find(j=>j.kind==='t'&&j.items.includes(tree));
assert.equal(job.lod,0);
job.items=[tree];
for(const lod of [2,1,0,1,2,1,2]){
  stream.build({...job,lod},true);
  stream.flushCanopy();
  assert.equal(stream.active.get(job.id).lod,lod);
  assert.equal(scene.children.length,baseline+1+stream.fades.pending.size);
  stream.fades.update(.12)
}
stream.fades.update(.33);
stream.flushCanopy();
assert.equal(scene.children.length,baseline+1);
assert.equal(stream.fades.pending.size,0);
assert.equal(stream.forests.size,1);
assert(stream.active.get(job.id).forest);
stream.build({...job,lod:0},true);
stream.flushCanopy();
stream.clear();
assert.equal(scene.children.length,baseline);
assert.equal(stream.forests.size,0);
assert.equal(stream.fades.pending.size,0);
console.log('Tree swaps released all temporary stands');
