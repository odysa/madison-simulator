// JS reference, shared worker memory growth, ownership and forced fallback.
import assert from 'node:assert/strict';
import {lakePacket} from '../src/district-packets.js';
import {districtKernels,lakeMaps,terrainPacketBuilder} from '../src/terrain-kernel.js';

const wasm=districtKernels();
const w={bounds:[0,0,128,128],elevation:new Int16Array(65*65).fill(1701)};
const terrain=terrainPacketBuilder(w,wasm);
let bytes=0;
for(const compact of [false,true]){
  const seed={compact},ref=lakePacket(w,seed,[]);
  const maps=lakeMaps(compact,wasm);
  assert(maps);
  terrain.refresh();
  assert.equal(w.elevation.length,65*65);
  assert.equal(w.elevation[0],1701);
  const buffers=[];
  const result=lakePacket(w,seed,buffers,maps);
  assert.equal(new Set(buffers).size,3);
  assert(!buffers.includes(wasm.memory.buffer));
  assert.deepEqual(structuredClone(result,{transfer:buffers}),ref);
  for(const field of Object.values(ref))bytes+=field.byteLength;
  const failed=lakeMaps(compact,{...wasm,lake_maps(){
    wasm.memory.grow(1);
    throw Error('failed while computing water')
  }});
  assert.equal(failed,undefined);
  terrain.refresh();
  assert.equal(w.elevation[65*65-1],1701);
  assert.deepEqual(lakePacket(w,seed,[],failed),ref)
}
console.log({bytes})
