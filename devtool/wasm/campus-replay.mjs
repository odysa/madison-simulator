// Browser CPU replay. Run a clean checkout alongside the PR on loopback.
// World streaming, simulation, camera movement, visibility and WebGPU mesh
// packing run normally. GPU passes and writes are omitted. This is not FPS.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {cpus} from 'node:os';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {ordered,stats} from './timing.mjs';
import {addCpuTimes} from './trace.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
if(!process.env.BASE)throw Error('Set BASE to a clean main checkout with npm dependencies installed');
const roots={main:resolve(process.env.BASE),pr:root},servers={};
const rounds=+(process.env.ROUNDS||4),turns=+(process.env.TURNS||120),steps=+(process.env.STEPS||8);
const quality=process.env.QUALITY||'high';
if(![rounds,turns,steps].every(x=>Number.isSafeInteger(x)&&x>0)||!['high','balanced'].includes(quality))throw Error('Invalid parameters');
const places=(process.env.PLACES||'terrace,lakeshore,bascom,state,mendota,avenue').split(',');
const report={rounds,turns,steps,quality,places,cpu:cpus()[0].model,heads:{},samples:[],summary:{}};
let browser;
try{
  for(const [key,dir] of Object.entries(roots)){
    report.heads[key]=execFileSync('git',['rev-parse','HEAD'],{cwd:dir,encoding:'utf8'}).trim();
    const server=servers[key]=await createServer({root:dir,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}});
    await server.listen()
  }
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-background-timer-throttling']});
  report.chromium=browser.version();
  for(let round=0;round<rounds;round++)for(const key of ordered(['main','pr'],round)){
    const page=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')console.error(key,m.text().slice(0,300))});
    const url=new URL(servers[key].resolvedUrls.local[0]);
    await page.route('**/*',r=>r.request().url().startsWith(url.origin+'/')?r.continue():r.abort());
    url.search=new URLSearchParams({renderer:'webgl2',quality,stream:'sync',textures:'sync',
      season:'fall',weather:'clear',light:'morning',rt:'off',start:'terrace'});
    await page.addInitScript(()=>{
      // Fix only the calendar, not performance.now() or animation times.
      const RealDate=Date;
      window.Date=class extends RealDate{
        constructor(...args){if(!args.length)args.push(1791817200000);super(...args)}
        static now(){return 1791817200000}
      };
      localStorage.setItem('mendota.v1',JSON.stringify({sound:false}))
    });
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.tour?.game?.ready,null,{timeout:200000});
    await browser.startTracing(page,{categories:['blink.user_timing']});
    const sample=await page.evaluate(async({turns,steps,places,key})=>{
      const {game:g,state}=window.tour;
      const {MeshCache}=await import('/src/native-mesh.js');
      const T=await import('/node_modules/three/build/three.module.js');
      const coords=places.map(id=>id==='state'?{x:640,z:260,yaw:270,pitch:0,id}:
        window.tour.atlas.pins.find(p=>p.place.id===id).place);
      const wasm=key==='pr'?(await import('/src/walk-bridge.js')).nativeKernels():null;
      if(key==='pr'&&!wasm||g.native||g.districts)throw Error('Wrong backend or CPU configuration');
      window.GPUBufferUsage??={VERTEX:32,INDEX:16,COPY_DST:8};
      let bytes=0,draws=0,instances=0,elements=0;
      const device={createBuffer:({size})=>({size,destroy(){}}),queue:{writeBuffer(b,off,v){bytes+=v.byteLength}}};
      const cache=new MeshCache(device),frustum=new T.Frustum(),matrix=new T.Matrix4();
      g.light.updateShadow=()=>{};
      g.weather.reflect=()=>{};
      g.optics.render=()=>{
        const cam=g.camera;
        cam.updateMatrixWorld();g.scene.updateMatrixWorld();
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
        cache.begin();
        g.scene.traverseVisible(o=>{
          if(!o.isMesh||!cam.layers.test(o.layers)||!o.geometry.attributes.position?.count||
            o.geometry.attributes.leafOrigin||o.geometry.attributes.emitter||
            o.frustumCulled&&!frustum.intersectsObject(o))return;
          cache.mesh(o.geometry);
          if(o.isInstancedMesh){cache.instance(o);instances+=o.count}
          const total=o.geometry.index?.count??o.geometry.attributes.position.count;
          const {start,count}=o.geometry.drawRange;
          elements+=Math.min(total-start,count)*(o.isInstancedMesh?o.count:1);
          draws++
        });
        cache.flush()
      };
      for(const k of ['bike','recumbent','moto','snack','kayak','fishing'])if(g[k])g[k].render=()=>{};
      const scenarios=[];
      for(const task of ['stream','turn'])for(const place of coords){
        const id=task+'-'+place.id,times=[];
        const {x,z,yaw}=place;
        if(task==='turn'){g.relocate(place);g.render(0,{force:true})}
        bytes=draws=instances=elements=0;
        for(let i=0;i<(task==='stream'?steps:turns);i++){
          const suffix='/'+id+'/'+key+'/'+i;
          performance.mark('madverse/start'+suffix);
          const start=performance.now();
          if(task==='stream'){
            g.relocate({...place,x:x+12*i,z:z+2*i});g.render(.033,{force:true})
          }else{
            state.yaw=yaw+i*(360/turns);g.render(1/60)
          }
          times.push(performance.now()-start);
          performance.mark('madverse/end'+suffix)
        }
        scenarios.push({id,task,bytes,draws,instances,elements,samples:{[key]:times}})
      }
      if(!scenarios.some(s=>s.draws&&s.bytes))throw Error('Missing draw submissions');
      return {scenarios,quality:g.q,linearBytes:wasm?.memory.buffer.byteLength}
    },{places,steps,turns,key});
    addCpuTimes(sample,JSON.parse((await browser.stopTracing()).toString()));
    await page.close();
    if(errors.length||sample.quality!==(quality==='high'?2:1))throw Error('Unexpected runtime '+JSON.stringify([sample.quality,errors]));
    const row={key,round,...sample};
    for(const task of ['stream','turn']){
      const groups=sample.scenarios.filter(s=>s.task===task);
      const cpu=groups.flatMap(s=>s.threadCpu.samples[key]);
      const wall=groups.flatMap(s=>s.samples[key]);
      row[task]={cpu:stats(cpu),wall:stats(wall),over50:wall.filter(v=>v>50).length,
        totalCpu:cpu.reduce((a,b)=>a+b,0),totalElapsed:wall.reduce((a,b)=>a+b,0)};
      console.log(round,key,task,'CPU total/p50/p95 ms',...[row[task].totalCpu,row[task].cpu.p50,row[task].cpu.p95].map(v=>v.toFixed(2)))
    }
    report.samples.push(row);
    if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(report))
  }
  for(const key of ['main','pr'])for(const task of ['stream','turn']){
    const rows=report.samples.filter(s=>s.key===key);
    const groups=rows.flatMap(s=>s.scenarios.filter(g=>g.task===task));
    const wall=groups.flatMap(g=>g.samples[key]);
    report.summary[key+'-'+task]={totalCpuPerRun:stats(rows.map(s=>s[task].totalCpu)),
      cpu:stats(groups.flatMap(g=>g.threadCpu.samples[key])),wall:stats(wall),over50:wall.filter(v=>v>50).length}
  }
  if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(report))
}finally{
  await browser?.close();
  for(const s of Object.values(servers))await s.close()
}
