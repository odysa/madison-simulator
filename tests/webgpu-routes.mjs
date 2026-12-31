// Run against the opt-in dual production benchmark build. See docs/webgpu-routes.md.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {PLACES} from '../src/places.js';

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
const quality=env.QUALITY||'auto',out=env.OUT||'../webgpu-routes';
if(!modes.every(m=>['webgl','webgpu'].includes(m))||!['auto','high','balanced','performance'].includes(quality))throw Error('Invalid renderer or quality');
mkdirSync(out,{recursive:true});
const rounded=n=>Math.round(n*100)/100;
const stats=values=>{
  if(!values.length)return null;
  const sorted=[...values].sort((a,b)=>a-b),pct=p=>rounded(sorted[Math.ceil(sorted.length*p)-1]);
  return {count:values.length,mean:rounded(values.reduce((a,b)=>a+b,0)/values.length),p95:pct(.95),p99:pct(.99)}
};
const report={date:new Date().toISOString(),viewport,quality,frames,warm,smoke,runs:[]};
const save=()=>writeFileSync(join(out,'routes.json'),JSON.stringify(report,null,2)+'\n');

// Sample the game's own submissions. Browser animation callbacks also run on
// frames the software GPU fence skips, so rAF frequency would overstate FPS.
async function sample({place,frames,warm}){
  const {game:g,state:s,player,travel}=window.tour;
  const start=performance.now();
  if(place.id!=='terrace')await travel(place,'walk');
  if(tour.view()!=='game'||s.mode!=='walk')throw Error('Arrival failed at '+place.id);
  const arrivalMs=performance.now()-start;
  const {x,z}=s,theta=place.yaw*Math.PI/180;
  const r=g.renderer,gl=r.getContext?.();
  const ext=gl?.getExtension?.('EXT_disjoint_timer_query_webgl2');
  const pending=[],gpuMs=[],cpuMs=[],calls=[],triangles=[],times=[];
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
    const timeout=setTimeout(()=>finish(Error('No progress at '+place.id)),420000);
    function finish(error){
      clearTimeout(timeout);
      g.render=render;
      g.handling=0;
      if(error){reject(error);return}
      poll();
      for(const q of pending)gl.deleteQuery(q);
      const memory=r.info?.memory;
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
      resolve({arrivalMs,origin:{x,z},end:{x:s.x,z:s.z,yaw:s.yaw},times,cpuMs,calls,triangles,
        gpuMs:disjoint?[]:gpuMs,gpuTimer:!ext?'unavailable':disjoint?'disjoint':'WebGL elapsed',
        drawingBuffer:[r.domElement.width,r.domElement.height],quality:g.q,
        heapBytes:performance.memory?.usedJSHeapSize??null,geometryBufferBytes,
        geometries:memory?.geometries??null,textures:memory?.textures??null})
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
        if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
        const before=performance.now();
        const result=render.apply(this,args);
        const after=performance.now();
        if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q)}
        if(index>=0)times.push(before);
        if(index>=0&&index<frames){
          cpuMs.push(after-before);
          const info=r.info?.render;
          const draws=info?.drawCalls??info?.calls;
          if(Number.isFinite(draws))calls.push(draws);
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
  const run={requested,errors:[],routes:[]};report.runs.push(run);
  const browser=await chromium.launch({
    executablePath:env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:['--enable-precise-memory-info','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
      ...(env.SOFTWARE==='1'?['--enable-features=Vulkan','--use-vulkan=swiftshader','--enable-unsafe-webgpu','--use-angle=swiftshader']:[])]
  });
  try{
    const page=await browser.newPage({viewport,deviceScaleFactor:1});
    run.browser=browser.version();
    page.setDefaultTimeout(420000);
    page.on('console',m=>{if(m.type()==='error'){run.errors.push(m.text().slice(0,750));console.warn(run.errors.at(-1))}});
    page.on('pageerror',e=>run.errors.push(e.message));
    await page.routeWebSocket(u=>['127.0.0.1','localhost'].includes(u.hostname),()=>{});
    const url=new URL(env.URL||'http://127.0.0.1:4173/');
    url.search=new URLSearchParams({renderer:requested,benchmark:1,quality,start:'terrace',mode:'walk'});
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
      return {active,reason:info?.reason??null,accelerator:info?.accelerator??null,
        software:g.software,adapter:d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):null,
        navigationToGameMs:now,playToGameMs:now-click}
    },click));
    run.fallback=run.active!==requested;
    console.log('Loaded',requested,run.active,run.adapter,run.reason);
    save();
    if(run.fallback)throw Error('Requested '+requested+' but loaded '+run.active);
    for(const place of places){
      const raw=await page.evaluate(sample,{place,warm,frames});
      const {times,cpuMs,calls,triangles,gpuMs,...meta}=raw;
      const intervals=times.slice(1).map((v,i)=>v-times[i]);
      const screenshot=requested+'-'+place.id+'.png';
      if(meta.drawingBuffer.join()!==[viewport.width,viewport.height].join())throw Error('Unexpected buffer size '+meta.drawingBuffer);
      await page.screenshot({path:join(out,screenshot)});
      const line={id:place.id,screenshot,...meta,fps:rounded(frames*1000/(times.at(-1)-times[0])),
        over50ms:intervals.filter(ms=>ms>50).length,
        frameMs:stats(intervals),renderWallMs:stats(cpuMs),gpuMs:stats(gpuMs),
        calls:stats(calls),triangles:stats(triangles),intervalsMs:intervals.map(rounded)};
      run.routes.push(line);save();
      console.log(requested,line.id,line.fps,'fps',line.frameMs.p95,'ms p95',screenshot)
    }
    if(run.errors.length)process.exitCode=1
  }catch(e){
    run.errors.push(e.message);console.error(e.message);process.exitCode=1
  }finally{save();await browser.close()}
}
