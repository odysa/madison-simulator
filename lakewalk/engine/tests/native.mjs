import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({viewport:{width:393,height:682},hasTouch:true,isMobile:true,deviceScaleFactor:Number(process.env.DPR)||1})
 const errors=[]
 p.setDefaultTimeout(260000)
 await p.routeWebSocket(u=>u.hostname==='127.0.0.1',()=>{})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text().slice(0,900))})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await p.addInitScript(()=>{
   window.glRequests=0
   for(const surface of [HTMLCanvasElement,OffscreenCanvas]){
     const get=surface.prototype.getContext
     surface.prototype.getContext=function(type,...args){
       if(type.includes('webgl')){window.glRequests++;throw Error('Unexpected GL context')}
       return get.call(this,type,...args)
     }
   }
 })
 await p.goto((process.env.URL||'http://127.0.0.1:5173/?quality=high')+'&renderer=native&stats=1')
 await p.waitForFunction(()=>window.tour||document.querySelector('#panel:not([hidden]) .error'))
 await p.evaluate(()=>document.querySelector('#title').hidden=true)
 for(const shot of process.env.STILL?['bike']:['bike','rain','snow','photo','redgym','college','union','exit','resize','night']){
   if(shot==='resize')await p.setViewportSize({width:632,height:380})
   const sample=await p.evaluate(async name=>{
     const {game:g,settings,atlas,indoors}=tour,r=g.renderer
     if(name==='bike'){
       Object.assign(settings,{reduce:false,clock:'manual',hour:9,weather:'sunny'})
       g.state.mode='bike';g.climate=null
       await g.arrive({...atlas.pins[0].place,x:76,z:186,yaw:37,pitch:-4},()=>{})
     }else if(['redgym','college','union'].includes(name)){
       const {findSite}=await import('/src/indoor-sites.js')
       g.state.mode='walk'
       if(!await indoors.enter(findSite(name)))throw Error('Red Gym entrance failed')
     }else if(name==='exit')indoors.leave()
     else if(name==='night'){
       settings.hour=21;settings.weather='sunny';g.climate=null
       await g.arrive({...atlas.pins[0].place,x:354,z:237,yaw:174,pitch:2},()=>{})
     }
     else if(name==='rain'||name==='snow'){
       settings.weather=name;g.climate=null
     }
     g.render(.016,{photo:name==='photo',force:true})
     const bytes=name==='photo'?await new Promise(resolve=>g.canvas.toBlob(b=>resolve(b?.size))):0
     await r.device.queue.onSubmittedWorkDone()
     return {backend:g.canvas.dataset.backend,gl:window.glRequests,frames:r.frames,errors:r.errors,
       meshes:Math.round(r.cache.bytes/1048576),views:r.views,skin:r.bones,calls:r.count,
       atlas:r.shadowPasses,gpuTime:r.timer?.ms,lights:g.optics.clusters.count,lamps:g.lampAtlas.passes,particles:r.particleInstances,indoor:!!g.interior,bytes,width:r.color.width,height:r.color.height,
       native:r.color.width===Math.round(innerWidth*devicePixelRatio)&&r.color.height===Math.round(innerHeight*devicePixelRatio)}
   },shot)
   console.log(shot,JSON.stringify(sample))
   await p.screenshot({path:(process.env.OUT||'..')+'/native-'+shot+'.png'})
   assert.equal(sample.gl,0)
   assert(sample.atlas<=2)
   assert.equal(sample.backend,'native')
   assert(sample.native&&sample.frames>0&&sample.calls>0)
   assert.equal(sample.indoor,['redgym','college','union'].includes(shot))
   if(shot==='rain'||shot==='snow')assert(sample.particles>0)
   if(shot==='night')assert(sample.lights>0)
   if(shot==='photo')assert(sample.bytes>1000)
   assert.deepEqual(sample.errors,[])
   assert.deepEqual(errors,[])
 }
}finally{await b.close()}
