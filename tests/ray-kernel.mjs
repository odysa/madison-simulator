import assert from 'node:assert/strict';
import {hierarchy,buildField} from '../src/ray-bvh.js';
import {staticBuilder} from '../src/ray-kernel.js';

const build=staticBuilder(true);
let seed=42;
for(const count of [0,1,5,6,24000,51000,86000,19]){
  const records=Float32Array.from({length:16*count},()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/2**24-128
  });
  const {wasmKind,...actual}=build(records,count,141);
  assert.equal(wasmKind,'simd');
  const expected=hierarchy(records,count,141);
  const {data,...meta}=actual;
  const {data:ref,...baseline}=expected;
  assert.deepEqual(meta,baseline);
  assert.ok(Buffer.from(data.buffer).equals(Buffer.from(ref.buffer)),'atlas mismatch at '+count);
  structuredClone(data,{transfer:[data.buffer]})
}

const input=new Float32Array(16*10);
const fallback={...hierarchy(input,10,2),wasmKind:'js'};
for(const failure of ['disabled','compile','trap']){
  let calls=0;
  const run=staticBuilder(failure!=='disabled',()=>{
    calls++;
    if(failure==='compile')throw Error('blocked');
    return ()=>{throw Error('trap')}
  });
  assert.deepEqual(run(input,10,2),fallback);
  assert.deepEqual(run(input,10,2),fallback);
  assert.equal(calls,failure==='disabled'?0:1)
}
console.log('SIMD atlas bytes, detached outputs, all budgets and fallback passed');

// Fixture rows exercise relief filtering, duplicate scores, clipped shore,
// repeated facade UVs, tile alpha tests, tint and both index widths.
const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
const cover=Uint8ClampedArray.from({length:128*128*4},()=>random()*255);
const tint=Float32Array.from({length:9},random);
const uv=new Float32Array([2.25,-1.4,.5,.5,-3,2]);
const tags=[-41,-40,-39,-38,-37,-36,-35,-34,-33,-29,-26,-16,-15,-13,-12,-7,-1,0,
  11,24,30,31,32,33,34,40,41,48,75,76,117];
const sets=['ground','facade','timber','quay','leaves','garden','chairs','solid'].flatMap(
  kind=>tags.map((tag,i)=>({
    kind,position:new Float32Array([-2,1,60,1,2,60,1,1,63]),
    index:i%2?new Uint32Array([0,1,2]):new Uint16Array([0,1,2]),
    cover:kind==='ground'&&i?cover:null,tile:new Float32Array(3).fill(tag),
    tint:i?tint:null,uv:i?uv:null
  })));
sets.push({kind:'ground',position:new Float32Array([15,1,4,16,2,5,18,1,4]),index:new Uint16Array([0,1,2]),cover});
for(const group of [[],sets,sets.slice(12),sets.toReversed(),sets]){
  for(const [limit,eye] of [[86000,[0,0,40]],[95,[0,0,60]],[16,[0,0,15]],[0,[1,1,63]]]){
    const {selectMs,buildMs,...expected}=buildField(group,eye,limit,54,3);
    const {selectMs:s,buildMs:b,...selected}=build.select(group,{eye,limit,distance:54,extraRows:3});
    assert.deepEqual(selected,{...expected,selectionKind:'simd',wasmKind:'simd'});
    assert.ok(Buffer.from(selected.data.buffer).equals(Buffer.from(expected.data.buffer)));
    structuredClone(selected.data,{transfer:[selected.data.buffer]})
  }
}
assert.equal(build.select(sets,{selection:false}),null);
assert.equal(build.select(sets,{limit:86001}),null);
assert.equal(staticBuilder(false).select(sets,{}),null);
const broken=staticBuilder(true,()=>({select(){throw Error('trap')}}));
assert.equal(broken.select(sets,{}),null);
assert.deepEqual(broken(input,10,2),fallback);
console.log('Selection, material packing, streamed replacements and retry passed');
