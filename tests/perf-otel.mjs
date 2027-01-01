// Validates Tick/Latency metrics, automatic FPS jitter & sustained low-FPS logging,
// Chrome Trace / Perfetto export, and OpenTelemetry (OTLP/HTTP JSON) traces, metrics & logs.
import assert from 'node:assert/strict';
import {PerfProbe} from '../devtool/perf/probe.js';
import {PerfOtel,normalizeOtlpEndpoint,toOtlpAttrs} from '../devtool/perf/otel.js';

function makeProbe(options={}){
  const noop=()=>{};
  const gl={
    shaderSource:noop,attachShader:noop,compileShader:noop,linkProgram:()=>true,getProgramParameter:noop,
    bufferData:noop,bufferSubData:noop,texImage2D:noop,texSubImage2D:noop,
    getExtension:()=>null,isContextLost:()=>false,getParameter:()=>false,
  };
  const info={programs:[],render:{calls:12,triangles:4200},memory:{geometries:5,textures:3}};
  const runtime={
    renderer:{getContext:()=>gl,info},
    state:{x:10,z:20,yaw:90,mode:'walk'},
    canvas:{width:1280,height:720},
    settings:{quality:'auto',rays:'auto'},
    scale:1,q:2,software:false,compact:false,
  };
  return new PerfProbe(runtime,{quietConsole:true,...options});
}

// 1. Endpoint normalization (loopback-only security) & OTLP attribute encoding.
assert.equal(normalizeOtlpEndpoint('http://localhost:4318/'),'http://localhost:4318');
assert.equal(normalizeOtlpEndpoint('http://127.0.0.1:4318/otlp///'),'http://127.0.0.1:4318/otlp');
assert.equal(normalizeOtlpEndpoint('https://evil.example/otlp'),'','rejects non-loopback OTLP endpoints');
assert.equal(normalizeOtlpEndpoint('javascript:alert(1)'),'');
assert.equal(normalizeOtlpEndpoint('not-a-url'),'');
const attrs=toOtlpAttrs({a:'hi',b:42,c:1.5,d:true,e:null});
assert.equal(attrs.length,4);
assert.deepEqual(attrs[0],{key:'a',value:{stringValue:'hi'}});
assert.deepEqual(attrs[1],{key:'b',value:{intValue:'42'}});
assert.deepEqual(attrs[2],{key:'c',value:{doubleValue:1.5}});
assert.deepEqual(attrs[3],{key:'d',value:{boolValue:true}});

