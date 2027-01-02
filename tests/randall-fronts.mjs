import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {blockBatch} from '../src/architecture.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';
import {STREET_BRICK,SIDING} from '../src/landmark-surfaces.js';
import {rgb} from '../src/mesh.js';

const unpack=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=unpack('height');
const w=new Campus(JSON.parse(unpack('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));

const worker=openDistrict(structuredClone(districtSeed(w)));
const row=[
  [102738531,STREET_BRICK,0xc99368,750.1,15.2],
  [265146746,SIDING,0xe5d6b9,764.95,8.7],
  [102878311,STREET_BRICK,0x9d633e,778.95,12.9],
  [102878303,STREET_BRICK,0x9d633e,798.6,12.8]
];
for(const [id,wall,tint,mid,width] of row){
  const b=w.buildings.find(b=>b[0]===id);
  for(const lod of [0,1,2]){
    const m=blockBatch([b],w,lod);
    const other=blockBatch([b],worker,lod);
    for(const key of ['pos','ns','tile','col']){
      assert(m[key].every(Number.isFinite));
      assert.deepEqual(m[key],other[key])
    }
    assert(m.idx.length/3<[1500,700,150][lod]);
    // Check the full west wall, excluding the smaller brick patches,
    // foundation courses, chimney and siding on the garage door.
    const edge=m.tile.findIndex((t,i)=>t===wall&&m.ns[3*i]<-.99&&
      Math.abs(m.pos[3*i+2]-(mid-width/2))<.05&&
      Math.abs(m.pos[3*i+5]-(mid+width/2))<.05&&m.pos[3*i+1]>b[3]);
    assert(edge>=0,'Missing Randall elevation '+[id,lod]);
    assert.deepEqual(m.col.slice(edge*3,edge*3+3),rgb(tint))
  }
}
console.log('Four west-facing Randall facades, three levels and worker parity passed.');
