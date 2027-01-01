// Lightweight standards-compliant OpenTelemetry (OTel) debug telemetry module.
// Produces W3C Trace Context IDs and OTLP/HTTP JSON v1 payloads (traces, metrics, logs).
// Works both with a local/remote OTLP collector (e.g. http://localhost:4318) and
// standalone in-memory/console debug mode with zero external dependencies.

const MAX_SPANS=120;
const MAX_METRICS=60;
const MAX_LOGS=120;
const MAX_CONSECUTIVE_FAILURES=3;
const LOOPBACK_HOST=/^(localhost|127\.0\.0\.1|\[::1\]|::1)$/i;

export function randomHex(bytes){
  const buf=new Uint8Array(bytes);
  if(typeof crypto!=='undefined'&&crypto.getRandomValues){
    crypto.getRandomValues(buf);
  }else{
    for(let i=0;i<bytes;i++)buf[i]=Math.floor(Math.random()*256);
  }
  let out='';
  for(let i=0;i<bytes;i++)out+=buf[i].toString(16).padStart(2,'0');
  return out;
}

export function toOtlpValue(v){
  if(typeof v==='boolean')return {boolValue:v};
  if(typeof v==='number'){
    if(Number.isInteger(v))return {intValue:String(v)};
    return {doubleValue:Number.isFinite(v)?v:0};
  }
  return {stringValue:String(v??'')};
}

export function toOtlpAttrs(obj){
  if(!obj)return [];
  const out=[];
  for(const [key,val] of Object.entries(obj)){
    if(val===undefined||val===null)continue;
    out.push({key,value:toOtlpValue(val)});
  }
  return out;
}

export function normalizeOtlpEndpoint(raw){
  if(!raw||typeof raw!=='string')return '';
  const trimmed=raw.trim();
  if(!trimmed)return '';
  try{
    const url=new URL(trimmed);
    if(url.protocol!=='http:'&&url.protocol!=='https:')return '';
    // Restrict OTLP HTTP export to loopback collectors only to prevent
    // accidental or crafted-link exfiltration to third-party origins.
    if(!LOOPBACK_HOST.test(url.hostname))return '';
    return url.origin+url.pathname.replace(/\/+$/,'');
  }catch{
    return '';
  }
}

const SEVERITY={
  INFO:{num:9,text:'INFO'},
  WARN:{num:13,text:'WARN'},
  ERROR:{num:17,text:'ERROR'},
};

export class PerfOtel{
  constructor({serviceName='madverse-client',version='dev',endpoint='',enabled=false,resourceAttrs={},transport=null}={}){
    this.serviceName=serviceName;
    this.version=version;
    this.endpoint=normalizeOtlpEndpoint(endpoint);
    this.enabled=!!enabled;
    this.resourceAttrs=resourceAttrs;
    this.transport=transport;
    this.traceId=randomHex(16);
    this.rootSpanId=randomHex(8);
    this.spans=[];
    this.metrics=[];
    this.logs=[];
    this.pendingSpans=[];
    this.pendingMetrics=[];
    this.pendingLogs=[];
    this.exportedCount=0;
    this.failedCount=0;
    this.consecutiveFailures=0;
    this.circuitOpen=false;
    this.lastError=null;
    this.flushTimer=0;
    this.clockOriginMs=Date.now()-(typeof performance!=='undefined'?performance.now():0);
  }

  setEnabled(enabled){
    this.enabled=!!enabled;
    if(!this.enabled&&this.flushTimer){clearTimeout(this.flushTimer);this.flushTimer=0}
  }

  setEndpoint(raw){
    this.endpoint=normalizeOtlpEndpoint(raw);
    this.consecutiveFailures=0;
    this.circuitOpen=false;
    this.lastError=null;
  }

  setResourceAttrs(attrs){
    this.resourceAttrs={...this.resourceAttrs,...attrs};
  }

  traceparent(spanId=this.rootSpanId){
    return `00-${this.traceId}-${spanId}-${this.enabled?'01':'00'}`;
  }

  resource(){
    return {
      attributes:toOtlpAttrs({
        'service.name':this.serviceName,
        'service.version':this.version,
        ...this.resourceAttrs,
      }),
    };
  }

  scope(){
    return {name:'madverse.perf',version:'1.0.0'};
  }

  perfToUnixNano(perfMs){
    const wall=Number.isFinite(perfMs)?this.clockOriginMs+perfMs:Date.now();
    return `${Math.max(0,Math.round(wall))}000000`;
  }

  startSpan(name,attrs={}){
    const spanId=randomHex(8);
    const startPerf=typeof performance!=='undefined'?performance.now():Date.now();
    return {
      traceId:this.traceId,
      spanId,
      traceparent:this.traceparent(spanId),
      end:(endAttrs={},status='OK')=>{
        const endPerf=typeof performance!=='undefined'?performance.now():Date.now();
        return this.recordSpan(name,startPerf,endPerf,{...attrs,...endAttrs},status,spanId);
      },
    };
  }

  recordSpan(name,startPerf,endPerf,attrs={},status='OK',spanId=randomHex(8)){
    if(!this.enabled)return null;
    const span={
      traceId:this.traceId,
      spanId,
      parentSpanId:this.rootSpanId,
      name,
      kind:1,
      startTimeUnixNano:this.perfToUnixNano(startPerf),
      endTimeUnixNano:this.perfToUnixNano(Math.max(startPerf,endPerf)),
      attributes:toOtlpAttrs(attrs),
      status:status==='ERROR'?{code:2,message:String(attrs.message||name)}:{code:1},
    };
    this.spans.push(span);
    if(this.spans.length>MAX_SPANS)this.spans.shift();
    if(this.endpoint&&!this.circuitOpen){
      this.pendingSpans.push(span);
      this.scheduleFlush();
    }
    return span;
  }

