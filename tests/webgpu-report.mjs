// Aggregate paired route intervals. Never average FPS or merge percentiles.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

function summary(values){
  if(!values.length)return null;
  const sorted=values.slice().sort((a,b)=>a-b);
  const mean=values.reduce((n,m)=>n+m,0)/values.length;
  const at=p=>sorted[Math.ceil(sorted.length*p)-1];
  return {n:values.length,mean,p50:at(.5),p95:at(.95),p99:at(.99)}
}
const finite=v=>Number.isFinite(v)&&v>=0;
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function aggregate(run,frames){
  assert.equal(run.active,run.requested);
  assert.equal(run.fallback,false);
  assert.deepEqual(run.errors,[]);
  assert(run.routes.length&&Number.isSafeInteger(frames)&&frames>0);
  assert.equal(new Set(run.routes.map(r=>r.id)).size,run.routes.length,'Duplicate stop');
  assert(finite(run.playToGameMs)&&finite(run.navigationToGameMs));
  for(const row of run.routes){
    assert(row.id&&count(row.geometryBufferBytes));
    assert.equal(row.intervalsMs.length,frames);
    assert(row.intervalsMs.every(ms=>finite(ms)&&ms>0));
    for(const metric of ['renderWallMs','threeRenderMs','calls']){
      const values=row.raw[metric];
      assert.equal(values.length,frames);
      assert(values.every(metric==='calls'?n=>count(n)&&n>0:finite))
    }
    assert(row.raw.gpuMs.length<=frames&&row.raw.gpuMs.every(finite));
    assert(count(row.over50ms)&&row.over50ms<=frames);
    // Raw intervals are rounded to hundredths. A sample printed as 50
    // may lie on either side of the threshold in the unrounded trace.
    const over=x=>row.intervalsMs.filter(x).length;
    assert(over(t=>t>50)<=row.over50ms&&row.over50ms<=over(t=>t>=50))
  }
  const frameMs=summary(run.routes.flatMap(s=>s.intervalsMs));
  const metric=key=>summary(run.routes.flatMap(s=>s.raw[key]));
  const gpuMs=metric('gpuMs');
  return {fps:1000/frameMs.mean,frameMs,over50ms:run.routes.reduce((t,s)=>t+s.over50ms,0),
    renderWallMs:metric('renderWallMs'),threeRenderMs:metric('threeRenderMs'),
    gpuMs:gpuMs?.n===frameMs.n?gpuMs:null,gpuSamples:gpuMs?.n??0,draws:metric('calls'),
    maxSceneGeometryMiB:Math.max(...run.routes.map(s=>s.geometryBufferBytes))/1048576,
    playToGameMs:run.playToGameMs,navigationToGameMs:run.navigationToGameMs}
}

export function compare(report){
  assert(!report.instrumented,'Diagnostic captures are not throughput measurements');
  assert.equal(report.runs.length,2);
  const ordered=['webgl','webgpu'].map(mode=>report.runs.find(run=>run.requested===mode));
  const [gl,gpu]=ordered;
  assert(gl&&gpu);
  assert(gl.browser&&typeof gl.software==='boolean');
  assert.equal(gl.browser,gpu.browser);
  assert.equal(gl.software,gpu.software);
  assert.equal(gl.routes.length,gpu.routes.length);
  assert(!report.stops||report.stops.length===gl.routes.length,'Incomplete route set');
  const results=ordered.map(run=>aggregate(run,report.frames));
  const native=[];
  for(let i=0;i<gl.routes.length;i++){
    const a=gl.routes[i],b=gpu.routes[i];
    if(report.stops)assert.equal(a.id,report.stops[i]);
    for(const key of ['id','drawingBuffer','quality','summerPiers','rays','sun','origin','end','wide','mirror','climate','lens']){
      assert.deepEqual(a[key],b[key],a.id+' differs in '+key)
    }
    if(a.samples!==b.samples){
      assert(report.nativeMsaa&&report.quality==='high'&&a.quality===2&&a.samples===2&&b.samples===4,
        a.id+' differs in samples');
      native.push({id:a.id,webgl:a.samples,webgpu:b.samples})
    }
    if(report.fixedStep&&(a.camera||b.camera||report.settled)){
      assert(a.camera?.length===7&&b.camera?.length===7&&a.camera.every((v,j)=>Math.abs(b.camera[j]-v)<=1e-6),
        a.id+' camera differs')
    }
    if(report.settled){
      assert.equal(a.pending,0);
      assert.equal(b.pending,0);
      assert(count(a.tiles)&&a.tiles>0);
      assert.equal(a.tiles,b.tiles);
      for(const row of [a,b]){
        assert.equal(row.raw.pendingFrames.length,report.frames);
        assert(row.raw.pendingFrames.every(n=>n===0))
      }
    }
  }
  assert.equal(!!report.nativeMsaa,native.length>0);
  // Keep native High data useful, but never label different MSAA workloads
  // as a matched test or give a percentage delta across them.
  const stats={webgl:results[0],webgpu:results[1]};
  if(native.length)return {comparable:false,reason:'Native High MSAA differs',native,stats,matchedRoutes:[]};
  return {comparable:true,stats,matchedRoutes:gl.routes.map(r=>r.id)}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const report=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const comparison=compare(report);
  console.log(JSON.stringify(comparison,(_,value)=>typeof value==='number'?Number(value.toFixed(4)):value,2))
}
