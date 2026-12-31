// Compare the actual game renderers. No camera jitter injection, fake scene,
// screenshot resizing or graphics API substitution is permitted here.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
// Keep targeted reviews out of the default benchmark itinerary.
const reviewRoutes=[
 ['stepsJoint',-23,-8,329,-42],['stepsBank',-25.4,-8,36,-40],
 ['stepsUpper',-22,4,325,-39],['stepsLower',-25,1,27,-42],
 ['stepsNorth',-24,8,0,-5],['stepsSide',-22,8,350,-19],['stepsFoot',-21,-8,318,-22],
 ['stepsWest',-26,-8,26,-22],['stepsControl',12,7,0,-18],
 ['curbRamp',-253.5,114,340,-23],['crossingShade',-224,108,0,-15,9,'overcast'],
 ['crossingFar',-179,104,270,-3],['crossingApproach',-182,104,270,-3],
]
const routes=[
 ...(process.env.ONLY?reviewRoutes:[]),
 ['crossing',-224,108,0,-5],['crossingWest',-224,108,270,-5],
 ['crossingMid',-224,116,0,-5],['crossingControl',-224,108,180,-5],
 ['crossingLow',-224,108,0,-15,7.5],['crossingRain',-224,108,0,-5,9,'rain'],
 ['lawn',-270,197.5,279,-14],['lake',54,31,354,-13,11.35],
 ['tree',0,8,86,-14],['pier',147.8,-36.8,245,-12,15],
 ['kayak',-73,-52,267,-6,17.53,'sunny','kayak'],
 ['glass',63.4,30,207,2],['mall',76,186,37,-4],
 ['gym',102,144,15.4,7],['table',69.35,485.96,308,-32],
 ['car',-28,411.6,129,-9],['night',354,237,174,2,21],
 ['rain',85.5,76.8,31,-13,9,'rain','bike'],['snow',85.5,76.8,31,-13,9,'snow','bike'],
 ['tree65',0,65,86,4],['tree100',0,100,86,3],['street',-480,536.5,89,2],
 ['redgym'],['college'],['union']
]
const backend=process.env.BACKEND||'native',out=resolve(process.env.OUT||'../qa/'+backend)
const only=process.env.ONLY?.split(' '),samples=Number(process.env.SAMPLES??1)
mkdirSync(out,{recursive:true})
const benchmark=process.env.BENCH==='1'
const profile=process.env.PROFILE
if(profile){
  assert(['passes','split'].includes(profile)&&backend==='native')
  assert(!benchmark,'Profile separately from the benchmark')
}
if(benchmark)assert(samples>=5,'Set SAMPLES>=5 for a warmed up benchmark')
const software=process.env.HARDWARE!=='1'
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--disable-dev-shm-usage',...(software?
  ['--enable-gpu','--enable-features=Vulkan,WebGPUService','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--ignore-gpu-blocklist']:[])]})
