// Test synthetic timestamps without a GPU. Collected GC events can overlap,
// nest, start outside a pass or refer to a different thread or process.
import assert from 'node:assert/strict';
import {slowSamples} from '../devtool/wasm/slow-samples.mjs';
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
// A gap between two profile ticks is not time spent in a JS function.
// Check out-of-order ticks, half-open boundaries, gap-only samples and
// stripping local paths and URLs before results are written to disk.
const slow={key:'pr',scenarios:[{id:'state',samples:{pr:[70,50,51]}}]};
const events={traceEvents:[]};
for(const [i,a,b] of [[0,10000,80000],[1,90000,140000],[2,150000,201000]]){
  for(const [name,ts] of [['start',a],['end',b]]){
    events.traceEvents.push({ph:'I',ts,name:'madverse/'+name+'/state/pr/'+i})
  }
}
const profile={startTime:100,endTime:205000,nodes:[
  {id:1,callFrame:{url:'http://local/src/batch.js?t=205',functionName:'copy'}},
  {id:2,callFrame:{url:'wasm://wasm/abcde',functionName:'wasm-function[57]'}}
],samples:[1,1,2,1,1,1],timeDeltas:[9000,900,12000,-1000,59000,700]};
slowSamples(events,slow,profile);
assert.deepEqual(slow.scenarios[0].slow,[
  {index:0,hits:3,maxGapMs:58,top:[['batch.js copy',2],['(wasm)',1]]},
  {index:2,hits:0,maxGapMs:51,top:[]}
]);
assert.throws(()=>slowSamples(events,slow,{...profile,startTime:10001}),/Out-of-range/);
assert.throws(()=>slowSamples(events,slow,{...profile,endTime:200500}),/Out-of-range/);
assert.throws(()=>slowSamples(events,slow,{...profile,samples:[]}),/Missing/);
assert.throws(()=>slowSamples(events,slow,{...profile,nodes:[]}),/Invalid/);
console.log('Verified frame CPU timestamps, GC overlap, slow update profiles and rejection of invalid traces');
