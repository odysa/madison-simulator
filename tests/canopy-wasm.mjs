// Node microbenchmark: real stand instances and camera paths. Includes
// culling, instance updates and bounds, excludes GPU uploads and drawing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {stand} from '../src/foliage.js';
import {PLACES} from '../src/places.js';
import {updateCanopy} from '../src/near-canopy.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';

await pavement().ready;
const wasm=nativeKernels();
assert.equal(typeof wasm.canopy_select,'function');
const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
const modes=['js','wasm'];
const cpu=process.threadCpuUsage&&{js:[],wasm:[]};
const samples={js:Array(11).fill(0),wasm:Array(11).fill(0)};
let compared=0,selected=0;
const tracked={...wasm,canopy_select(...args){selected++;return wasm.canopy_select(...args)}};
const broken={...wasm,canopy_select(){throw Error('trap')}};
function state(node){
  return node.children.filter(m=>m.isInstancedMesh).map(m=>[
    m.name,m.count,m.visible,m.userData.ids.slice(0,m.count),
    m.instanceMatrix.array.slice(0,16*m.count),m.instanceColor.array.slice(0,3*m.count)
  ])
}
for(const id of ['lakeshore','terrace']){
  const {x,z}=PLACES.find(p=>p.id===id);
  const trees=w.trees.filter(t=>!t[3]&&Math.hypot(x-t[0],z-t[1])<34);
  const make=()=>new Map([[0,{node:stand(trees,w,light,0),lod:0}]]);
  const js=make(),native=make();
  const poses=Array.from({length:36},(_,i)=>{
    const px=x+Math.sin(i*.2)*6,pz=z+Math.cos(i*.2)*6;
    const cam=new T.PerspectiveCamera(i%8?68:12,i%2?1.75:.66,.064,1e4);
    cam.position.set(px+.3,w.floor(px,pz)+(i%11?1.7:17),pz);
    cam.rotation.set(.16,i*.37,0,'YXZ');cam.updateMatrixWorld(true);
    return [px,pz,i%3,cam]
  });
  for(const pose of [...poses,[x,z,2,null],[x+100,z+100,1,poses[3][3]],poses[0]]){
    updateCanopy(js,...pose,null);
    updateCanopy(native,...pose,tracked);
    assert.deepEqual(state(native.get(0).node),state(js.get(0).node));
    compared++
  }
  updateCanopy(js,...poses[5],null);
  updateCanopy(native,...poses[5],broken);
  assert.deepEqual(state(native.get(0).node),state(js.get(0).node));
  wasm.memory.grow(1);
  if(process.argv.includes('--bench'))for(let round=-3;round<11;round++){
    for(const mode of modes){
      const scene=mode==='js'?js:native,kernels=mode==='js'?null:wasm;
      const before=cpu&&process.threadCpuUsage();
      const t=performance.now();
      for(const pose of poses)updateCanopy(scene,...pose,kernels);
      if(round>=0){
        samples[mode][round]+=performance.now()-t;
        if(cpu){
          const {user,system}=process.threadCpuUsage(before);
          cpu[mode][round]=(cpu[mode][round]||0)+(user+system)/1000
        }
      }
    }
    modes.reverse()
  }
  assert.deepEqual(state(native.get(0).node),state(js.get(0).node))
}
assert(selected>100);
console.log({compared,selected});
if(process.argv.includes('--bench')){
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
console.log({compared,selected,samples:samples.js.length,msPer72Updates:{js:median(samples.js),wasm:median(samples.wasm)},
  threadCpuMs:cpu&&{js:median(cpu.js),wasm:median(cpu.wasm)}})
}
