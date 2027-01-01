// Process bounded pages. For openings each page owns the first vertex of
// a quad and can peek at three more. Never quantize or edit source geometry.
const page=8192;

export function blockNormals(wasm,src){
  if(!wasm||src.length<1024)return;
  try{
    const ptr=wasm.block_input(page*3);
    const result=new Int16Array(src.length);
    for(let i=0;i<src.length;i+=page*3){
      const n=Math.min(page*3,src.length-i);
      new Float32Array(wasm.memory.buffer,ptr,n).set(src.subarray(i,i+n));
      const out=wasm.block_normals(n);
      result.set(new Int16Array(wasm.memory.buffer,out,n),i)
    }
    return result
  }catch{/* Keep exact JS rounding on fallback. */}
}

export function blockWindows(wasm,p,uv,tile,stride,aperture){
  if(!wasm||tile.length<256||!(p instanceof Float32Array)||!(uv instanceof Float32Array)||
      !(tile instanceof Float32Array)||p.length!==tile.length*3||uv.length!==tile.length*2)return;
  try{
    const ptr=wasm.block_input((page+3)*6);
    let data,skip=0;
    const lights=aperture?[]:null;
    for(let i=0;i<tile.length;i+=page){
      const n=Math.min(page+3,tile.length-i);
      const input=new Float32Array(wasm.memory.buffer,ptr,6*n);
      input.set(p.subarray(3*i,3*(i+n)));
      input.set(uv.subarray(2*i,2*(i+n)),3*n);
      input.set(tile.subarray(i,i+n),5*n);
      const count=wasm.block_windows(n,skip,stride);
      if(!count){skip=0;continue}
      data??=new Uint8Array(tile.length*4);
      const memory=wasm.memory.buffer;
      const packed=new Uint8Array(memory,wasm.block_openings(),4*n);
      data.set(packed.subarray(4*skip),4*(i+skip));
      const anchors=new Uint32Array(memory,wasm.block_anchors(),count);
      if(lights)for(const anchor of anchors){
        const a=3*(i+(anchor>>>10)),h=p[a+10]-p[a+1];
        aperture(lights,p,a,h,(anchor>>>2&255)/255,!!(anchor&1),!!(anchor&2))
      }
      skip=Math.max(0,(anchors[count-1]>>>10)+4-page)
    }
    return {lights,data}
  }catch{/* Discard partial light lists and rescan the whole block. */}
}
