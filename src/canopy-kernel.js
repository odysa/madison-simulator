// All planes belong to the same camera for a complete canopy refresh.
// Keep no views across updates: another kernel may grow shared memory.
const failed=new WeakSet();
export function canopyView(wasm,frustum){
  if(!wasm||failed.has(wasm))return;
  try{
    const ptr=wasm.canopy_planes();
    const planes=new Float64Array(wasm.memory.buffer,ptr,24);
    let i=0;
    for(const p of frustum.planes){
      planes[i++]=p.normal.x;planes[i++]=p.normal.y;
      planes[i++]=p.normal.z;planes[i++]=p.constant
    }
    return wasm
  }catch{failed.add(wasm)}
}

// One scratch tree at a time. The caller consumes all indices before
// requesting another tree and retains only the immutable JS bounds.
export function visibleTips(wasm,packed,n,eye,mirror,range,paired,short,gap){
  if(failed.has(wasm))return;
  try{
    const input=wasm.canopy_input(packed.length);
    new Float64Array(wasm.memory.buffer,input,packed.length).set(packed);
    const output=wasm.canopy_select(n,eye.x,eye.y,eye.z,mirror,range,paired,short,gap);
    return new Uint32Array(wasm.memory.buffer,output,n+(packed.length-n)/7)
  }catch{failed.add(wasm)}
}
