import {compare} from './webgpu-report.mjs';
import assert from 'node:assert/strict';
function sample(){
  const runs=['webgl','webgpu'].map(mode=>({
    browser:'test',software:false,requested:mode,active:mode,errors:[],fallback:false,
    playToGameMs:3,navigationToGameMs:5,
    routes:['one','two'].map((id,i)=>({
      id,camera:[0,0,0,0,0,0,1],tiles:2,pending:0,samples:0,quality:1,wide:true,
      drawingBuffer:[1920,1080],geometryBufferBytes:1024,
      intervalsMs:i?[51,50]:[11,8],over50ms:i?1:0,
      raw:{renderWallMs:[6,6],threeRenderMs:[4,4],calls:[144,142],gpuMs:[7,7],pendingFrames:[0,0]}
    }))
  }));
  return {stops:['one','two'],frames:2,quality:'balanced',settled:true,fixedStep:true,runs}
}
const result=compare(sample());
assert(result.comparable);
assert.equal(result.stats.webgpu.fps,1000/30);
assert.equal(result.stats.webgl.frameMs.p95,51);
assert.equal(result.stats.webgpu.over50ms,1);
for(const mutate of [
  d=>d.instrumented=true,d=>d.runs[1].fallback=true,
  d=>d.runs[0].routes[1].camera[0]=.00011,d=>d.runs[0].routes[1].tiles++,
  d=>d.runs[1].routes[0].raw.pendingFrames.length=0,
  d=>d.runs[1].routes[0].raw.calls[0]=0,d=>d.runs[1].routes[0].raw.threeRenderMs[1]=NaN,
  d=>d.runs[1].routes[0].over50ms=2,d=>d.runs[1].routes[1].id='one',
  d=>d.runs.forEach(r=>r.routes.pop()),d=>d.runs[1].routes[1].samples=4,
  d=>d.nativeMsaa=true
]){
  const d=sample();mutate(d);assert.throws(()=>compare(d),String(mutate))
}
const partial=sample();
partial.runs[1].routes[1].raw.gpuMs.pop();
assert.equal(compare(partial).stats.webgpu.gpuMs,null);
const high=sample();
high.quality='high';high.nativeMsaa=true;
high.runs.forEach((run,i)=>run.routes.forEach(row=>{row.quality=2;row.samples=i?4:2}));
assert.equal(compare(high).comparable,false);
assert.deepEqual(compare(high).matchedRoutes,[]);
high.runs[0].routes[1].samples=0;
assert.throws(()=>compare(high));
console.log('Paired route, incomplete timer and native MSAA validations passed');
