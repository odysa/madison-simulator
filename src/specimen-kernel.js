// Copy just one layer at a time. The relief pass can grow memory, so
// obtain a fresh result view and finish copying before the next call.
export function premultiply(layer,wasm){
  if(wasm)try{
    const ptr=wasm.leaf_input(layer.length);
    const p=new Uint8Array(wasm.memory.buffer,ptr,layer.length);
    p.set(layer);
    wasm.leaf_alpha();
    layer.set(p);
    return
  }catch{/* Still have the untouched source. */}
  for(let i=0;i<layer.length;i+=4){
    const a=layer[i+3];
    if(a===255)continue;
    const f=a/255;
    layer[i]*=f;layer[i+1]*=f;layer[i+2]*=f
  }
}

export function tissue(wasm,src,side,petioles,mid,out){
  if(!wasm||src.length<4*side*side*(48+petioles.length))return false;
  try{
    const bytes=4*side*side,ptr=wasm.leaf_input(bytes);
    for(let i=0;i<petioles.length;i++){
      const base=(48+i)*bytes;
      new Uint8Array(wasm.memory.buffer,ptr,bytes).set(src.subarray(base,base+bytes));
      const pos=wasm.leaf_relief(side,...petioles[i],mid(i));
      out.set(new Uint8Array(wasm.memory.buffer,pos,bytes/4),i*bytes/4)
    }
    wasm.leaf_release();
    return true
  }catch{return false}
}