// 2. OTel transport flushes standard OTLP/HTTP JSON payloads to /v1/traces, /v1/metrics, /v1/logs.
const sent=[];
const otel=new PerfOtel({
  enabled:true,
  endpoint:'http://localhost:4318/',
  transport:async(url,body)=>{sent.push({url,body:JSON.parse(body)})},
});
assert.match(otel.traceparent(),/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
const sp=otel.startSpan('test.span',{foo:'bar'});
sp.end({done:true});
otel.recordMetricSnapshot({'madverse.fps':60,'madverse.tick.hz':60},{area:'Terrace'});
otel.emitLog('WARN','Low FPS detected',{'madverse.fps':22},sp.spanId);
await otel.flush();
assert.equal(sent.length,3,'flushes traces, metrics and logs');
assert.deepEqual(sent.map(s=>s.url),[
  'http://localhost:4318/v1/traces',
  'http://localhost:4318/v1/metrics',
  'http://localhost:4318/v1/logs',
]);
assert.equal(sent[0].body.resourceSpans[0].scopeSpans[0].spans[0].name,'test.span');
assert.equal(sent[1].body.resourceMetrics[0].scopeMetrics[0].metrics.length,2);
assert.equal(sent[2].body.resourceLogs[0].scopeLogs[0].logRecords[0].severityText,'WARN');
assert.equal(otel.exportedCount,3);

// 2b. Circuit breaker stops retrying after 3 consecutive unreachable failures.
let failAttempts=0;
const failingOtel=new PerfOtel({
  enabled:true,
  endpoint:'http://localhost:4318',
  transport:async()=>{failAttempts++;throw new Error('ECONNREFUSED')},
});
for(let i=0;i<5;i++){
  failingOtel.emitLog('WARN','retry test '+i);
  await failingOtel.flush();
}
assert.equal(failAttempts,3,'circuit breaker opens after 3 consecutive failures');
assert.equal(failingOtel.circuitOpen,true,'circuitOpen is true after 3 failures');
assert.equal(failingOtel.pendingLogs.length,0,'open circuit breaker does not queue unbounded pending logs');
failingOtel.recordSpan('after-open',10,12,{});
failingOtel.recordMetricSnapshot({'madverse.fps':60},{});
assert.equal(failingOtel.pendingSpans.length,0,'open circuit breaker does not queue pending spans');
assert.equal(failingOtel.pendingMetrics.length,0,'open circuit breaker does not queue pending metrics');

// 3. PerfProbe tracks Tick & Latency, auto-logs FPS drops (not recovery frames) & sustained low FPS,
//    and emits OTel spans/metrics/logs.
const probe=makeProbe({otelEnabled:true});
assert.equal(probe.active,true,'enabling OTel activates PerfProbe');

let now=1000;
// Warm up 10 smooth 60 FPS frames with 2.5 ms physics tick.
for(let i=0;i<10;i++){
  now+=16.67;
  probe.noteRaf(now);
  probe.noteTick(2.5,16.67);
  probe.beginFrame(now,16.67,2.5,0.5);
  probe.endFrame(now+4);
}
probe.noteLatency(28);
const snap1=probe.snapshot();
assert(snap1.tick.avgMs>=2.4&&snap1.tick.avgMs<=2.6,'tracks tick duration ms');
assert(snap1.tick.hz>=58&&snap1.tick.hz<=62,'tracks tick rate Hz');
assert(snap1.latency.frameMs>=16&&snap1.latency.frameMs<=17.5,'tracks frame latency ms');
assert.equal(snap1.latency.netRttMs,28,'tracks optional network RTT latency');

// Trigger a sharp FPS drop (60 FPS -> 20 FPS, dt = 50 ms).
now+=50;
probe.noteRaf(now);
probe.noteTick(4.0,50);
probe.beginFrame(now,50,4.0,0.5);
probe.endFrame(now+10);
assert(probe.fpsLogs.some(l=>l.kind==='fps-jitter'),'auto-logs sharp FPS drop');

// Fast recovery frame (20 FPS -> 66 FPS, dt = 15.2 ms) must NOT log as a stutter.
const beforeRecovery=probe.fpsLogs.length;
now+=3000;
probe.noteRaf(now);
probe.noteTick(1.5,15.2);
probe.beginFrame(now,15.2,1.5,0.2);
probe.endFrame(now+2);
assert.equal(probe.fpsLogs.length,beforeRecovery,'fast recovery frame is not flagged as fps-jitter');

// Sustain low FPS (< 22 FPS, dt = 48 ms) for > 2 seconds to trigger fps-low log.
for(let i=0;i<60;i++){
  now+=48;
  probe.noteRaf(now);
  probe.noteTick(5.0,48);
  probe.beginFrame(now,48,5.0,0.5);
  probe.endFrame(now+12);
}
assert(probe.fpsLogs.some(l=>l.kind==='fps-low'),'auto-logs sustained low FPS');
const otelExport=probe.otel.export();
assert(otelExport.stats.spans>0,'records OTel spans for anomalies/stutters');
assert(otelExport.stats.metrics>0,'records periodic OTel metrics');
assert(otelExport.stats.logs>0,'records OTel logs for FPS anomalies');

// 4. Chrome Trace / Perfetto profile export produces valid traceEvents.
probe.startCapture('Test Profile');
for(let i=0;i<3;i++){
  now+=16.67;
  probe.noteTick(2.1,16.67);
  probe.beginFrame(now,16.67,2.1,0.4);
  probe.endFrame(now+3);
}
const cap=probe.stopCapture({includeFrames:true,inspect:false});
const trace=probe.exportChromeTrace(cap);
assert.equal(trace.displayTimeUnit,'ms');
assert(trace.traceEvents.some(e=>e.cat==='frame'),'trace includes frame events');
assert(trace.traceEvents.some(e=>e.cat==='cpu'),'trace includes CPU phase events');
assert(trace.traceEvents.some(e=>e.cat==='tick'),'trace includes physics tick events');

probe.setOtel(false);
assert.equal(probe.active,false,'disabling OTel with HUD off deactivates probe cleanly');

// 5. Native WebGPU runtime (no WebGL getContext) works cleanly with PerfProbe + OTel,
//    uses non-overlapping wall-clock latest.total (not sum of overlapping Metal passes),
//    and preserves GPU timing inside Perfetto Chrome Trace captures.
const timerActivations=[];
const webgpuRuntime={
  native:{
    adapter:{vendor:'apple',description:'Apple M3'},
    timer:{
      latest:{passes:{shadow:12,scene:24,post:16},total:6.3,cpu:1.5,readback:0.9},
      setActive(on,interval){timerActivations.push([on,interval])},
    },
  },
  renderer:{info:{programs:[],render:{calls:8,triangles:2400},memory:{geometries:4,textures:2}}},
  state:{x:0,z:0,yaw:0,mode:'walk'},
  canvas:{width:1280,height:720},
  settings:{quality:'high',rays:'off'},
  scale:1,q:2,software:false,compact:false,
};
const wgProbe=new PerfProbe(webgpuRuntime,{quietConsole:true,otelEnabled:true});
assert.equal(wgProbe.gpuLabel,'WebGPU · Apple M3');
assert.equal(wgProbe.backend,'webgpu');
assert.equal(wgProbe.gpu.supported,true);
assert.equal(wgProbe.active,true);
assert.deepEqual(timerActivations,[[true,8]],'activates native timer when WebGPU probe becomes active');
wgProbe.startCapture('WebGPU Capture');
wgProbe.noteTick(1.8,16.67);
wgProbe.beginFrame(5000,16.67,1.8,0.2);
wgProbe.endFrame(5003);
assert.equal(wgProbe.hasGpuSample,true,'ingests native WebGPU GPU pass timings');
assert(Math.abs(wgProbe.emaGpu.total-6.3)<.01,'uses non-overlapping wall-clock total instead of summing overlapping passes');
const wgCap=wgProbe.stopCapture({includeFrames:true,inspect:false});
assert.equal(wgCap.frames[0].gpuTotal,6.3,'capture preserves WebGPU gpuTotal');
assert.equal(wgCap.environment.gpuTimerSupported,true,'WebGPU capture reports gpuTimerSupported');
assert.equal(wgCap.environment.backend,'webgpu','WebGPU capture reports backend');
const wgTrace=wgProbe.exportChromeTrace(wgCap);
assert(wgTrace.traceEvents.some(e=>e.cat==='gpu'),'WebGPU Perfetto trace includes GPU events');
const wgOtel=wgProbe.otel.export();
const backendAttr=wgOtel.resourceSpans[0].resource.attributes.find(a=>a.key==='madverse.backend');
assert.equal(backendAttr?.value?.stringValue,'webgpu','OTel resource tags native WebGPU backend');
wgProbe.setOtel(false);
assert.deepEqual(timerActivations,[[true,8],[false,undefined]],'deactivates native timer when WebGPU probe goes idle');
console.log('perf-otel tests passed');
