// node tests/street-guard.mjs [rides] [number of the first ride]
// Rides at random on the real map, with every control a visitor has and on all motorcycles. The rider
// and both wheels must stay .4 m inside the painted edge of a public street, wherever the ride goes.
// Every other ride is thrown to any speed up to the highest one again and again. CI runs a short set.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,Grid,closest,random,RAD} from '../src/geo.js';
import {bridgeDeck} from '../src/park-bridge.js';
import {BIKES} from '../src/motorcycle-garage.js';
import {Player} from '../src/player.js';
import {Ride} from '../src/ride.js';
import {roadRule} from '../src/road-rules.js';
import {mph,streets} from '../src/streets.js';

const rides=+process.argv[2]||90,first=+process.argv[3]||1;
const load=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const w=new Campus(JSON.parse(load('campus')),new Int16Array(load('height').buffer));
const net=streets(w);
globalThis.innerWidth=1280;globalThis.innerHeight=720;

// Measure the street from the map alone, without the code under test.
const paved=new Grid(32);
for(const road of w.roads)if(roadRule(road))paved.extent(road,road[4],road[1]/2+1);
function spare(x,z,foot){
  const deck=bridgeDeck(x,z),up=deck!==null&&Math.abs(foot-deck)<.56;
  let most=-Infinity;
  for(const road of paved.get(x,z)){
    if(!up&&deck!==null&&w.overhead.has(road[4]))continue;
    most=Math.max(most,road[1]/2-closest(road[4],x,z).dist)
  }
  return most
}
const camera=new T.PerspectiveCamera(70,16/9,.065,9000);
const keys=['KeyW','KeyW','KeyW','KeyA','KeyD','KeyS','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','Space','PageUp','PageDown'];
// Faster than any of them.
const top=200*mph;
function ride(seed,thrown=seed%2===0,seconds=45){
  const r=random(seed*7919),pick=list=>list[Math.floor(r()*list.length)];
  const s={mode:'moto',bike:BIKES[seed%BIKES.length].id,x:0,z:0,yaw:0,pitch:0,foot:0,speed:0},p=new Player(w,s,{step(){}},()=>{});
  const start=net.pieces[Math.floor(r()*net.pieces.length)];
  p.relocate({x:start.a+(r()-.5)*40,z:start.b+(r()-.5)*40,yaw:r()*360});
  assert.equal(s.mode,'moto');
  let time=0,change=0,moved=0,least=Infinity,fast=0,where;
  while(time<seconds){
    if(time>=change){
      change=time+.05+r()**2*3;p.keys.clear();p.pad=[0,0];p.stickBoost=false;
      if(r()<.75)for(let n=0,all=1+Math.floor(r()*3);n<all;n++)p.keys.add(pick(keys));
      else{p.pad=[r()*2-1,r()*2-.6].map(v=>Math.max(-1,Math.min(1,v)));p.stickBoost=r()<.2}
      if(r()<.3)p.turnView((r()-.5)*400,(r()-.5)*90);
      if(r()<.2){p.camera(camera,false);p.moveToPoint(camera,r()*1280,360+r()*360)}
      if(r()<.03)p.goal=[s.x+(r()-.5)*30,s.z+(r()-.5)*30];
      if(r()<.02)p.relocate({x:s.x+(r()-.5)*150,z:s.z+(r()-.5)*150,yaw:r()*360});
      if(thrown&&r()<.6)p.forward=Math.max(p.forward,top*Math.sqrt(r()))
    }
    const dt=pick([1/144,1/60,1/60,1/30,.05,.1,...(thrown?[.38]:[])]);
    moved+=p.tick(dt);time+=dt;fast=Math.max(fast,s.speed);
    const u=Math.sin(s.yaw*RAD)*.7,v=-Math.cos(s.yaw*RAD)*.7;
    for(const e of [0,1,-1]){
      const room=spare(s.x+u*e,s.z+v*e,s.foot);
      if(room<least){least=room;where=`${s.x.toFixed(2)},${s.z.toFixed(2)} yaw ${s.yaw.toFixed(1)} at ${time.toFixed(2)} s of ride ${seed}`}
    }
  }
  return {p,s,moved,least,fast,where}
}

// However fast it is, it feels its way in short steps, so nothing thin can be jumped.
const refuse=Ride.prototype.refuse;let step=0;
Ride.prototype.refuse=function(x,z,yaw){const {x:a,z:b}=this.player.state;step=Math.max(step,Math.hypot(x-a,z-b));return refuse.call(this,x,z,yaw)};
let least=Infinity,far=0,fast=0,turned=0;const lengths=[],began=performance.now();
for(let seed=first;seed<first+rides;seed++){
  const run=ride(seed),{p,s}=run;
  assert.ok(run.least>=.4-1e-6,`the motorcycle left the street at ${run.where}`);
  least=Math.min(least,run.least);far+=run.moved;fast=Math.max(fast,run.fast);lengths.push(run.moved);
  // Wherever a ride ends, the motorcycle can be stopped and turned round.
  p.keys.clear();p.pad=[0,0];p.keys.add('Space');
  for(let i=0;i<400&&s.speed>0;i++)p.tick(.05);
  p.keys.clear();p.keys.add(seed%2?'KeyD':'KeyA');
  let angle=0,last=s.yaw;
  for(let i=0;i<1800&&Math.abs(angle)<180;i++){p.tick(1/30);angle+=((s.yaw-last+540)%360)-180;last=s.yaw}
  assert.ok(Math.abs(angle)>=180,`stuck after ${angle.toFixed(0)} degrees at ${s.x.toFixed(2)},${s.z.toFixed(2)}`);
  turned++
}
lengths.sort((a,b)=>a-b);
assert.ok(fast>.9*top&&fast<1.01*top,'no ride at top speed: '+fast);
assert.ok(step<.36,'a step of '+step+' m');
assert.ok(lengths[lengths.length>>1]>40,'the rides hardly move');

// Without the guard the same rides leave the street, so this test would notice.
Ride.prototype.refuse=()=>null;
let left=0;
for(let seed=first;seed<first+12;seed++)if(ride(seed,false).least<.4)left++;
Ride.prototype.refuse=refuse;
assert.ok(left>9,'the rides do not test the guard');
console.log({rides,km:+(far/1000).toFixed(1),closest:+least.toFixed(4),mph:+(fast/mph).toFixed(1),turned,leaveWithoutGuard:left+' of 12',seconds:+((performance.now()-began)/1000).toFixed(1)});
