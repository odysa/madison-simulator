// Full on-screen render plus an explicit completion fence after every
// frame. This measures serial frame cost, not normal pipelined display FPS.
import {chromium} from 'playwright';
import {cpus} from 'node:os';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {ordered,stats} from './timing.mjs';
import {addCpuTimes} from './trace.mjs';
import {instrumentFrame,measureFrameStages} from './frame-stages.mjs';
import {disableBaseWasm,places,serve,open} from './paired.mjs';

const servers={},rounds=+(process.env.ROUNDS||2),frames=+(process.env.FRAMES||12);
const quality=process.env.QUALITY||'balanced',renderer=process.env.RENDERER||'webgpu';
const width=+(process.env.WIDTH||480),height=+(process.env.HEIGHT||270);
const out=process.env.OUT;
if(![rounds,frames,width,height].every(v=>Number.isSafeInteger(v)&&v>0)||
   !['balanced','high'].includes(quality)||!['webgpu','webgl2'].includes(renderer))throw Error('Invalid settings');
if(out)mkdirSync(out,{recursive:true});
const diagnostic=process.env.STAGES==='1';
const report={diagnostic,disableBaseWasm,renderer,quality,width,height,rounds,frames,places,cpu:cpus()[0].model,heads:{},runs:[],summary:{}};
const save=()=>{if(out)writeFileSync(join(out,'frames.json'),JSON.stringify(report))};
let browser;
try{
  await serve(servers,report.heads);
  const args=['--disable-dev-shm-usage','--disable-background-networking','--disable-background-timer-throttling'];
  if(process.env.SOFTWARE==='1')args.push('--enable-gpu','--enable-features=Vulkan,WebGPUService',
    '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
    '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--ignore-gpu-blocklist');
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args});
  report.chromium=browser.version();
  for(let round=0;round<rounds;round++)for(const key of ordered(['main','pr'],round)){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    const errors=[];
    const coords=await open(page,servers[key],renderer,quality,errors,key);
    const environment=await page.evaluate(async(key)=>{
      const {game:g}=window.tour,gl=g.renderer.getContext?.();
      const ext=gl?.getExtension('WEBGL_debug_renderer_info');
      const wasm=key==='pr'?(await import('/src/walk-bridge.js')).nativeKernels():null;
      if(key==='pr'&&!wasm||g.districts)throw Error('Wrong CPU implementation');
      return {load:performance.now(),quality:g.q,compact:g.compact,renderer:g.native?'webgpu':'webgl2',
        adapter:g.native?.adapter??gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)}
    },key);
    if(environment.renderer!==renderer||environment.quality!==(quality==='high'?2:1))
      throw Error('Wrong renderer or quality '+JSON.stringify(environment));
    console.log(key,round,environment);
    const scenarios=[];
    const passes=diagnostic?await page.evaluate(instrumentFrame):null;
    await browser.startTracing(page,{categories:diagnostic?['blink.user_timing','v8']:['blink.user_timing']});
    for(const place of coords){
      const {image,...sample}=await page.evaluate(async({place,frames,key})=>{
        const {game:g,state}=window.tour,gl=g.renderer.getContext?.();
        const read=new Uint8Array(4);
        const fence=async()=>{
          if(g.native)await g.native.device.queue.onSubmittedWorkDone();
          else{
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,read);
            gl.finish()
          }
        };
        const id=place.id,elapsed=[],draws=[],triangles=[],submitted=[];
        const start=performance.now();
        g.relocate(place);
        g.render(0,{force:true});await fence();
        const arrival=performance.now()-start;
        g.render(1/60);await fence();
        for(let i=0;i<frames;i++){
          state.yaw=place.yaw+.65*(i+1);
          const suffix='/'+id+'/'+key+'/'+i;
          if(window.frameDiagnostic)window.frameDiagnostic.suffix=suffix;
          performance.mark('madverse/start'+suffix);
          const a=performance.now();
          g.render(1/60);
          const b=performance.now();
          performance.mark('madverse/end'+suffix);
          if(window.frameDiagnostic)window.frameDiagnostic.suffix=null;
          await fence();
          elapsed.push(performance.now()-a);submitted.push(b-a);
          draws.push(g.renderer.info.render.calls);
          triangles.push(g.renderer.info.render.triangles)
        }
        // Capture outside the measured frames, before presentation clears
        // the drawing buffer. A readback here cannot inflate a frame time.
        state.yaw=place.yaw;g.render(1/60);
        const image=g.canvas.toDataURL('image/png').split(',')[1];
        await fence();
        if(gl?.getError()||g.native?.errors.length||!image||Math.min(...draws)<1||Math.min(...triangles)<1000)
          throw Error(id+' failed '+JSON.stringify(g.native?.errors));
        return {image,id,arrival,width:g.canvas.width,height:g.canvas.height,draws,triangles,
          samples:{[key]:submitted},elapsed,cacheBytes:g.native?.cache.bytes}
      },{place,frames,key});
      if(out)writeFileSync(join(out,[key,round,place.id].join('-')+'.png'),Buffer.from(image,'base64'));
      scenarios.push(sample);
      console.log(key,round,place.id,'serial ms',stats(sample.elapsed).p50.toFixed(1),'draws',sample.draws[0])
    }
    const run={round,key,environment,scenarios};
    const trace=JSON.parse((await browser.stopTracing()).toString());
    addCpuTimes(run,trace);
    if(passes)measureFrameStages(trace,run,passes);
    await page.close();
    if(errors.length)throw Error(errors.join('\n'));
    report.runs.push(run);
    save()
  }
  for(const key of ['main','pr']){
    const runs=report.runs.filter(s=>s.key===key),groups=runs.flatMap(r=>r.scenarios);
    const elapsed=stats(groups.flatMap(g=>g.elapsed));
    report.summary[key]={elapsed,serialFps:1000/elapsed.mean,arrival:stats(groups.map(g=>g.arrival)),
      boot:stats(runs.map(r=>r.environment.load)),cpu:stats(groups.flatMap(g=>g.threadCpu.samples[key])),
      submit:stats(groups.flatMap(g=>g.samples[key])),draws:stats(groups.flatMap(g=>g.draws))}
  }
  console.log(report.summary);save()
}finally{
  await browser?.close();
  for(const server of Object.values(servers))await server.close()
}
