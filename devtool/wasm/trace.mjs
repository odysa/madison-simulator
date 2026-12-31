import {summarize} from './timing.mjs';

// Chromium blink.user_timing events carry a per-thread CPU clock in µs.
// Pair marks on the same thread. Missing CPU clocks must never be replaced
// by elapsed times. A Worker can have its own clock origin.
export function addCpuTimes(report,trace){
  const marks=new Map();
  for(const event of trace.traceEvents){
    if(event.name.startsWith('madverse/')&&event.ph==='I')marks.set(event.name,event);
  }
  function samples(id,wall,units=1){
    const raw={};
    for(const [key,measurements] of Object.entries(wall)){
      raw[key]=measurements.map((_,i)=>{
        const name='/'+id+'/'+key+'/'+i;
        const a=marks.get('madverse/start'+name),b=marks.get('madverse/end'+name);
        if(a?.tid!==b?.tid||a?.pid!==b?.pid||!Number.isFinite(a?.tts)||!Number.isFinite(b?.tts)||b.tts<a.tts)
          throw Error('Missing or invalid thread CPU marks '+name);
        return (b.tts-a.tts)/1000/units;
      });
    }
    return {stats:summarize(raw),samples:raw};
  }
  for(const group of report.scenarios||[])group.threadCpu=samples(group.id,group.samples,group.units);
  for(const group of report.rays||[]){
    group.threadCpu=samples(group.id,group.samples);
    group.fieldCpu=samples('field-'+group.id,group.fieldSamples);
  }
}
