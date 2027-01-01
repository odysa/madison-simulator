// CHROME=/path/to/chromium node tests/native-motorcycle.mjs
// Exercise the actual seat and rear cameras on one WebGPU device, including
// the reduced-quality path and a live switch to each of the five bikes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const server=await createServer({root,server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROME,args:[
    '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
    '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
    '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
  ]});
  const page=await browser.newPage({viewport:{width:320,height:180},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(180000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,500))});
  await page.addInitScript(()=>{
    localStorage.setItem('mendota.v1',JSON.stringify({visited:['library'],sound:false,reduce:true}));
    window.violations=[];
    Object.defineProperty(navigator,"deviceMemory",{value:2});
    for(const C of [HTMLCanvasElement,globalThis.OffscreenCanvas]){
      if(!C)continue;
      const get=C.prototype.getContext;
      C.prototype.getContext=function(type,...args){
        if(/webgl/i.test(type)){window.violations.push(type);throw Error('Unexpected '+type)}
        return get.call(this,type,...args)
      }
    }
  });
  const url=new URL(server.resolvedUrls.local[0]);
  url.search=new URLSearchParams({start:'library',mode:'moto',quality:'performance',renderer:'webgpu',stream:'sync',textures:'sync'});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.locator('#play').click({force:true});
  await page.waitForFunction(()=>window.tour?.game?.frame>1);
  const mode=await page.evaluate(()=>[tour.game.canvas.dataset.backend,tour.state.mode]);
  console.log('Boot',mode);
  assert.deepEqual(mode,['native','moto']);
  for(const bike of ['sport','tourer','vfour','racer','cruiser']){
    await page.evaluate(id=>{tour.state.bike=id;tour.game.force=true},bike);
    await page.waitForFunction(id=>{
      const g=tour.game;
      g.force=true;
      return g.moto.view?.bike.id===id&&g.moto.raising>.9&&g.moto.view.dash.shown&&g.native.motorcycle?.solid
    },bike);
    await page.evaluate(()=>tour.game.native.device.queue.onSubmittedWorkDone());
    const result=await page.evaluate(()=>{
      const g=tour.game,v=g.moto.view;
      return {bike:v.bike.id,dash:v.dash.shown,arms:v.arms.mesh.visible,glass:!!v.glass,
        mirrors:!!v.mirrors.targets,errors:g.native.errors,violations:window.violations}
    });
    console.log(result);
    assert(!result.mirrors);assert.deepEqual(result.errors,[]);assert.deepEqual(result.violations,[]);
    if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'-'+bike+'.png'});
    if(bike!=='sport')continue;
    // Software normally keeps the painted road. Request full rear views
    // only from the mirrors, without changing city detail on the test GPU.
    await page.evaluate(()=>{
      const g=tour.game,v=g.moto.view;
      v.mirrors.game=Object.assign(Object.create(g),{software:false,q:2,settings:{...g.settings,quality:'high'}});
      g.force=true
    });
    await page.waitForFunction(()=>{
      const g=tour.game,m=g.moto.view.mirrors;
      g.force=true;
      return m.failed||m.shots.every(s=>s.done)&&Math.min(...m.u.rearShown.value.toArray())>0
    });
    const rear=await page.evaluate(async()=>{
      const g=tour.game,m=g.moto.view.mirrors;
      await g.native.device.queue.onSubmittedWorkDone();
      const state={failed:m.failed,shots:m.shots.map(s=>s.age),shown:m.u.rearShown.value.toArray(),errors:g.native.errors};
      m.game=g;g.force=true;
      return state
    });
    console.log('Rear views',rear);
    assert(!rear.failed&&rear.shots.every(Boolean)&&rear.shown.every(v=>v>0));assert.deepEqual(rear.errors,[]);
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
