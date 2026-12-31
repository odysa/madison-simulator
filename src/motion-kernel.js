import {nativeKernels} from './walk-bridge.js';

const disabled=new URLSearchParams(globalThis.location?.search).get('motionWasm')==='off';
let active;

export function motionRefitter(){
  if(disabled)return;
  const wasm=nativeKernels();
  if(wasm)return active??=motionKernel(wasm)
}

export function motionKernel(wasm){
  let failed=false;
  return (out,start,end,first,model,color)=>{
    if(failed)return false;
    try{
      const {nodes,faces,output:p,count}=model;
      const n=p.length,words=n+4*count;
      const ptr=wasm.motion_input(words+nodes.length);
      const buffer=wasm.memory.buffer;
      new Float32Array(buffer,ptr,n).set(p);
      const input=new Uint32Array(buffer,ptr+4*n,4*count);
      input.set(faces);input.set(color,3*count);
      new Float32Array(buffer,ptr+4*words,nodes.length).set(nodes);
      // Re-read memory after allocation. Other kernels share this instance.
      const result=wasm.motion_refit(n,count,start,first);
      const memory=wasm.memory.buffer;
      out.set(new Float32Array(memory,result,nodes.length),4*start);
      out.set(new Float32Array(memory,result+4*nodes.length,16*count),4*end+16*first);
      return true
    }catch{
      failed=true;
      return false
    }
  }
}
