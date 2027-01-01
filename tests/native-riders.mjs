// CHROME=/path/to/chromium node tests/native-riders.mjs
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
  url.search=new URLSearchParams({start:'terrace',mode:'walk',rt:'off',quality:'performance',weather:'clear',renderer:'webgpu',stream:'sync',textures:'sync'});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.locator('#play').click({force:true});
  await page.waitForFunction(()=>window.tour?.game?.frame>1);

  const result=await page.evaluate(async()=>{
    const g=tour.game,r=g.native;
    if(!r||g.canvas.dataset.backend!=='native')throw Error('WebGPU unavailable');
    const scores=[];
    for(const [mode,type] of [['bike',0],['kayak',1],['recumbent',2]]){
      g.state.mode=mode;
      g[mode].raising=1;
      const frame=hide=>{
        const draw=r.draw;
        r.draw=function(pass,list,...rest){
          if(hide)list=list.filter(o=>!o.m.uniforms?.rider);
          return draw.call(this,pass,list,...rest)
        };
        try{g.render(0,{force:true})}finally{r.draw=draw}
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
        canvas.width=g.canvas.width;canvas.height=g.canvas.height;
        ctx.drawImage(g.canvas,0,0);
        return ctx.getImageData(0,0,canvas.width,canvas.height).data
      };
      const a=frame(false);
      let draws=0;
      for(let i=0;i<r.count;i++){
        const row=r.pages[i>>10].data,k=(i%1024)*64;
        if(row[k+20]===7&&row[k+32]===type)draws++
      }
      const b=frame(true);
      let different=0;
      for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>20)different++;
      scores.push({mode,draws,different})
    }
    await r.device.queue.onSubmittedWorkDone();
    return {errors:r.errors,violations:window.violations,scores};
  });
  console.log(result);
  for(const score of result.scores)assert(score.draws>0&&score.different>20);
  assert.deepEqual(result.errors,[]);assert.deepEqual(result.violations,[]);
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
