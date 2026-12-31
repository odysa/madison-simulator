import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({viewport:{width:404,height:660},hasTouch:true,isMobile:true,deviceScaleFactor:1})
 const errors=[]
 p.setDefaultTimeout(260000)
 await p.routeWebSocket(u=>u.hostname==='127.0.0.1',()=>{})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text().slice(0,900))})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await p.goto((process.env.URL||'http://127.0.0.1:5174/?rt=off&quality=high')+'&renderer=hybrid')
 await p.waitForFunction(()=>window.tour)
 await p.evaluate(()=>{document.querySelector("#title").hidden=true})
 const frame=async (name,hour,yaw=174)=>{
   const data=await p.evaluate(async ([hour,yaw])=>{
    const {game:g,settings,atlas}=tour
    Object.assign(settings,{clock:'manual',hour,weather:'sunny'})
    g.state.mode='bike'
    if(yaw===174)await g.arrive({...atlas.pins[0].place,x:354,z:237,yaw,pitch:2},()=>{})
    else {g.state.yaw=yaw;g.render(.016)}
    g.render(.016)
    const gpu=g.optics.gpu
    return [gpu?.active,gpu?.frames,gpu?.lightFrames,g.optics.clusters.count,g.renderer.getContext().getError(),g.camera.quaternion.toArray()]
   },[hour,yaw])
   console.log(name,data)
   assert.equal(data[0],true);assert.equal(data[4],0)
   if(hour===21)assert(data[2]>0&&data[3]>0)
   await p.screenshot({path:(process.env.OUT||'../')+'/gpu-game-'+name+'.png'})
 }
 await frame('day',9)
 await frame('night',21)
 await frame('turn',21,176)
 await p.setViewportSize({width:616,height:384})
 await frame('wide',9)
 const weather=await p.evaluate(()=>{
   const {game:g,settings}=tour,gpu=g.optics.gpu
   const render=(weather,reduce=false,photo=false)=>{
     Object.assign(settings,{weather,reduce})
     g.climate=null
     g.render(.04,{photo,force:true})
     return [gpu.presenting,gpu.particleInstances,g.scene.getObjectByName('Rain streaks')?.visible,g.renderer.getContext().getError()]
   }
   const checks=[render('rain'),render('rain',false,true),render('snow'),render('snow',true),render('rain')]
   gpu.fail('fallback test')
   checks.push(render('rain'))
   return checks
 })
 console.log('weather',weather)
 const [rain,photo,snow,reduced,resumed,fallback]=weather
 for(const frame of weather)assert.equal(frame[3],0)
 for(const frame of [rain,snow,resumed])assert(frame[0]&&frame[1]>0)
 assert(!photo[0]&&photo[2])
 assert.equal(reduced[1],0)
 assert(!fallback[0]&&fallback[2])
 assert.equal(await p.locator('#gpu-world').count(),0)
 await p.screenshot({path:(process.env.OUT||'../')+'/gpu-game-fallback.png'})
 assert.deepEqual(errors,[])
}finally{await b.close()}
