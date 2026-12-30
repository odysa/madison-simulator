#!/usr/bin/env node
/**
 * Local performance analyzer for Madverse.
 *
 * Drives a real browser against a Madverse dev server or a profiling build,
 * captures structured per-pass CPU/GPU timings, shader compilation events,
 * streaming/BVH spikes, and frustum geometry hotspots via window.__madversePerf,
 * and outputs a concise bottleneck report (text or JSON).
 *
 * Examples:
 *   node devtool/perf/analyze.mjs --url http://localhost:5173/ --spots terrace,lakeshore
 *   node devtool/perf/analyze.mjs --spots lakeshore --mode bike --duration 5 --walk 4 --quality high --rt on
 *   node devtool/perf/analyze.mjs --spots terrace,bascom --json --out perf-report.json
 */
import {writeFileSync,readFileSync,readdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';
import {resolveDestination} from '../../src/destinations.js';
import {VENUES} from '../../src/dining.js';

function parseArgs(argv){
  const opts={
    url:process.env.URL||'http://localhost:5173/',
    spots:['terrace'],
    mode:'walk',
    quality:'balanced',
    rt:'auto',
    light:'morning',
    duration:3.5,
    warmup:1.5,
    walk:0,
    pan:false,
    width:1280,
    height:720,
    json:false,
    frames:false,
    hud:false,
    headed:false,
    logs:null,
    out:null,
    chrome:process.env.CHROME||null,
  };
  for(let i=0;i<argv.length;i++){
    const a=argv[i],next=()=>{
      const value=argv[++i];
      if(!value||value.startsWith('--'))throw Error('Missing value for '+a);
      return value;
    };
    if(a==='--url')opts.url=next();
    else if(a==='--spots'||a==='--spot')opts.spots=next().split(',').map(s=>s.trim()).filter(Boolean);
    else if(a==='--mode')opts.mode=next();
    else if(a==='--quality')opts.quality=next();
    else if(a==='--rt')opts.rt=next();
    else if(a==='--light')opts.light=next();
    else if(a==='--duration')opts.duration=Number(next());
    else if(a==='--warmup')opts.warmup=Number(next());
    else if(a==='--walk')opts.walk=Number(next());
    else if(a==='--pan')opts.pan=true;
    else if(a==='--width')opts.width=Number(next());
    else if(a==='--height')opts.height=Number(next());
    else if(a==='--json')opts.json=true;
    else if(a==='--frames')opts.frames=true;
    else if(a==='--hud')opts.hud=true;
    else if(a==='--headed')opts.headed=true;
    else if(a==='--logs'){
      const nxt=argv[i+1];
      if(nxt&&!nxt.startsWith('-')){opts.logs=next()}
      else opts.logs='devtool/perf/logs';
    }
    else if(a==='--out')opts.out=next();
    else if(a==='--chrome')opts.chrome=next();
    else if(a==='-h'||a==='--help'){
      console.log(`Usage: node devtool/perf/analyze.mjs [options]
  --url <url>          Vite dev or perf preview URL (default: $URL or http://localhost:5173/)
  --spots <list>       Comma-separated start IDs (default: terrace; e.g. terrace,lakeshore,bascom)
  --mode <mode>        walk | bike | recumbent | kayak | sail (default: walk)
  --quality <q>        auto | performance | balanced | high (default: balanced)
  --rt <mode>          auto | on | off (default: auto)
  --light <preset>     morning | afternoon (default: morning)
  --warmup <sec>       Seconds to settle before capture (default: 1.5)
  --duration <sec>     Seconds to capture per spot (default: 3.5)
  --walk <sec>         Hold W at the start, capped at the capture duration
  --pan                Rotate camera (hold E) briefly during capture
  --width <px>         Viewport width (default: 1280)
  --height <px>        Viewport height (default: 720)
  --hud                Also show visual HUD overlay while profiling
  --headed             Run visible Chrome window instead of headless
  --logs [dir]         Aggregate accumulated spike logs (default: devtool/perf/logs) without launching Chrome
  --json               Print JSON report to stdout
  --frames             Include per-frame raw array in JSON output
  --out <path>         Write JSON report to file
  --chrome <path>      Explicit Chromium/Chrome binary (or $CHROME)`);
      process.exit(0);
    }else throw Error('Unknown option '+a+'. Run with --help for usage.');
  }
  if(!opts.spots.length)throw Error('--spots needs a start ID.');
  for(const [key,values] of Object.entries({mode:['walk','bike','recumbent','kayak','sail'],
    quality:['auto','performance','balanced','high'],rt:['auto','on','off'],light:['morning','afternoon']})){
    if(!values.includes(opts[key]))throw Error('Invalid --'+key+'. Choose '+values.join(', ')+'.');
  }
  for(const key of ['width','height']){
    if(!Number.isInteger(opts[key])||opts[key]<1)throw Error('--'+key+' must be a positive integer.');
  }
  for(const key of ['duration','walk','warmup']){
    if(!Number.isFinite(opts[key])||opts[key]<0)throw Error('--'+key+' must be a nonnegative number of seconds.');
  }
  if(opts.duration<.001)throw Error('--duration must be at least 0.001 seconds.');
  opts.walk=Math.min(opts.walk,opts.duration);
  return opts;
}

function findChrome(explicit){
  if(explicit)return explicit;
  const candidates=[
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ];
  return candidates.find(p=>existsSync(p))||undefined;
}

function fmtNum(n){
  if(n>=1e6)return (n/1e6).toFixed(2)+'M';
  if(n>=1e3)return (n/1e3).toFixed(1)+'k';
  return String(Math.round(n));
}

function formatTextReport(report){
  const lines=[];
  lines.push(`# Madverse Performance Analysis`);
  lines.push(`Requested ${report.url} | Quality ${report.config.quality} | RT ${report.config.rt} | Mode ${report.config.mode} | Light ${report.config.light}`);
  for(const s of report.spots){
    const env=s.environment;
    lines.push('');
    const quality=['performance','balanced','high'][env.effectiveQuality]??env.effectiveQuality;
    lines.push(`## ${s.origin} (requested ${s.spot})`);
    lines.push(`${env.gpuShort}${env.software?' [SOFTWARE]':''} | ${env.resolution[0]}x${env.resolution[1]} | scale=${env.scale} | ${quality} | ${env.position.mode} | RT at end=${env.raysActive?'on':'off'} | ${s.durationMs} ms captured`);
    lines.push(`- Pacing: ${s.fps} FPS | frame avg ${s.frameMs.avg}ms, p50 ${s.frameMs.p50}ms, p95 ${s.frameMs.p95}ms, max ${s.frameMs.max}ms (${s.frameCount} frames; >16.7ms: ${s.frameMs.over16ms}, >33.3ms: ${s.frameMs.over33ms})`);
    const cpuParts=Object.entries(s.cpuMs.byPhase).map(([k,v])=>`${k}=${v}ms`).join(', ');
    lines.push(`- CPU: avg ${s.cpuMs.avg}ms, p95 ${s.cpuMs.p95}ms, max ${s.cpuMs.max}ms | ${cpuParts}`);
    if(s.gpuMs){
      if(s.gpuMs.byPass){
        const gpuParts=Object.entries(s.gpuMs.byPass).map(([k,v])=>`${k}=${v}ms`).join(', ');
        lines.push(`- GPU (per pass, ${s.gpuMs.samples} samples): avg ${s.gpuMs.avg}ms, p95 ${s.gpuMs.p95}ms, max ${s.gpuMs.max}ms | ${gpuParts}`);
      }else{
        const subParts=Object.entries(s.cpuMs.byPassSubmission).map(([k,v])=>`${k}=${v}ms`).join(', ');
        lines.push(`- GPU (whole frame, ${s.gpuMs.samples} samples): avg ${s.gpuMs.avg}ms, p95 ${s.gpuMs.p95}ms, max ${s.gpuMs.max}ms | CPU pass submit: ${subParts}`);
      }
    }else{
      const subParts=Object.entries(s.cpuMs.byPassSubmission).map(([k,v])=>`${k}=${v}ms`).join(', ');
      lines.push(`- GPU: ${env.gpuTimerSupported?'no completed timer samples':'timer query unavailable'} | CPU pass submit: ${subParts}`);
    }
    lines.push(`- Geometry: ${s.render.avgCalls} calls (M:${s.render.byPassCalls.main} S:${s.render.byPassCalls.shadow} R:${s.render.byPassCalls.reflect}), ${fmtNum(s.render.avgTris)} tris (M:${fmtNum(s.render.byPassTris.main)} S:${fmtNum(s.render.byPassTris.shadow)} R:${fmtNum(s.render.byPassTris.reflect)})`);
    lines.push(`- Shaders: ${s.shaders.programsEnd} programs | during capture: ${s.shaders.linksDuringCapture} links (${s.shaders.compileMsDuringCapture}ms${s.shaders.compiledTags.length?': '+s.shaders.compiledTags.join(', '):''}) | while profiling: ${s.shaders.totalSessionLinks} links (${s.shaders.totalSessionCompileMs}ms)`);
    lines.push(`- Uploads: ~${fmtNum(s.uploads.totalBytes)} bytes | CPU submission ${s.uploads.totalMs}ms`);
    lines.push(`- Streaming: active B:${s.streaming.buildings} T:${s.streaming.trees} G:${s.streaming.ground} (L0:${s.streaming.lod0}) | built during capture: ${s.streaming.tilesBuiltDuringCapture.length}${s.streaming.tilesBuiltDuringCapture.length?' ('+s.streaming.tilesBuiltDuringCapture.slice(0,6).join(', ')+')':''}`);
    if(s.inspectView?.top?.length){
      const topStr=s.inspectView.top.slice(0,5).map(g=>`${g.name} ${fmtNum(g.tris)} (${g.sharePct}%, ${g.calls}dc)`).join(' | ');
      lines.push(`- Top visible chunks (${fmtNum(s.inspectView.totalVisibleTris)} tris): ${topStr}`);
    }
    if(s.spikes.length){
      lines.push(`- First ${Math.min(5,s.spikes.length)} recorded spikes`);
      for(const sp of s.spikes.slice(0,5)){
        lines.push(`  * [${sp.tag}] ${sp.dtMs}ms @ t=${sp.t}ms pos=[${sp.pos.join(',')}] — ${sp.detail}`);
      }
    }
    if(env.software||s.frameCount<30){
      lines.push('- Short or software-rendered sample. Recheck any findings with a longer hardware run.');
    }
    lines.push('- Diagnostic hints');
    for(const f of s.findings){
      lines.push(`  * [${f.severity.toUpperCase()}] ${f.category}: ${f.message}`);
    }
  }
  return lines.join('\n');
}

async function profileSpot(browser,opts,spot){
  const page=await browser.newPage({viewport:{width:opts.width,height:opts.height}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const url=new URL(opts.url);
  url.searchParams.set('start',spot);
  url.searchParams.set('mode',opts.mode);
  url.searchParams.set('quality',opts.quality);
  url.searchParams.set('rt',opts.rt);
  url.searchParams.set('light',opts.light);
  if(opts.hud)url.searchParams.set('perf','1');

  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  // Starting a visit can be what initializes the probe. The button's label
  // changes with network availability, so wait for the stable game elements.
  await page.locator('#play').click({timeout:90000});
  const ready=await page.waitForSelector('#hud:visible, #panel[open]',{timeout:240000});
  if(await ready.getAttribute('id')!=='hud')throw Error('Could not start '+spot+'. '+await ready.innerText());
  await page.locator('#loading').waitFor({state:'hidden',timeout:60000});
  const origin=await page.locator('#origin').textContent();
  if(!await page.evaluate(()=>typeof window.__madversePerf?.startCapture==='function')){
    throw Error('This build has no profiler. Run npm run dev or build and preview with --mode perf, then pass --url for that server.');
  }
  if(origin!==resolveDestination(spot,VENUES).name)throw Error('Requested '+spot+' but the game started at '+origin+'. Check your URL and build.');
  if(opts.warmup)await page.waitForTimeout(Math.round(opts.warmup*1000));
  const first=await page.evaluate(label=>{
    const api=window.__madversePerf;
    const count=api.sessionLog().summary.renderedFrames;
    api.startCapture(label);
    return count;
  },spot);
  const totalMs=Math.round(opts.duration*1000);
  const walkMs=Math.min(totalMs,Math.round(opts.walk*1000));
  if(walkMs>0){
    await page.keyboard.down('KeyW');
    if(opts.pan)await page.keyboard.down('KeyE');
    await page.waitForTimeout(walkMs);
    if(opts.pan)await page.keyboard.up('KeyE');
    await page.keyboard.up('KeyW');
  }else if(opts.pan){
    await page.keyboard.down('KeyE');
    await page.waitForTimeout(Math.min(totalMs,1500));
    await page.keyboard.up('KeyE');
  }
  const remaining=totalMs-(walkMs>0?walkMs:opts.pan?Math.min(totalMs,1500):0);
  if(remaining>0)await page.waitForTimeout(remaining);

  // Software rendering can skip every draw in a short capture. Wait for at
  // least two rendered frames and report actual elapsed time, even on a slow GPU.
  await page.waitForFunction(start=>window.__madversePerf.sessionLog().summary.renderedFrames>=start+2,
    first,{timeout:90000,polling:500});
  const summary=await page.evaluate(includeFrames=>window.__madversePerf.stopCapture({includeFrames,inspect:true}),opts.frames);
  await page.close();
  if(errors.length)throw Error('Page errors at '+spot+': '+errors.join('\n'));
  return {spot,origin,errors,...summary};
}

function analyzeLogs(dirPath){
  const abs=resolve(dirPath);
  if(!existsSync(abs))throw Error('Log directory does not exist: '+dirPath);
  const files=readdirSync(abs).filter(f=>f.endsWith('.json')).sort();
  const byCommit=Object.create(null),byDevice=Object.create(null),byTag=Object.create(null),byLocation=Object.create(null);
  const allSpikes=[];
  let sessions=0,totalSpikes=0;
  for(const f of files){
    let data;
    try{data=JSON.parse(readFileSync(join(abs,f),'utf8'))}catch{continue}
    if(data?.schemaVersion!==1||!Array.isArray(data.spikes))continue;
    sessions++;
    const commit=data.game?.commitShort||'unknown';
    const dev=`${data.device?.gpu||'unknown'} (${data.device?.os||'?'})`;
    for(const sp of data.spikes){
      if(!Number.isFinite(sp?.dtMs)||!sp.tag)continue;
      const count=Number.isSafeInteger(sp.count)&&sp.count>0?sp.count:1;
      totalSpikes+=count;
      byCommit[commit]=(byCommit[commit]||0)+count;
      byDevice[dev]=(byDevice[dev]||0)+count;
      byTag[sp.tag]=(byTag[sp.tag]||0)+count;
      const loc=sp.location?.area||'Unknown';
      const entry=byLocation[loc]||{area:loc,count:0,maxDtMs:0,tags:Object.create(null)};
      entry.count+=count;
      if(sp.dtMs>entry.maxDtMs)entry.maxDtMs=sp.dtMs;
      entry.tags[sp.tag]=(entry.tags[sp.tag]||0)+count;
      byLocation[loc]=entry;
      allSpikes.push({
        file:f,commit,device:dev,count,
        dtMs:sp.dtMs,tag:sp.tag,title:sp.title,detail:sp.detail,
        location:sp.location,compileMs:sp.compileMs,uploadKB:sp.uploadKB,
      });
    }
  }
  allSpikes.sort((a,b)=>b.dtMs-a.dtMs);
  return {
    dir:dirPath,sessions,totalSpikes,keptEntries:allSpikes.length,
    byCommit,byDevice,byTag,
    byLocation:Object.values(byLocation).sort((a,b)=>b.count-a.count).slice(0,12),
    worstSpikes:allSpikes.slice(0,12),
  };
}

function formatLogsReport(r){
  const lines=[`# Madverse Accumulated Spike Telemetry (${r.dir})`];
  lines.push(`Sessions: ${r.sessions} | Retained spikes: ${r.totalSpikes} in ${r.keptEntries} entries`);
  if(!r.totalSpikes){lines.push('No spikes logged yet.');return lines.join('\n')}
  lines.push(`- By cause: ${Object.entries(r.byTag).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}=${v}`).join(', ')}`);
  lines.push(`- By commit: ${Object.entries(r.byCommit).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}=${v}`).join(', ')}`);
  lines.push(`- By device: ${Object.entries(r.byDevice).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}=${v}`).join(', ')}`);
  lines.push(`- Top locations:`);
  for(const l of r.byLocation.slice(0,8)){
    const tStr=Object.entries(l.tags).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}:${v}`).join(', ');
    lines.push(`  * ${l.area}: ${l.count} spikes (max ${l.maxDtMs}ms; ${tStr})`);
  }
  lines.push(`- Worst spikes:`);
  for(const s of r.worstSpikes.slice(0,8)){
    const loc=s.location?`${s.location.area} [${s.location.x},${s.location.z} yaw=${s.location.yaw} ${s.location.mode}]`:'';
    lines.push(`  * ${s.dtMs}ms ×${s.count} [${s.tag}] ${s.title} — ${s.detail} @ ${loc} (${s.commit}, ${s.device})`);
  }
  return lines.join('\n');
}

