// CHROME=/path/to/chromium node tests/native-facades.mjs
// Render the real sash overlays at Allen Garden. The lower row sits over
// warm brick, the upper row over wood. Neither should paint a cream panel
// between the panes. Keep a glass sample too so deleting the quad fails.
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
  page.on('pageerror',e=>errors.push(e.message));
  await fairWeather(page);
  await page.goto(server.resolvedUrls.local[0]+'?start=terrace&mode=walk&renderer=webgpu&quality=high&light=morning&weather=clear&season=fall&rt=off',{timeout:120000});
  await page.waitForFunction(()=>window.tour?.game,null,{timeout:180000});
  await page.evaluate(async()=>{
    const {conditions}=await import('/src/climate.js');
    const {game:g,settings,state}=tour;
    Object.assign(settings,{time:'morning',season:'fall',weather:'clear',quality:'2'});
    await g.setOutlook(conditions(settings,new Date('2026-10-14T17:00:00Z')));
    state.mode='walk';g.time=12;
    await g.arrive({x:-1091,z:23,yaw:32,pitch:2,mode:'walk'},()=>{});
    await g.native.device.queue.onSubmittedWorkDone()
  });
  await page.setViewportSize({width:1920,height:1080});
  const result=await page.evaluate(async()=>{
    const g=tour.game;
    g.time=12;
    g.render(0,{force:true,primed:true});
    const img=new Image();
    img.src=g.canvas.toDataURL();
    await img.decode();
    const ctx=document.createElement('canvas').getContext('2d');
    function mean(x,y,w,h){
      ctx.canvas.width=w;ctx.canvas.height=h;
      ctx.drawImage(img,-x,-y);
      const pixels=ctx.getImageData(0,0,w,h).data;
      const sums=[0,0,0];
      for(let i=0;i<pixels.length;i+=4)for(let c=0;c<3;c++)sums[c]+=pixels[i+c];
      return sums.map(v=>Math.round(v/(w*h)))
    }
    return {brick:mean(1042,352,17,66),wood:mean(1051,240,9,42),glass:mean(1021,357,15,44),
      size:[img.width,img.height],quality:g.q,errors:g.native.errors}
  });
  console.log(result);
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.errors,[]);
  assert.deepEqual(result.size,[1920,1080]);
  assert.equal(result.quality,2);
  for(const [r,g,b] of [result.brick,result.wood]){
    assert(r>g&&g>b&&r>1.32*b&&g<165,'Missing masonry or wood between the sashes')
  }
  assert(result.glass[2]>result.glass[0]&&result.glass[1]>40,'Missing pane')
}finally{
  await browser?.close();
  await server.close()
}
