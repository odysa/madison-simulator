import {embeddedBytes} from './embedded-bytes.js';
import binary from './atlas-binary.js';

let shared;
export function atlasKernel(){
  if(shared!==undefined)return shared;
  try{
    const code=embeddedBytes(binary);
    const api=new WebAssembly.Instance(new WebAssembly.Module(code)).exports;
    const page=new Uint8Array(api.memory.buffer,api.atlas_page(),65536);
    return shared={api,page}
  }catch{return shared=null}
}

export function atlasAlpha(data,kernel){
  let i=0;
  if(kernel)try{
    const {api,page}=kernel;
    while(i+16<=data.length){
      const n=Math.min(page.length,(data.length-i)&~15);
      page.set(data.subarray(i,i+n));
      api.atlas_alpha(n);
      data.set(page.subarray(0,n),i);
      i+=n
    }
  }catch{/* Continue at the first uncommitted page. */}
  for(;i<data.length;i+=4){
    if(data[i+3]===255)continue;
    const a=data[i+3]/255;
    data[i]*=a;data[i+1]*=a;data[i+2]*=a
  }
}

// The Canvas readback is vertically flipped. Restore atlas row order but
// keep each layer upside down (as expected by the array texture). A trap
// returns control to the caller to rewrite the whole sheet from src.
export function atlasTiles(src,target,size,cols,base,count,color,kernel,woodland=false){
  const line=size*4,bytes=line*size;
  if(!kernel||![256,512,1024].includes(size)||(cols!==2&&cols!==4)||count%cols||
    src.byteLength!==count*bytes||target.length<(base+count)*bytes)return false;
  try{
    const {api,page}=kernel,chunk=page.length/cols;
    const input=new Uint8Array(src.buffer,src.byteOffset,src.byteLength);
    let slices;
    for(let row=0;row<count;row+=cols){
      const first=base+row,from=(woodland?row:count-cols-row)*bytes;
      // Woodland has pairs of color and surface detail layers. Its
      // even columns are premultiplied. Other sheets select whole rows.
      const alpha=woodland?5:color&&(first>=48||first===32||first===40)?15:0;
      for(let i=0;i<bytes;i+=chunk){
        const j=from+i*cols;
        page.set(input.subarray(j,j+page.length));
        const out=api.atlas_tiles(line,cols,alpha);
        slices??=Array.from({length:cols},(_,x)=>new Uint8Array(page.buffer,out+x*chunk,chunk));
        for(let x=0;x<cols;x++)target.set(slices[x],(first+x)*bytes+i)
      }
    }
    return true
  }catch{return false}
}
