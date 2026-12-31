// Exercise the real module Worker and its cache/atlas row bucketing. Clock
// elapsed round trips from just before postMessage until the result arrives.
// These calls are asynchronous so we never report main-thread CPU for them.
import fieldUrl from '../../src/ray-worker.js?worker&url';
import {openModule} from '../../src/module-worker.js';
import {readCampus} from '../../src/geo.js';
import {motionRows,actorLimit} from '../../src/ray-people.js';
import {vehicleLimit} from '../../src/ray-vehicles.js';
import {rayScene} from './rays.mjs';
import {now,ordered,summarize} from './timing.mjs';
import {sameTree,check} from './verify.mjs';

function send(worker,payload,transfer){
  return new Promise((resolve,reject)=>{
    worker.onerror=e=>reject(Error(e.message));
    worker.onmessageerror=()=>reject(Error('Worker deserialization failed'));
    worker.onmessage=e=>resolve({ms:now()-t,result:e.data});
    const t=now();
    worker.postMessage(payload,transfer);
  });
}

export async function transferReplay(rounds){
  check(Number.isInteger(rounds)&&rounds>0,'Invalid rounds');
  const w=await readCampus(),make=rayScene(w);
  const bytes=await (await fetch('/devtool/wasm/dist/simd.wasm')).arrayBuffer();
  const module=await WebAssembly.compile(bytes);
  const transfers=[];
  for(const [spot,q] of [['terrace',2],['state',1],['terrace',0]]){
    const {worker}=openModule(fieldUrl,'Local reflections');
    try{
      const {job,transfer}=make(spot,q);
      const {id,sets,eye,limit,distance}=job;
      const game={q,light:{visitors:true}};
      const extraRows=motionRows(actorLimit(game)+vehicleLimit(game)+2);
      const keys=sets.map(set=>set.id);
      const base={eye,limit,distance,extraRows,keys,keepKeys:keys,prevRows:0,added:[]};
      const {result:ref}=await send(worker,{...base,added:structuredClone(sets)},[]);
      check(ref.wasmKind==='js'&&ref.count>0,id+' bad reference');
      base.prevRows=ref.rows;
      for(const fresh of [true,false]){
        const samples={js:[],simd:[]};
        const name=id+(fresh?'-replaced':'-cached');
        for(let r=0;r<rounds+2;r++)for(const key of ordered(['js','simd'],r)){
          // In game nearbyGeometry has already created transferable copies.
          // Match that boundary, preparing independent buffers before timing.
          const [added,attached]=fresh?structuredClone([sets,transfer]):[[],[]];
          const payload={...base,added,wasmKind:key==='simd'?key:undefined,
            wasmModule:key==='simd'?module:undefined};
          const {ms,result}=await send(worker,payload,attached);
          check(result.wasmKind===key&&result.count===ref.count,name+' fallback or changed count');
          if(r===0||r===rounds+1)sameTree(ref,result,name+' '+key);
          if(r>=2)samples[key].push(ms);
        }
        const measured={id:name,count:ref.count,source:ref.source,extraRows,
          inputBytes:fresh?transfer.reduce((n,a)=>n+a.byteLength,0):0,
          outputBytes:ref.data.byteLength,samples,stats:summarize(samples)};
        transfers.push(measured);
        console.log('Round trip',name,measured.stats.js.p50.toFixed(2),measured.stats.simd.p50.toFixed(2));
      }
    }finally{worker.terminate()}
  }
  return {scope:'transfer',userAgent:navigator.userAgent,crossOriginIsolated,transfers};
}
