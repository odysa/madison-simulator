// Exercise the actual hand-off to WorldStream, including the callback
// used by both renderers when the next tile comes from a different path.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';
import {terrainPacketBuilder} from '../src/terrain-kernel.js';
import {classify} from '../src/native-surface.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const worker=openDistrict(structuredClone(districtSeed(world)));
const packet=terrainPacketBuilder(worker);
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
const stream=new WorldStream(scene,world,light,2);
const x=256,z=256,id='g2_2';
const pen=new Proxy({},{get:()=>()=>({addColorStop(){}})});
globalThis.document={createElement:()=>({getContext:()=>pen})};
function build(lod,terrain){
  stream.build({id,kind:'g',x,z,lod,terrain},true);
  return stream.active.get(id).node
}
function send(lod){
  const tile=packet(x,z,lod);
  const transfer=[tile.position,tile.normal,tile.uv,tile.index].map(a=>a.buffer);
  assert(transfer.reduce((n,a)=>n+a.byteLength,0)<192*1024);
  const result=structuredClone(tile,{transfer});
  assert(transfer.every(a=>a.byteLength===0));
  assert.equal(worker.elevation.length,world.elevation.length);
  return result
}
function midpoint(fine,direction){
  assert.equal(stream.levels.pending.size,1);
  stream.levels.update(.21,x,z);
  const {geometry:g,material:m}=fine,args=[null,scene,null,g,m];
  assert.equal(m.uniforms.morphDirection.value,direction);
  assert(g.attributes.heightDelta.array.some(d=>Math.abs(d)>.001));
  fine.onBeforeRender(...args);
  const [weight,,,phase]=classify(m,g,fine).extra;
  assert.equal(weight,.5);
  assert.equal(phase,1.5*direction);
  fine.onAfterRender(...args);
  assert.equal(m.uniforms.levelCoverage.value,0);
  stream.levels.update(.21,x,z);
  assert.equal(stream.levels.pending.size,0)
}
try{
  const fallback=build(1);
  const incoming=send(0),fine=build(0,incoming);
  assert.equal(fine.geometry.attributes.position.array,incoming.position);
  assert.equal(fine.geometry.userData.step,2);
  midpoint(fine,1);
  assert.equal(fallback.parent,null);
  const outgoing=send(1),coarse=build(1,outgoing);
  assert.equal(coarse.geometry.index.array,outgoing.index);
  assert.equal(coarse.geometry.userData.step,4);
  midpoint(fine,-1);
  const local=build(0);
  midpoint(local,1);
  assert.equal(build(1,null),null);
  assert.equal(local.parent,null);
  assert.equal(stream.levels.pending.size,0);
  assert.equal(build(0).geometry.userData.step,2);
  console.log('Transferred WASM tiles, CPU fallback and both morph directions passed')
}finally{
  delete globalThis.document;
  stream.clear()
}
