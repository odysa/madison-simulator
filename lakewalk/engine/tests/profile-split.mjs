// Diagnostic replay only. Use timestamp-query at natural pass boundaries,
// optionally splitting the opaque list into consecutive material runs.
// Extra store/load pairs distort time on tile renderers. Never use split
// samples to compare frame rates or change the live renderer.
export async function installSplit(segments){
 const {classify}=await import('/src/native-surface.js')
 const r=tour.game.renderer,device=r.device
 if(!device.features.has('timestamp-query'))throw Error('No timestamp-query')
 const max=512,querySet=device.createQuerySet({type:'timestamp',count:max})
 const resolve=device.createBuffer({size:max*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
 const host=device.createBuffer({size:max*8,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
 r.timer=null
 const begin=r.begin.bind(r),draw=r.draw.bind(r)
 let names=[],tris={},desc,encoder,started
 const stamp=name=>{
   if(names.length>=max/2)throw Error('Too many diagnostic intervals')
   const i=2*names.length
   names.push(name)
   return {querySet,beginningOfPassWriteIndex:i,endOfPassWriteIndex:i+1}
 }
 const render=GPUCommandEncoder.prototype.beginRenderPass
 const compute=GPUCommandEncoder.prototype.beginComputePass
 const finish=GPUCommandEncoder.prototype.finish
 r.begin=()=>{names=[];tris={};started=false;begin()}
 GPUCommandEncoder.prototype.beginComputePass=function(o){
   if(this===r.encoder)o={...o,timestampWrites:stamp(o.label||'compute')}
   return compute.call(this,o)
 }
 GPUCommandEncoder.prototype.beginRenderPass=function(o){
   if(this!==r.encoder)return render.call(this,o)
   const main=o.label==='Campus'&&segments
   if(main){
     desc={...o,colorAttachments:o.colorAttachments.map(a=>({...a,loadOp:'load'})),
          depthStencilAttachment:{...o.depthStencilAttachment,depthLoadOp:'load',depthStoreOp:'store'}}
     o={...o,depthStencilAttachment:{...o.depthStencilAttachment,depthStoreOp:'store'}}
   }
   const pass=render.call(this,{...o,timestampWrites:stamp(o.label||'post')})
   if(!main)return pass
   encoder={pass}
   return new Proxy(encoder,{get(e,k){return e.pass[k]?.bind(e.pass)}})
 }
 function split(name){
   encoder.pass.end()
   encoder.pass=render.call(r.encoder,{...desc,timestampWrites:stamp(name)})
 }
 r.draw=(p,list,scene,cam,v,shadow)=>{
   if(!segments||shadow||r.overlay||!encoder||started)return draw(p,list,scene,cam,v,shadow)
   started=true
   const kind=t=>classify(t.m,t.g,t.o).kind
   for(let i=0;i<list.length;){
     const k=kind(list[i])
     let j=i+1
     while(j<list.length&&kind(list[j])===k)j++
     const name='k'+k
     split(name)
     const before=r.info.render.triangles
     draw(p,list.slice(i,j),scene,cam,v,shadow)
     tris[name]=(tris[name]||0)+r.info.render.triangles-before
     i=j
   }
   split('lake+sky+details+alpha')
 }
 GPUCommandEncoder.prototype.finish=function(o){
   if(this===r.encoder){
     this.resolveQuerySet(querySet,0,2*names.length,resolve,0)
     this.copyBufferToBuffer(resolve,0,host,0,16*names.length)
     encoder=null
   }
   return finish.call(this,o)
 }
 window.measure=async()=>{
   await host.mapAsync(GPUMapMode.READ)
   const a=new BigUint64Array(host.getMappedRange()),ms={}
   for(let i=0;i<names.length;i++){
     const t=Number(a[2*i+1]-a[2*i])/1e6
     ms[names[i]]=(ms[names[i]]||0)+t
   }
   host.unmap()
   return {ms,tris,intervals:names.length}
 }
}
