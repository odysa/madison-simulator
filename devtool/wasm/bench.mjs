import {readCampus} from '../../src/geo.js';
import {WalkField} from '../../src/walk-surface.js';
import {verify,makeKernels,terrainInputs,points,places,check,rides,route,identical} from './verify.mjs';
import {specialTile} from './bridge.mjs';
import {loadWasm,now,ordered,summarize,mark} from './timing.mjs';
import {runRays} from './rays.mjs';
import {startup as measureInitialization} from './startup.mjs';

const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
let checksum=0;

function timedTerrain(w,method,tiles){
  let signature=0;
  for(const args of tiles){
    const mesh=method(w,...args);
    if(mesh){
      signature+=mesh.index.count+mesh.attributes.position.array[1];
      mesh.dispose();
    }
  }
  checksum+=signature;
  return tiles.length;
}

function newWalk(paint){
  const field=new WalkField();
  return {field,update:(w,x,z)=>field.update(w,x,z,paint)};
}

function timedWalk(w,walk,seq){
  let changed=0;
  for(const [x,z] of seq){
    if(walk.update(w,x,z))changed++;
    checksum+=walk.field.data[512*256*4+256*4];
  }
  return changed;
}

// Each timed group is a matched replay. Divide the group duration by the
// actual number of refreshed tiles or patches. Percentiles describe group
// means, not individual tasks or frames.
async function runCpu(w,kit,rounds,progress,walkOnly=false){
  const names=Object.keys(kit);
  const walks=Object.fromEntries(names.map(key=>[key,newWalk(kit[key].paint)]));
  const scenarios=[];
  async function bench(id,prepare,run){
    const data=Object.fromEntries(names.map(key=>[key,[]]));
    let units;
    for(let round=0;round<rounds+3;round++){
      for(const key of ordered(names,round)){
        const args=prepare(key,round);
        if(round>=3)mark("start",id,key,round-3);
        const t=now();
        const n=run(key,args);
        const dt=now()-t;
        if(round>=3)mark("end",id,key,round-3);
        check(n>0&&(!units||n===units),id+' sample size changed '+units+' / '+n);
        units=n;
        if(round>=3)data[key].push(dt/n);
      }
      if(round%4===0)await tick();
    }
    const stats=summarize(data);
    scenarios.push({id,units,stats,samples:data});
    progress(id+' · '+units+' updates per round · '+names.map(k=>k+' '+stats[k].p50.toFixed(3)).join(' / '));
  }
  if(!walkOnly){
    const all=terrainInputs(w);
    const ordinary=all.filter(([x,z,step])=>step===2&&!specialTile(w,x,z));
    await bench('terrain-2m',()=>ordinary,(key,args)=>timedTerrain(w,kit[key].terrain,args));
    await bench('terrain-mixed',()=>all,(key,args)=>timedTerrain(w,kit[key].terrain,args));
  }
  await bench('walk-full',key=>{
    walks[key].field.origin.set(Infinity,Infinity);
    return points;
  },(key,args)=>timedWalk(w,walks[key],args));
  const lines=places.map(({x,z})=>{
    const X=Math.round(x/8)*8,Z=Math.round(z/8)*8;
    // Shift exactly one 8 m strip at a time. The trigger is strictly >8.
    const seq=Array.from({length:8},(_,i)=>[X+8*(i+1)+.25,Z]);
    for(let i=7;i>=0;i--)seq.push([X+8*i-.25,Z]);
    return {X,Z,seq};
  });
  const views={};
  for(const key of names){
    views[key]=lines.map(({X,Z})=>{
      const walk=newWalk(kit[key].paint);
      walk.update(w,X,Z);
      return walk;
    });
  }
  await bench('walk-strip',()=>lines,(key,items)=>{
    let changes=0;
    for(let j=0;j<items.length;j++)changes+=timedWalk(w,views[key][j],items[j].seq);
    return changes;
  });
  return scenarios;
}

export async function run({cpuRounds=24,workerRounds=12,scope='all',progress=console.log}={}){
  if(!Number.isInteger(cpuRounds)||!Number.isInteger(workerRounds)||cpuRounds<1||workerRounds<1)throw Error('Invalid rounds');
  checksum=0;
  const w=await readCampus();
  progress('Loaded surveyed campus · '+w.trees.length+' trees / '+w.buildings.length+' buildings');
  const report={cpuRounds,workerRounds,scope,userAgent:navigator.userAgent,crossOriginIsolated,
    sourceTiles:terrainInputs(w).length,elevationBytes:w.elevation.byteLength};
  if(scope==='walk'){
    const {createPainter}=await import('../../src/walk-bridge.js');
    const paint=createPainter();
    check(await paint.ready,'Production pavement module unavailable');
    const kit={js:{paint:undefined},wasm:{paint}};
    const a=new WalkField(),b=new WalkField();
    for(const [x,z] of [...points,...rides,...route]){
      check(a.update(w,x,z)===b.update(w,x,z,paint),'walk trigger');
      identical(a.data,b.data,'production walk '+x+','+z);
    }
    report.scenarios=await runCpu(w,kit,cpuRounds,progress,true);
    check(paint.active(),'Unexpected pavement fallback');
    return report;
  }
  if(scope!=='rays'){
    const {modules,startup}=await loadWasm();
    const kit=makeKernels(w,modules);
    report.startup=startup;
    report.verified=verify(w,kit);
    progress('Verified · '+JSON.stringify(report.verified));
    report.scenarios=await runCpu(w,kit,cpuRounds,progress);
    report.cpuHeap=Object.fromEntries(Object.entries(modules).map(([key,v])=>[key,v.memory.buffer.byteLength]));
  }
  if(scope!=='cpu')report.rays=await runRays(w,workerRounds,progress);
  if(scope!=='rays')report.initialization=await measureInitialization(w);
  report.checksum=checksum;
  return report;
}
