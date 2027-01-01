import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Campus} from '../src/geo.js';
import {reflectionGrid,facadeGrid} from '../src/landmark-reflections.js';
import {loadLighting} from '../src/irradiance.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';

const raw=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=raw('height');
const world=new Campus(JSON.parse(raw('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const wasm=nativeKernels('lighting'),counts={};
const probe={...wasm};
for(const fn of ['reflect_trees','reflect_walls','light_expand','reflect_output']){
  counts[fn]=0;
  probe[fn]=(...args)=>{counts[fn]++;return wasm[fn](...args)}
}
function check(a,b,name){
  assert.equal(a.format,b.format);
  assert.equal(a.type,b.type);
  assert.equal(a.image.width,b.image.width);
  assert.equal(a.image.height,b.image.height);
  assert.notEqual(b.image.data.buffer,wasm.memory.buffer);
  const x=Buffer.from(a.image.data.buffer),y=Buffer.from(b.image.data.buffer);
  if(!x.equals(y)){
    const i=x.findIndex((v,j)=>v!==y[j]);
    assert.fail([name,i,x[i],y[i]].join('/'))
  }
}
for(const fn of [reflectionGrid,facadeGrid]){
  const js=fn(world,null);
  check(js,fn(world,probe),fn.name);
  check(js,fn(world,{}),'fallback')
}
for(const name of ['light','afternoon']){
  const data=raw(name),full=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
  const run=(api,buffer=full)=>loadLighting(world,buffer.slice(0),api).field.value;
  const ref=run(null);
  check(ref,run(probe),name);
  check(ref,run({}),name);
  const short=full.slice(0,ref.image.width*ref.image.height*3.5);
  check(run(null,short),run(probe,short),name+' compact')
}
assert.equal(counts.reflect_output,2);
assert(Object.values(counts).every(n=>n>0));
console.log(counts);
