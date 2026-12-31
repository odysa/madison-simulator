// Build an offline comparison from one or more independent Chromium passes.
// Results retain CPU and elapsed samples and every case, including losses.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {stats} from './timing.mjs';

const folder=fileURLToPath(new URL('./results/',import.meta.url));
const files=process.argv.slice(2);
if(!files.length)throw Error('List Chromium JSON filenames in results/');
const input=files.map(f=>JSON.parse(readFileSync(folder+f,'utf8')));
const cpu=input.find(r=>r.scenarios&&r.verified);
const ground=input.find(r=>r.ground);
const ray=input.find(r=>r.rays);
if(!cpu||!ray)throw Error('Need both CPU and BVH results');
const frame=existsSync(folder+'frames.json')?JSON.parse(readFileSync(folder+'frames.json','utf8')):null;
const optional=file=>existsSync(folder+file)?JSON.parse(readFileSync(folder+file,'utf8')):null;
const meta={checks:optional('checks.json'),fallback:optional('fallback.json'),ground:ground?.ground,head:cpu.head,cpu:cpu.cpu,chromium:cpu.chromium,verification:cpu.verified,startup:cpu.startup,
  initialization:input.find(r=>r.initialization)?.initialization,cpuHeap:cpu.cpuHeap,
  elevationBytes:cpu.elevationBytes,workerHeap:ray.rays[0].workerHeap,files};
for(const result of input){
  if(result.chromium!==meta.chromium||result.cpu!==meta.cpu||result.head!==meta.head)throw Error('Mismatched benchmark environment');
}
const names={js:'main JS',tuned:'优化 JS',scalar:'Rust 标量',simd:'Rust SIMD'};
const titles={'ground-balanced':'完整地块 · Balanced','terrain-2m':'普通地形 · 2 米网格','terrain-mixed':'混合地形 · 全部 LOD','walk-full':'人行道 · 整图刷新','walk-strip':'人行道 · 8 米增量',
  'terrace-q2':'Terrace · High','lakeshore-q2':'Lakeshore · High','bascom-q2':'Bascom · High',
  'terrace-q0':'Terrace · Performance','state-q1':'State Street · Balanced','bascom-q1':'Bascom · Balanced'};
const rows=[];
function row(id,group){
  const isField=group==='field';
  const matches=input.flatMap(r=>[...(r.scenarios||[]),...(r.rays||[])]).filter(x=>x.id===id);
  const ref=matches[0];
  if(!ref||matches.some(x=>x.units!==ref.units||x.count!==ref.count||x.source!==ref.source||
     JSON.stringify(x.histogram)!==JSON.stringify(ref.histogram)))throw Error('Different workloads for '+id);
  const modes={};
  for(const name of Object.keys(names)){
    const all=matches.flatMap(x=>x[isField?'fieldCpu':'threadCpu'].samples[name]);
    const base=matches.flatMap(x=>x[isField?'fieldCpu':'threadCpu'].samples.js);
    const wall=matches.flatMap(x=>x[isField?'fieldSamples':'samples'][name]);
    const passes=matches.map(x=>x[isField?'fieldCpu':'threadCpu'].stats[name].p50);
    if(!all.length||all.length!==base.length||wall.length!==base.length)throw Error('Mismatched samples');
    const wallBase=matches.flatMap(x=>x[isField?'fieldSamples':'samples'].js);
    const paired=(a,b)=>({wins:a.filter((t,i)=>t<b[i]).length,
      deltaPct:stats(a.map((t,i)=>100*(t/b[i]-1)))});
    modes[name]={cpu:stats(all),wall:stats(wall),passes,
      wallPasses:matches.map(x=>x[isField?'fieldStats':'stats'][name].p50),
      wins:all.filter((t,i)=>t<base[i]).length,paired:{cpu:paired(all,base),wall:paired(wall,wallBase)}};
  }
  const pct=(1-modes.simd.cpu.p50/modes.js.cpu.p50)*100;
  console.log(group,id,modes.js.cpu.n,'samples',Object.keys(names).map(k=>modes[k].cpu.p50.toFixed(4)).join(' / '),'ms',pct.toFixed(1)+'%',modes.simd.wins,'wins');
  rows.push({id,group,title:titles[id],units:ref.units||1,count:ref.count,source:ref.source,modes});
}
for(const s of cpu.scenarios)row(s.id,'stream');
for(const s of ground?.scenarios||[])row(s.id,'ground');
for(const s of ray.rays)row(s.id,'field');
for(const s of ray.rays)row(s.id,'bvh');
function elapsedRows(field){
  const trips=[];
  const transfers=input.flatMap(r=>r[field]||[]);
  for(const id of new Set(transfers.map(t=>t.id))){
    const matches=transfers.filter(t=>t.id===id),first=matches[0];
    if(matches.some(t=>['count','source','inputBytes','outputBytes','extraRows'].some(k=>t[k]!==first[k])))
      throw Error('Different Worker replay inputs '+id);
    const js=matches.flatMap(t=>t.samples.js),simd=matches.flatMap(t=>t.samples.simd);
    if(!js.length||js.length!==simd.length)throw Error('Unpaired Worker samples');
    const wins=simd.filter((v,i)=>v<js[i]).length;
    const title=titles[id.replace(/-(cached|replaced)$/,'')]+(id.endsWith('cached')?' · 缓存复用':' · 全量传入');
    const submit=first.submit?{js:stats(matches.flatMap(t=>t.submit.js)),simd:stats(matches.flatMap(t=>t.submit.simd))}:null;
    trips.push({id,title,inputBytes:first.inputBytes,outputBytes:first.outputBytes,source:first.source,submit,
      count:first.count,js:stats(js),simd:stats(simd),wins});
    console.log(field,id,js.length,'samples',stats(js).p50.toFixed(2),stats(simd).p50.toFixed(2),wins,'wins');
  }
  return trips;
}
const data={meta,rows,frame,trips:elapsedRows('transfers'),ready:elapsedRows('ready')};
writeFileSync(folder+'summary.json',JSON.stringify(data,null,2)+'\n');
const images=(frame?.cases||[]).map(c=>{
  const image=name=>'data:image/png;base64,'+readFileSync(folder+c.id+'-'+name+'.png').toString('base64');
  return {...c,js:image('js'),simd:image('simd')};
});
const html=readFileSync(new URL('./report.html',import.meta.url),'utf8')
  .replace('/*LAB_JSON*/null',()=>JSON.stringify({...data,images}).replaceAll('<','\\u003c'));
writeFileSync(folder+'report.html',html);
