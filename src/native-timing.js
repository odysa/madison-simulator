// Optional stats HUD. Query existing passes in place so a diagnostic never
// breaks tile residency. A single async readback may be in flight.
export function gpuTiming(device,interval=30,options={}){
  if(!device.features.has('timestamp-query'))return null;
  const count=48;
  const querySet=device.createQuerySet({type:'timestamp',count});
  const result=device.createBuffer({size:count*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC});
  const host=device.createBuffer({size:count*8,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
  const pinned=typeof options==='boolean'?false:!!options.pinned;
  const defaultInterval=Math.max(1,interval|0);
  let active=pinned||(typeof options==='boolean'?options:options.active??true);
  let step=defaultInterval;
  let pending=false,labels,latest,begin;
  return {
    get ms(){return latest?.passes.scene},
    get latest(){return latest},
    get active(){return active},
    setActive(on,nextInterval){
      const enabled=!!on;
      active=pinned||enabled;
      if(enabled&&nextInterval>0)step=Math.max(1,nextInterval|0);
      else if(!enabled)step=defaultInterval;
      if(!active)labels=undefined
    },
    begin(frame){
      if(active&&!pending&&frame%step===0){
        begin=performance.now();
        labels=[]
      }else labels=undefined
    },
    pass(label){
      if(!labels||labels.length*2>=count)return;
      const i=labels.length*2;
      labels.push(label);
      return {querySet,beginningOfPassWriteIndex:i,endOfPassWriteIndex:i+1}
    },
    resolve(encoder){
      if(!labels?.length)return;
      const n=labels.length*2;
      encoder.resolveQuerySet(querySet,0,n,result,0);
      encoder.copyBufferToBuffer(result,0,host,0,n*8)
    },
    read(){
      if(!labels?.length)return;
      pending=true;
      const names=labels,submitted=performance.now(),cpu=submitted-begin;
      labels=undefined;
      host.mapAsync(GPUMapMode.READ).then(()=>{
        // Latency includes scheduling, earlier submissions and mapping.
        // Never interpret it as GPU work or add it to the pass totals.
        const readback=performance.now()-submitted;
        try{
          const stamps=new BigUint64Array(host.getMappedRange()),passes={};
          let first=null,last=null;
          for(let i=0;i<names.length;i++){
            const start=stamps[2*i],end=stamps[2*i+1],dt=end-start;
            if(dt<0n)return;
            if(first===null||start<first)first=start;
            if(last===null||end>last)last=end;
            const name=names[i];
            passes[name]=(passes[name]||0)+Number(dt)/1e6
          }
          const total=first!==null&&last!==null&&last>=first?Number(last-first)/1e6:0;
          latest={passes,total,cpu,readback}
        }finally{host.unmap()}
      }).catch(()=>{}).finally(()=>{pending=false})
    }
  }
}
