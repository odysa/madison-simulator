import assert from 'node:assert/strict'
import {gpuTiming} from '../src/native-timing.js'

const features=new Set()
assert.equal(gpuTiming({features}),null)
features.add('timestamp-query')
globalThis.GPUBufferUsage={QUERY_RESOLVE:1,COPY_SRC:2,MAP_READ:4,COPY_DST:8}
globalThis.GPUMapMode={READ:1}
let ready,unmaps=0,queries,bytes
const host={
  mapAsync:()=>new Promise(resolve=>{ready=resolve}),
  getMappedRange:()=>BigUint64Array.from([0n,2000000n,3500000n,4000000n,5000000n,6125000n]).buffer,
  unmap(){unmaps++}
}
const device={
  features,
  createQuerySet:({count})=>({count}),
  createBuffer:({usage})=>usage&GPUBufferUsage.MAP_READ?host:{}
}
const encoder={
  resolveQuerySet:(set,start,n)=>{assert(n<=set.count);queries=n},
  copyBufferToBuffer:(src,a,dst,b,n)=>{assert.equal(dst,host);bytes=n}
}
const timer=gpuTiming(device)
timer.begin(0)
assert.equal(timer.pass('scene').beginningOfPassWriteIndex,0)
assert.equal(timer.pass('post').endOfPassWriteIndex,3)
assert.equal(timer.pass('post').endOfPassWriteIndex,5)
timer.resolve(encoder)
timer.read()
assert.equal(queries,6)
assert.equal(bytes,48)
timer.begin(30)
assert.equal(timer.pass('scene'),undefined,'must never overwrite an active readback')
ready()
await Promise.resolve()
assert.equal(unmaps,1)
assert.equal(timer.ms,2)
assert.deepEqual(timer.latest.passes,{scene:2,post:1.625})
await new Promise(resolve=>setTimeout(resolve,0))
timer.begin(31)
assert.equal(timer.pass('scene'),undefined)
timer.begin(60)
assert.equal(timer.pass('scene').endOfPassWriteIndex,1)
for(let j=0;j<23;j++)assert(timer.pass('sun'))
assert.equal(timer.pass('sun'),undefined)
console.log('Timestamp boundaries, accumulation, capacity and delayed readback passed.')
