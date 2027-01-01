// Browser CPU replay. Run a clean checkout alongside the PR on loopback.
// World streaming, simulation, camera movement, visibility and WebGPU mesh
// packing run normally. GPU passes and writes are omitted. This is not FPS.
import {chromium} from 'playwright';
import {cpus} from 'node:os';
import {writeFileSync} from 'node:fs';
import {ordered,stats} from './timing.mjs';
import {addCpuTimes} from './trace.mjs';
import {startSampler,slowSamples} from './slow-samples.mjs';
import {instrumentFrame,measureFrameStages} from './frame-stages.mjs';
import {disableBaseWasm,places,serve,open} from './paired.mjs';

const servers={};
const rounds=+(process.env.ROUNDS||4),turns=+(process.env.TURNS||120),steps=+(process.env.STEPS||8);
const quality=process.env.QUALITY||'high',moves=Number(process.env.MOVES||0);
const tasks=moves?['stream','turn','walk','bike']:['stream','turn'];
if(!Number.isSafeInteger(moves)||moves<0)throw Error('Invalid move count');
if(![rounds,turns,steps].every(x=>Number.isSafeInteger(x)&&x>0)||!['high','balanced'].includes(quality))throw Error('Invalid parameters');
const diagnostic=process.env.CPU_STAGES==='1';
const sampled=process.env.CPU_SAMPLES==='1';
const report={diagnostic,sampled,disableBaseWasm,rounds,turns,steps,moves,quality,places,cpu:cpus()[0].model,heads:{},samples:[],summary:{}};
let browser;
try{
  await serve(servers,report.heads);
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-networking','--disable-background-timer-throttling']});
  report.chromium=browser.version();
  for(let round=0;round<rounds;round++)for(const key of ordered(['main','pr'],round)){
    const page=await browser.newPage({viewport:{width:480,height:270},deviceScaleFactor:1});
    const errors=[];
    const coords=await open(page,servers[key],'webgl2',quality,errors,key);
    await browser.startTracing(page,{categories:diagnostic?['blink.user_timing','v8']:['blink.user_timing']});
    await page.evaluate(async key=>{
      const {game:g,state}=window.tour;
      const {MeshCache}=await import('/src/native-mesh.js');
      const T=await import('/node_modules/three/build/three.module.js');
      const wasm=key==='pr'?(await import('/src/walk-bridge.js')).nativeKernels():null;
      if(key==='pr'&&!wasm||g.native||g.districts)throw Error('Wrong backend or CPU configuration');
      window.GPUBufferUsage??={VERTEX:32,INDEX:16,COPY_DST:8};
      let bytes=0,draws=0,instances=0,elements=0;
      const device={createBuffer:({size})=>({size,destroy(){}}),queue:{writeBuffer(b,off,v){bytes+=v.byteLength}}};
      const cache=new MeshCache(device),frustum=new T.Frustum(),matrix=new T.Matrix4();
      // Street furniture and roadside detail have independent 1.75 ms
      // and 1.8 ms budgets even on forced relocations. Drain both before
      // counting the scene so both checkouts finish exactly the same work.
      for(const [owner,list] of [[g.life.street,'todo'],[g.roads,'jobs']]){
        const update=owner.update.bind(owner);
        owner.update=(...args)=>{
          let changed=update(...args);
          while(owner[list].length)changed=update(...args)||changed;
          // Older builds forget to drop contact shadows if a tile is
          // demoted on a later time slice. Apply the same final invariant.
          if(owner.contact)owner.contact.update(owner.visible);
          return changed
        }
      }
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
      window.replayCounts={
        get bytes(){return bytes},get draws(){return draws},get instances(){return instances},get elements(){return elements},
        clear(){bytes=draws=instances=elements=0},size:()=>wasm?.memory.buffer.byteLength
      }
    },key);
    // Install after replacing the renderer so the hook times the same work.
    const passes=diagnostic?await page.evaluate(instrumentFrame,true):null;
    const finish=sampled?await startSampler(page):null;
    const sample=await page.evaluate(({turns,steps,moves,tasks,coords,key})=>{
      const {game:g,state}=window.tour;
      const counts=window.replayCounts;
      const scenarios=[];
      for(const task of tasks)for(const place of coords){
        const id=task+'-'+place.id,times=[];
        const {x,z,yaw}=place;
        const moving=task==='walk'||task==='bike';
        if(moving){
          state.mode=task;g.player.keys.clear();
          // The pier viewpoint looks across water. Follow its deck to shore.
          g.relocate(place.id==='mendota'?{...place,yaw:195}:place);g.render(0,{force:true});
          g.player.keys.add('KeyW');
          if(task==='bike')g.player.keys.add('ShiftLeft')
        }else if(task==='turn'){g.relocate(place);g.render(0,{force:true})}
        const startX=state.x,startZ=state.z;
        let distance=0;
        counts.clear();
        for(let i=0;i<(moving?moves:task==='stream'?steps:turns);i++){
          const suffix='/'+id+'/'+key+'/'+i;
          if(window.frameDiagnostic)window.frameDiagnostic.suffix=suffix;
          performance.mark('madverse/start'+suffix);
          const start=performance.now();
          if(task==='stream'){
            g.relocate({...place,x:x+12*i,z:z+2*i});g.render(.033,{force:true})
          }else if(moving){
            // Actual input and collision logic. Finish eligible streaming
            // jobs in this sample so both variants pay for the same cells.
            distance+=g.player.tick(1/60);
            g.render(1/60,{settle:true})
          }else{
            state.yaw=yaw+i*(360/turns);g.render(1/60)
          }
          times.push(performance.now()-start);
          performance.mark('madverse/end'+suffix);
          if(window.frameDiagnostic)window.frameDiagnostic.suffix=null
        }
        if(moving)g.player.keys.clear();
        const travel=moving?{startX,startZ,x:state.x,z:state.z,distance}:undefined;
        if(moving&&(!Number.isFinite(distance)||moves>=60&&distance<1||state.mode!==task))throw Error('Invalid movement '+id);
        const {bytes,draws,instances,elements}=counts;
        scenarios.push({id,task,bytes,draws,instances,elements,travel,samples:{[key]:times}})
      }
      if(!scenarios.some(s=>s.draws&&s.bytes))throw Error('Missing draw submissions');
      return {scenarios,quality:g.q,linearBytes:counts.size()}
    },{coords,steps,turns,moves,tasks,key});
    const profile=await finish?.();
    const trace=JSON.parse((await browser.stopTracing()).toString());
    addCpuTimes(sample,trace);
    if(profile)slowSamples(trace,{key,scenarios:sample.scenarios},profile);
    if(diagnostic)measureFrameStages(trace,{key,scenarios:sample.scenarios},passes);
    await page.close();
    if(errors.length||sample.quality!==(quality==='high'?2:1))throw Error('Unexpected runtime '+JSON.stringify([sample.quality,errors]));
    const row={key,round,...sample};
    for(const task of tasks){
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
  for(const key of ['main','pr'])for(const task of tasks){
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
