// Run against the opt-in dual production benchmark build. See docs/webgpu-routes.md.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {PLACES} from '../src/places.js';
import assert from 'node:assert/strict';
import {installDiagnostics} from './webgpu-diagnostics.mjs';
import {installMeters} from './webgpu-telemetry.mjs';

const env=process.env;
const places=(env.STOPS||'terrace,lakeshore,bascom,state-street,mendota').split(',').map(id=>
  PLACES.find(p=>p.id===id)??({'state-street':{id,name:'State Street',x:324.8,z:241.8,yaw:81,pitch:-2},'brats-sign':{id,name:'Brats',x:326.15,z:234.1,yaw:180,pitch:16}})[id]);
if(places.some(p=>!p))throw Error('Unknown stop');
const smoke=env.SMOKE==='1';
const number=(key,fallback)=>{
  const n=Number(env[key]??fallback);
  if(!Number.isSafeInteger(n)||n<1)throw Error('Bad '+key);
  return n
};
const viewport={width:number('WIDTH',smoke?400:1280),height:number('HEIGHT',smoke?240:720)};
const frames=number('FRAMES',smoke?3:300),warm=number('WARMUP',smoke?1:30);
const modes=(env.MODES||'webgl,webgpu').split(',');
const rt=env.RT||'auto',light=env.LIGHT||'morning',weather=env.WEATHER||'clear',season=env.SEASON||'fall';
const quality=env.QUALITY||'auto',out=env.OUT||'../webgpu-routes';
if(!modes.every(m=>['webgl','webgpu'].includes(m))||!['auto','high','balanced','performance'].includes(quality))throw Error('Invalid renderer or quality');
mkdirSync(out,{recursive:true});
const rounded=n=>Math.round(n*100)/100;
const stats=values=>{
  if(!values.length)return null;
  const sorted=[...values].sort((a,b)=>a-b),pct=p=>rounded(sorted[Math.ceil(sorted.length*p)-1]);
  return {count:values.length,mean:rounded(values.reduce((a,b)=>a+b,0)/values.length),p95:pct(.95),p99:pct(.99)}
};
const settled=env.SETTLED==='1';
const flags=Object.fromEntries([['warmup',env.PRECOMPILE],['bundles',env.BUNDLES],['occlusion',env.OCCLUSION],
  ['leafCompute',env.LEAF_COMPUTE]].filter(([,v])=>v!==undefined));
const report={stops:places.map(p=>p.id),flags,settled,instrumented:env.TRACE==='1',date:new Date().toISOString(),viewport,quality,frames,warm,smoke,rt,light,weather,season,
  fixedStep:env.FIXED_STEP==='1',runs:[]};
const save=()=>writeFileSync(join(out,'routes.json'),JSON.stringify(report,null,2)+'\n');

