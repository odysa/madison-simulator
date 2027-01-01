// Compare visible objects inside the actual render callback, then verify
// that the same casters are restored for mirrors and shadows, even on error.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
import {arrivalBlocks} from '../src/arrival-blocks.js';
import {DistrictView} from '../src/district-view.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const api=nativeKernels(),light={u:{},solid:new T.MeshBasicMaterial()};
let calls=0,uploads=0,bad=0;
const wasm={...api,district_boxes(n){uploads++;return api.district_boxes(n)},
  district_hidden(){
    const ptr=api.district_hidden();
    if(++calls===12)api.memory.grow(1);
    return ptr
  }
};
const broken={...wasm,district_hidden(){bad++;throw Error('interrupt')}};
const eye=new T.Vector3(53,5,63),scene=new T.Scene(),cam=new T.PerspectiveCamera(68,1.4,.12,1600);
const stream=new WorldStream(scene,w,light,2),a=new DistrictView(),b=new DistrictView();
const blocks=arrivalBlocks(w,eye);
for(const job of blocks)stream.build(job);
const visible=()=>{
  const list=[];
  scene.traverseVisible(o=>{if(o.isMesh)list.push(o.id)});
  return list
};
// A moved scene must still move all static children, without composing
// their local transforms on every subsequent camera turn.
scene.position.set(3,7,-1);
scene.updateMatrixWorld();
scene.traverse(m=>{
  if(!m.isMesh)return;
  assert.equal(m.matrixAutoUpdate,false);
  assert.deepEqual(m.matrixWorld,scene.matrixWorld)
});
scene.position.set(0,0,0);scene.updateMatrixWorld();
// The game scene has a fixed identity. Ensure a newly attached static
// batch is positioned once, then inherits changes from a dynamic ancestor.
scene.matrixAutoUpdate=false;
const {fixedLocal}=await import('../src/mesh.js');
const parent=new T.Group(),model=new T.Mesh(new T.BoxGeometry(),light.solid);
model.position.set(1,4,5);
scene.add(parent);parent.add(fixedLocal(model));
scene.updateMatrixWorld();
assert.deepEqual(model.matrixWorld.elements.slice(12,15),[1,4,5]);
parent.position.z=8;scene.updateMatrixWorld();
assert.deepEqual(model.matrixWorld.elements.slice(12,15),[1,4,13]);
model.geometry.dispose();scene.remove(parent);
const room=[...stream.active.values()].find(r=>r.node?.children.length>1);
assert(room);
const face=room.node.children[0],other=room.node.children[1];
function compare(view,api,i){
  cam.position.set(eye.x+Math.cos(i*.1)*210,10+Math.sin(i*.04)*9,eye.z+Math.sin(i*.1)*210);
  cam.rotation.set(Math.sin(i*.17)*.62,i*.21,0);cam.updateMatrixWorld();
  const before=visible();
  let ids;
  const fake={render(){ids=visible()}};
  a.draw(fake,scene,cam,stream,null);
  const expected=ids;
  assert.deepEqual(visible(),before);
  view.draw(fake,scene,cam,stream,api);
  assert.deepEqual(ids,expected);
  assert.equal(view.rejected,a.rejected);
  assert.deepEqual(visible(),before)
}
const n=process.argv.includes('--full')?5000:144;
for(let i=0;i<n;i++){
  face.frustumCulled=i%3!==0;other.visible=i%7!==0;room.node.visible=i%13!==0;
  compare(b,wasm,i)
}
assert.equal(calls,n);assert.equal(uploads,1);
compare(new DistrictView(),wasm,5);
compare(b,wasm,6);
assert.equal(uploads,3);
const job=blocks.find(j=>j.lod===1);
stream.drop(job.id,stream.active.get(job.id));
compare(b,wasm,90);stream.build(job);compare(b,wasm,91);
assert.equal(uploads,5);
compare(b,broken,107);assert.equal(bad,1);compare(b,wasm,108);
const before=visible();
assert.throws(()=>b.draw({render(){throw Error('draw failed')}},scene,cam,stream,wasm),/draw failed/);
assert.deepEqual(visible(),before);
stream.clear();compare(b,wasm,115);
console.log({poses:n,calls,uploads,bad,blocks:blocks.length});
