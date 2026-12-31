// node tests/life-traffic.mjs
// The cars. The buses have their own tests: bus-late.mjs and bus-street.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest} from '../src/geo.js';
import {signalPhase} from '../src/road-controls.js';
import {oneWay} from '../src/oneway.js';
import {TrafficFlow} from '../src/life-traffic-flow.js';
import {Traffic} from '../src/life-traffic.js';

const load=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const w=new Campus(JSON.parse(load('campus')),new Int16Array(load('height').buffer));
const flow=new TrafficFlow(w);
assert.equal(flow.lanes.length,7);
assert.equal(flow.crossings.length,10);
assert.equal(flow.lanes[0].berths.length,3);
assert.deepEqual(flow.lanes.map(l=>l.stops.length),[9,9,9,7,7,3,3]);
let samples=0,bars=0;
for(const lane of flow.lanes){
  for(const {s,bar:b} of lane.stops){
    const p=lane.at(s),x=p.x-b.x,z=p.z-b.z;
    assert.ok(Math.abs(x*b.u+z*b.v)<.05,'missed stop line');
    const r=z*b.u-x*b.v;
    assert.ok(r>=b.left&&r<=b.right&&p.dx*b.u+p.dz*b.v>.885,'wrong approach');
    bars++
  }
  for(let i=0;i<=lane.length;i++){
    const p=lane.at(i),bus=lane.track==='bus';
    assert.ok((lane.ns?p.dz:p.dx)*lane.sign>.907);
    if(lane.name==='University Avenue')assert.ok(p.dx<0);
    if(lane.name==='West Johnson Street')assert.ok(p.dx>0);
    const [{road,angle}]=w.street.get(p.x,p.z).filter(r=>r[0]===1&&r[3]===lane.name)
      .map(road=>({road,...closest(road[4],p.x,p.z)})).sort((a,b)=>a.dist-b.dist);
    assert.ok(oneWay(road)*(Math.cos(angle)*p.dx+Math.sin(angle)*p.dz)>=0,'against a one-way street');
    for(const a of [-1,1])for(const b of [-1,1]){
      const r=a*(bus?6:2.1),s=b*(bus?1.26:.92);
      const x=p.x+r*p.dx+s*p.dz,z=p.z+r*p.dz-s*p.dx;
      const pavement=w.street.get(x,z).some(([code,width,,,path])=>
        code===1&&closest(path,x,z).dist<width*.5+.04);
      assert.ok(pavement,'outside road at '+[x,z]);
      assert.equal(w.collide(x,z,.017),null);
      samples++
    }
  }
}

// Separating axes for two oriented footprints, including the bumpers.
function overlaps(u,v){
  const x=u.x-v.x,z=u.z-v.z;
  if(Math.abs(x)>13||Math.abs(z)>13)return false;
  const c=Math.abs(u.dx*v.dx+u.dz*v.dz),s=Math.abs(u.dx*v.dz-u.dz*v.dx);
  const test=(a,b)=>Math.abs(x*a.dx+z*a.dz)<a.half+c*b.half+s*b.width&&
    Math.abs(x*a.dz-z*a.dx)<a.width+c*b.width+s*b.half;
  return test(u,v)&&test(v,u)
}
let passes=0,queues=0;
for(let i=0;i<5200;i++){
  const t=12+i*.05;
  const blocked=t>31&&t<114;
  const crossing={x:-52.61,z:408.1,vx:0,vz:0,radius:.592};
  for(const v of flow.units)v.previous=v.s;
  flow.step(t,.05,blocked?[crossing]:[]);
  for(const [j,v] of flow.units.entries()){
    for(let k=j+1;k<flow.units.length;k++)assert.ok(!overlaps(v,flow.units[k]),'overlap at '+t);
    for(const stop of v.lane.stops)if(v.s+v.half>=stop.s&&v.previous+v.half<stop.s){
      assert.notEqual(signalPhase(t,v.lane.axis),'red','entry on red');
      passes++
    }
    assert.ok(!v.bus&&!v.dwell,'buses come from bus-fleet.js');
    if(v.reason==='queue')queues++;
    assert.ok(v.speed>=0&&v.speed<11.18)
  }
}
assert.ok(passes>120&&queues>100,`${passes} ${queues}`);
for(const v of flow.units)assert.ok(v.distance>387,'stuck after a blocked intersection');

