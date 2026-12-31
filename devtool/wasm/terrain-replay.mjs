// Run after devtool/wasm/build.mjs. Replay actual Balanced ground requests
// while omitting other districts and GPU draws. No waiting for prefetch hits.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {addCpuTimes} from './trace.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-gpu','--disable-dev-shm-usage','--disable-background-timer-throttling']});
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e.message));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/devtool/wasm/');
  await browser.startTracing(page,{categories:['blink.user_timing']});
  const report=await page.evaluate(async rounds=>{
    const {readCampus}=await import('/src/geo.js');
    const {WorldStream}=await import('/src/stream.js');
    const {DistrictQueue}=await import('/src/district-client.js');
    const {default:source}=await import('/src/district-worker.js?worker&url');
    const {places,sameTerrain,identical,check}=await import('/devtool/wasm/verify.mjs');
    const {buildGround}=await import('/src/ground.js');
    const {release}=await import('/src/mesh.js');
    const {ordered,mark,summarize}=await import('/devtool/wasm/timing.mjs');
    const T=await import('/node_modules/three/build/three.module.js');
    const world=await readCampus();
    const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:1}}};
    const stream=new WorldStream(new T.Scene(),world,light,1);
    const queue=new DistrictQueue(world,source);
    const wait=()=>new Promise(resolve=>setTimeout(resolve,12));
    const pixels=m=>{
      const canvas=m.material.uniforms.groundMap.value.image;
      return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
    };
    const drop=m=>{
      if(!m)return;
      const canvas=m.material.uniforms.groundMap.value.image;
      release(m);canvas.width=canvas.height=0
    };
    const counts=[],samples={js:[],worker:[]},build={js:[],worker:[]};
    let verified=0,packets=0,reference;
    const scenario='balanced-route';
    for(let r=-2;r<rounds;r++)for(const mode of ordered(['js','worker'],r+2)){
      queue.terrainEnabled=mode==='worker';
      const signature=[];
      let used=0,buildMs=0;
      const requests=queue.terrainStats.requested;
      const begin=performance.now();
      if(r>=0)mark('start',scenario,mode,r);
      for(const {x,z} of places){
        // Start from the same loaded ring without generating its meshes.
        stream.clear();
        stream.queue=null;
        stream.schedule(x,z);
        for(const j of stream.jobs)if(j.kind==='g')stream.active.set(j.id,{lod:j.lod});
        stream.jobs=[];
        stream.queue=queue;
        for(let d=4;d<=32;d+=4){
          stream.schedule(x+d,z);
          const jobs=stream.jobs.filter(j=>j.kind==='g');
          stream.jobs=[];
          if(jobs.length)queue.plan(jobs,1);
          while(jobs.length){
            const job=queue.take(jobs);
            check(job,'ground blocked');
            signature.push([job.x,job.z,job.lod]);
            const args=[world,light,job.x,job.z,job.lod,stream.walk];
            const t=performance.now();
            const m=buildGround(...args,job.terrain);
            buildMs+=performance.now()-t;
            if(job.terrain!==undefined)used++;
            if(r<0&&mode==='worker'){
              const a=buildGround(...args);
              sameTerrain(a?.geometry,m?.geometry,job.id);
              if(m){
                identical(pixels(a),pixels(m),job.id+' map');
                check(JSON.stringify(a.material.defines)===JSON.stringify(m.material.defines),'material changed')
              }
              verified++;
              if(job.terrain!==undefined)packets++;
              drop(a)
            }
            drop(m);
            stream.active.set(job.id,{lod:job.lod});
          }
          await wait()
        }
      }
      if(r>=0)mark('end',scenario,mode,r);
      const elapsed=performance.now()-begin;
      reference??=JSON.stringify(signature);
      check(reference===JSON.stringify(signature),'route changed');
      if(r>=0){
        counts.push({mode,r,used,requested:queue.terrainStats.requested-requests,total:signature.length});
        samples[mode].push(elapsed);build[mode].push(buildMs)
      }
    }
    const counters=queue.terrainStats;
    queue.fallback();
    if(!packets||!counts.some(c=>c.used>0)||counts.some(c=>c.mode==='js'&&c.used))throw Error('Invalid worker dispatch '+JSON.stringify({counts,counters}));
    return {verified,packets,counts,counters,build,buildStats:summarize(build),scenarios:[{id:scenario,units:1,samples,stats:summarize(samples)}]}
  },Number(process.env.ROUNDS||12));
  report.head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  report.chromium=browser.version();
  addCpuTimes(report,JSON.parse((await browser.stopTracing()).toString()));
  const folder=new URL('./results/',import.meta.url);
  mkdirSync(folder,{recursive:true});
  writeFileSync(new URL('terrain-replay.json',folder),JSON.stringify(report,null,2));
  console.log('Verified',report.verified,'including',report.packets,'worker results',report.counters);
  console.log('Main thread CPU ms per route',report.scenarios[0].threadCpu.stats);
  console.log('Ground build elapsed ms per route',report.buildStats)
}finally{await browser?.close();await server.close()}
