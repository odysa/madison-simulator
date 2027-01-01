// CHROME=/path/to/chromium node tests/native-snacks.mjs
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
  page.setDefaultTimeout(300000);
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
    const {Snack}=await import('/src/snack.js');
    const snack=g.snack=new Snack(g),scores=[];
    g.settings.reduce=false;
    const capture=()=>{
      g.render(0,{force:true,photo:true});
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      canvas.width=g.canvas.width;canvas.height=g.canvas.height;
      ctx.drawImage(g.canvas,0,0);
      return ctx.getImageData(0,0,canvas.width,canvas.height).data
    };
    const compare=(a,b,threshold)=>{
      let count=0;
      for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>threshold)count++;
      return count
    };
    for(const key of ['colectivo/latte','stiftskeller/tap','ians/mac']){
      if(!snack.hold(key)||!await snack.ready)throw Error('Cannot equip '+key);
      const a=capture(),u=snack.paint.u;
      const kinds=[];
      for(let i=0;i<r.count;i++){
        const row=r.pages[i>>10].data,k=(i%1024)*64;
        if(row[k+20]>=64)kinds.push(row[k+20])
      }
      const step=u.shadeStep.value;
      u.shadeStep.value=0;
      const unshaded=capture();
      u.shadeStep.value=step;
      if(!snack.hold(key,1))throw Error('Cannot change portions');
      const b=capture(),drained=u.drained.value;
      const state={key,step,kinds,drained,glass:!!snack.model.clear,
        shadow:compare(a,unshaded,4),different:compare(a,b,13)};
      scores.push(state);
      console.warn(JSON.stringify(state));
      snack.clear()
    }
    await r.device.queue.onSubmittedWorkDone();
    return {errors:r.errors,violations:window.violations,scores};
  });
  console.log(result);
  for(const score of result.scores){
    assert(score.kinds.includes(64)&&score.step>0&&score.drained>0);
    assert(score.different>15)
  }
  assert(result.scores[0].kinds.includes(65));
  assert(result.scores[1].glass);
  assert(result.scores.some(score=>score.shadow>5));
  assert.deepEqual(result.errors,[]);assert.deepEqual(result.violations,[]);
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
