// Compare the real district worker of two checkouts in Chromium, including
// structured cloning, the worker's build and the transferable response.
// A separate unmeasured pass checks all returned arrays and metadata.
import {chromium} from 'playwright';
import {cpus} from 'node:os';
import {writeFileSync} from 'node:fs';
import {ordered,stats} from './timing.mjs';
import {addCpuTimes} from './trace.mjs';
import {disableBaseWasm,places,mall,serve} from './paired.mjs';
import assert from 'node:assert/strict';

const rounds=Number(process.env.ROUNDS||6),quality=+(process.env.Q||2);
if(!Number.isSafeInteger(rounds)||rounds<1||![1,2].includes(quality))throw Error('Invalid settings');
// Retest one packet family without letting a large preceding tree or
// lake allocation dominate its tail. The default remains the mixed route.
const kinds=process.env.KINDS?.split(',');
if(kinds?.some(k=>!['lake','b0','b1','t0','t1'].includes(k)))throw Error('Invalid packet kind');
const report={disableBaseWasm,rounds,places,quality,kinds,cpu:cpus()[0].model,heads:{},samples:[],summary:{}};
const servers={},pages={},errors=[];
let browser;
try{
  await serve(servers,report.heads);
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--disable-background-networking','--disable-background-timer-throttling',
      '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  report.chromium=browser.version();
  let reference;
  for(const key of ['main','pr']){
    const page=pages[key]=await browser.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    const origin=servers[key].resolvedUrls.local[0];
    await page.route('**/*',r=>r.request().url()===origin?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):
      r.request().url().startsWith(origin)?r.continue():r.abort());
    await page.goto(origin,{timeout:120000});
    const check=await page.evaluate(async({places,mall,quality,kinds,enableWasm})=>{
      const {readCampus,Grid}=await import('/src/geo.js');
      const {PLACES}=await import('/src/places.js');
      const {districtSeed,lakeSeed}=await import('/src/district-packets.js');
      const {arrivalBlocks}=await import('/src/arrival-blocks.js');
      const world=await readCampus(),trees=new Grid(48);
      for(const t of world.trees)trees.insert(t,t[0],t[1]);
      const source=new URL('/src/district-worker.js',location.href).href;
      // Call the unmodified message handler and postMessage implementation.
      // Mark only the synchronous interval on the worker thread.
      const js=`import ${JSON.stringify(source)};
        const build=self.onmessage;
        self.onmessage=({data:{suffix,job}})=>{
          if(suffix)performance.mark('madverse/start'+suffix);
          build({data:job});
          if(suffix)performance.mark('madverse/end'+suffix);
          if(job.seed)self.postMessage({ready:true})
        }`;
      const url=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
      const worker=new Worker(url,{type:'module'});
      function send(job,suffix){
        return new Promise((resolve,reject)=>{
          worker.onmessage=e=>resolve(e.data);
          worker.onerror=e=>reject(Error(e.message||'Worker failed to load'));
          worker.onmessageerror=()=>reject(Error('Worker message failed'));
          worker.postMessage({job,suffix})
        })
      }
      if(!(await send({seed:districtSeed(world),wasm:enableWasm})).ready)throw Error('No worker');
      URL.revokeObjectURL(url);
      const candidates=[{id:'lake',job:{lake:lakeSeed(world,false)}}];
      const seen=new Set();
      for(const id of places){
        const pt=id==='state'?mall:PLACES.find(p=>p.id===id);
        // Two nearest populated cells at each of the two worker LODs.
        const blocks=arrivalBlocks(world,pt);
        const stands=[...trees.cells].map(([cell,items])=>{
          const [x,z]=items[0];
          return {kind:'t',id:'t'+cell,items,d:Math.hypot(x-pt.x,z-pt.z)}
        }).sort((a,b)=>a.d-b.d);
        for(const lod of [0,1])for(const list of [blocks.filter(b=>b.lod===lod),stands]){
          for(const group of list.slice(0,2)){
            const label=group.id+'-'+lod;
            if(seen.has(label))continue;
            seen.add(label);
            const {kind,items}=group;
            candidates.push({id:kind+lod+'-'+id+'-'+label,job:{kind,lod,items,quality}})
          }
        }
      }
      const jobs=kinds?candidates.filter(({id})=>kinds.includes(id.split('-')[0])):candidates;
      if(!jobs.length)throw Error('No matching jobs');
      const hash=async data=>{
        const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
        return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
      };
      const checks=[];
      for(const {id,job} of jobs){
        const response=await send(job);
        const arrays=[];
        let bytes=0;
        const serial=JSON.stringify(response,(key,v)=>{
          if(!ArrayBuffer.isView(v))return v;
          bytes+=v.byteLength;
          arrays.push(hash(v));
          return [arrays.length,v.constructor.name,v.byteLength]
        });
        if(!arrays.length)throw Error('No packet for '+id);
        const digest=await hash(new TextEncoder().encode(serial+JSON.stringify(await Promise.all(arrays))));
        checks.push({id,bytes,arrays:arrays.length,digest})
      }
      window.sweep=async(key,round)=>{
        const groups=[];
        for(const {id,job} of jobs){
          const start=performance.now();
          const message=await send(job,'/'+id+'/'+key+'/0');
          const elapsed=performance.now()-start;
          if(!message?.packet&&!message?.lake)throw Error('Worker error '+id);
          groups.push({id,kind:id.split('-')[0],samples:{[key]:[elapsed]}})
        }
        return {round,key,scenarios:groups}
      };
      return checks
    },{places,mall,quality,kinds,enableWasm:key!=='main'||!disableBaseWasm});
    if(!reference)reference=check;
    else assert.deepEqual(check,reference,'District worker outputs differ');
    console.log(key,'verified',check.length,'jobs',check.reduce((a,b)=>a+b.bytes,0),'bytes')
  }
  report.packets=reference;
  for(let round=0;round<rounds;round++)for(const key of ordered(['main','pr'],round)){
    const page=pages[key];
    await browser.startTracing(page,{categories:['blink.user_timing']});
    const sample=await page.evaluate(({key,round})=>window.sweep(key,round),{key,round});
    addCpuTimes(sample,JSON.parse((await browser.stopTracing()).toString()));
    assert.deepEqual(errors,[]);
    report.samples.push(sample);
    console.log(key,round,'ms',sample.scenarios.reduce((n,g)=>n+g.samples[key][0],0).toFixed(2))
  }
  for(const key of ['main','pr'])for(const kind of ['all','lake','b0','b1','t0','t1']){
    const rows=report.samples.filter(s=>s.key===key).map(s=>s.scenarios.filter(g=>kind==='all'||g.kind===kind));
    if(!rows[0]?.length)continue;
    const total=read=>stats(rows.map(groups=>groups.reduce((a,b)=>a+read(b),0)));
    report.summary[key+'-'+kind]={jobs:rows[0].length,
      cpu:total(g=>g.threadCpu.samples[key][0]),wall:total(g=>g.samples[key][0])}
  }
  if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(report))
}finally{
  await browser?.close();
  for(const s of Object.values(servers))await s.close()
}
