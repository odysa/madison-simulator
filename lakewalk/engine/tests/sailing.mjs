// CPU-only helm, rig, camera, collision and input regression tests.
import assert from 'node:assert/strict';
import * as T from 'three';
import {RAD,wrap} from '../src/geo.js';
import {Player} from '../src/player.js';
import {boatClearance,breezeFrom,deg,polarSpeed,idealSheet,tight,eased,
  lakeWind,apparentWind} from '../src/sailing-rules.js';

const open={collideWater:()=>null,floor:()=>0};
const s={mode:'sail',x:0,z:0,yaw:0,pitch:-9,foot:0,speed:0};
const p=new Player(open,s,{step(){assert.fail('land sound')}},()=>{}),rig=p.sail;
const near=(a,b,delta)=>assert(Math.abs(a-b)<=delta,a+' not near '+b);
const pose={},cam=new T.PerspectiveCamera(60,16/9,.065,8200);
const frame=[.014,.049,.076,.217,.011,.38,.054,.006,.029];
let samples=0,fast=0,roll=0;
function frameAt(dt){
  const {x,z,yaw}=s,moved=p.tick(dt);
  assert(Number.isFinite(moved)&&moved<=dt*5.51);
  assert(Math.hypot(x-s.x,z-s.z)<=moved+.0001);
  assert(Math.abs(wrap((s.yaw-yaw)*RAD))<=dt*59*RAD);
  assert.equal(s.foot,0);
  assert.equal(s.speed,p.speed);
  assert.equal(rig.pose(pose),pose);
  assert(Math.abs(pose.boom)<=1.55);
  assert(Math.abs(pose.heel)<=.38);
  assert(Math.abs(pose.rudder)<=1);
  assert(Math.abs(pose.crew)<=1);
  assert(pose.load>=0&&pose.load<=1);
  assert(rig.sheet>=tight&&rig.sheet<=eased);
  assert(Math.abs(p.side)<=.75);
  fast=Math.max(fast,s.speed);
  roll=Math.max(roll,Math.abs(rig.heel));
  if(!(samples++%5)){
    p.camera(cam,false);
    assert(cam.position.y>.48);
    assert(cam.matrixWorld.elements.every(Number.isFinite));
  }
}
function advance(seconds,fixed=0){
  for(let i=0;seconds>1e-7;i++){
    const dt=Math.min(seconds,fixed||frame[i%frame.length]);
    frameAt(dt);
    seconds-=dt
  }
}
function launch(a=0){
  rig.time=12;
  assert(p.relocate({x:0,z:0,yaw:deg(breezeFrom-a*RAD),pitch:-8}));
  assert(!rig.engaged&&rig.auto&&!rig.hold);
  assert.equal(s.speed,0)
}

// Relative wind must build on a beat and fall when running.
const base={from:0,speed:6};
near(apparentWind(base,0,3,0).speed,9,1e-8);
near(apparentWind(base,Math.PI,3,0).speed,3,1e-8);
assert(apparentWind(base,Math.PI,3,0,-1).tack===-1);
assert(polarSpeed(Math.PI*.5)>polarSpeed(Math.PI));
assert(polarSpeed(.5)===0&&idealSheet(0)===tight);
for(let t=1;t<5000;t+=.5){
  const wind=lakeWind(-450,-100,t);
  assert(wind.speed>4.74&&wind.speed<6.97);
  assert(Math.abs(wind.from-breezeFrom)<=4.501*RAD)
}

// W latches. Sculling and automatic irons recovery keep a novice moving.
// Manual sheet trim deliberately leaves direct upwind steering to the helm.
launch();advance(2);assert.equal(s.speed,0);
rig.setTrim(tight);p.keys.add('KeyW');advance(.11);p.keys.clear();advance(5);
assert(rig.engaged&&!rig.auto&&s.speed<.06);
rig.auto=true;advance(8);
assert(s.speed>1.35&&Math.abs(rig.air.trueAngle)>40*RAD);
const yaw=s.yaw;
p.turnView(75,9);
assert.equal(s.yaw,yaw);
near(rig.look,75,.001);
rig.camera();p.camera(cam,true);
assert(cam.position.y>1.1&&Math.hypot(s.x-cam.position.x,s.z-cam.position.z)>4);
const orbit=s.pitch;
rig.lens(2.5);p.camera(cam,true,2.5);
const height=cam.position.y;
p.turnView(0,-14);p.camera(cam,true,2.5);
near(cam.position.y,height,.00001);
near(cam.rotation.x,(orbit-14)*RAD,.00001);
rig.lens(1);
assert.equal(s.pitch,orbit);
p.turnView(176,-70);cam.aspect=.45;
p.camera(cam,false);
assert(cam.position.y>4);
rig.camera();
assert(!rig.chase);cam.aspect=16/9;

