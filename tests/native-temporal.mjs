// CHROME=/path/to/chromium node tests/native-temporal.mjs
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {fairWeather} from './screen.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROME,args:[
    '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
    '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
    '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
  ]});
  const page=await browser.newPage({viewport:{width:320,height:180},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'||m.text().startsWith('Temporal test'))console.log(m.text());if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
    window.glRequests=[];
    for(const kind of [HTMLCanvasElement,OffscreenCanvas]){
      const get=kind.prototype.getContext;
      kind.prototype.getContext=function(type,...args){
        if(/webgl/.test(type)){window.glRequests.push(type);return null}
        return get.call(this,type,...args)
      }
    }
  });
  await fairWeather(page);
  await page.goto(server.resolvedUrls.local[0]+'?start=terrace&mode=walk&renderer=webgpu&quality=high&light=morning&weather=clear&season=fall&rt=off',{timeout:120000});
  await page.waitForFunction(()=>window.tour?.game,null,{timeout:120000});
  console.log('Started WebGPU test');
  const report=await page.evaluate(async coverage=>{
    const {game:g,settings}=tour, r=g.native;
    function check(ok,msg){if(!ok)throw Error(msg)}
    check(r&&g.renderer===r&&g.canvas.dataset.backend==='native','WebGPU unavailable');
    const t=g.optics.temporal;
    // Keep the draw size fixed on the test adapter, including shutter draws.
    // Use the regular capture path on SwiftShader without a 2560 px readback.
    g.size=()=>{};
    r.setSize(384,224);g.camera.aspect=384/224;
    settings.quality='1';g.apply();
    g.place({x:66,z:208,yaw:179,pitch:35});
    check(t.frames===1&&g.optics.u.historyMix.value===0,'First frame retained previous history');
    const samples=[],start=t.start.bind(t);
    t.start=(cam,i)=>{
      start(cam,i);
      samples.push([cam.projectionMatrix.elements[8],cam.projectionMatrix.elements[9],t.mix.value])
    };
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    function picture(){
      const {width,height}=g.canvas;
      ctx.canvas.width=width;ctx.canvas.height=height;
      ctx.drawImage(g.canvas,0,0);
      return ctx.getImageData(0,0,width,height).data
    }
    const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
    for(let n=0;n<8;n++)g.render(0);
    const motion=t.mix.value;
    console.log('Temporal test weight',motion);
    check(motion>.8&&new Set(samples.map(([x,y])=>x+','+y)).size===8,'Missing temporal sequence');
    check(g.camera.projectionMatrix.elements[8]===0&&g.camera.projectionMatrix.elements[9]===0,'Jitter leaked into camera');
    settings.quality='2';g.relocate({x:-698,z:-98.9,yaw:205,pitch:7});
    const shoot=(x,save=false)=>{
      t.reset();g.focus=x==null?null:{x,y:.478};
      g.render(0,{photo:true,save,force:true,zoom:3.2});
      return picture()
    };
    const off=shoot(null),near=shoot(.573),far=shoot(.11);
    const lens=[difference(off,near),difference(off,far),difference(near,far)];
    console.log('Temporal test lens',lens);
    check(t.taps===30&&lens[2]>.02,'The two focus points produced the same image: '+lens);
    const last=r.frames;
    samples.length=0;
    const {software,compact}=g;
    // Isolate the four photo exposures from optional 4× pipeline compilation.
    g.compact=true;
    g.software=false;
    shoot(.573,true);
    g.software=software;g.compact=compact;
    const capture=samples.slice();
    console.log('Temporal test exposures',r.frames-last);
    check(t.taps===52&&r.frames===last+4&&t.frames===0,'Missing four shutter samples');
    check(capture.every(([x,y,w],i)=>w===-i/(1+i))&&new Set(capture.map(([x,y])=>x+','+y)).size===4,'Bad shutter positions');
    if(coverage){
      // Exercise the hardware-only attachment path even on a software adapter.
      await r.p.prepareHigh();
      g.software=g.compact=false;
      r.setSize(384,224);
      g.focus=null;g.render(0);
      await r.device.queue.onSubmittedWorkDone();
      check(r.multisample&&g.optics.samples===4&&g.optics.history,'Missing 4× HDR/depth resolve with TAA');
      g.software=software;g.compact=compact;
    }
    g.focus=null;settings.quality='0';g.apply();g.render(0);
    check(!t.active&&t.mix.value===0&&!t.buffers,'Performance retained history');
    await r.device.queue.onSubmittedWorkDone();
    return {motion,lens,capture,gl:window.glRequests,errors:r.errors}
  },process.env.COVERAGE==='1');
  console.log(report);
  assert.deepEqual(errors,[]);
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.gl,[])
}finally{
  await browser?.close();
  await server.close()
}
