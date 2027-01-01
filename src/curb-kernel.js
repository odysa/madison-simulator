// Uplift to decks and the Babcock court use the game's local survey. Keep
// curve order so the same curb panels, cracks, drain covers and leaves
// keep their original seeds. Only the sampled contours cross back to JS.
const failed=new WeakSet();
export function traceCurbs(wasm,roads,access,behind,x,z,court){
  if(!wasm?.curb_trace||failed.has(wasm)||roads.length+access.length>4096)return;
  try{
    const candidates=behind?access.filter(t=>!behind.has(t.p)):access;
    const count=roads.length+candidates.length;
    const layout=wasm.curb_input(count),memory=wasm.memory.buffer;
    const [data,field]=new Uint32Array(memory,layout,2);
    if(court)new Float32Array(memory,field,court.length).set(court);
    const segments=new Float64Array(memory,data,10*count);
    let j=0;
    for(const list of [roads,candidates])for(const t of list){
      segments[j++]=t.a;segments[j++]=t.b;segments[j++]=t.c;segments[j++]=t.d;
      segments[j++]=t.u;segments[j++]=t.v;segments[j++]=t.r;segments[j++]=t.length;
      segments[j++]=t.k===3||t.k===5||t.k===7?1:0;
      segments[j++]=t.k===5?.92:.15
    }
    const ptr=wasm.curb_trace(x,z,roads.length,!!court),buffer=wasm.memory.buffer;
    const [n,size,ids,nodes]=new Uint32Array(buffer,ptr,4);
    const ends=new Uint32Array(buffer,ids,n),v=new Float64Array(buffer,nodes,size*5);
    const result=[];
    let i=0;
    for(const end of ends){
      if(end>size||end*5<i+10)throw Error('Incomplete contour');
      const chain=[];
      for(;i<end*5;i+=5)chain.push({x:v[i],z:v[i+1],nx:v[i+2],nz:v[i+3],gap:v[i+4]});
      result.push(chain)
    }
    if(i!==v.length)throw Error('Missing contour');
    return result
  }catch{failed.add(wasm)}
}
