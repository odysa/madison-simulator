// Same city batches as district-worker, including copying both input and
// final typed index buffers. Excludes the cost of constructing the buildings.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {registerGlazing} from '../src/building-glazing.js';
import {subdivide} from '../src/partitions.js';
import {districtKernels,terrainPacketBuilder} from '../src/terrain-kernel.js';

const wasm=districtKernels();
assert.equal(typeof wasm.partition_split,'function');
const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const mat=new T.MeshBasicMaterial();
const meshes=[];
let calls=0,faces=0,parts=0;
const tracked={...wasm,partition_split(size){
  const n=wasm.partition_split(size);
  if(n)calls++;
  return n
}};
function verify(mesh,kernels){
  const js=subdivide(mesh,26),native=subdivide(mesh,26,kernels);
  assert.equal(js===mesh,native===mesh);
  assert.equal(js.children.length,native.children.length);
  for(const [i,child] of js.children.entries()){
    const actual=native.children[i],a=child.geometry,b=actual.geometry;
    assert.equal(actual.material,mesh.material);
    assert.equal(actual.layers.mask,mesh.layers.mask);
    assert.deepEqual(actual.userData,mesh.userData);
    assert.equal(b.attributes.position,mesh.geometry.attributes.position);
    assert.deepEqual(b.index.array,a.index.array);
    assert.notEqual(b.index.array.buffer,wasm.memory.buffer);
    assert.deepEqual(b.boundingBox,a.boundingBox);
    assert.deepEqual(b.boundingSphere,a.boundingSphere)
  }
}
for(const [x,z] of [[128,0],[128,128],[0,0],[-128,0],[-256,128],[-384,128],[-512,128],[256,128]]){
  const batch=new Batch();
  for(const b of w.buildings){
    if(!b.sharedFacade&&b.x>=x&&b.x<x+128&&b.z>=z&&b.z<z+128)building(batch,b,w,0)
  }
  if(batch.idx.length<25500)continue;
  const mesh=batch.mesh(mat);
  registerGlazing(mesh);
  mesh.layers.set(2);
  mesh.userData.block=[x,z];
  verify(mesh,tracked);
  meshes.push(mesh);
  faces+=mesh.geometry.index.count/3;
  parts+=subdivide(mesh,26).children.length
}
assert.equal(calls,meshes.length);
assert(calls>=2);
verify(meshes[0],{...wasm,partition_split(){throw Error('trap')}});
// Cover both index widths and all three partition sizes, signed zeros,
// exact boundaries, out-of-order revisits, one cell and fallback >64.
for(const count of [8500,24400,42000])for(const span of [1,4,70]){
  const g=new T.BufferGeometry();
  const pos=new Float32Array(span*3);
  for(let i=0;i<span;i++)pos.set([(i-2)*128,i%2?-0:0,-128],i*3);
  const Index=count===8500?Uint16Array:Uint32Array;
  const indices=Index.from({length:count*3},(_,i)=>Math.floor(i/3)*3%span);
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setIndex(new T.BufferAttribute(indices,1));
  g.boundingSphere=new T.Sphere(new T.Vector3(),160);
  const before=calls;
  verify(new T.Mesh(g,mat),tracked);
  assert.equal(calls-before,span>64?0:1)
}
// Terrain can already own the survey when a building request arrives.
const reference=w.elevation;
const terrain=terrainPacketBuilder(w,wasm);
const tile=terrain(256,256,0);
wasm.memory.grow(1);
verify(meshes[0],tracked);
terrain.refresh();
assert.deepEqual(w.elevation,reference);
assert.deepEqual(terrain(256,256,0),tile);
const cpu=process.threadCpuUsage&&{js:[],wasm:[]};
const samples={js:[],wasm:[]},modes=['js','wasm'];
if(process.argv.includes('--bench'))for(let round=-4;round<15;round++){
  for(const mode of modes){
    const kernels=mode==='js'?null:wasm;
    let tally=0;
    const before=cpu&&process.threadCpuUsage();
    const t=performance.now();
    for(const mesh of meshes)tally+=subdivide(mesh,26,kernels).children.length;
    if(round>=0){
      samples[mode].push(performance.now()-t);
      if(cpu){
        const {user,system}=process.threadCpuUsage(before);
        cpu[mode].push((user+system)/1000)
      }
    }
    assert.equal(tally,parts)
  }
  modes.reverse()
}
console.log({blocks:meshes.length,faces,parts});
if(process.argv.includes('--bench')){
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
console.log({blocks:meshes.length,faces,parts,samples:samples.js.length,msPerBatch:{js:median(samples.js),wasm:median(samples.wasm)},
  threadCpuMs:cpu&&{js:median(cpu.js),wasm:median(cpu.wasm)}})
}
