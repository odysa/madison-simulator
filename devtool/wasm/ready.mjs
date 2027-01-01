// On a frozen full game scene, time a forced field rebuild from RayWorld.update
// to RayWorld.ready. Unlike transfer.mjs this includes collecting the scene,
// drawing ground masks into the Worker and refitting active moving geometry.
// As in tests/ray-stream.mjs the final draw is disabled, so this stops at
// publication of the CPU-side atlas. This is not a GPU or FPS measurement.
import {serve} from './live.mjs';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {cpus} from 'node:os';
import assert from 'node:assert/strict';
const out=fileURLToPath(new URL('./results/',import.meta.url));
const tag=process.env.TAG||'ready';
assert(/^[a-zA-Z0-9_-]+$/.test(tag));
const rounds=+(process.env.RAY_ROUNDS||12);
assert(Number.isInteger(rounds)&&rounds>0);
mkdirSync(out,{recursive:true});
const {server,url}=await serve();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking']});
  const page=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e);console.error(e)});
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Comparison'))console.log(m.text().slice(0,360))});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin===url)return route.continue();
    if(u.hostname==='api.open-meteo.com')return route.fulfill({json:{current:{weather_code:0,cloud_cover:0,temperature_2m:50,snow_depth:0,visibility:24000}}});
    return route.abort();
  });
  await page.goto(url+'/?renderer=webgl2&start=terrace&quality=performance&rt=on&wasm=bvh',{waitUntil:'load',timeout:180000});
  await page.waitForFunction(()=>!!window.tour,null,{timeout:240000});
  const head=execFileSync('git',['rev-parse','HEAD'],{cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8'}).trim();
  const result={scope:'ready',head,cpu:cpus()[0].model,chromium:browser.version(),rounds,ready:[]};
  const cases=[['terrace',2],['lakeshore',2],['bascom',1],['terrace',0]];
  for(const [id,q] of cases){
    const data=await page.evaluate(async({id,q,rounds})=>{
      const {now,ordered,summarize}=await import('/devtool/wasm/timing.mjs');
      const {game:g,settings,atlas}=window.tour;
      const lab=globalThis.wasmLab;
      function check(val,why){if(!val)throw Error(id+' '+why)}
      check(lab?.workerOnly&&lab.kind==='simd','worker not configured');
      const rays=g.rays;
      settings.quality=String(q);settings.rays='on';
      g.light.updateShadow=()=>{};g.weather.reflect=()=>{};
      g.optics.render=()=>{};g.bike.render=()=>{};
      rays.stop();
      g.time=12;
      try{
        globalThis.wasmLab=undefined;
        g.place(atlas.pins.find(p=>p.place.id===id).place);
        check(g.q===q&&!g.compact,'quality changed');
        check(await rays.ready(),'no reference');
        const ref=rays.stats;
        check(ref.wasmKind==='js'&&ref.count>0,'invalid JS reference');
        const original=g.light.u.rayAtlas.value.image.data;
        const bytes=new Uint32Array(original.buffer,original.byteOffset,original.length).slice();
        const results=[];
        for(const fresh of [true,false]){
          const name=id+'-q'+q+(fresh?'-replaced':'-cached');
          const samples={js:[],simd:[]},submit={js:[],simd:[]};
          let inputBytes;
          for(let r=0;r<rounds+2;r++)for(const key of ordered(['js','simd'],r)){
            globalThis.wasmLab=key==='simd'?lab:undefined;
            if(fresh)rays.known.clear();
            rays.invalidate();
            const generation=rays.generation;
            const t=now();
            rays.update(true);
            const active=await rays.ready();
            const elapsed=now()-t;
            const a=rays.stats;
            check(active&&generation+1===rays.generation&&a.wasmKind===key,'wrong Worker');
            check(a.count===ref.count&&a.source===ref.source&&a.end===ref.end,'geometry changed');
            check(fresh?a.bytes>0:!a.bytes,'unexpected cache behavior');
            inputBytes??=a.bytes;
            check(inputBytes===a.bytes,'payload changed');
            const image=g.light.u.rayAtlas.value.image.data;
            const values=new Uint32Array(image.buffer,image.byteOffset,image.length);
            check(bytes.length===values.length,'different atlas size');
            for(let j=0;j<bytes.length;j++)if(bytes[j]!==values[j])throw Error(name+' different atlas at '+j);
            if(r>=2){samples[key].push(elapsed);submit[key].push(a.submitMs);}
          }
          const stats=summarize(samples);
          console.log('Comparison '+name+' '+stats.js.p50.toFixed(2)+' / '+stats.simd.p50.toFixed(2));
          results.push({id:name,count:ref.count,source:ref.source,inputBytes,outputBytes:ref.textureBytes,stats,samples,submit});
        }
        return results;
      }finally{globalThis.wasmLab=lab}
    },{id,q,rounds});
    result.ready.push(...data);
  }
  assert.deepEqual(errors,[]);
  writeFileSync(out+tag+'.json',JSON.stringify(result,null,2)+'\n');
}finally{
  await browser?.close();
  await server.close();
}
