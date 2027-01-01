// Preserve building edges, courtyard openings, grass exclusions, object
// precedence and the independent JS path through a failed index rebuild.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,closest,inPolygon,random} from '../src/geo.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {indexFootprints,footprintHit} from '../src/footprint-kernel.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const ref=Object.create(w),rng=random(4246),full=process.argv.includes('--full');
const extra=[[0,0,20,0,20,20,0,20,0,0],[4,4,6,4,6,6,4,6]];
w.solid.insert({type:'test',rings:extra},0,0,20,20);
assert(await pavement().ready);
const wasm=nativeKernels();
let calls=0,checks=0;
assert(indexFootprints(w,{...wasm,footprint_hit(...args){calls++;return wasm.footprint_hit(...args)}}));
const polys=new Set();
for(const cell of w.solid.cells.values())for(const o of cell)if(o.rings)polys.add(o.rings);
for(const cell of w.paved.cells.values())for(const a of cell)polys.add(a[1]);
function compare(rings,x,z,r){
  const hit=inPolygon(rings,x,z)||r>0&&rings.some(p=>closest(p,x,z,true).dist<r);
  assert.equal(footprintHit(w,rings,x,z,r),hit);
  checks++
}
for(const r of [0,.06,.26,1,1+1e-12])compare(extra,5,5,r);
for(const rings of polys)for(const p of rings){
  for(let i=0;i<p.length;i+=full?2:p.length){
    const x=p[i],z=p[i+1];
    compare(rings,x,z,0);
    compare(rings,x+.26,z,.26);
    compare(rings,x+.26-1e-10,z,.26);
    compare(rings,x+.26+1e-10,z,.26);
    compare(rings,x+rng()-.5,z+rng()-.5,.06)
  }
}
assert.equal(calls,checks);
const live=w.circle(-226,198,.5);
function checkSite(x,z,r){
  assert.equal(w.collide(x,z,r),ref.collide(x,z,r));
  assert.equal(w.onLawn(x,z),ref.onLawn(x,z));
  checks++
}
checkSite(live.x,live.z,.2);w.clearCircle(live);checkSite(live.x,live.z,.2);
for(const piers of [true,false]){
  w.setPiers(piers);
  for(let i=0;i<(full?100000:5000);i++)checkSite(-3500+rng()*4500,-550+rng()*1800,.02+rng()*.6)
}
const unindexed=[[1,2,5,1,0,7]];
assert.equal(footprintHit(w,unindexed,1,2,0),undefined);
assert(!indexFootprints(w,{...wasm,footprint_input(){throw Error('allocation')}}));
assert.equal(footprintHit(w,extra,1,1,0),undefined);
let traps=0;
assert(indexFootprints(w,{...wasm,footprint_hit(){traps++;throw Error('trap')}}));
assert.equal(footprintHit(w,extra,1,1,0),undefined);
assert.equal(footprintHit(w,extra,1,1,0),undefined);
assert.equal(traps,1);
console.log({polygons:polys.size,calls,checks,traps});
