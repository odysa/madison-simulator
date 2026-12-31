export const now=()=>performance.now();

export function stats(arr){
  const ordered=arr.toSorted((a,b)=>a-b);
  const p=q=>ordered[Math.ceil(q*ordered.length)-1];
  return {n:arr.length,p50:p(.5),p95:p(.95),p99:p(.99),mean:arr.reduce((a,b)=>a+b)/arr.length,max:ordered.at(-1)};
}

export function summarize(rows){
  const result={};
  for(const [key,samples] of Object.entries(rows))result[key]=stats(samples);
  return result;
}

// All variants see the same coordinates in one round. Alternate the direction
// of rotation to balance ordering, caches and long-lived background load.
export function ordered(modes,round){
  const i=round%modes.length;
  const order=modes.slice(i).concat(modes.slice(0,i));
  return Math.floor(round/modes.length)%2 ? order.reverse() : order;
}

export async function loadWasm(){
  const modules={},startup={};
  for(const key of ['scalar','simd']){
    const url=new URL('./dist/'+key+'.wasm',import.meta.url);
    const bytes=await (await fetch(url)).arrayBuffer();
    const t=now();
    const {instance}=await WebAssembly.instantiate(bytes);
    startup[key]={bytes:bytes.byteLength,instantiateMs:now()-t};
    modules[key]=instance.exports;
  }
  return {modules,startup};
}

export const mark=(phase,id,key,r)=>performance.mark(['madverse',phase,id,key,r].join('/'));
