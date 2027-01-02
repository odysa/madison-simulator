// CHROME=/path/to/chromium node tests/native-visitors.mjs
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
  url.search=new URLSearchParams({start:'terrace',mode:'walk',rt:'off',quality:'performance',weather:'clear',season:'fall',light:'morning',renderer:'webgpu',stream:'sync',textures:'sync'});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  // Keep the simulation paused while capturing each pair at the same time.
  await page.waitForFunction(()=>window.tour?.game?.ready);

  const result=await page.evaluate(async()=>{
    const g=tour.game,r=g.native;
    if(!r||g.canvas.dataset.backend!=='native')throw Error('WebGPU unavailable');
    const models=await g.ensureVisitors();
    for(const avatar of models.values())if(avatar.hero&&(avatar.map.flipY||avatar.detail.flipY))
      throw Error('Avatar sheets must upload in image order: '+avatar.id);
    const pair=new Set(['m16','f14'].map(id=>models.get(id).map));
    const kinds=new Set();
    const frame=hide=>{
      const draw=r.draw;
      r.draw=function(pass,list,...rest){
        if(hide)list=list.filter(o=>!hide(o.m.uniforms));
        return draw.call(this,pass,list,...rest)
      };
      try{g.render(0,{force:true,photo:true,zoom:1.5})}finally{r.draw=draw}
      for(let i=0;i<r.count;i++)kinds.add(r.pages[i>>10].data[(i%1024)*64+20]);
      // Chromium can copy an entirely transparent frame from a WebGPU
      // canvas into a 2D context. Snapshot before rendering the next view.
      const image=new Image();
      image.src=g.canvas.toDataURL('image/png');
      return image
    };
    g.time=6.65;g.relocate({x:44.55,z:8.4,yaw:4,pitch:-12});
    const table=[frame(),frame(u=>u?.wardrobe||u?.bodies)];
    g.time=5;g.relocate({x:35.1,z:4.52,yaw:174,pitch:-12});
    const steps=[frame(),frame(u=>pair.has(u?.wardrobe?.value))];
    const compactPair=[...g.life.people.active.values()].filter(a=>
      a.mesh.visible&&a.source?.low&&pair.has(a.source.map)).map(a=>a.source.id).sort();
    const pixels=async image=>{
      await image.decode();
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
      ctx.drawImage(image,0,0);
      return ctx.getImageData(0,0,canvas.width,canvas.height).data
    };
    const difference=async images=>{
      const [a,b]=await Promise.all(images.map(pixels));
      const halves=[0,0],width=images[0].naturalWidth;
      for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>20)halves[i/4%width<width/2?0:1]++;
      return halves
    };
    const [left,right]=await difference(table);
    const pairPixels=await difference(steps);
    await r.device.queue.onSubmittedWorkDone();
    return {errors:r.errors,violations:window.violations,different:left+right,kinds:[...kinds],pairPixels,compactPair};
  });
  console.log(result);
  assert(result.kinds.includes(8)&&result.kinds.includes(60));
  assert(result.different>20);
  assert.deepEqual(result.compactPair,['f14','m16']);
  assert(result.pairPixels.every(n=>n>20),'both students on the steps must contribute pixels');
  assert.deepEqual(result.errors,[]);assert.deepEqual(result.violations,[]);
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
