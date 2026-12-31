import {readTree} from './ray-bridge.js';

// Header: material, index length, six word offsets, output count.
// Geometry and the worker cover snapshot are immutable per streamed batch.
const kinds=['solid','ground','facade','timber','quay','leaves','garden','chairs'];
const header=9,maxWords=8*1024*1024;

export function fieldSelector(wasm){
  let previous=new WeakMap();
  return (sets,job)=>{
    const {eye,limit=78000,distance=53,extraRows=0}=job;
    if(limit>86000||extraRows>512||extraRows<0||limit<0)return null;
    const t=performance.now();
    let words=sets.length*header,source=0;
    const blocks=new Map();
    function offset(array,type){
      if(!array)return 0;
      if(blocks.has(array))return blocks.get(array).start;
      const start=words;
      blocks.set(array,{start,type});
      words+=type===Uint8Array?array.length/4:array.length;
      return start
    }
    const descriptors=[];
    for(const {kind,index,position,tint,tile,uv,cover} of sets){
      const material=kinds.indexOf(kind);
      if(material<0||cover&&cover.length!==65536||index.length%3)return null;
      source+=index.length/3;
      descriptors.push(material,index.length,offset(index,Uint32Array),offset(position,Float32Array),
        offset(tint,Float32Array),offset(tile,Float32Array),offset(uv,Float32Array),offset(cover,Uint8Array),0)
    }
    // Bound scratch retention. Oversized fields use the same JS selection
    // with the normal WASM hierarchy, without reducing the triangle budget.
    if(words>maxWords||source>1024*1024)return null;
    const ptr=wasm.field_buffer(words);
    const memory=wasm.memory.buffer;
    new Uint32Array(memory,ptr,descriptors.length).set(descriptors);
    const next=new WeakMap();
    for(const [array,{start,type}] of blocks){
      if(previous.get(array)!==start)new type(memory,ptr+start*4,array.length).set(array);
      next.set(array,start)
    }
    previous=next;
    const count=wasm.field_select(sets.length,...eye,distance,limit);
    // field_select can grow memory, invalidating every earlier view.
    const result=new Uint32Array(wasm.memory.buffer,ptr,descriptors.length);
    const histogram={};
    for(let i=0;i<sets.length;i++){
      const n=result[i*header+8],kind=sets[i].kind;
      if(n)histogram[kind]=(histogram[kind]||0)+n
    }
    const prepared=performance.now();
    const tree=readTree(wasm,count,extraRows);
    return {...tree,histogram,source,selectMs:Math.round(prepared-t),
      buildMs:Math.round(performance.now()-prepared),wasmKind:'simd',selectionKind:'simd'}
  }
}
