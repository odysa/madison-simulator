// Multiple rows per lamp, border clipping, height saturation, and a
// second-band failure after some output has already been produced.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Street} from '../src/street.js';
import {campusHeads,campusField} from '../src/night-lights.js';
import {paintLamps} from '../src/lamp-field.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';

assert(await pavement().ready);
const wasm=nativeKernels(),lamp=(x,z,height=9,power=1.5)=>({x,z,height,power});
let bands=0;
const native={...wasm,lamp_band(...args){bands++;return wasm.lamp_band(...args)}};
function compare(lamps,bounds,altitude,api=native){
  const ref=paintLamps(lamps,bounds,altitude),got=paintLamps(lamps,bounds,altitude,api);
  const at=ref.pixels.findIndex((v,i)=>v!==got.pixels[i]);
  if(at!==-1)throw Error('Light pixel '+at+' '+ref.pixels[at]+' '+got.pixels[at]);
  assert.deepEqual(got,ref)
}
const lamps=[lamp(-82,40),lamp(40,57),lamp(40,57),lamp(14,27,12),lamp(766,489,32),lamp(522,4,70),lamp(211,0,2)];
const bounds=[-52,-48,975,1187],height=(x,z)=>.05*x+.08*z;
compare(lamps,bounds,height);
assert(bands>=2);
compare([],bounds,height);
compare(lamps,[0,0,8,8],height);
let traps=0;
compare(lamps,bounds,height,{...wasm,lamp_band(...args){
  if(++traps===2)throw Error('trap');
  return wasm.lamp_band(...args)
}});
assert.equal(traps,2);
if(process.argv.includes('--full')){
  const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
  const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
  const street=new Street(new T.Scene(),world,{u:{time:{value:35}}});
  const sources=campusField(campusHeads(street.tiles,world),world);
  const previous=bands;
  compare(sources,world.bounds,(x,z)=>world.altitude(x,z));
  assert(bands>previous);
  console.log({sources:sources.length,bands:bands-previous,bounds:world.bounds})
}
console.log('Lamp field, border, overlap, height and trap checks passed');