// Sample the game's own submissions. Browser animation callbacks also run on
// frames the software GPU fence skips, so rAF frequency would overstate FPS.
async function sample({place,frames,warm,fixedStep,settled,timeoutMs}){
  const {game:g,state:s,player,travel}=window.tour;
  const start=performance.now(),beforeTravel=window.routeCompiles();
  if(place.id!=='terrace')await travel(place,'walk');
  if(tour.view()!=='game'||s.mode!=='walk')throw Error('Arrival failed at '+place.id);
  const arrivalMs=performance.now()-start;
  const {x,z}=place,theta=place.yaw*Math.PI/180;
  const r=g.renderer,gl=r.getContext?.();
  const ext=gl?.getExtension?.('EXT_disjoint_timer_query_webgl2');
  const device=r.backend?.device;
  // Keep initial streaming and fully loaded turns separate in the data.
  // In a settled run the first warm-up (never sampled) drains pending tiles.
  const trace=device&&window.routeDiagnostics?.segment(r);
  const meter=device?window.routeMeter(device,frames):null;
  const pendingFrames=[],submitStages=[],bundled=[],bundles=[],occluded=[],offscreen=[];
  const measuredPipelines={};
  let beforeMeasure;
  const onArrival=window.routeCompiles();
  let stages={};
  const pending=[],gpuMs=[],cpuMs=[],submitMs=[],calls=[],drawCounters=[],dispatches=[],triangles=[],times=[];
  const original=r.render;
  let submitted=0;
  r.render=function(...args){
    const [scene,camera]=args,rt=r.getRenderTarget();
    const label=rt===g.light.target?'shadows':rt===g.weather.rt?'mirror':
      rt===g.optics.image?'campus':camera===g.camera?'overlay':
      scene===g.scene?'secondary':rt?'offscreen':'output';
    meter?.section(label);
    const begin=performance.now();
    try{return original.apply(this,args)}
    finally{
      const dt=performance.now()-begin;
      submitted+=dt;
      stages[label]=(stages[label]??0)+dt;
      meter?.section('')
    }
  };
  const render=g.render;
  let index=-warm,disjoint=false;
  function poll(){
    if(!ext)return;
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))disjoint=true;
    while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
      const q=pending.shift();
      gpuMs.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
      gl.deleteQuery(q)
    }
  }
  return new Promise((resolve,reject)=>{
    let done=false;
    const timeout=setTimeout(()=>finish(Error('No progress at '+place.id)),timeoutMs);
    async function finish(error){
      if(done)return;
      done=true;
      clearTimeout(timeout);
      r.render=original;
      g.render=render;
      g.handling=0;
      // Capture the last measured pose before allowing a later game frame
      // to change the camera, time, streaming state or uniforms.
      const timers=meter?.finish();
      const diagnostics=trace?.finish();
      if(error){
        try{await timers}catch{/* Preserve the original renderer error. */}
        for(const q of pending)gl.deleteQuery(q);
        reject(error);
        return
      }
      poll();
      const memory=r.info?.memory;
      // Desktop High may choose supersampling. Preserve actual dimensions
      // and precision in every trace instead of inferring them from CSS.
      // Estimate the scene's upload footprint outside the timed samples. As in
      // tests/budget.mjs, shared attribute backing stores count only once.
      const seen=new Set();
      let geometryBufferBytes=0;
      function count(attribute){
        const store=attribute?.array?.buffer;
        if(!store||seen.has(store))return;
        seen.add(store);
        geometryBufferBytes+=store.byteLength
      }
      g.scene.traverse(node=>{
        const geo=node.geometry;
        if(!geo)return;
        Object.values(geo.attributes??{}).forEach(count);
        for(const targets of Object.values(geo.morphAttributes??{}))targets.forEach(count);
        count(geo.index);count(node.instanceMatrix);count(node.instanceColor)
      });
      const meta={arrivalMs,diagnostics,pendingFrames,submitStages,bundled,bundles,occluded,offscreen,
        pipelines:{beforeTravel,onArrival,beforeMeasure,end:measuredPipelines},
        bundleStats:window.__madverseRenderer?.bundles,unmatched:window.__madverseRenderer?.unmatched,tiles:g.stream.active.size,
        climate:[g.settings.time,g.settings.weather,g.settings.season],
        lens:[g.camera.fov,g.camera.near,g.camera.far],
        camera:[...g.camera.position.toArray(),...g.camera.quaternion.toArray()],
        rendererReportedBytes:memory?.total??null,origin:{x,z},end:{x:s.x,z:s.z,yaw:s.yaw},times,cpuMs,submitMs,calls,drawCounters,triangles,dispatches,
        rays:g.rays.active,raySetting:g.settings.rays,
        samples:g.optics.samples,wide:g.optics.wide,exposure:g.optics.u.exposure.value,
        mirror:g.weather.waterUniforms.hasMirror.value,sun:g.light.sun.toArray(),
        pending:g.stream.jobs.length,summerPiers:g.world.summerPiers,
        drawingBuffer:[r.domElement.width,r.domElement.height],quality:g.q,
        heapBytes:performance.memory?.usedJSHeapSize??null,geometryBufferBytes,
        geometries:memory?.geometries??null,textures:memory?.textures??null};
      try{
        const native=await timers;
        const limit=performance.now()+5000;
        while(pending.length&&!disjoint&&performance.now()<limit){
          await new Promise(requestAnimationFrame);
          poll()
        }
        for(const q of pending)gl.deleteQuery(q);
        resolve({...meta,passes:native?.passes??[],gpuActiveMs:native?.active??[],gpuMs:native?.elapsed??(disjoint?[]:gpuMs),
          gpuTimer:native?.reason??(!ext?'unavailable':disjoint?'disjoint':'WebGL elapsed')})
      }catch(ex){reject(ex)}
    }
    g.render=function(...args){
      try{
        const t=Math.max(0,index)/frames;
        // Fixed approach and camera turn. Do not change the render budget.
        s.x=x+Math.sin(theta)*t*.8;s.z=z-Math.cos(theta)*t*.8;
        s.yaw=(place.yaw+22*t)%360;s.pitch=place.pitch;
        s.foot=g.world.floor(s.x,s.z);player.eye=s.foot+1.71;
        poll();
        const q=index>=0&&index<frames&&ext?gl.createQuery():null;
        const measuring=index>=0&&index<frames;
        if(fixedStep){
          g.time=12+(index+warm)/60;
          args[0]=1/60
        }
        if(settled&&index===-warm)args[1]={...args[1],force:true,settle:true};
        submitted=0;stages={};
        if(index===0)beforeMeasure=window.routeCompiles();
        if(index<frames)trace?.begin(index);
        if(measuring)meter?.begin(index);
        if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
        const before=performance.now();
        const result=render.apply(this,args);
        const after=performance.now();
        trace?.end();
        if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q)}
        if(index>=0)times.push(before);
        if(measuring){
          const counted=meter?.end();
          if(index===frames-1)Object.assign(measuredPipelines,window.routeCompiles());
          if(r.campusOcclusion){
            const {rejected,clipped}=r.campusOcclusion;
            occluded.push(rejected-clipped);offscreen.push(clipped)
          }
          pendingFrames.push(g.stream.jobs.length);
          submitStages.push(stages);
          cpuMs.push(after-before);
          submitMs.push(submitted);
          const info=r.info?.render;
          const draws=info?.drawCalls??info?.calls;
          if(Number.isFinite(draws)){
            drawCounters.push(draws);
            calls.push(counted?.draws??draws)
          }
          dispatches.push(counted?.dispatches??0);
          bundled.push(counted?.bundled??0);bundles.push(counted?.bundles??0);
          if(Number.isFinite(info?.triangles))triangles.push(info.triangles)
        }
        if(index++===frames)finish();
        else g.handling=.72;
        return result
      }catch(e){finish(e);throw e}
    };
    g.handling=.72
  })
}

