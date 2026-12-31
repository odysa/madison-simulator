// Installed only in a Playwright benchmark page. Timestamp the real render
// and compute passes without a blocking GPU readback on the measured path.
// A device that does not support timestamps still reports real draw calls.
export function installMeters(){
  // A bundle can be recorded on the loading screen and replayed many
  // stops later. Count the draws at execution, never at recording time.
  const bundleDraws=new WeakMap();
  const drawMethods=['draw','drawIndexed','drawIndirect','drawIndexedIndirect'];
  if(globalThis.GPURenderBundleEncoder){
    const proto=GPURenderBundleEncoder.prototype;
    for(const key of drawMethods){
      const fn=proto[key];
      proto[key]=function(...args){
        bundleDraws.set(this,(bundleDraws.get(this)??0)+1);
        return fn.apply(this,args)
      }
    }
    const finish=proto.finish;
    proto.finish=function(...args){
      const value=finish.apply(this,args);
      bundleDraws.set(value,bundleDraws.get(this)??0);
      return value
    }
  }
  const compiles={render:0,compute:0,renderAsync:0,computeAsync:0};
  if(globalThis.GPUDevice){
    for(const name of ['Render','Compute'])for(const suffix of ['','Async']){
      const key='create'+name+'Pipeline'+suffix,create=GPUDevice.prototype[key];
      if(!create)continue;
      const counter=name.toLowerCase()+suffix;
      GPUDevice.prototype[key]=function(...args){
        compiles[counter]++;
        return create.apply(this,args)
      }
    }
  }
  window.routeCompiles=()=>({...compiles});
  window.routeMeter=(device,frames)=>{
    const restore=[];
    const wrap=(owner,key,decorate)=>{
      const original=owner[key];
      if(typeof original!=='function')return;
      owner[key]=decorate(original);
      restore.push(()=>{owner[key]=original})
    };
    const query=device.features.has('timestamp-query');
    const limit=64,stride=limit*16;
    const slots=new Uint16Array(frames);
    let index=-1,count=0,overflow=false,draws=0,dispatches=0;
    let bundled=0,bundles=0;
    let querySet,resolve,read,section='';
    const labels=new Array(frames*limit);
    const draw=fn=>function(...args){if(index>=0)draws++;return fn.apply(this,args)};
    const dispatch=fn=>function(...args){if(index>=0)dispatches++;return fn.apply(this,args)};
    for(const key of drawMethods){
      wrap(GPURenderPassEncoder.prototype,key,draw)
    }
    wrap(GPURenderPassEncoder.prototype,'executeBundles',fn=>function(values){
      if(index<0)return fn.call(this,values);
      const list=Array.isArray(values)?values:Array.from(values);
      for(const b of list){
        const n=bundleDraws.get(b);
        if(n===undefined)throw Error('Untracked render bundle');
        draws+=n;
        bundled+=n;
        bundles++
      }
      return fn.call(this,list)
    });
    for(const key of ['dispatchWorkgroups','dispatchWorkgroupsIndirect']){
      wrap(GPUComputePassEncoder.prototype,key,dispatch)
    }
    if(query){
      querySet=device.createQuerySet({type:'timestamp',count:2*limit});
      resolve=device.createBuffer({size:stride,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC});
      read=device.createBuffer({size:frames*stride,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      for(const key of ['beginRenderPass','beginComputePass']){
        wrap(GPUCommandEncoder.prototype,key,original=>function(descriptor){
          if(index<0)return original.call(this,descriptor);
          if(count>=limit||descriptor?.timestampWrites){overflow=true;return original.call(this,descriptor)}
          labels[index*limit+count]=section||descriptor?.label||key;
          const first=2*count++;
          return original.call(this,{...descriptor,timestampWrites:{
            querySet,beginningOfPassWriteIndex:first,endOfPassWriteIndex:first+1
          }})
        })
      }
    }
    return {
      query,
      section(name){section=name},
      begin(i){index=i;count=draws=dispatches=bundled=bundles=0},
      end(){
        const i=index;
        index=-1;
        slots[i]=count;
        if(count){
          const encoder=device.createCommandEncoder({label:'Route timing resolve'});
          encoder.resolveQuerySet(querySet,0,2*count,resolve,0);
          encoder.copyBufferToBuffer(resolve,0,read,stride*i,16*count);
          device.queue.submit([encoder.finish()])
        }
        return {draws,dispatches,bundled,bundles}
      },
      async finish(){
        for(const reset of restore)reset();
        const elapsed=[],active=[],passes=[];
        if(!query)return {elapsed,active,reason:'unavailable'};
        try{
          if(overflow)return {elapsed,active,reason:'incomplete pass coverage'};
          await read.mapAsync(GPUMapMode.READ);
          const data=new BigUint64Array(read.getMappedRange());
          for(let i=0;i<frames;i++){
            if(!slots[i])continue;
            let first=null,last=0n,total=0n;
            const times={};
            for(let j=0;j<slots[i];j++){
              const offset=(i*limit+j)*2,a=data[offset],b=data[offset+1];
              if(!a||b<a){first=null;break}
              if(first==null||a<first)first=a;
              if(b>last)last=b;
              total+=b-a;
              const name=labels[i*limit+j];
              times[name]=(times[name]??0)+Number(b-a)/1e6
            }
            if(first!=null&&last>first){
              elapsed.push(Number(last-first)/1e6);
              active.push(Number(total)/1e6);
              passes.push(times)
            }
          }
          read.unmap();
          return {elapsed,active,passes,reason:elapsed.length?'WebGPU first to last pass':'no valid timestamps'}
        }finally{querySet.destroy();resolve.destroy();read.destroy()}
      }
    }
  }
}
