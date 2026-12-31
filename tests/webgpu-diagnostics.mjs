// Instrumented replay only, never enabled for a throughput run. A matching
// CPU payload does not prove a redundant write to a GPU-writable buffer.
export function installDiagnostics(){
  if(!globalThis.GPUDevice)return;
  const descriptors=new WeakMap(),lastPayload=new WeakMap();
  const events=[],frames=[];
  let frame=null,draw=null;
  function wrap(owner,name,decorator){
    const original=owner[name];
    if(original)owner[name]=decorator(original)
  }
  wrap(GPUDevice.prototype,'createShaderModule',fn=>function(desc){
    const result=fn.call(this,desc);
    descriptors.set(result,{label:desc.label??'',length:desc.code.length});
    return result
  });
  for(const name of ['Render','Compute'])for(const suffix of ['','Async']){
    const method='create'+name+'Pipeline'+suffix;
    wrap(GPUDevice.prototype,method,fn=>function(desc){
      events.push({method,frame:frame?.index??null,label:desc.label??'',
        source:[desc.vertex,desc.fragment,desc.compute].filter(Boolean).map(stage=>descriptors.get(stage.module)),
        format:desc.fragment?.targets?.map(t=>t?.format),samples:desc.multisample?.count??1,draw});
      return fn.call(this,desc)
    })
  }
  wrap(GPUQueue.prototype,'writeBuffer',fn=>function(buffer,offset,data,start=0,length){
    const result=fn.apply(this,arguments);
    if(!frame)return result;
    const {VERTEX,INDEX,UNIFORM,STORAGE}=GPUBufferUsage;
    const type=buffer.usage&VERTEX?'vertex':buffer.usage&INDEX?'index':
      buffer.usage&UNIFORM?'uniform':buffer.usage&STORAGE?'storage':'other';
    const stats=frame.writes[type]??={calls:0,bytes:0,matching:0,matchingBytes:0};
    const stride=data.BYTES_PER_ELEMENT??1,begin=start*stride;
    const bytes=length===undefined?data.byteLength-begin:length*stride;
    stats.calls++;stats.bytes+=bytes;
    // A single prior slice per buffer, bounded to avoid shadowing BVH or
    // district geometry on the CPU. Count exact comparisons only.
    if(!bytes||bytes>262144||bytes%4){lastPayload.delete(buffer);return result}
    const view=new Uint8Array(data.buffer??data,(data.byteOffset??0)+begin,bytes);
    let last=lastPayload.get(buffer);
    if(last&&offset===last.offset&&last.data.length===bytes){
      let same=true;
      for(let i=0;i<bytes;i++)if(view[i]!==last.data[i]){same=false;break}
      if(same){stats.matching++;stats.matchingBytes+=bytes;return result}
    }
    if(last&&last.data.length===bytes){last.offset=offset;last.data.set(view)}
    else lastPayload.set(buffer,{offset,data:view.slice()});
    return result
  });
  window.routeDiagnostics={
    events,
    segment(renderer){
      const backend=renderer.backend,create=backend.createRenderPipeline,first=events.length;
      const object=renderer.renderObject;
      renderer.renderObject=function(mesh,scene,camera,geometry,material,...args){
        const main=renderer.getRenderTarget()?.texture?.userData?.campusColor;
        if(frame?.index===0&&main&&!camera.userData.campusSun){
          frame.draws.push({name:mesh.name||mesh.parent?.name,id:mesh.id,
            material:material.id,shader:material.name||material.type,
            geometry:geometry.id,transparent:material.transparent,instanced:!!mesh.isInstancedMesh,
            vertices:geometry.attributes.position?.count,indices:geometry.index?.count,
            attributes:Object.keys(geometry.attributes).join(',')})
        }
        return object.call(this,mesh,scene,camera,geometry,material,...args)
      };
      frames.length=0;
      backend.createRenderPipeline=function(renderObject,...rest){
        const {object,material,geometry}=renderObject;
        draw={mesh:object.name,parent:object.parent?.name,source:object.material?.name,
          geometry:geometry.id,object:object.id,material:material.id,type:material.type};
        try{return create.call(this,renderObject,...rest)}finally{draw=null}
      };
      return {
        begin(index){
          frame={index,writes:{},draws:[]};
          frames.push(frame)
        },
        end(){frame=null},
        finish(){
          backend.createRenderPipeline=create;
          renderer.renderObject=object;
          frame=null;
          return {events:events.slice(first),frames:frames.slice()}
        }
      }
    }
  }
}
