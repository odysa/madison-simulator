// Start the release bundle, not the dev server. Record DOM checkpoints so
// Playwright polling, compositor stalls and page teardown are outside the timer.
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import {resolve,join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {ordered,stats} from './timing.mjs';

if(!process.env.BASE)throw Error('Set BASE to a main checkout. Build both distributions with npm run build first.');
const roots={main:resolve(process.env.BASE),pr:resolve(process.env.CANDIDATE||'.')};
assert.notEqual(roots.main,roots.pr);
const servers={},rounds=+(process.env.ROUNDS||4),renderer=process.env.RENDERER||'webgl2';
const out=process.env.OUT,software=process.env.SOFTWARE==='1',off=process.env.BASE_WASM==='off';
const quality=process.env.QUALITY||'balanced',width=+(process.env.WIDTH||640),height=+(process.env.HEIGHT||360);
assert([rounds,width,height].every(x=>Number.isSafeInteger(x)&&x>0));
assert(['webgl2','webgpu'].includes(renderer)&&['balanced','high'].includes(quality));
const report={kind:'launch',heads:{},assets:{},software,renderer,quality,width,height,rounds,disableBaseWasm:off,cpu:cpus()[0].model,runs:[]};
const save=()=>{if(out)writeFileSync(out,JSON.stringify(report))};
let browser;
try{
  for(const [key,root] of Object.entries(roots)){
    const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
    const sha=report.heads[key]=git('rev-parse','HEAD');
    const dir=join(root,'dist','assets');
    const files=report.assets[key]={};
    for(const name of readdirSync(dir).sort()){
      if(!name.endsWith('.js'))continue;
      const bytes=readFileSync(join(dir,name));
      if(name.startsWith('index-'))assert(bytes.includes(git('rev-parse','--short',sha)),key+' entry is stale. Rebuild it.');
      files[name]={bytes:bytes.length,gzip:gzipSync(bytes).length}
    }
    assert.equal(Object.keys(files).filter(s=>s.startsWith('index-')).length,1);
    servers[key]=await preview({root,logLevel:'error',build:{outDir:'dist'},preview:{host:'127.0.0.1',port:0}})
  }
  const args=['--disable-dev-shm-usage','--disable-background-networking','--disable-background-timer-throttling'];
  if(software)args.push('--enable-gpu','--enable-features=Vulkan,WebGPUService','--use-angle=swiftshader',
    '--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--ignore-gpu-blocklist');
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args});
  report.chromium=browser.version();
  for(let round=0;round<rounds;round++)for(const key of ordered(['main','pr'],round)){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'});
    const url=new URL(servers[key].resolvedUrls.local[0]);
    url.search=new URLSearchParams({renderer,quality,season:'fall',weather:'clear',light:'morning',start:'terrace',rt:'off'});
    if(off&&key==='main')url.searchParams.set('wasm','off');
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>!r.request().url().startsWith(url.origin+'/')?r.abort():
      r.request().method()==='HEAD'?r.fulfill({status:200,headers:{date:new Date(1791817200000).toUTCString()}}):r.continue());
    await page.addInitScript(()=>{
      const RealDate=Date;
      window.Date=class extends RealDate{
        constructor(...args){if(!args.length)args.push(1791817200000);super(...args)}
        static now(){return 1791817200000}
      };
      localStorage.setItem('mendota.v1',JSON.stringify({sound:false}));
      const startup=window.startupTimes={};
      const instantiate=WebAssembly.instantiate;
      WebAssembly.instantiate=async function(...args){
        const result=await instantiate.apply(this,args);
        if(typeof result.instance?.exports.walk_sine==='function')startup.client=performance.now();
        return result
      };
      document.addEventListener('DOMContentLoaded',()=>{
        const play=document.getElementById('play'),hud=document.getElementById('hud'),loading=document.getElementById('loading');
        if(!document.querySelector('#where svg')||!play||play.disabled)throw Error('Title not ready');
        const observer=new MutationObserver(()=>{
          if(hud.hidden||!loading.hidden)return;
          observer.disconnect();
          startup.hud=performance.now();
          startup.playToHud=startup.hud-startup.title
        });
        for(const el of [hud,loading])observer.observe(el,{attributes:true,attributeFilter:['hidden']});
        startup.title=performance.now();
        play.click()
      },{once:true})
    });
    try{
      await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:180000});
      assert.deepEqual(errors,[],'Page initialization failed');
      await page.waitForFunction(()=>window.startupTimes?.hud||document.querySelector('#panel[open][data-name=error]'),null,{timeout:1200000});
      const run=await page.evaluate(renderer=>{
        const c=document.getElementById('game');
        const entries=performance.getEntriesByType('resource').filter(e=>/\/assets\/index-[\w-]+\.js$/.test(e.name));
        return {...window.startupTimes,canvas:[c.width,c.height],backend:c.getContext(renderer)?renderer:'mismatch',
          entry:entries.map(e=>({encoded:e.encodedBodySize,decoded:e.decodedBodySize,elapsed:e.duration})),
          failure:document.querySelector('#panel[open][data-name=error]')?.innerText.slice(0,300)}
      },renderer);
      assert.deepEqual(errors,[]);
      assert(!run.failure,run.failure);
      assert.equal(run.backend,renderer,'Renderer selection');
      assert(run.hud>run.title&&run.playToHud>0);
      assert.equal(run.entry.length,1);
      assert(run.entry[0].encoded>0&&run.entry[0].decoded>0);
      assert.equal(run.entry[0].decoded,Object.entries(report.assets[key]).find(([name])=>name.startsWith('index-'))[1].bytes);
      if(key==='pr')assert(run.client>0&&run.client<run.hud,'Rust client must load before entering the game');
      if(off&&key==='main')assert.equal(run.client,undefined);
      if(report.runs.length)assert.deepEqual(run.canvas,report.runs[0].canvas,'Rendering dimensions changed');
      report.runs.push({key,round,...run});
      save();
      console.log(key,round+1,JSON.stringify(run))
    }finally{await page.close()}
  }
  for(const item of ['title','playToHud','hud']){
    console.log(item,...['main','pr'].map(key=>stats(report.runs.filter(s=>s.key===key).map(s=>s[item]))))
  }
}finally{
  await browser?.close();
  for(const server of Object.values(servers))await server.close()
}
