// Compare object identity, including renderOrder ties, both signs of
// zero, nonfinite fallbacks, short lists and growth of the shared arena.
import assert from 'node:assert/strict';
import {random} from '../src/geo.js';
import {drawOrder} from '../src/draw-kernel.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';

assert(await pavement().ready);
const api=nativeKernels('draw'),rand=random(1103);
let traps=0,sorted=0;
const wasm={...api,draw_sort(...args){sorted++;return api.draw_sort(...args)}};
function compare(n,reverse,api,edit){
  const rows=Array.from({length:n},(_,i)=>({i,order:i%31?i%4:-2,z:i%17?Math.trunc(rand()*6):i%34?-0:+0}));
  if(edit)edit(rows);
  const want=rows.slice().sort((a,b)=>a.order-b.order||(reverse?b.z-a.z:a.z-b.z));
  assert.equal(rows,drawOrder(rows,reverse,api));
  for(let i=0;i<n;i++)assert.equal(rows[i],want[i])
}
for(const n of [0,1,126,127,128,129,1025,4096,32768,32769]){
  compare(n,false,wasm);compare(n,true,wasm)
}
for(const f of ['order','z'])for(const x of [NaN,Infinity,-Infinity,undefined]){
  compare(133,false,wasm,list=>{list[19][f]=x})
}
compare(200,false,null);
assert.equal(sorted,10);
for(const fn of ['draw_keys','draw_sort']){
  const fail={...wasm,[fn](){traps++;api.memory.grow(1);throw Error('trap')}};
  compare(299,false,fail);compare(899,true,fail)
}
assert.equal(traps,2);
compare(4096,true,{...api,draw_sort(...args){
  const ptr=api.draw_sort(...args);
  api.memory.grow(1);
  return ptr
}});
console.log({sorted,traps})
