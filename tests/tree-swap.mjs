// Replace just one tile in a grouped canopy, then reverse mid-transition.
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
import {treeMaterial} from '../src/tree-fade.js';
import {classify} from '../src/native-surface.js';
import {sceneWGSL} from '../src/native-shader.js';
import {districtPacket} from '../src/district-packets.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const scene=new T.Scene();
const mat=uniforms=>treeMaterial(new T.ShaderMaterial({uniforms}));
const light={compact:true,plants:mat({trees:{value:null}}),solid:mat({}),crowns:mat({crowns:{value:null}}),u:{highQuality:{value:2}}};
const stream=new WorldStream(scene,w,light,2);
const baseline=scene.children.length;
const tree=w.trees.find(t=>t[0]===-2707&&t[1]===330);
const [x,z]=tree;
stream.schedule(x,z);
const job=stream.jobs.find(j=>j.kind==='t'&&j.items.includes(tree));
assert.equal(job.lod,0);
job.items=[tree];
const other={...job,id:'neighbour',items:[w.trees[0]],lod:2};
stream.build(other);
const cam=new T.PerspectiveCamera();
cam.position.set(x,8,z+15);cam.updateMatrixWorld();
let draws=0;
function check(node,phase){
  node.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,m=o.material;
    g.computeBoundingSphere();
    assert.equal(classify(m,g,o).extra[3],phase);
    assert.equal(m.uniforms.treeCoverage.value,0);
    o.onBeforeRender(null,scene,cam,g,m);
    assert.equal(m.uniforms.treeCoverage.value,phase);
    o.onAfterRender(null,scene,cam,g,m);
    assert.equal(m.uniforms.treeCoverage.value,0);
    assert.deepEqual(g.drawRange,{start:0,count:Infinity});
    if(phase<0)assert(!o.layers.isEnabled(1));
    draws++
  })
}
for(const lod of [2,1,0,1,2,1,2]){
  const change={...job,lod,quality:2};
  if(lod===0){
    const transfer=[];
    change.packet=structuredClone(districtPacket(change,w,transfer),{transfer})
  }
  stream.build(change,true);
  stream.flushCanopy();
  const active=stream.active.get(job.id),forest=stream.active.get(other.id).forest;
  assert.equal(active.lod,lod);
  const f=stream.fades.pending.get(job.id);
  assert.equal(scene.children.length,baseline+(f?3:1));
  assert.equal(forest.tiles.size,f?1:2);
  if(f){
    stream.fades.update(.21);
    check(f.oldNode,-1.5);check(active.node,1.5);
    check(forest.node,0)
  }
}
stream.fades.update(.22);
stream.flushCanopy();
assert.equal(scene.children.length,baseline+1);
assert.equal(stream.fades.pending.size,0);
assert.equal(stream.forests.size,1);
assert.equal(stream.active.get(job.id).forest.tiles.size,2);
stream.build(job,true);
stream.flushCanopy();
const entry=stream.active.get(job.id);
stream.drop(job.id,entry);
stream.flushCanopy();
assert.equal(stream.fades.pending.size,0);
assert.equal(scene.children.length,baseline+1);
stream.clear();

// New buildings and their software facade callbacks must remain untouched.
stream.schedule(x,z);
const building=stream.jobs.find(j=>j.kind==='b'&&j.items.length);
stream.build({...building,lod:2});
stream.build({...building,lod:1},true);
assert.equal(stream.fades.pending.size,0);
stream.clear();
stream.schedule(x,z);
for(let i=0;i<12;i++){
  const id='t'+i;
  stream.build({...job,id,lod:1});
  stream.build({...job,id,lod:2},true)
}
stream.flushCanopy();
assert.equal(stream.fades.pending.size,6);
stream.setQuality(1);
assert.equal(scene.children.length,baseline);
assert.equal(stream.forests.size,0);
assert.equal(stream.fades.pending.size,0);
// Exercise the runtime step gate and finish all temporary work on a
// synchronous photo, even when normal streaming has no pending jobs.
for(const q of [0,1,2]){
  stream.setQuality(q);
  stream.schedule(x,z);
  stream.jobs=[{...job,lod:1}];
  stream.step(x,z,false,cam,.016);
  stream.jobs=[{...job,lod:2}];
  stream.step(x,z,false,cam,.016);
  assert.equal(stream.fades.pending.size,q===2?1:0);
  stream.step(x,z,true,cam);
  assert.equal(stream.fades.pending.size,0);
  assert(stream.active.get(job.id).forest);
  stream.clear();
  assert.equal(scene.children.length,baseline)
}
assert(draws>20);
assert.match(sceneWGSL,/let result=surface\(i,front\);\s*if\(obj.fade.x!=0.\)/);
console.log('Tree swaps restored',draws,'draws, including packet meshes and grouped neighbours');
