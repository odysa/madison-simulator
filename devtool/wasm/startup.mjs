// Separate cold-path data. Compiled cache hits are engine dependent. This
// measures a fresh instance's memory allocation and first survey copy only.
import {terrainKernel,walkKernel} from './bridge.mjs';
import {now,ordered,summarize} from './timing.mjs';

export async function startup(w,rounds=8){
  const compiled={},elapsed={scalar:[],simd:[]},memory={};
  for(const key of Object.keys(elapsed)){
    const res=await fetch('/devtool/wasm/dist/'+key+'.wasm');
    compiled[key]=await WebAssembly.compile(await res.arrayBuffer());
  }
  for(let r=0;r<rounds;r++)for(const key of ordered(Object.keys(elapsed),r)){
    const t=now();
    const {exports:wasm}=new WebAssembly.Instance(compiled[key]);
    terrainKernel(wasm,w);
    walkKernel(wasm);
    elapsed[key].push(now()-t);
    memory[key]=wasm.memory.buffer.byteLength;
  }
  return {stats:summarize(elapsed),samples:elapsed,linearMemory:memory};
}
