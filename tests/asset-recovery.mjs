// URL points at a running dev:rooms or preview server, with the normal game enabled.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {asset} from '../src/game-assets.js';
import {indoorTexture} from '../src/indoor-texture.js';

const real=globalThis.fetch;
try{
  for(const status of [404,503,0]){
    let tried=0;
    globalThis.fetch=async(url,opts)=>{
      assert.equal(url,'./art/visitors.bin');
      if(tried++)assert.equal(opts.cache,'reload');
      if(status===0)throw TypeError('Connection lost');
      return new Response('',{status})
    };
    await assert.rejects(()=>asset('art/visitors.bin'),status===0?/Connection lost/:new RegExp(String(status)));
    assert.equal(tried,status===404?1:3)
  }
  let native=0,requests=0,decoded=0,blob;
  const path='inside/rath-probes.webp';
  const loader={async loadAsync(url){
    if(url.startsWith('blob:')){
      blob=url;
      const value=await (await real(url)).text();
      decoded++;return value
    }
    native++;throw new Event('error')
  }};
  globalThis.fetch=async(url,opts)=>{
    assert.equal(url,'./'+path);
    assert.equal(opts.cache,'reload');
    requests++;
    return requests===1?new Response('',{status:503}):new Response('decoded sheet')
  };
  assert.equal(await indoorTexture(loader,path),'decoded sheet');
  assert.deepEqual([native,requests,decoded],[1,2,1]);
  await assert.rejects(real(blob),'Blob URL leaked');
  globalThis.fetch=async()=>{requests++;return new Response('',{status:404})};
  await assert.rejects(indoorTexture(loader,path),/404/);
  assert.equal(requests,3,'A missing asset should stop after its status is known');
  globalThis.MENDOTA_FILES={[path]:'data:image/webp,test'};
  await assert.rejects(indoorTexture(loader,path),e=>e.type==='error');
  assert.equal(requests,3,'Bundled images must never contact a host');
  delete globalThis.MENDOTA_FILES
}finally{globalThis.fetch=real}
if(process.argv.includes('--node'))process.exit(0);
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
// This fixture interrupts the daylight atlas. Live Madison time may
// select the afternoon atlas instead, depending on when the test runs.
url.searchParams.set('light','noon');
url.searchParams.set('quality','performance');
url.searchParams.set('rt','off');
url.searchParams.set('start','rathskeller');
url.searchParams.set('mode','walk');
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
  for(const compact of [true,false]){
    const page=await browser.newPage({viewport:compact?{width:390,height:820}:{width:870,height:526},
      hasTouch:compact,isMobile:compact,deviceScaleFactor:1});
    // A touch viewport alone can still select full atlases on a high-memory laptop.
    await page.addInitScript(small=>Object.defineProperty(navigator,"deviceMemory",{get:()=>small?2:8}),compact);
    await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
    // Exercise recovery of the fallback texture pack by forcing one missing mesh.
    await page.route(/\/art\/hero-avatars\/m09-low\.glb(?:\?.*)?$/,route=>route.fulfill({status:404,body:'Missing'}));
    const routes=[
      /\/art\/(?:compact\/)?visitors\.bin(?:\?.*)?$/,
      /\/world\/campus\.gz$/,
      /\/art\/(?:compact\/)?daylight\.webp$/,
      /\/art\/(?:compact\/)?natural\.webp$/,
      /\/inside\/rath-probes\.webp$/
    ];
    const requested=new Map(),counts=[0,0,0,0,0],errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let inside=false;
    page.on('request',r=>{
      const path=new URL(r.url()).pathname;
      if(!inside&&path.includes('/inside/'))errors.push('Premature room request '+path);
      if(path.includes('/visitors/'))errors.push('Unexpected individual texture '+path);
      if(/\/(art|world)\//.test(path))requested.set(path,1+(requested.get(path)||0))
    });
    for(const [i,re] of routes.entries())await page.route(re,route=>{
      if(++counts[i]>1)return route.continue();
      return i===2?route.abort('connectionreset'):route.fulfill({status:503,body:'Unavailable'})
    });
    page.setDefaultTimeout(105000);
    await page.goto(url.href);
    const t=Date.now();
    await page.click('#play');
    await page.waitForSelector('#hud:not(.inside) #door:visible');
    assert.deepEqual(counts,[2,2,2,2,0]);
    assert([...requested.keys()].some(p=>p.endsWith(compact?'/art/compact/visitors.bin':'/art/visitors.bin')));
    const n=[...requested].filter(([path])=>path.endsWith('/visitors.bin')).length;
    assert.equal(n,1);
    const elapsed=Date.now()-t;
    inside=true;
    await page.click('#door');
    await page.waitForSelector('#hud.inside #door:visible');
    assert.deepEqual(counts,[2,2,2,2,2]);
    await page.keyboard.press('o');
    await page.waitForSelector('#market:visible');
    await page.keyboard.press('Escape');
    await page.click('#door');
    await page.waitForSelector('#hud:not(.inside) #door:visible');
    assert.deepEqual(errors,[]);
    console.log(compact?'phone':'desktop',{elapsed,uniqueRequests:requested.size,recovered:counts.length,visitors:n});
    await page.close()
  }
}finally{await browser.close()}