for(const requested of modes){
  const run={requested,revision:env[requested.toUpperCase()+'_REV'],errors:[],routes:[]};report.runs.push(run);
  const browser=await chromium.launch({
    executablePath:env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:['--enable-precise-memory-info','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
      ...(env.SOFTWARE==='1'?['--enable-features=Vulkan','--use-vulkan=swiftshader','--enable-unsafe-webgpu','--use-angle=swiftshader']:[])]
  });
  try{
    const page=await browser.newPage({viewport,deviceScaleFactor:1});
    run.browser=browser.version();
    await page.addInitScript(installMeters);
    if(report.instrumented)await page.addInitScript(installDiagnostics);
    page.setDefaultTimeout(number('LOAD_TIMEOUT',600000));
    page.on('console',m=>{if(m.type()==='error'){run.errors.push(m.text().slice(0,750));console.warn(run.errors.at(-1))}});
    page.on('pageerror',e=>run.errors.push(e.message));
    await page.routeWebSocket(()=>true,()=>{});
    const url=new URL((requested==='webgl'&&env.WEBGL_URL)||env.URL||'http://127.0.0.1:4173/');
    assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname),'Use a local build');
    url.search=new URLSearchParams({renderer:requested,benchmark:1,quality,start:'terrace',mode:'walk',rt,light,weather,season});
    for(const [key,value] of Object.entries(flags))url.searchParams.set(key,value);
    run.entry=url.href;
    console.log('Opening',url.href);
    await page.goto(url.href);
    await page.waitForSelector('#where svg');
    const click=await page.evaluate(()=>performance.now());
    await page.click('#play');
    await page.waitForFunction(()=>window.tour?.view()==='game'&&document.querySelector('#loading')?.hidden);
    Object.assign(run,await page.evaluate(click=>{
      const g=tour.game,r=g.renderer,gl=r.getContext?.(),d=gl?.getExtension?.('WEBGL_debug_renderer_info');
      const info=window.__madverseRenderer,now=performance.now();
      const active=r.backend?.isWebGPUBackend?'webgpu':r.isWebGLRenderer?'webgl':'unknown';
      return {active,initialPipelines:window.routeDiagnostics?.events,bundleActive:!!info?.bundles?.active,occlusion:!!info?.occlusion,compiles:window.routeCompiles(),warmup:info?.warmup,reason:info?.reason??null,accelerator:info?.accelerator??null,
        software:g.software,adapter:d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):null,
        navigationToGameMs:now,playToGameMs:now-click}
    },click));
    run.bytes=await page.evaluate(()=>performance.getEntriesByType('resource')
      .reduce((sum,item)=>sum+item.encodedBodySize,0));
    run.fallback=run.active!==requested;
    console.log('Loaded',requested,run.active,run.adapter,run.reason);
    save();
    if(requested==='webgpu'){
      if(flags.bundles==='1')assert(run.bundleActive,'Render bundle path not installed');
      if(flags.occlusion==='1'&&flags.bundles!=='1')assert(run.occlusion,'Occlusion path not installed');
      if(flags.warmup==='1')assert(run.warmup?.processed>0,'Missing scene pipeline warmup')
    }
    if(run.warmup?.failures.length)throw Error('Precompile failed: '+run.warmup.failures.join(', '));
    if(run.fallback)throw Error('Requested '+requested+' but loaded '+run.active);
    for(const place of places){
      const raw=await page.evaluate(sample,{place,warm,frames,settled,fixedStep:report.fixedStep,
        timeoutMs:number('ROUTE_TIMEOUT',Math.max(420000,(frames+warm)*30000))});
      const {times,cpuMs,submitMs,calls,drawCounters,dispatches,bundled,bundles,occluded,offscreen,triangles,gpuMs,gpuActiveMs,passes,submitStages,pendingFrames,...meta}=raw;
      const intervals=times.slice(1).map((v,i)=>v-times[i]);
      const screenshot=requested+'-'+place.id+'.png';
      const previous=report.runs.find(other=>other!==run)?.routes.find(row=>row.id===place.id);
      if(previous){
        // High's native MSAA choices can differ. Record this explicitly
        // and keep unmatched settings out of like-for-like comparisons.
        if(quality==='high'&&previous.samples!==meta.samples&&[previous.samples,meta.samples].sort().join(',')==='2,4'){
          report.nativeMsaa=true;
          console.warn('High uses different sample counts',previous.samples,meta.samples);
        }
        for(const key of ['drawingBuffer','quality','summerPiers','rays','sun','origin','end','samples','wide','lens','climate','mirror']){
          if(key==='samples'&&report.nativeMsaa&&[previous.samples,meta.samples].sort().join(',')==='2,4')continue;
          if(JSON.stringify(previous[key])!==JSON.stringify(meta[key]))throw Error('Unpaired '+place.id+' '+key)
        }
      }
      if(previous&&report.fixedStep&&previous.camera.some((x,i)=>Math.abs(x-meta.camera[i])>1e-6))throw Error('Unpaired camera');
      assert.deepEqual(meta.climate,[light,weather,season]);
      if(settled&&pendingFrames.some(n=>n!==0))throw Error('Streaming during settled test');
      if(!meta.summerPiers)throw Error('Missing summer piers');
      if(quality!=='auto'&&meta.quality!==['performance','balanced','high'].indexOf(quality))throw Error('Quality mismatch');
      if(rt!=='auto'&&meta.rays!==(rt==='on'))throw Error('Ray setting mismatch');
      await page.screenshot({path:join(out,screenshot)});
      const breakdown=rows=>Object.fromEntries([...new Set(rows.flatMap(row=>Object.keys(row)))].map(key=>
        [key,stats(rows.map(row=>row[key]??0))]));
      const line={id:place.id,screenshot,...meta,fps:rounded(frames*1000/(times.at(-1)-times[0])),
        over50ms:intervals.filter(ms=>ms>50).length,
        frameMs:stats(intervals),renderWallMs:stats(cpuMs),threeRenderMs:stats(submitMs),gpuMs:stats(gpuMs),
        gpuPassMs:breakdown(passes),threeStageMs:breakdown(submitStages),
        gpuActiveMs:stats(gpuActiveMs),threeCalls:stats(drawCounters),bundled:stats(bundled),bundles:stats(bundles),dispatches:stats(dispatches),
        occluded:stats(occluded),offscreen:stats(offscreen),
        calls:stats(calls),triangles:stats(triangles),intervalsMs:intervals.map(rounded),
        raw:{pendingFrames,renderWallMs:cpuMs.map(rounded),threeRenderMs:submitMs.map(rounded),
          gpuMs:gpuMs.map(rounded),gpuActiveMs:gpuActiveMs.map(rounded),calls,triangles,dispatches,bundled,bundles,occluded,offscreen}};
      run.routes.push(line);save();
      if(!report.instrumented&&meta.unmatched?.length)throw Error('Unported draws at '+place.id+' '+meta.unmatched.map(m=>m.mesh||m.material));
      console.log(requested,line.id,line.fps,'fps',line.frameMs.p95,'ms p95',screenshot)
    }
    if(run.errors.length)process.exitCode=1
  }catch(e){
    run.errors.push(e.message);console.error(e.message);process.exitCode=1
  }finally{save();await browser.close()}
}
