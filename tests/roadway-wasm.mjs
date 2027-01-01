// Compare road identities, order at intersections and threshold points.
// Include boundary endpoints and a WebAssembly trap after initialization.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,random,closest} from '../src/geo.js';
import {indexRoadways} from '../src/roadway-kernel.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const rng=random(8192);
const full=process.argv.includes('--full');
const ref=(x,z)=>world.street.get(x,z).find(r=>r[0]!==5&&closest(r[4],x,z).dist<=r[1]*.5+.06);
assert(await pavement().ready);
const wasm=nativeKernels('roads');
let calls=0,checked=0;
assert(indexRoadways(world,{...wasm,road_at(...args){calls++;return wasm.road_at(...args)}}));
function match(x,z){
  assert.equal(world.roadway(x,z),ref(x,z));checked++
}
for(let i=0;i<(full?250000:25000);i++)match(-3584+rng()*4608,-1792+rng()*3072);
for(const [,width,,,p] of world.roads){
  for(let i=2;i<p.length;i+=full?2:p.length){
    const x=p[i],z=p[i+1],dx=x-p[i-2],dz=z-p[i-1];
    match(x,z);
    for(const off of [-1e-9,0,1e-9]){
      const d=(width*.5+.06+off)/(Math.hypot(dx,dz)||1);
      match(x+d*dz,z-d*dx)
    }
  }
}
assert(calls>10000);
const before=calls;
assert(!indexRoadways(world,{...wasm,road_entries(){throw Error('allocation')}}));
for(const [, , , ,p] of world.roads.slice(0,6))match(p[0],p[1]);
assert.equal(calls,before,'failed replacement must retire the old index');
assert(indexRoadways(world,{...wasm,road_at(){throw Error('trap')}}));
for(const [, , , ,p] of world.roads.slice(0,6))match(p[0],p[1]);
console.log({roads:world.roads.length,calls,checked});