try{
 const p=await b.newPage({viewport:{width:416,height:360},hasTouch:true,isMobile:true,deviceScaleFactor:Number(process.env.DPR)||1})
 const errors=[]
 p.setDefaultTimeout(360000)
 await p.routeWebSocket(u=>u.hostname==='127.0.0.1',()=>{})
 p.on('console',m=>{if(m.type()==='error'||/initialization failed/.test(m.text())){errors.push(m.text());console.log(m.text().slice(0,800))}})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await p.addInitScript(()=>{
   let seed=529928
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 })
 const url=new URL(process.env.URL||'http://127.0.0.1:5173/')
 url.search=new URLSearchParams({rt:'off',quality:'high',scale:'1',renderer:backend})
 if(profile)url.searchParams.set('stats','1')
 await p.goto(url.href)
 await p.waitForFunction(()=>window.tour)
 await p.addStyleTag({content:'body > :not(canvas),#title,#tools,#loading,#hud,#photo{display:none!important}'})
 assert.equal(await p.evaluate(()=>!!tour.game.native),backend==='native')
 const driver=await p.evaluate(()=>{
   const g=tour.game
   if(g.native){
     const a=g.renderer.adapter
     return {name:[a?.vendor,a?.architecture,a?.description].filter(Boolean).join(' '),fallback:a?.isFallbackAdapter}
   }
   const gl=g.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
   return {name:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'',fallback:g.software}
 })
 if(!software)assert(driver.name&&!driver.fallback&&!/swiftshader|llvmpipe|software|lavapipe/i.test(driver.name),
   'Hardware run needs a non-fallback, identifiable graphics adapter')
 if(profile){
   const {installSplit}=await import('./profile-split.mjs')
   await p.evaluate(installSplit,profile==='split')
 }
 const results=[]
 for(const [id,...args] of routes){
   if(only&&!only.includes(id))continue
   const capture=async step=>{
     const data=await p.evaluate(async ({id,args,step,samples,benchmark,profile})=>{
       const {game:g,settings,indoors}=tour,r=g.renderer
       let [x,z,yaw,pitch,hour=9,weather='sunny',mode='walk']=args
       const gl=g.native?null:r.getContext()
       // In Chromium gl.finish() can return before service-side execution.
       // For timings explicitly wait on both queues. A fence avoids copying a
       // framebuffer to the CPU, but polling adds latency on fast hardware.
       const settle=async()=>{
         if(!gl)return r.device.queue.onSubmittedWorkDone()
         if(!benchmark)return gl.finish()
         const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
         gl.flush()
         try{
           for(let k=0;k<30000;k++){
             await new Promise(resolve=>setTimeout(resolve,1))
             const state=gl.clientWaitSync(sync,0,0)
             if(state===gl.WAIT_FAILED)throw Error('GPU fence failed')
             if(state!==gl.TIMEOUT_EXPIRED)return
           }
           throw Error('GPU fence timeout')
         }finally{gl.deleteSync(sync)}
       }
       if(!step){
         Object.assign(settings,{reduce:false,clock:'manual',hour,weather})
         g.time=12;g.weatherTime=undefined;g.climate=null;g.life.traffic.flow?.reset(12)
         g.state.mode=mode
         if(args.length){
           if(id.startsWith('tree')){
             const [tx,tz]=g.world.trees.find(t=>t.id===299),d=z,a=274*Math.PI/180
             x=tx+Math.sin(a)*d;z=tz+Math.cos(a)*d
           }
           await g.arrive({x,z,yaw,pitch},()=>{})
         }else{
           const {findSite}=await import('/src/indoor-sites.js')
           if(!await indoors.enter(findSite(id)))throw Error('Indoor route '+id)
           g.render(0,{force:true})
         }
       }
       if(step==='move')for(let j=0;j<3;j++){
         g.state.x+=.032;g.state.z+=.024;g.render(.04)
       }
       await settle()
       if(profile)await window.measure()
       const times=[],trace=[]
       for(let j=benchmark?-3:0;j<samples;j++){
         if(benchmark){g.state.x+=.032;g.state.z+=.024}
         const t=performance.now()
         g.render(step?0:.04)
         const submitted=performance.now()
         await settle()
         if(profile){
           const done=performance.now()
           trace.push({cpu:submitted-t,wait:done-submitted,...await window.measure()})
         }
         if(benchmark&&j>=0)times.push(+(performance.now()-t).toFixed(2))
       }
       const c=g.camera
       return {id:id+(step?'-'+step:''),eye:c.position.toArray(),rot:c.quaternion.toArray(),fov:c.fov,time:g.time,
         hour,weather,mode,quality:g.q,scale:g.optics.primaryScale,
         pixels:[g.canvas.width,g.canvas.height],scene:[g.optics.image?.width,g.optics.image?.height],
         calls:r.info.render.calls,triangles:r.info.render.triangles,
         lights:g.optics.clusters.count,ms:times,trace:profile?trace:undefined,errs:gl?[gl.getError()].filter(Boolean):r.errors}
     },{id,args,step,samples,benchmark,profile})
     if(!benchmark&&!profile)await p.screenshot({path:resolve(out,data.id+'.png')})
     console.log(JSON.stringify(data))
     results.push(data)
     writeFileSync(resolve(out,'samples.json'),JSON.stringify({backend,software,driver,benchmark,profile,results},null,2))
     assert.equal(data.quality,2)
     assert.deepEqual(data.errs,[]);assert.deepEqual(errors,[])
     assert.deepEqual(data.scene,data.pixels)
   }
   await capture('')
   if(!benchmark&&!profile&&['lawn','street','lake'].includes(id)){await capture('still');await capture('move')}
 }
}finally{await b.close()}
