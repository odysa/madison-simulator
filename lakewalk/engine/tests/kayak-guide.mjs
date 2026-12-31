// CPU only. Add --all to pilot every ordered pair in both seasonal layouts.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest,dist,inPolygon,wrap,RAD} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {swim} from '../src/waterfront.js';
import {swimWater,berthRadius,paddleRadius} from '../src/water-access.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {Lake} from '../src/lake.js';
import {Player} from '../src/player.js';
import {Guide} from '../src/guide.js';

const loader=registerHooks({load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,context)
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const asset=f=>gunzipSync(readFileSync(new URL('../public/world/'+f+'.gz',import.meta.url)));
const h=asset('height');
const w=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{}};
new Terrace(scene,w,light);
new Street(scene,w,light);
const atlas=Object.assign(Object.create(Atlas.prototype),{world:w,base:{},miniBase:{}});
const state={mode:'kayak',target:null};
const player=new Player(w,state,{step(){assert.fail('Footsteps while paddling')}},()=>{});
const guide=new Guide(player,atlas);
const all=process.argv.includes('--all');
const modes=['walk','bike','recumbent'];
const at=id=>PLACES.find(p=>p.id===id);
const gap=(a,b)=>dist(a.x,a.z,b.x,b.z);
const angle=(a,b)=>Math.abs(wrap((a-b)*RAD)/RAD);
const frame=[.011,.03,.062,.139,.015,.217,.378,.016,.088,.032];
let lake,previews=0,trips=0,meters=0,turn=0,probes=0;
function layout(summer){
  lake?.dispose();
  w.setPiers(summer);
  lake=new Lake(scene,w,light);
  w.moorings=lake.moored;
  atlas.updateDocks();
  assert(w.moorings.length>=24);
  for(const p of w.moorings)assert(w.collideWater(p.x,p.z));
}
function here(x,z){
  player.stop();
  Object.assign(state,{x,z,mode:'kayak',target:null,foot:0,speed:0,yaw:17,pitch:-5});
  player.eye=.86;
  assert.equal(w.collideWater(x,z),null,'bad start '+[x,z])
}
function afloat(x,z,r,label){
  const why=w.collideWater(x,z,r);
  if(why||!w.onWater(x,z)||w.summerPiers&&inPolygon([swimWater],x,z))
    assert.fail(label+' crossed '+(why||'shoreline')+' at '+[x,z]);
  probes++
}
function checkRoute(route,goal,label,r){
  assert.equal(atlas.nav.goal,goal);
  assert(route.path.length>=2,label+' missing water path');
  assert.equal(w.collideWater(route.water.x,route.water.z,berthRadius),null);
  assert.deepEqual(route.path.at(-1),[route.water.x,route.water.z]);
  assert.deepEqual(route.path[0],[state.x,state.z]);
  const face=Math.atan2(goal.x-route.water.x,route.water.z-goal.z)/RAD;
  assert(angle(route.water.yaw,face)<.001);
  let length=0;
  for(let i=1;i<route.path.length;i++){
    const [x,z]=route.path[i-1],[a,b]=route.path[i],d=dist(x,z,a,b);
    const n=Math.max(1,Math.ceil(d/(r<1?.12:.37)));
    if(all||i===1||i===route.path.length-1)
      for(let j=0;j<=n;j++)afloat(x+(a-x)*j/n,z+(b-z)*j/n,r,label);
    length+=d
  }
  assert(Math.abs(route.distance-length)<.001);
  assert(Number.isFinite(route.bearing));
  previews++
}
function finish(label,r){
  let elapsed=0,i=0,remaining=Infinity;
  while(guide.active){
    const dt=frame[i++%frame.length],{x,z,yaw}=state,d=guide.tick(dt);
    if(!Number.isFinite(d)||d>4.2*dt+.00001||dist(x,z,state.x,state.z)>d+.00001)
      assert.fail(label+' jumped');
    if(i%4===0){
      const nav=atlas.follow(state);
      assert(nav?.path.length,label+' lost guidance');
      assert(nav.distance<=remaining+.015,label+' sent the boat backwards');
      remaining=nav.distance
    }
    turn=Math.max(turn,angle(state.yaw,yaw)/dt);
    afloat(state.x,state.z,r,label);
    assert.equal(state.foot,0);assert(Math.abs(player.eye-.86)<.001);
    elapsed+=dt;meters+=d;
    if(elapsed>1800)assert.fail(label+' stalled')
  }
  const final=atlas.follow(state);
  assert.equal(guide.reason,'arrived',label+' stopped near '+[state.x,state.z]);
  assert(final.landfall&&final.distance<.015,label+' failed to finish');
  assert(gap(final.water,state)<.015);
  assert(angle(final.water.yaw,state.yaw)<.001&&Math.abs(state.pitch-final.water.pitch)<.001);
  assert.equal(state.speed,0);assert.equal(guide.tick(.1),0);
  trips++
}
function cpu(){
  const {user,system}=process.threadCpuUsage?.()??process.cpuUsage();
  return (user+system)*.001
}
function trip(start,goal,run,timing,r=2.25){
  const label=(w.summerPiers?'Summer ':'October ')+start.id+' to '+goal.id;
  here(start.x,start.z);
  const before=cpu(),wall=performance.now();
  atlas.preview=atlas.plan(goal,state);
  timing.push({elapsed:cpu()-before,wall:performance.now()-wall});
  state.target=goal;
  const route=atlas.routeTo(goal,state);
  assert.equal(atlas.nav,atlas.preview,'stale preview');
  atlas.preview=null;
  checkRoute(route,goal,label,r);
  if(!run)return;
  assert(guide.start(),label);
  finish(label,r)
}
function shore(goal,mode){
  state.mode=mode;state.target=null;
  player.keys.add('KeyW');player.pad=[.4,1];player.stickBoost=true;player.goal=[0,0];
  assert(player.landShore(),goal.id+' could not disembark');
  assert(!player.keys.size&&!player.pad[1]&&!player.stickBoost&&!player.goal);
  assert.equal(w.collide(state.x,state.z,.46),null);
  for(let d=.1;d<1.1;d+=.12){
    const x=state.x+Math.sin(state.yaw*RAD)*d,z=state.z-Math.cos(state.yaw*RAD)*d;
    assert.equal(w.collide(x,z,.33),null,goal.id+' could not take the first step')
  }
  assert(state.foot>=.14);
  assert.equal(player.eye,state.foot+(mode==='walk'?1.71:mode==='bike'?1.62:1.02));
  assert(atlas.routeTo(goal,state).path.length,'stranded at '+goal.id);
  state.mode='kayak';
  assert(player.launchWater());
  afloat(state.x,state.z,berthRadius,goal.id)
}
const open=[[47.4,-4.78],[145,-70],[-100,-115],[-1002,-276],[-430,-1200],
  [-1220,-1400],[-1850,-1280],[-2020,-715],[-2600,-1736],[-3170,-1502]];
