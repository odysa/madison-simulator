// Aggregate matched route intervals. Never average FPS or merge percentiles.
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
export function aggregate(run,frames){
  assert.equal(run.active,run.requested);
  assert.equal(run.fallback,false);
  assert.deepEqual(run.errors,[]);
  assert(run.routes.length);
  for(const row of run.routes){
    assert.equal(row.intervalsMs.length,frames);
    assert(row.intervalsMs.every(ms=>Number.isFinite(ms)&&ms>0));
    assert.equal(row.raw.renderWallMs.length,frames);
    assert.equal(row.raw.threeRenderMs.length,frames);
    assert.equal(row.raw.calls.length,frames)
  }
  const frameMs=summary(run.routes.flatMap(s=>s.intervalsMs));
  const metric=key=>summary(run.routes.flatMap(s=>s.raw[key]));
  const gpuMs=metric('gpuMs');
  return {fps:1000/frameMs.mean,frameMs,over50ms:run.routes.reduce((t,s)=>t+s.over50ms,0),
    renderWallMs:metric('renderWallMs'),threeRenderMs:metric('threeRenderMs'),
    gpuMs:gpuMs?.n===frameMs.n?gpuMs:null,draws:metric('calls'),
    maxSceneGeometryMiB:Math.max(...run.routes.map(s=>s.geometryBufferBytes))/1048576,
    playToGameMs:run.playToGameMs,navigationToGameMs:run.navigationToGameMs}
}

export function compare(report){
  assert.equal(report.runs.length,2);
  const ordered=['webgl','webgpu'].map(mode=>report.runs.find(run=>run.requested===mode));
  const [gl,gpu]=ordered;
  assert(gl&&gpu);
  assert.equal(gl.browser,gpu.browser);
  assert.equal(gl.software,gpu.software);
  assert.equal(gl.routes.length,gpu.routes.length);
  const results=ordered.map(run=>aggregate(run,report.frames));
  for(let i=0;i<gl.routes.length;i++){
    const a=gl.routes[i],b=gpu.routes[i];
    for(const key of ['id','drawingBuffer','quality','summerPiers','rays','sun','origin','end','wide','samples','mirror','climate','lens']){
      assert.deepEqual(a[key],b[key],a.id+' differs in '+key)
    }
    if(report.fixedStep&&a.camera){
      assert(a.camera.every((v,j)=>Math.abs(b.camera[j]-v)<=1e-6),a.id+' camera differs')
    }
    if(report.settled){
      assert.equal(a.pending,0);
      assert.equal(b.pending,0);
      assert.equal(a.tiles,b.tiles);
      for(const row of [a,b])assert(row.raw.pendingFrames.every(n=>n===0))
    }
  }
  return {stats:{webgl:results[0],webgpu:results[1]},matchedRoutes:gl.routes.map(r=>r.id)}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const report=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const comparison=compare(report);
  console.log(JSON.stringify(comparison,(_,value)=>typeof value==='number'?Number(value.toFixed(4)):value,2))
}
