// Test synthetic timestamps without a GPU. Collected GC events can overlap,
// nest, start outside a pass or refer to a different thread or process.
import assert from 'node:assert/strict';
import {addCpuTimes} from '../devtool/wasm/trace.mjs';
import {measureFrameStages} from '../devtool/wasm/frame-stages.mjs';
const traceEvents=[];
function mark(name,ts,tts){
  traceEvents.push({name:'madverse/'+name+'/state/pr/0',ph:'I',pid:5,tid:3,ts,tts})
}
mark('start',100,10);mark('pass/start/stream',110,16);
mark('pass/end/stream',120,22);mark('pass/start/world',130,25);
mark('pass/end/world',170,40);mark('end',200,56);
const gc=(ts,dur,tid=3,pid=5)=>traceEvents.push({name:'V8.GC_MARK',ph:'X',ts,dur,tid,pid});
gc(0,112);gc(121,4);gc(110,10);gc(112,7);gc(180,50);gc(120,51,4);gc(120,50,3,7);
const run={key:'pr',scenarios:[{id:'state',samples:{pr:[.1]}}]};
const frames=events=>measureFrameStages({traceEvents:events},run,['stream','world']);
addCpuTimes(run,{traceEvents});
frames(traceEvents);
const [{threadCpu,phases}]=run.scenarios;
assert.equal(threadCpu.samples.pr[0],.046);
assert.deepEqual(phases,[{cpu:{stream:.006,world:.015,other:.025},wall:{stream:.01,world:.04},gcOverlapMs:.044}]);
assert.throws(()=>frames([...traceEvents,traceEvents[2]]),/Duplicate/);
assert.throws(()=>frames(traceEvents.filter((_,i)=>i!==2)),/Missing/);
assert.throws(()=>frames(traceEvents.map((e,i)=>i===2?{...e,tid:4}:e)),/Missing/);
assert.throws(()=>frames(traceEvents.map((e,i)=>i===3?{...e,tts:41}:e)),/Missing/);
assert.throws(()=>frames(traceEvents.map((e,i)=>i===2?{...e,tts:54}:e)),/Overlap/);
console.log('Verified per-pass CPU timestamps, GC overlap and rejection of invalid traces');