const slips=[[-54.08,-25.49],[-5.24,-9.83],[-147.25,-82.43],[-37.77,-22.08]];
assert.equal(PLACES.length,17);
for(const summer of [false,true]){
  layout(summer);
  const timing=[];
  const starts=PLACES.map((p,i)=>{
    state.mode='walk';
    player.relocate(p);
    state.mode='kayak';
    assert(player.launchWater(),p.id);
    const {x,z,yaw}=state;
    const nearest=Math.min(...[w.water[0],...w.piers].map(r=>closest(r[0],p.x,p.z,true).dist));
    assert(gap(state,p)<nearest+6.5,p.id+' launched too far from the bank');
    afloat(x,z,berthRadius,p.id);
    for(let d=0;d<7;d+=.19)afloat(x+d*Math.sin(yaw*RAD),z-d*Math.cos(yaw*RAD),paddleRadius,p.id);
    for(const mode of all?modes:[modes[i%3]]){
      here(x,z);
      shore(p,mode)
    }
    return {id:p.id,x,z}
  });
  for(const [i,start] of starts.entries())for(const [j,place] of PLACES.entries())
    trip(start,place,all||j===(i+1)%17||i===0,timing);
  for(const [i,[x,z]] of open.entries()){
    for(const [j,place] of PLACES.entries())trip({x,z,id:'open '+i},place,j===i,timing);
    here(x,z);
    shore(at('terrace'),modes[i%3])
  }
  for(const [i,[x,z]] of slips.entries())trip({x,z,id:'slip '+i},at('terrace'),true,timing,paddleRadius);
  const wall=timing.map(t=>t.wall).sort((a,b)=>a-b);
  const mean=timing.reduce((sum,t)=>sum+t.elapsed,0)/timing.length;
  console.log({summer,boats:w.moorings.length,previews:timing.length,
    cpuMsPerRoute:+mean.toFixed(2),wallMs:{first:+timing[1].wall.toFixed(2),
      median:+wall[wall.length>>1].toFixed(2),p95:+wall[Math.floor(.95*wall.length)].toFixed(2),
      max:+wall.at(-1).toFixed(2)}});
}

// The swim zone appears under the bow mid-route. Mirror the runtime's
// relaunch and check the cached chart and final heading both update.
layout(false);
const inside=swim.point(-7,33);
here(...inside);state.target=at('library');
atlas.routeTo(state.target,state);assert(guide.start());guide.tick(.3);
const old=guide.chart;
layout(true);
assert.equal(w.collideWater(...inside),'swim');
assert.equal(w.collideWater(...swim.point(0,36)),'pier');
assert(player.launchWater());
assert.notEqual(old,w.waterways);
finish('summer change',2.25);
shore(at('library'),'walk');
state.target=at('picnic');
assert(guide.start());
for(let i=0;i<140;i++)guide.tick(.17);
assert(guide.active);
player.keys.add('KeyW');guide.stop();
assert(player.keys.has('KeyW'));
assert.equal(guide.tick(.2),0);
const resume=atlas.follow(state);
assert(resume.path.length&&!resume.landfall);
assert.deepEqual(resume.path[0],[state.x,state.z]);
assert(guide.start());
finish('resumed route',2.25);
// A dry or stale start cannot silently fall back to a land route.
Object.assign(state,{x:at('bascom').x,z:at('bascom').z,target:at('terrace')});
assert.equal(atlas.routeTo(state.target,state).path.length,0);
assert.equal(guide.start(),false);
assert.equal(guide.reason,'blocked');
assert(player.launchWater());
afloat(state.x,state.z,berthRadius,'relaunch');
assert(turn<78,'abrupt heading change '+turn);
console.log({previews,trips,meters:Math.round(meters),probes,maxTurn:turn});
lake.dispose();
