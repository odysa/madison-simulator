// Vite dev server or a recovered V22 lighting-lab.html build. Verify the APIs
// actually requested, including canvas binding failure and forced WebGL 2.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=new URL(process.env.URL||'http://127.0.0.1:5173/');
const launch=()=>chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
// Release software shader caches between cases on memory-limited CI hosts.
for(const mode of (process.env.MODES||'default webgl2 missing adapter device configure lost').split(' ')){
  const browser=await launch();
  try{
    const p=await browser.newPage({viewport:{width:384,height:216},hasTouch:true,isMobile:true});
    p.setDefaultTimeout(180000);
    const errors=[],requests=[],loads=[];
    p.on('pageerror',error=>errors.push(error.message));
    p.on('framenavigated',frame=>{if(frame===p.mainFrame())loads.push(new URL(frame.url()).searchParams.get('renderer'))});
    p.on('console',m=>{
      if(m.text().startsWith('backend-test:'))requests.push(m.text().slice(13));
      else if(m.type()==='error'||m.type()==='warning')console.log(mode,m.text().slice(0,220))
    });
    await p.routeWebSocket(u=>u.hostname==='127.0.0.1',()=>{});
    await p.addInitScript(mode=>{
      for(const Surface of [HTMLCanvasElement,OffscreenCanvas]){
        const context=Surface.prototype.getContext;
        Surface.prototype.getContext=function(api,...args){
          if(api.includes('webgl')||api==='webgpu')console.log('backend-test:'+api);
          return context.call(this,api,...args)
        }
      }
      const gpu=navigator.gpu;
      if(mode==='missing')Object.defineProperty(navigator,'gpu',{value:undefined});
      else if(gpu){
        const open=gpu.requestAdapter.bind(gpu);
        gpu.requestAdapter=async options=>{
          console.log('backend-test:adapter');
          if(mode==='adapter')return null;
          if(mode==='device')return {features:new Set(),requestDevice:async()=>{throw Error('simulated device failure')}};
          return open(options)
        }
      }
      if(mode==='configure')GPUCanvasContext.prototype.configure=()=>{throw Error('simulated configure failure')};
    },mode);
    const url=new URL(base);
    url.searchParams.set('quality','high');url.searchParams.set('scale','1');
    url.searchParams.set('rt','off');url.searchParams.delete('renderer');
    if(['webgl2','webgpu'].includes(mode))url.searchParams.set('renderer',mode);
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    const gameReady=()=>p.waitForFunction(()=>!!(window.tour?.game||window.__lightLab?.game));
    await gameReady();
    if(mode==='lost'){
      await p.evaluate(()=>{(window.tour?.game||window.__lightLab.game).native.device.destroy()});
      await p.waitForURL(url=>url.searchParams.get('renderer')==='webgl2');
      await gameReady()
    }
    console.log(mode,'ready',requests);
    const sample=await p.evaluate(async draw=>{
      const g=window.tour?.game||window.__lightLab.game;
      if(draw){
        if(window.__lightLab)window.__lightLab.hold=true;
        g.state.mode='walk';
        await g.arrive({x:76,z:186,yaw:37,pitch:-4},()=>{});
        g.render(.016,{force:true});
        if(g.native)await g.native.device.queue.onSubmittedWorkDone();
        else g.renderer.getContext().finish()
      }
      return {backend:g.canvas.dataset.backend,errors:g.native?.errors??[],calls:g.renderer.info.render.calls,
        api:g.native?'native':'webgl2',glError:g.native?0:g.renderer.getContext().getError()}
    },['default','webgl2','webgpu'].includes(mode));
    console.log(mode,{loads,requests,sample,errors});
    const native=['default','webgpu'].includes(mode),reload=['configure','lost'].includes(mode);
    assert.equal(sample.api,native?'native':'webgl2');
    assert.equal(sample.api,sample.backend);
    assert.equal(sample.glError,0);assert.deepEqual(sample.errors,[]);
    if(native||mode==='webgl2')assert(sample.calls>0);
    assert.deepEqual(requests,[...(['webgl2','missing'].includes(mode)?[]:['adapter']),
      ...(native||reload?['webgpu']:[]),...(native?[]:['webgl2'])]);
    assert.deepEqual(loads,[url.searchParams.get('renderer'),...(reload?['webgl2']:[])]);
    assert.deepEqual(errors,[]);
    await p.close()
  }finally{await browser.close()}
}