// Crossing the eye of the wind changes boom, crew and stable roll signs.
for(const sign of [-1,1]){
  launch(sign*57);rig.go();advance(13);
  const start=s.speed;
  assert(start>2&&rig.crew*sign>.7&&rig.heel*sign<-.13);
  rig.tack();
  assert.equal(rig.point,'Tacking');
  advance(1.26);
  assert(s.speed<start&&rig.load<.46);
  advance(6);
  assert(!rig.hold&&rig.crew*sign<-.7&&rig.boom*sign>.1&&rig.heel*sign>.09);
  assert(s.speed>1.8);
  rig.brake();advance(3);
  assert(s.speed<.014&&!rig.engaged)
}

launch(90);rig.go();advance(11);
const fastReach=s.speed,fullHeel=Math.abs(rig.heel);
p.keys.add('ShiftLeft');advance(5);p.keys.clear();
assert(fastReach>2.91&&Math.abs(rig.heel)<fullHeel);
p.keys.add('KeyX');advance(2);p.keys.clear();advance(5);
assert(!rig.auto&&rig.sheet===eased&&s.speed<fastReach*.74&&rig.trimTip==='Sheet in');
p.keys.add('KeyZ');advance(2);p.keys.clear();
assert(rig.sheet===tight&&rig.trimTip==='Ease out');
rig.auto=true;advance(6);
assert(s.speed>2.54&&rig.load>.91);
p.keys.add('Space');advance(3);p.keys.clear();
assert(s.speed<.02&&!rig.engaged);

// Direct and upwind click-to-sail goals. The last few metres can use the
// rudder to scull, including when there is too little room to tack.
for(let a=-180;a<180;a+=15){
  launch(90);
  const h=breezeFrom+a*RAD,x=43*Math.sin(h),z=-43*Math.cos(h);
  p.goal=[x,z];
  for(let i=0;p.goal&&i<690;i++)frameAt(.091);
  assert(!p.goal&& !rig.engaged);
  advance(4);
  assert(Math.hypot(s.x-x,s.z-z)<.95,'click target '+a)
}

// Short approaches at speed, including abeam and astern. The final
// position accounts for coast after releasing pressure on the sail.
let stops=0,coast=0;
for(const yaw of [17,105,211,309])for(let a=0;a<360;a+=15){
  rig.time=12;
  p.relocate({x:0,z:0,yaw,pitch:-8});
  rig.go();advance(7);
  const x=s.x+2.45*Math.sin(a*RAD),z=s.z-2.45*Math.cos(a*RAD);
  p.goal=[x,z];
  for(let k=0;p.goal&&k<310;k++)frameAt(.11);
  assert(!p.goal&&!rig.engaged);
  advance(4);
  coast=Math.max(coast,Math.hypot(x-s.x,z-s.z));stops++
}
assert(coast<.68);
launch(100);rig.go();advance(8);assert(rig.load>.7);
p.stop();
const paused={...s};
advance(2);
assert(s.speed===0&&s.x===paused.x&&s.z===paused.z);

// Through a synthetic fenced berth with variable frame times. No endpoint
// is farther inside than the radius reserved for the whole boat.
const limit=7.9;
p.world={...open,collideWater(x,z,r){
  return Math.abs(x)+r>limit?'pier':Math.abs(z)+r>limit?'shore':null
}};
for(let a=-180;a<180;a+=15){
  launch(a);rig.go();
  for(let i=0;i<200;i++){
    if(i%34===20){p.pad=[.59,1];rig.go()}
    if(i%34===3)p.pad=[0,1];
    frameAt(frame[i%frame.length]);
    assert(!p.world.collideWater(s.x,s.z,boatClearance))
  }
}
p.world=open;
launch(97);rig.go();advance(13,.011);
const fine={...s};
launch(97);rig.go();advance(13);
near(fine.x,s.x,.15);near(fine.z,s.z,.15);near(fine.speed,s.speed,.08);
p.stop();assert(!rig.engaged&&!rig.hold&&p.speed===0);
console.log({samples,stops,maxError:+coast.toFixed(3),maxSpeed:+fast.toFixed(3),maxHeelDeg:+(roll/RAD).toFixed(2)});
