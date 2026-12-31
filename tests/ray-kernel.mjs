import assert from 'node:assert/strict';
import {hierarchy} from '../src/ray-bvh.js';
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
