import binary from './atlas-binary.js';

let shared;
export function atlasKernel(){
  if(shared!==undefined)return shared;
  try{
    const code=Uint8Array.from(atob(binary),c=>c.charCodeAt(0));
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