// A walker or bicycle crosses the approach. Check the reaction before
// impact, the stopping distance and the restart after they clear it.
{
  const sim=new TrafficFlow(w),v=sim.units.find(a=>a.lane.track==='inner');
  const person={...v.lane.at(v.s+v.half+19),vx:0,vz:0,radius:.621};
  const start=v.s;
  let stopped=false;
  for(let i=0;i<273;i++){
    sim.step(12+(i+1)*.04,.04,[person]);
    const gap=v.lane.project(person.x,person.z)-v.s-v.half;
    assert.ok(gap>1.39,'front too close');
    stopped||=v.speed<.05&&v.reason==='yield'
  }
  assert.ok(stopped&&v.s-start>16);
  for(let i=0;i<90;i++)sim.step(22.96+i*.04,.04,[]);
  assert.ok(v.speed>3.6&&v.s>start+22,'restart')
}
for(const speed of [1.25,4.6]){
  const sim=new TrafficFlow(w),v=sim.units.find(a=>a.lane.track==='inner');
  const person={...v.lane.at(v.s+v.half+17),vx:0,vz:speed,radius:.643};
  person.z-=speed*2;
  let slow=false;
  for(let i=0;i<100;i++){
    sim.step(12+i*.04,.04,[person]);
    slow||=v.speed<v.cruise-.45&&v.reason==='yield';
    person.z+=speed*.04
  }
  assert.ok(slow,'missed predicted crossing')
}

const scene=new T.Scene(),light={u:{},sun:new T.Vector3(.62,.64,.47)};
const camera=new T.PerspectiveCamera(65,1.8,.07,10500);
const traffic=new Traffic(scene,w,light,{uniforms:{wisconsin:{value:null}}});
// Cars only: with real buses this test would depend on the time of day.
traffic.buses={update(){},share(){},near:[]};
const users=new Map();
camera.position.set(38,2.6,6);traffic.update(camera,12,.02,1,users);
assert.ok(!traffic.group.visible&&!traffic.flow,'unnecessary lakefront work');
// beside a car on University Avenue, looking west
traffic.group.visible=true;traffic.begin(12);
const car=traffic.flow.units.find(v=>v.lane.track==='inner');
camera.position.set(car.x+12,w.floor(car.x+12,car.z-3)+1.69,car.z-3);
camera.rotation.set(0,1.4,0,'YXZ');
traffic.update(camera,12,0,1,users);
assert.ok(car.detail&&car.mesh.geometry.groups.length===2);
assert.ok(traffic.shadows.mesh.visible&&traffic.shadows.geometry.drawRange.count);
const turned=car.ride.x;
let time=12;
while(car.ride.x<turned+1&&time<90)traffic.update(camera,time+=.05,.05,1,users);
assert.ok(car.ride.x>=turned+1,'wheels turn');
camera.position.x=car.x;camera.position.z=car.z;
traffic.update(camera,time,0,1,users);
assert.ok(!car.mesh.visible,'walk-through camera obscured');

// Exercise the actual camera and student adapter with a stationary
// person, and check a pedestrian bridge isn't treated as a roadblock.
for(const mode of ['player','student','bridge']){
  users.clear();traffic.flow.reset(12);traffic.lastTime=12;
  const v=traffic.flow.units.find(o=>o.lane.track==='inner');
  const point=v.lane.at(v.s+v.half+18),height=w.altitude(point.x,point.z);
  if(mode==='student'){
    const mesh=new T.Object3D();mesh.position.set(point.x,height,point.z);
    users.set({speed:0,idle:true},{mesh})
  }
  camera.position.set(point.x,height+(mode==='bridge'?7:1.69),point.z-(mode==='student'?6:0));
  const initial=v.s;
  for(let i=1;i<=140;i++)traffic.update(camera,12+.05*i,.05,1,users);
  if(mode==='bridge')assert.ok(v.s>initial+44);
  else{
    assert.equal(v.reason,'yield');assert.ok(v.speed<.01);
    assert.ok(v.lane.project(point.x,point.z)-v.s-v.half>1.11)
  }
}
for(const q of [0,1,2]){
  camera.position.set(38,2.6,6);
  traffic.update(camera,19,.01,q,users);
  assert.ok(!traffic.group.visible)
}
for(const v of traffic.flow.units)for(const detail of [false,true])traffic.model(v,detail);
assert.equal(traffic.geometry.size,8);
let bytes=0;
for(const g of traffic.geometry.values()){
  for(const attribute of [...Object.values(g.attributes),g.index]){
    assert.ok(attribute.array.every(Number.isFinite),'invalid vertex');
    bytes+=attribute.array.byteLength
  }
}
assert.ok(bytes<3*1024*1024);
console.log({samples,bars,passes,vehicles:flow.units.length,meshBytes:bytes});
