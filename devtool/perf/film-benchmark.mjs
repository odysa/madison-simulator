// Run from the repository root. The temporary local Vite server closes on exit.
// Measure actual canvas capture delivery separately from submitted game frames.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';

const {values:{height,renderer,rt,start,seconds,out}}=parseArgs({options:{
  height:{type:'string',default:'2160'},renderer:{type:'string',default:'webgpu'},
  rt:{type:'string',default:'auto'},start:{type:'string',default:'terrace'},
  seconds:{type:'string',default:'10'},out:{type:'string'}
}});
assert(['1080','1440','2160'].includes(height)&&['webgpu','webgl2'].includes(renderer));
assert(['on','auto','off'].includes(rt)&&+seconds>=3&&+seconds<=120);
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({
    ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
    headless:process.env.HEADED!=='1',args:['--enable-unsafe-webgpu']
  });
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(120000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const url=new URL(server.resolvedUrls.local[0]);
  url.search=new URLSearchParams({quality:'film',filmHeight:height,renderer,rt,start,light:'morning',season:'fall',weather:'clear',mode:'walk',perf:'1'});
  await page.goto(url.href);
  await page.locator('#play').click();
  await page.waitForFunction(()=>window.tour?.view()==='game'&&tour.game.frame>8);
  await page.waitForTimeout(3000);
  const config=await page.evaluate(()=>{
    const {game:g}=tour,gl=!g.native&&g.renderer.getContext();
    return {backend:g.native?'webgpu':'webgl2',software:g.software,compact:g.compact,
      adapter:g.native?.adapter||gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),
      width:g.canvas.width,height:g.canvas.height,film:g.light.film,quality:g.q,
      samples:g.optics.samples,taa:g.optics.history,hdr:g.native?g.native.color.format==='rgba16float':g.optics.wide,
      tracing:g.rays.active,pose:[g.state.x,g.state.z,g.state.yaw,g.state.pitch]}
  });
  console.log(JSON.stringify({chrome:browser.version(),start,rt,...config}));
  assert.equal(config.backend,renderer,'unexpected renderer fallback');
  assert(config.film&&!config.software&&!config.compact&&config.quality===2,'desktop hardware required');
  assert.deepEqual([config.width,config.height],[+height*16/9,+height]);
  assert(config.samples===4&&config.taa&&config.hdr,'require 4× MSAA, TAA and HDR');
  if(rt!=='auto')assert.equal(!!config.tracing,rt==='on');
  if(out){
    mkdirSync(out,{recursive:true});
    await page.screenshot({path:join(out,`${start}-${renderer}-${height}.jpg`),quality:86});
  }
  for(const capture of [false,true]){
    const result=await page.evaluate(async({capture,seconds})=>{
      const g=tour.game,render=g.render,draws=[],video=[];
      let stream,reader,readout;
      if(capture){
        stream=g.canvas.captureStream();
        const track=stream.getVideoTracks()[0];
        reader=new MediaStreamTrackProcessor({track}).readable.getReader();
        readout=(async()=>{
          for(;;){
            const {done,value}=await reader.read();
            if(done)break;
            video.push(value.timestamp/1000);
            value.close()
          }
        })()
      }
      const start=performance.now();
      g.render=function(...args){draws.push(performance.now());return render.apply(this,args)};
      await new Promise(r=>setTimeout(r,seconds*1000));
      const elapsed=performance.now()-start;
      g.render=render;
      if(reader){await reader.cancel();await readout;stream.getTracks().forEach(t=>t.stop())}
      function stats(times){
        const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
        const pct=p=>Math.round(gaps[Math.ceil(p*gaps.length)-1]*100)/100;
        return {frames:times.length,fps:+(times.length*1000/elapsed).toFixed(2),
          p50:pct(.5),p95:pct(.95),over50:gaps.filter(n=>n>50).length}
      }
      return {elapsedMs:Math.round(elapsed),submitted:stats(draws),capture:capture?stats(video):null,
        gpuMs:g.perf?.hasGpuSample?+g.perf.emaGpu.total.toFixed(2):null,
        visible:!document.hidden,errors:g.native?.errors??[],size:[g.canvas.width,g.canvas.height]}
    },{capture,seconds:+seconds});
    console.log(JSON.stringify(result));
    assert(result.visible&&result.submitted.frames>1&&(!capture||result.capture.frames>1));
    assert.deepEqual(result.size,[config.width,config.height]);
    assert.deepEqual([...result.errors,...errors],[])
  }
}finally{
  await browser?.close();
  await server.close()
}
