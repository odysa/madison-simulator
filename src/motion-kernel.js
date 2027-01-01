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
  return (out,start,end,first,model,color,pose)=>{
    if(failed)return false;
    try{
      const {nodes,faces,output:p,count,positions,vertices,joints,weights}=model;
      const skinned=Array.isArray(pose);
      if(pose&&(!(positions instanceof Float32Array)||skinned&&(!(joints instanceof Uint8Array)||
          !(weights instanceof Uint8Array)||joints.length!==4*p.length/3||weights.length!==joints.length)))return false;
      const n=p.length,tree=n+4*count,words=tree+nodes.length;
      const extra=pose?vertices.length+(skinned?n/3*2:0):0;
      const ptr=wasm.motion_input(words+extra);
      const palette=pose&&wasm.motion_palette(skinned?pose.length:1);
      const buffer=wasm.memory.buffer;
      new Float32Array(buffer,ptr,n).set(pose?positions:p);
      const input=new Uint32Array(buffer,ptr+4*n,4*count);
      input.set(faces);input.set(color,3*count);
      new Float32Array(buffer,ptr+4*tree,nodes.length).set(nodes);
      if(pose){
        const rig=ptr+4*words;
        new Uint32Array(buffer,rig,vertices.length).set(vertices);
        const matrices=new Float64Array(buffer,palette,skinned?pose.length*16:16);
        if(skinned){
          const ids=new Uint8Array(buffer,rig+4*vertices.length,joints.length*2);
          ids.set(joints);ids.set(weights,joints.length);
          for(let i=0;i<pose.length;i++)matrices.set(pose[i].elements,16*i)
        }else matrices.set(pose.elements);
        wasm.motion_pose(n,words,vertices.length,skinned)
      }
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
