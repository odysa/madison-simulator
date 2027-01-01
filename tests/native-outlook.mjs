// CHROME=/path/to/chromium node tests/native-outlook.mjs [union college redgym]
// Add --shaders for a quick check of every single- and multisample pipeline.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {fairWeather} from './screen.mjs';
import {pose as union} from '../src/rathskeller-plan.js';
import {pose as college} from '../src/college-plan.js';
import {pose as gym} from '../src/redgym-plan.js';
import {writeFileSync} from 'node:fs';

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
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'||m.text().startsWith('Outlook'))console.log(m.text());if(m.type()==='error')errors.push(m.text())});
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
  if(process.argv.includes('--shaders')){
    await page.route('**/outlook.html',r=>r.fulfill({body:'<!doctype html>',contentType:'text/html'}));
    await page.goto(server.resolvedUrls.local[0]+'outlook.html');
    const pipelines=await page.evaluate(async()=>{
      const {createOutlook}=await import('/src/native-outlook.js');
      const {createCollegeRoom}=await import('/src/native-college.js');
      const d=await (await navigator.gpu.requestAdapter()).requestDevice();
      try{
        const alpha={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
          alpha:{srcFactor:'zero',dstFactor:'one'}};
        const entries=[];
        for(const count of [1,4]){
          entries.push(Object.keys({...await createOutlook(d,'auto',alpha,count),...await createCollegeRoom(d,'auto',alpha,count)}).map(Number))
        }
        return entries
      }finally{d.destroy()}
    });
    for(const ids of pipelines)assert.deepEqual(ids,[80,81,82,83,84,85,86,87,88,90,91,92]);
    assert.deepEqual(errors,[]);
    console.log('Indoor window and lamp pipelines passed at 1x and 4x')
  }
  for(const [id,site,spot] of [
    [1,'union',union(27.176,-23.611,353,4)],
    [2,'college',college(.319,1.263,346,-7)],
    [3,'redgym',gym(-1.77,-11.164,5,11)]
  ]){
    if(process.argv.length>2&&!process.argv.slice(2).includes(site))continue;
    console.log('Visiting',site);
    const url=server.resolvedUrls.local[0]+'?inside='+site+'&mode=walk&renderer=webgpu&quality=high&light=morning&weather=clear&season=fall&rt=off';
    await page.goto(url,{timeout:240000});
    await page.waitForFunction(()=>window.tour?.game,null,{timeout:240000});
    await page.click('#play');
    await page.waitForFunction(id=>tour.game.interior?.id===id&&tour.view()==='game',id,{timeout:240000});
    await page.keyboard.press('p');
    await page.waitForFunction(()=>tour.view()==='photo');
    const report=await page.evaluate(async({spot,output,windowSpot})=>{
      const {player,game:g}=tour,r=g.native,t=g.optics.temporal;
      const {classify}=await import('/src/native-surface.js');
      const objects=[],kinds=new Set();
      g.interior.scene.traverse(o=>{
        if(!o.isMesh||Array.isArray(o.material))return;
        const {kind}=classify(o.material,o.geometry,o);
        if(kind>=80&&kind<=88){objects.push({kind,o});kinds.add(kind)}
      });
      g.size=()=>{};r.setSize(384,216);g.camera.aspect=384/216;
      const entered=player.enter(g.interior,spot);
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
      ctx.canvas.width=384;ctx.canvas.height=216;
      // Room visibility is recomputed on every tick. Disable the material
      // to keep the control draw independent of portal culling.
      function draw(skip){
        for(const {o,kind} of objects)o.material.visible=!skip(kind);
        t.reset();g.render(0,{photo:true,force:true});
        ctx.drawImage(g.canvas,0,0);
        return ctx.getImageData(0,0,384,216).data
      }
      const shown=draw(()=>false),image=output?ctx.canvas.toDataURL():null;
      const diff=data=>data.reduce((s,v,i)=>s+Number(Math.abs(v-shown[i])>=2),0);
      const noise=diff(draw(()=>false));
      // Isolate the additive bulb cards from both the glowing bulbs and
      // the dedicated exterior pane shader in the Red Gym.
      const changed=diff(draw(k=>k!==88));
      const horizon=kinds.has(80)?diff(draw(k=>k===80)):null;
      let armory=0,windowImage=null;
      if(kinds.has(88)){
        if(!player.enter(g.interior,windowSpot))throw Error('Gym view obstructed');
        const before=draw(()=>false);
        if(output)windowImage=ctx.canvas.toDataURL();
        const after=draw(k=>k===88);
        armory=before.reduce((s,v,i)=>s+Number(Math.abs(v-after[i])>=2),0);
      }
      for(const {o} of objects)o.material.visible=true;
      await r.device.queue.onSubmittedWorkDone();
      return {entered,changed,noise,horizon,armory,windowImage,kinds:[...kinds].sort(),image,errors:r.errors,gl:window.glRequests}
    },{spot,windowSpot:gym(9.035,-22.943,92,36),output:!!process.env.OUT});
    const {image,windowImage,...stats}=report;
    console.log(site,stats);
    if(image)writeFileSync(process.env.OUT+'/'+site+'.png',Buffer.from(image.split(',')[1],'base64'));
    if(windowImage)writeFileSync(process.env.OUT+'/armory.png',Buffer.from(windowImage.split(',')[1],'base64'));
    const required=[null,[80,81,82],[80,83,84,85],[87,88]];
    for(const kind of required[id])assert(stats.kinds.includes(kind),'Missing material '+kind);
    assert(stats.entered,'Camera blocked by furnishings');
    assert.deepEqual(errors,[]);assert.deepEqual(stats.errors,[]);assert.deepEqual(stats.gl,[]);
    assert(stats.changed>stats.noise+30,'No visible window or glow');
    if(id!==3)assert(stats.horizon>stats.noise+30,'No visible horizon');
    else assert(stats.armory>stats.noise+30,'No window view in Red Gym')
  }
}finally{
  await browser?.close();
  await server.close()
}