async function main(){
  const opts=parseArgs(process.argv.slice(2));
  if(opts.logs){
    const summary=analyzeLogs(opts.logs);
    if(opts.out)writeFileSync(opts.out,JSON.stringify(summary,null,2)+'\n');
    if(opts.json)console.log(JSON.stringify(summary,null,2));
    else console.log(formatLogsReport(summary));
    return;
  }
  for(const spot of opts.spots)if(!resolveDestination(spot,VENUES)){
    throw Error('Unknown start ID '+spot+'. See src/places.js for examples.');
  }
  const url=new URL(opts.url);
  url.hash=''; // Always start a solo run, including when given a shared link.
  opts.url=url.href;
  const executablePath=findChrome(opts.chrome);
  const browser=await chromium.launch({
    executablePath,
    headless:!opts.headed,
    args:['--enable-webgl','--disable-dev-shm-usage',
      ...(['localhost','127.0.0.1','[::1]'].includes(url.hostname)?['--enable-unsafe-swiftshader']:[])],
  });
  try{
    const results=[];
    for(const spot of opts.spots){
      results.push(await profileSpot(browser,opts,spot));
    }
    const report={
      generatedAt:new Date().toISOString(),
      url:url.origin+url.pathname,
      config:{
        spots:opts.spots,mode:opts.mode,quality:opts.quality,rt:opts.rt,
        light:opts.light,warmupSec:opts.warmup,durationSec:opts.duration,
        walkSec:opts.walk,pan:opts.pan,viewport:[opts.width,opts.height],
        hud:opts.hud||url.searchParams.get('perf')==='1',
      },
      spots:results,
    };
    if(opts.out)writeFileSync(opts.out,JSON.stringify(report,null,2)+'\n');
    if(opts.json)console.log(JSON.stringify(report,null,2));
    else console.log(formatTextReport(report));
  }finally{
    await browser.close();
  }
}

main().catch(err=>{console.error(err.message);process.exitCode=1});
