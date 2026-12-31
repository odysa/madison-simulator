import {hierarchy,buildField as original} from '../../src/ray-bvh.js';
import {hierarchy as pooled} from './dist/pooled.mjs';
import {buildField} from './dist/ray-bvh.mjs';
import {rayKernel} from './bridge.mjs';
import {sameTree,check} from './verify.mjs';
import {loadWasm,now,ordered,summarize,mark} from './timing.mjs';

let instances;
self.onmessage=async({data:{job,rounds}})=>{
  try{
    instances??=await loadWasm();
    const {modules}=instances;
    const kernels={js:hierarchy,tuned:pooled,scalar:rayKernel(modules.scalar),simd:rayKernel(modules.simd)};
    const {sets,eye,limit,distance,extraRows,id}=job;
    const args=[sets,eye,limit,distance,extraRows];
    const ref=original(...args);
    check(ref.count>0 && ref.count<=limit,id+' triangle budget');
    const names=Object.keys(kernels);
    const samples=Object.fromEntries(names.map(k=>[k,[]]));
    const total=Object.fromEntries(names.map(k=>[k,[]]));
    for(let r=0;r<rounds+2;r++){
      for(const key of ordered(names,r)){
        let dt;
        const method=kernels[key];
        const timed=(records,count,rows)=>{
          if(r>=2)mark("start",id,key,r-2);
          const start=now();
          const out=method(records,count,rows);
          dt=now()-start;
          if(r>=2)mark("end",id,key,r-2);
          return out;
        };
        if(r>=2)mark("start","field-"+id,key,r-2);
        const t=now();
        const answer=buildField(...args,timed);
        const full=now()-t;
        if(r>=2)mark("end","field-"+id,key,r-2);
        if(r===0||r===rounds+1)sameTree(ref,answer,id+' '+key);
        if(r>=2){samples[key].push(dt);total[key].push(full);}
      }
    }
    self.postMessage({id,count:ref.count,source:ref.source,histogram:ref.histogram,
      inputBytes:ref.count*64,textureBytes:ref.data.byteLength,extraRows,limit,
      stats:summarize(samples),fieldStats:summarize(total),samples,fieldSamples:total,
      workerHeap:Object.fromEntries(Object.entries(modules).map(([key,v])=>[key,v.memory.buffer.byteLength]))});
  }catch(e){self.postMessage({error:e.stack||e.message});}
};
