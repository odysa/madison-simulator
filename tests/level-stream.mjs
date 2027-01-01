// Preserve the active district, shadow layers and the packed GPU attributes
// while the player reverses direction or jumps across a streaming boundary.
import assert from 'node:assert/strict';
import * as T from 'three';
import {WorldStream} from '../src/stream.js';
import {enableFade} from '../src/lod-fade.js';
import {facadeMorph} from '../src/building-morph.js';
import {classify} from '../src/native-surface.js';
import {MeshCache} from '../src/native-mesh.js';
import {objVert} from '../src/light.js';
import {terrainGeo} from '../src/ground.js';
import {terrainMorph} from '../src/terrain-lod.js';

const scene=new T.Scene();
const solid=enableFade(new T.ShaderMaterial({vertexShader:objVert,uniforms:{letterMask:{value:null}}}));
facadeMorph(solid);
const stream=new WorldStream(scene,{buildings:[],trees:[]},{solid},2);
const {levels}=stream;
const node=id=>stream.active.get(id).node;
const block=(id,lod)=>{
  const list=[['position',new Float32Array([0,0,0,0,1,0,1,0,0]),3],['tile',new Float32Array(3),1]];
  const cells=[{center:[.5,.5,0],radius:1,index:new Uint16Array([0,1,2])}];
  const packet={list,cells,apertures:lod?[]:[{x:0}]};
  stream.build({id,x:0,z:0,d:115,lod,kind:'b',items:[],packet},true);
  return node(id)
};
function phase(m){
  const args=[null,scene,null,m.geometry,m.material];
  m.onBeforeRender(...args);
  const [blend,,,weight]=classify(m.material,m.geometry,m).extra;
  m.onAfterRender(...args);
  assert.equal(m.material.uniforms.levelCoverage.value,0);
  return {weight,blend}
}

const old=block('b0',0);
let freed=0;
old.geometry.addEventListener('dispose',()=>freed++);
assert(stream.apertures.has('b0'));
const mid=block('b0',1);
assert(!stream.apertures.has('b0'));
assert.equal(levels.pending.size,1);
assert(!old.layers.isEnabled(1)&&mid.layers.isEnabled(1));
assert(!levels.canStart('b')&&levels.canStart('g'));
for(let i=0;i<5;i++)levels.update(.05,-121,20);
const a=phase(old),b=phase(mid);
assert.equal(a.weight,-b.weight);
assert(a.blend>0&&a.blend<1&&b.blend===0);
const back=block('b0',0);
assert.equal(freed,1);
assert.equal(levels.pending.size,1);
assert.equal(phase(back).blend,1);
assert(!mid.layers.isEnabled(1));
block('b1',0);
block('b1',2); // The extra district slot is occupied.
assert.equal(levels.pending.size,1);
assert.equal(stream.forests.size,0);
for(let i=0;i<34;i++)levels.update(.05,-115,20);
assert(!levels.pending.size&&!Object.hasOwn(back,'onBeforeRender'));
assert.equal(scene.children.length,2);
assert.equal(stream.fades.pending.size,0);
block('b0',2);
stream.setQuality(1);
stream.clear();
assert(!scene.children.length&&!levels.pending.size&&!stream.apertures.size);
assert.equal(freed,1);

// Reuse the same GPU vertex allocation. A late heightDelta attribute must
// invalidate cached bytes even though the original positions did not move.
globalThis.GPUBufferUsage={VERTEX:1,COPY_DST:2,INDEX:4};
const cache=new MeshCache({
  createBuffer:({size})=>({size,destroy(){}}),
  queue:{writeBuffer(buffer,offset,data){buffer.bytes=data.buffer.slice(0)}}
});
const w={altitude:(x,z)=>6+Math.sin(x/4)+Math.cos(z/3)};
const tile=step=>terrainGeo(w,128,128,step,1);
const fine=tile(2),coarse=tile(4);
const buffer=cache.mesh(fine).vertex;
const before=buffer.bytes;
terrainMorph(fine,coarse,false);
cache.begin();
assert.equal(buffer,cache.mesh(fine).vertex);
assert.notEqual(buffer.bytes,before);
const deltas=fine.attributes.heightDelta.array;
const at=deltas.findIndex(value=>Math.abs(value)>.01);
assert(at>0);
assert.equal(new Uint16Array(buffer.bytes)[22*at+18],T.DataUtils.toHalfFloat(deltas[at]));
fine.dispose();coarse.dispose();cache.destroy();
console.log('District swaps, reversals, fade budget and late WebGPU terrain targets passed');