  recordMetricSnapshot(values,attrs={},perfMs=undefined){
    if(!this.enabled)return null;
    const timeUnixNano=this.perfToUnixNano(perfMs);
    const dataAttrs=toOtlpAttrs(attrs);
    const metrics=[];
    for(const [name,val] of Object.entries(values)){
      if(val==null||!Number.isFinite(val))continue;
      metrics.push({
        name,
        unit:name.endsWith('_ms')?'ms':name.endsWith('.hz')?'Hz':'1',
        gauge:{
          dataPoints:[{
            timeUnixNano,
            asDouble:Number(val.toFixed(3)),
            attributes:dataAttrs,
          }],
        },
      });
    }
    if(!metrics.length)return null;
    const batch={timeUnixNano,metrics};
    this.metrics.push(batch);
    if(this.metrics.length>MAX_METRICS)this.metrics.shift();
    if(this.endpoint&&!this.circuitOpen){
      this.pendingMetrics.push(...metrics);
      this.scheduleFlush();
    }
    return batch;
  }

  emitLog(level,body,attrs={},spanId=this.rootSpanId,perfMs=undefined){
    if(!this.enabled)return null;
    const sev=SEVERITY[level]||SEVERITY.INFO;
    const rec={
      timeUnixNano:this.perfToUnixNano(perfMs),
      severityNumber:sev.num,
      severityText:sev.text,
      body:{stringValue:String(body)},
      attributes:toOtlpAttrs(attrs),
      traceId:this.traceId,
      spanId,
    };
    this.logs.push(rec);
    if(this.logs.length>MAX_LOGS)this.logs.shift();
    if(this.endpoint&&!this.circuitOpen){
      this.pendingLogs.push(rec);
      this.scheduleFlush();
    }
    return rec;
  }

  scheduleFlush(){
    if(this.flushTimer||!this.endpoint||this.circuitOpen)return;
    this.flushTimer=setTimeout(()=>{
      this.flushTimer=0;
      this.flush();
    },3000);
  }

  async send(path,payload,keepalive=false){
    const url=this.endpoint+path;
    const body=JSON.stringify(payload);
    try{
      if(this.transport){
        await this.transport(url,body,keepalive);
      }else{
        if(typeof fetch!=='function')return;
        const res=await fetch(url,{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body,
          keepalive,
        });
        if(!res.ok)throw new Error(`HTTP ${res.status}`);
      }
      this.exportedCount++;
      this.consecutiveFailures=0;
      this.circuitOpen=false;
      this.lastError=null;
    }catch(err){
      this.failedCount++;
      this.consecutiveFailures++;
      this.lastError=String(err?.message||err);
      if(this.consecutiveFailures>=MAX_CONSECUTIVE_FAILURES){
        this.circuitOpen=true;
        this.pendingSpans.length=0;
        this.pendingMetrics.length=0;
        this.pendingLogs.length=0;
      }
    }
  }

  async flush(keepalive=false,force=false){
    if(this.flushTimer){clearTimeout(this.flushTimer);this.flushTimer=0}
    if(!this.endpoint)return false;
    if(this.circuitOpen&&!force)return false;
    if(force){this.circuitOpen=false;this.consecutiveFailures=0}
    const resource=this.resource(),scope=this.scope();
    const jobs=[];
    if(this.pendingSpans.length){
      const spans=this.pendingSpans.splice(0);
      jobs.push(this.send('/v1/traces',{resourceSpans:[{resource,scopeSpans:[{scope,spans}]}]},keepalive));
    }
    if(this.pendingMetrics.length){
      const metrics=this.pendingMetrics.splice(0);
      jobs.push(this.send('/v1/metrics',{resourceMetrics:[{resource,scopeMetrics:[{scope,metrics}]}]},keepalive));
    }
    if(this.pendingLogs.length){
      const logRecords=this.pendingLogs.splice(0);
      jobs.push(this.send('/v1/logs',{resourceLogs:[{resource,scopeLogs:[{scope,logRecords}]}]},keepalive));
    }
    if(!jobs.length)return false;
    await Promise.all(jobs);
    return true;
  }

  export(){
    const resource=this.resource(),scope=this.scope();
    return {
      traceId:this.traceId,
      traceparent:this.traceparent(),
      enabled:this.enabled,
      endpoint:this.endpoint||null,
      stats:{
        spans:this.spans.length,
        metrics:this.metrics.length,
        logs:this.logs.length,
        exported:this.exportedCount,
        failed:this.failedCount,
        circuitOpen:this.circuitOpen,
        lastError:this.lastError,
      },
      resourceSpans:[{resource,scopeSpans:[{scope,spans:this.spans.slice()}]}],
      resourceMetrics:[{resource,scopeMetrics:[{scope,metrics:this.metrics.flatMap(b=>b.metrics)}]}],
      resourceLogs:[{resource,scopeLogs:[{scope,logRecords:this.logs.slice()}]}],
    };
  }

  clear(){
    this.spans.length=0;
    this.metrics.length=0;
    this.logs.length=0;
    this.pendingSpans.length=0;
    this.pendingMetrics.length=0;
    this.pendingLogs.length=0;
  }
}
