// Validate paired replays before interpreting timing differences. This tool
// deliberately reads the raw samples rather than trusting the saved summary.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {dirname,join} from 'node:path';
import {stats} from './timing.mjs';

function print(label,a,b){
  const ms=v=>v.toFixed(3);
  const metric=row=>[row.mean,row.p50,row.p95,row.p99].map(ms).join('/');
  assert(a.length>0&&a.length===b.length);
  assert([...a,...b].every(t=>Number.isFinite(t)&&t>=0));
  const before=stats(a),after=stats(b);
  const delta=before.mean?(100*(after.mean/before.mean-1)).toFixed(1)+'%':'n/a';
  console.log(label,a.length,metric(before),'→',metric(after),delta)
}
function paired(rows,report,verify){
  const {rounds}=report;
  assert.equal(rows.length,2*rounds,'Incomplete runs');
  const all={main:[],pr:[]};
  for(let i=0;i<rounds;i++){
    const get=key=>rows.find(s=>s.key===key&&s.round===i);
    const a=get('main'),b=get('pr');
    assert(a&&b,'Missing pair '+i);
    assert.deepEqual(a.scenarios.map(s=>s.id),b.scenarios.map(s=>s.id));
    for(const [j,left] of a.scenarios.entries()){
      const right=b.scenarios[j];
      const id='round '+i+' '+left.id;
      assert.equal(left.samples.main.length,right.samples.pr.length,id);
      for(const [key,s] of [['main',left],['pr',right]]){
        assert.equal(s.samples[key].length,s.threadCpu.samples[key].length,id)
      }
      verify(left,right,id,i)
    }
    all.main.push(a);all.pr.push(b)
  }
  return all
}
const keys=['main','pr'];
const cpu=(s,k)=>s.threadCpu.samples[k],wall=(s,k)=>s.samples[k];
function read(file){
  const data=readFileSync(file);
  const r=JSON.parse((file.endsWith('.gz')?gunzipSync(data):data).toString('utf8'));
  console.log(file,r.chromium,r.quality||'',r.heads||r.head);
  if(r.disableBaseWasm)console.log('Baseline forced to ?wasm=off');
  console.log('n, mean/p50/p95/p99 in ms, percent change in mean');
  if(r.kind==='client-init'){
    assert(Number.isInteger(r.rounds)&&r.rounds>0&&r.runs.length===2*r.rounds);
    const samples=['raw','packed'].map(key=>Array.from({length:r.rounds},(_,i)=>{
      const run=r.runs.find(s=>s.key===key&&s.round===i);
      assert(run?.unpack>=0&&run.ready>=run.unpack&&run.linear>0);
      assert.equal(run.linear,r.runs[0].linear);
      return run
    }));
    for(const label of ['unpack','ready'])print(label,...samples.map(rows=>rows.map(s=>s[label])));
    return
  }
  if(r.kind==='launch'){
    assert(Number.isInteger(r.rounds)&&r.rounds>0&&r.runs.length===2*r.rounds);
    const samples=keys.map(key=>Array.from({length:r.rounds},(_,i)=>{
      const run=r.runs.find(s=>s.key===key&&s.round===i);
      assert(run?.title>0&&run.playToHud>0&&Math.abs(run.hud-run.title-run.playToHud)<.00001,'Invalid launch '+key+' '+i);
      assert.deepEqual(run.canvas,r.runs[0].canvas);
      assert.equal(run.backend,r.renderer);
      assert.equal(run.entry.length,1);
      assert(run.entry[0].encoded>0);
      const files=Object.entries(r.assets[key]).filter(([name])=>name.startsWith('index-'));
      assert.equal(files.length,1);
      assert.equal(run.entry[0].decoded,files[0][1].bytes);
      if(key==='pr')assert(run.client>0&&run.client<run.hud);
      else if(r.disableBaseWasm)assert.equal(run.client,undefined);
      return run
    }));
    for(const label of ['title','playToHud','hud'])print(label,...samples.map(rows=>rows.map(s=>s[label])));
    return
  }
  if(r.runs){
    let matched=0;
    const mismatches=[];
    const runs=paired(r.runs,r,(a,b,id,i)=>{
      assert.deepEqual([a.width,a.height,a.draws,a.triangles],[b.width,b.height,b.draws,b.triangles],id);
      assert.equal(a.draws.length,r.frames);
      assert(/^[a-z0-9_-]+$/i.test(a.id),'Invalid location');
      const [x,y]=keys.map(k=>readFileSync(join(dirname(file),[k,i,a.id].join('-')+'.png')));
      if(x.length>100&&x.equals(y))matched++;else mismatches.push(id)
    });
    console.log(r.renderer,'matched PNG pairs',matched);
    for(const [label,f] of [['submit CPU',cpu],['submit elapsed',wall],['fenced elapsed',g=>g.elapsed]]){
      const times=keys.map(k=>runs[k].flatMap(s=>s.scenarios.flatMap(g=>f(g,k))));
      print(label,...times);
      if(label==='fenced elapsed')console.log('serial frames/s',...times.map(ts=>(1000/stats(ts).mean).toFixed(3)))
    }
    print('boot through timetable',...keys.map(k=>runs[k].map(s=>s.environment.load)));
    assert(!mismatches.length,'PNG bytes differ at '+mismatches.join(', ')+'. Inspect the decoded pixels with pixel-replay.mjs.');
    return
  }
  if(r.packets){
    const runs=paired(r.samples,r,(a,b,id)=>assert.equal(a.kind,b.kind,id));
    console.log('verified packets',r.packets.length,'bytes',r.packets.reduce((n,p)=>n+p.bytes,0));
    for(const row of r.samples)assert.deepEqual(r.packets.map(p=>p.id),row.scenarios.map(s=>s.id));
    for(const kind of ['all',...new Set(r.samples[0].scenarios.map(g=>g.kind))]){
      for(const [unit,f] of [['CPU',cpu],['round trip',wall]]){
        const totals=keys.map(k=>runs[k].map(s=>s.scenarios.reduce((n,g)=>
          n+(kind==='all'||g.kind===kind?f(g,k)[0]:0),0)));
        print(kind+' '+unit,...totals)
      }
    }
    return
  }
  if(r.samples){
    const runs=paired(r.samples,r,(a,b,id)=>{
      for(const key of ['task','draws','instances','elements','travel'])assert.deepEqual(a[key],b[key],id+' '+key);
      assert.equal(a.samples.main.length,a.task==='stream'?r.steps:a.task==='turn'?r.turns:r.moves,id)
    });
    for(const task of ['stream','turn',...r.moves?['walk','bike']:[]]){
      const groups=keys.map(k=>runs[k].flatMap(s=>s.scenarios.filter(g=>g.task===task)));
      const values=f=>groups.map((gs,i)=>gs.flatMap(g=>f(g,keys[i])));
      print(task+' CPU',...values(cpu));
      print(task+' elapsed',...values(wall));
      console.log('samples >50ms',...values(wall).map(a=>a.filter(x=>x>50).length),
        'mock writes (bytes)',...groups.map(gs=>gs.reduce((n,g)=>n+g.bytes,0)));
    }
    return
  }
  for(const row of r.scenarios){
    const {js,wasm}=row.threadCpu.samples;
    if(js&&wasm)print(row.id,js,wasm)
  }
}
if(!process.argv[2])throw Error('Pass paths to initialization, launch, campus, worker, frame or kernel replay JSON files');
for(const file of process.argv.slice(2))read(file)
