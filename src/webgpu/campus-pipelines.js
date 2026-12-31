// WebGPU pipeline creation may overlap streaming. A first frame racing an
// outstanding request must still be able to draw synchronously. Never replace
// a live auto-layout pipeline once bind groups have been created from it.
export function computePipeline(device,label,code,entryPoint,async=false){
  const module=device.createShaderModule({label,code});
  const descriptor={label,layout:'auto',compute:{module,entryPoint}};
  return async?device.createComputePipelineAsync(descriptor):device.createComputePipeline(descriptor)
}

export function prepareCompute(owner,key,build){
  if(owner[key]||!owner.device.createComputePipelineAsync)return;
  const pending=owner.pending??=new Map();
  if(!pending.has(key)){
    pending.set(key,build(true).then(pipeline=>{
      if(!owner.disposed)owner[key]??=pipeline
    }).finally(()=>pending.delete(key)))
  }
  return pending.get(key)
}
