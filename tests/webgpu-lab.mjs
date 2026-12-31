import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:process.env.HD?1280:640,height:process.env.HD?720:360}});
  const base=process.env.URL||'http://127.0.0.1:5694/';
  const errors=[];
  page.on("requestfailed",r=>console.log(r.url().slice(0,180),r.failure()));
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,900))});
  page.on('pageerror',e=>{errors.push(e);console.log(e.message)});
  page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
  const scripts=[];
  page.on('request',r=>{if(r.resourceType()==='script')scripts.push(r.url())});
  await page.goto(base+'?renderer=webgpu&study=1&capture',{waitUntil:'commit'});
  await page.waitForURL(u=>u.pathname.endsWith('/gpu.html'),{waitUntil:'commit'});
  await page.waitForFunction(()=>window.__madverseRenderer?.ready||!location.pathname.endsWith('gpu.html'),null,{timeout:110000});
  assert(page.url().includes('gpu.html'),'Unexpected WebGL fallback');
  const state=await page.evaluate(()=>window.__madverseRenderer);
  const {capture,...stats}=state;console.log(stats);
  assert(state.chairs.near+state.chairs.far>0);
  assert(state.district.done&&state.district.streets>0&&state.district.buildings>0);
  assert(state.treeCount>1000&&state.grove>0);
  assert(state.ground.every(b=>b.total>0));
  assert(state.frames>=2);
  assert(!scripts.some(url=>url.includes('/assets/index-')));
  const png=Buffer.from(capture.split(',')[1],'base64');
  writeFileSync((process.env.OUT||'.')+'/gpu-lab.png',png);
  assert(png.length>15000,'Unexpectedly flat frame');
  assert.deepEqual(errors,[]);
  if(process.env.WALK){
    await page.setViewportSize({width:400,height:240});
    await page.goto(base+'?renderer=webgpu&study=1&scale=0.75',{waitUntil:'commit'});
    await page.waitForURL(u=>u.pathname.endsWith('/gpu.html')&&u.searchParams.has('scale'),{waitUntil:'commit'});
    await page.waitForFunction(()=>window.__madverseRenderer?.ready,null,{timeout:110000});
    const advance=async()=>{
      const from=await page.evaluate(()=>window.__madverseRenderer.frames);
      await page.waitForFunction(n=>window.__madverseRenderer?.frames>=n+3,from,{timeout:75000})
    };
    await page.keyboard.down('w');
    await page.mouse.move(201,120);await page.mouse.down();
    await page.mouse.move(270,130);await page.mouse.up();
    await advance();
    await page.keyboard.up('w');
    await page.setViewportSize({width:430,height:255});
    await page.keyboard.press('r');
    await advance();
    assert.equal(await page.evaluate(()=>window.__madverseRenderer.active),'webgpu')
  }
  await page.close();
  // Isolate the unsupported-adapter simulation from teardown of the
  // live WebGPU device and its queued frames.
  const fallback=await browser.newPage();
  fallback.on('pageerror',e=>errors.push(e));
  await fallback.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
  await fallback.goto(base+'gpu.html?renderer=webgpu&capture',{waitUntil:'commit'});
  await fallback.waitForURL(u=>u.searchParams.get('renderer')==='webgl',{waitUntil:'commit'});
  await fallback.waitForSelector('#where svg');
  assert.deepEqual(errors,[])
}finally{await browser.close()}
