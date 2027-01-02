import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {blockBatch} from '../src/architecture.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';

const unpack=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=unpack('height');
const w=new Campus(JSON.parse(unpack('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const b=w.buildings.find(b=>b[0]===153660099);
assert(b.groundRings);
for(let x=-596;x<=-586.5;x+=.1)assert(!w.collide(x,598.7),'Orchard entry blocked at '+x);
assert.equal(w.collide(-585.5,598.7),'building');
for(let z=648;z>=634;z-=.1)assert(!w.collide(-542.56,z),'Dayton entry blocked at '+z);
assert.equal(w.collide(-542.56,633.44),'building');
const worker=openDistrict(structuredClone(districtSeed(w)));
for(const lod of [0,1,2]){
  const m=blockBatch([b],w,lod);
  assert.deepEqual(m.pos,blockBatch([b],worker,lod).pos);
  assert(m.pos.every(Number.isFinite));
  assert(m.idx.length/3<[8000,2200,450][lod],'Exterior triangle budget');
  // Both side returns must face into the recess. Check the actual mesh
  // normals so a winding error cannot hide one side of the entry.
  for(const [z,dir] of [[592.88,1],[606.48,-1]]){
    assert(m.pos.some((x,i)=>i%3===0&&x< -585&&x> -591&&Math.abs(m.pos[i+2]-z)<.08&&
      Math.abs(m.pos[i+1]-b[3]-2.23)<.01&&m.ns[i+2]*dir>.99),'Missing return at '+z)
  }
  let peak=-Infinity;
  for(let i=1;i<m.pos.length;i+=3)peak=Math.max(peak,m.pos[i]);
  assert(Math.abs(peak-b[3]-33.12)<.01);
  console.log({lod,triangles:m.idx.length/3,peak});
}
