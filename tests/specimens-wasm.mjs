// Synthetic inputs supplement the real WebP replay. Exercise all alpha
// products including invisible RGB, and the boundary of the tissue mask.
import assert from 'node:assert/strict';
import {nativeKernels,pavement} from '../src/walk-bridge.js';
import {premultiply} from '../src/specimen-kernel.js';
import {leafOptics} from '../src/leaf-optics.js';
import {shootField} from '../src/tree-field.js';
import {random} from '../src/geo.js';

await pavement().ready;
const wasm=nativeKernels();
const p=new Uint8ClampedArray(4*65536);
for(let i=0;i<65536;i++)p.set([i&255,255-(i&255),i%59,i>>8],4*i);
const expected=p.slice();
for(let i=0;i<p.length;i+=4)for(let j=0;j<3;j++)expected[i+j]*=p[i+3]/255;
for(const api of [null,wasm,{...wasm,leaf_alpha(){throw Error('alpha')}}]){
  const a=p.slice();
  premultiply(a,api);
  assert.deepEqual(a,expected)
}

let calls=0,bytes=0;
const tracked={...wasm,leaf_relief(...args){
  if(++calls===8)wasm.memory.grow(1);
  return wasm.leaf_relief(...args)
}};
const r=random(2686);
for(const width of [256,512,256]){
  const size=4*width*width,data=new Uint8Array(61*size);
  for(let i=48*size;i<data.length;i+=4){
    const a=r()<.35?0:r()*256|0;
    data[i]=a*r();data[i+1]=a*r();data[i+2]=a*r();data[i+3]=a
  }
  const palette={image:{width,data}},ref=leafOptics(palette);
  const test=api=>{
    const out=leafOptics(palette,api);
    assert(!Buffer.compare(out.image.data,ref.image.data));
    assert.notEqual(out.image.data.buffer,wasm.memory.buffer);
    bytes+=out.image.data.byteLength
  };
  test(tracked);
  let count=0;
  test({...wasm,leaf_relief(...args){
    if(++count===6)throw Error('failed after five layers');
    return wasm.leaf_relief(...args)
  }});
  assert.equal(count,6);
  const shoots=shootField(palette).image.data;
  let layers=0;
  for(const fail of [false,true]){
    layers=0;
    const probe={...wasm,shoot_project(...args){
      if(++layers===5&&fail)throw Error('failed during projection');
      return wasm.shoot_project(...args)
    }};
    const pixels=shootField(palette,probe).image.data;
    assert.equal(layers,fail?5:9);
    assert(!Buffer.compare(pixels,shoots));
    bytes+=pixels.byteLength
  }
  wasm.shoot_release()
}
assert.equal(calls,39);
console.log({calls,bytes})
