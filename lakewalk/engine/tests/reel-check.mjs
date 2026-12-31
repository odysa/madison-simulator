// No server, browser or frames required. Optional argument(s) point to
// sequence/edits.json beside existing takes to recheck their full telemetry.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {reel,selected,timeline,resume} from './reel-edits.mjs';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const tracks=project=>id=>{
  const shot=project.clips.find(s=>s.id===id),n=shot.seconds*24;
  const {width,height}=project;
  const measures=Array.from({length:n},(_,k)=>({k,gl:0,width,height,mode:shot.mode}));
  return {shot,n,fps:24,W:width,H:height,measures,pilot:false,quality:'2'}
};
assert.deepEqual(reel().order,['terrace','stairs','redgym','ride','pier']);
for(const [name,frames,bell] of [['walk',516,313],['landscape',720,344],['vertical',480,184]]){
  const project=reel(name),source=tracks(project);
  const plan=timeline(project,source);
  assert.equal(plan.frames.length,frames);
  assert.deepEqual(plan.frames.flatMap((f,i)=>f.bell?[i]:[]),[bell]);
  assert.equal(plan.frames.filter(f=>f.cut).length,project.order.length);
  assert.equal(selected(project,[]).length,project.order.length);
  assert.throws(()=>selected(project,['unknown']));
  for(const bad of ['ride:-1:3','ride:3:3','ride:0:999','ride:1.5:3','ride:1:3:5'])
    assert.throws(()=>timeline(project,source,[bad]));
  for(const bad of [{pilot:true},{measures:[]},{fps:25}])
    assert.throws(()=>timeline(project,id=>({...source(id),...bad})));
  assert.deepEqual(timeline(project,source,['ride:2:4']).frames.map(f=>f.k),[2,3]);
  const track=source('ride'),partial={...track,measures:track.measures.slice(0,7)};
  assert.equal(resume(track,partial,()=>true).length,7);
  assert.throws(()=>resume(track,partial,k=>k!==4));
  assert.throws(()=>resume(track,{...partial,quality:'1'},()=>true));
  assert.throws(()=>resume(track,{...partial,measures:partial.measures.slice(1)},()=>true));
  if(name!=='walk'){
    const land=plan.frames.findIndex(f=>f.key==='catch');
    assert.equal(plan.frames[land-1].key,'jump');
    assert.equal(plan.frames[land-1].k,59);
    assert.equal(plan.frames[land].k,0);
    assert.equal(plan.frames.findIndex(f=>f.mode==='bike'),name==='vertical'?160:318)
  }
  console.log(name,frames,'frames,',plan.seconds,'seconds')
}
for(const file of process.argv.slice(2)){
  const saved=read(file),root=dirname(dirname(file));
  const project=reel(saved.width>saved.height?'landscape':'vertical');
  const actual=timeline(project,id=>read(join(root,id,'track.json')));
  assert.deepEqual(actual,saved);
  console.log('Verified every frame and sound cue of',file)
}
