// Exercise the real BVH packing and refit path. No GPU is needed to check
// byte ranges, absolute offsets and the content of each queued write.
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildField} from '../src/ray-bvh.js';
import {RayField} from '../src/webgpu/game-rays.js';
import {rayFixture} from './webgpu-ray-fixture.mjs';

globalThis.GPUBufferUsage={UNIFORM:1,COPY_DST:2,STORAGE:4};
const writes=[];
const device={
  createBuffer({size,label}){return {label,size,data:new Uint8Array(size),destroy(){this.data=null}}},
  createSampler(){return {}},
  queue:{writeBuffer(b,start,src,offset=0,n=src.byteLength){
    const a=ArrayBuffer.isView(src)?new Uint8Array(src.buffer,src.byteOffset,n):new Uint8Array(src,offset,n);
    b.data.set(a,start);
    writes.push([b.label,start,n])
  }}
};
const palette={createView(){return this}};
const r={backend:{device,get:()=>({texture:palette})},initTexture(){}};
const u={rayAtlas:{},rayHeader:{value:new T.Vector4()},rayMoving:{value:new T.Vector2()},palette:{value:{}}};
const atlas=rayFixture(T,u,buildField);
const field=new RayField(r,u);
const render=()=>{
  writes.length=0;
  field.update();
  return writes.map(([,offset,n])=>[offset,n])
};
assert.equal(render().length,2);
assert.deepEqual(render(),[]);
u.rayHeader.value.y=1.1;
assert.deepEqual(render(),[[0,32]]);
assert.deepEqual(render(),[]);
const data=atlas.image.data,start=1024;
const pose=()=>{data[start*4]++;atlas.needsUpdate=true};
u.rayMoving.value.set(start,start+2);
pose();
assert.deepEqual(render(),[[start*16,32],[0,32]]);
assert.deepEqual(render(),[]);
pose();
assert.deepEqual(render(),[[start*16,32]]);
assert.equal(new Float32Array(field.atlas.data.buffer)[start*4],data[start*4]);
assert.deepEqual(render(),[]);
atlas.userData.generation++;
assert.equal(render().length,3);
u.rayMoving.value.set(0,0);
assert.deepEqual(render(),[[0,32]]);
assert.deepEqual(render(),[]);
field.dispose();
assert.equal(render().length,2);
const n=u.rayHeader.value.x;
u.rayHeader.value.x=0;
assert.deepEqual(render(),[]);
assert.equal(field.atlas,null);
u.rayHeader.value.x=n;
assert.equal(render().length,2);
console.log('Unchanged BVH, same pose and repeated views skip writes. New motion, generation and reactivation upload correctly.');
