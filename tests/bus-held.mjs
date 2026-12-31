// Visitors who stay: at the curb, in the lane, on a bridge or with a drone.
// No bus waits for ever, none stands in another one, none jumps, and cars
// and buses let each other go. node tests/bus-held.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {world,net,duties,light,buses,eyes,next} from './bus-near.mjs';
import {at} from '../src/bus-plan.js';
import {overlap} from '../src/bus-chassis.js';
import {Bus,drive,meet,untie} from '../src/bus-driver.js';
import {upperLevel} from '../src/overpasses.js';
import {Traffic} from '../src/life-traffic.js';
import {TrafficFlow} from '../src/life-traffic-flow.js';
import {signalPhase} from '../src/road-controls.js';
import {Cars} from '../src/cars.js';
import {CAR,gapTo} from '../src/car-shape.js';
import {SharedCars} from '../src/shared-cars.js';

const nobody=new Map(),DT=.1;
const line=key=>net.lines.find(l=>l.key===key);
const level=(a,b)=>a.line.raised(a.s)===b.line.raised(b.s);
/** How deep buses stand in each other, the deepest pair of all. */
const deepest=list=>Math.max(0,...list.flatMap((a,i)=>list.slice(i+1)
  .map(b=>level(a,b)&&Math.hypot(a.x-b.x,a.z-b.z)<30?overlap(a,b):0)));

// ---- somebody waits at the curb, 30 cm beside the road: no bus stops for
// long, whether it calls there or only passes
for(const id of ['10071','10061','2938','2164','0716','0200','0049']){
  const {line:l,s,n}=net.stop.get(id).calls[0],p=l.at(s+3),left=l.stops[n].left?-1:1;
  let edge=1;while(world.roadway(p.x-p.dz*edge*left,p.z+p.dx*edge*left))edge+=.05;
  assert.ok(edge<1.9,`${id} ${edge}`);edge=(edge+.3)*left;
  const {t,d}=next(l,s,43200),fleet=buses(t-20),me=eyes(p.x-p.dz*edge,p.z+p.dx*edge);
  let time=0,stood=0,bus;
  while(time<240&&!(bus&&(bus.line!==l||bus.s>s+12))){
    const lines=net.lines.filter(l=>l.x).length;fleet.step(time+=DT,DT,nobody,me);
    assert.ok(net.lines.filter(l=>l.x).length<lines+3,'unfolds many lines at once');
    bus=fleet.near.find(b=>b.duty===d)??bus;
    stood=Math.max(stood,...fleet.near.map(b=>b.why==='person'?b.stuck:0))
  }
  assert.ok(time<239&&stood<6,`${id}: ${time|0} s, ${stood|0} s for the visitor`)
}

// ---- who is on a bridge or in the air is not in the way; who stands higher
// up the street is. Just inside the front of a slow bus counts, a seat not.
{
  const l=line('A west'),bus=new Bus(next(l,900,43200).d,1);
  const meets=(ahead,up,speed,more)=>{
    Object.assign(bus,{speed,line:l,s:900,y:20,ridden:false},more);
    bus.toPlan(next(l,900,43200).t);bus.speed=speed;bus.look();
    const p=bus.line.at(bus.s+bus.kind.front+ahead);
    bus.meets({x:p.x,y:20+up,z:p.z,vx:0,vz:0,radius:.59});return bus.person<1e9
  };
  assert.ok(meets(12,0,8)&&meets(30,2.8,10)&&meets(12,NaN,8));
  assert.ok(!meets(12,4.7,8)&&!meets(6,-5,8)&&!meets(20,4.7,8));
  assert.ok(meets(-.5,0,.5)&&!meets(-.5,0,3)&&!meets(-5,0,.5));
  assert.ok(!meets(-.5,0,.5,{ridden:true}));
  // a car beside it that comes into the same lane goes first
  for(const [aside,first] of [[3.4,true],[-3.4,true],[9,false]]){
    bus.speed=6;bus.look();const {fx,fz,dx,dz}=bus,u=Math.sign(aside)*.2;
    bus.follows({x:fx+dz*aside,z:fz-dx*aside,dx:dx-dz*u,dz:dz+dx*u,speed:9,width:.95});
    assert.equal(bus.gap<2,first,`car at ${aside}`)
  }
}
// Buses that wait for each other: first one goes on, then it takes less
// room, then it leaves.
{
  const a={id:1,why:'bus',gap:1},b={id:2,why:'meet',to:a,gap:5},c={id:3,why:'full',by:b,gap:3};a.by=c;
  for(const o of [a,b,c])Object.assign(o,{bus:true,stuck:4});
  const go=stuck=>{for(const o of [a,b,c])Object.assign(o,{stuck,push:0});for(const o of [a,b,c])untie(o)};
  go(2);assert.ok(!a.push&&!b.push&&!c.push);
  go(4);assert.ok(b.push>0&&!b.thin&&!a.push&&!c.push);
  go(10);assert.ok(b.thin>0&&!b.quit);go(23);assert.ok(b.quit||a.quit||c.quit);
  c.by=null;b.quit=a.quit=c.quit=false;go(23);assert.ok(!a.quit&&!b.quit&&!c.quit,'no ring')
}
// When a bus stops hard for a person, the one behind it does so too.
{
  const l=line('80 short loop'),{t,d}=next(l,1420,43200),{legs}=d;
  const a=new Bus(d,t),b=new Bus({...d,legs},t),wins=new Map();a.id=1;b.id=2;
  Object.assign(a,{loose:true,s:1455,speed:8});Object.assign(b,{loose:true,s:1438.5,speed:7.7});
  let deep=0;
  for(let k=0;k<60;k++){
    const p=l.at(1470.5+a.kind.front);a.look();b.look();
    if(k)a.meets({x:p.x,y:a.y,z:p.z,vx:0,vz:0,radius:.4});
    if(k)meet(a,b,wins);for(const o of [a,b])drive(o,t+99,0,DT);deep=Math.max(deep,overlap(a,b))
  }
  assert.ok(a.speed<.1&&b.speed<.1&&deep===0,`${deep} m deep, ${a.s} ${b.s}`)
}
// The buses find these three by name.
for(const [file,name] of [['hotdog-vehicle','Hotdog mobile'],['people','People'],['drone-pilot','You']])
  assert.ok(readFileSync(new URL(`../src/${file}.js`,import.meta.url),'utf8').includes(`'${name}'`),name);

// ---- another player's car stands in the lane: a bus waits behind it and
// drives on when it is gone
{
  const {line:l,s}=net.stop.get('0432').calls[0],{t,d}=next(l,s,43200),fleet=buses(t+20),p=l.at(s+90);
  const cars={list:[],drivers:{list:[]},game:{life:{street:{parkedCars:()=>[]}}},
    discard(c){this.list.splice(this.list.indexOf(c),1)}},shared=new SharedCars(cars);
  const pose={x:p.x,z:p.z,yaw:Math.atan2(p.dx,-p.dz)*180/Math.PI,forward:0};
  const room={status:'live',id:'1',cars:{2:[2,0,0,8,1]},peers:new Map([['2',{motion:{read:()=>pose}}]])};
  fleet.traffic.others=()=>Cars.prototype.roadUsers.call(cars);
  let time=0,bus,least=99,stood=0;
  const step=()=>{
    shared.update(room);fleet.step(time+=DT,DT,nobody,eyes(p.x+40,p.z+40));
    bus=fleet.near.find(b=>b.duty===d)??bus
  };
  while(time<60){
    step();const [car]=cars.list;assert.ok(car.remote&&car.half===CAR.half);
    least=Math.min(least,gapTo(car,{x:bus.fx,z:bus.fz}));if(bus.why==='car')stood=bus.stuck
  }
  assert.ok(least>.8&&least<9&&stood>10,`${least} m, ${stood} s`);
  room.cars={};while(time<110&&bus.s<s+110)step();
  assert.ok(!cars.list.length&&bus.s>=s+110,`${bus.s-s}`)
}

// ---- the visitor flies a drone: buses see the visitor, not the drone
{
  const l=line('80 short loop'),{t,d}=next(l,900,43200),p=l.at(950),scene=new T.Scene();
  const people=new T.Group(),you=new T.Object3D(),group=new T.Group();
  people.name='People';you.name='You';group.visible=false;scene.add(people,group);
  const ride=(drone,me)=>{
    const fleet=buses(t-20,{world,group});let time=0,bus,most=0;people.clear();
    if(me){you.position.copy(eyes(me.x,me.z,0));people.add(you)}
    while(time<60){
      fleet.step(time+=DT,DT,nobody,drone);bus=fleet.near.find(b=>b.duty===d)??bus;
      if(bus?.why==='person')most=Math.max(most,bus.stuck)
    }
    return {most,s:bus.s}
  };
  const aside={x:p.x+30,z:p.z+30};
  const over=ride(eyes(p.x,p.z,5.5),aside);assert.ok(!over.most&&over.s>980,'stops for a drone');
  // it stays in sight from just above the roof, but nobody sees it from inside
  const fleet=buses(t,{world,group});let time=0,b;scene.add(group);
  while(!(b?.alpha===1)&&time<30){fleet.step(time+=DT,DT,nobody,eyes(aside.x,aside.z));b=fleet.near.find(b=>b.duty===d)}
  fleet.coaches={createBody:()=>({pose(){}}),update(){}};
  for(const [up,fade] of [[3.65,1],[3.8,1],[5.5,1],[3.4,0],[1.7,0]]){
    fleet.draw({position:{x:b.x,y:b.y+up,z:b.z}},'high');
    assert.equal(b.fade,fade,`a bus ${up} m under the camera`)
  }
  const under=ride(eyes(aside.x,aside.z,9),p);assert.ok(under.most>15&&under.s<950,'drives over the pilot');
  // cars stop for a drone just above the road, and so do buses
  assert.ok(ride(eyes(p.x,p.z,1.7),aside).most>15)
}

// ---- on the bridge of Campus Drive a bus stops behind the one before it
{
  const l=line('A east'),fleet=buses(14*3600+13*60),me=eyes(-2340,470);let time=0,from=0,near=99,both=0;
  for(let k=0;k<1500;k++){
    const a=fleet.near.find(b=>b.line===l&&b.s>1215&&b.s<1300);
    if(!from&&a){
      from=time;const p=l.at(a.s+a.kind.front+a.speed**2/2.4+7);
      Object.assign(me,{x:p.x,y:upperLevel(p.x,p.z)+1.7,z:p.z})
    }
    if(from&&time>from+60)Object.assign(me,eyes(-2340,470));
    fleet.step(time+=DT,DT,nobody,me);
    if(from&&time<from+60&&fleet.near.filter(b=>b.speed<.1&&b.loose&&b.y>9).length>1)both++;
    near=Math.min(near,-deepest(fleet.near))
  }
  assert.ok(from&&both>100&&near>-.1,`${both} ${near}`)
}

// ---- held up shortly before the end of a trip, until the stored bus stands
// at its next one: it drives there and does not jump
{
  let tried=0;const places=new Set();
  for(const d of duties())for(const g of d.legs){
    const n=d.legs[g.n+1],end=g.s[g.to-1],p=n&&g.line.at(end-14);
    if(!n||n.begin-g.end>9||end<200||g.t[g.to-1]<4e4||world.collide(p.x,p.z,.1))continue;
    let i=n.from;while(n.s[i+1]===n.s[n.from])i++;
    const key=g.line.key+n.line.key;if(n.t[i]-n.begin<60||places.has(key))continue;
    places.add(key);tried++;
    const fleet=buses(g.end-40),me=eyes(p.x,p.z);let o,most=0,b;
    for(let k=1;k<(n.t[i]-g.end+35)*10;k++){
      fleet.step(k*DT,DT,nobody,me);b=fleet.near.find(b=>b.duty===d);
      if(b?.stuck>2&&fleet.clock.second>n.begin+1)me.y=999;
      if(o&&b)most=Math.max(most,Math.hypot(b.fx-o[0],b.fz-o[1]));o=b&&[b.fx,b.fz]
    }
    assert.ok(me.y===999&&most<1.3,`${key} jumps ${most} m`);
    assert.ok(b.leg===n&&!b.loose,key+' does not take its next trip')
  }
  assert.ok(tried>5,tried)
}

// ---- the J at the end of its way rests half a metre behind another bus
{
  const l=line('O north'),fleet=buses(14*3600+22*60),me=eyes(-222,478);let j=0,from=0;
  for(let k=1;k<3400;k++){
    fleet.step(k*DT,DT,nobody,me);
    const o=fleet.near.find(b=>b.line===l&&b.s>1240);
    if(o&&!from){from=k;const p=l.at(o.s+30);Object.assign(me,eyes(p.x,p.z))}
    if(k===from+250)Object.assign(me,eyes(-222,478));
    const b=fleet.near.find(b=>b.line.key==='J west'&&b.s<16);
    if(b){j=Math.max(j,b.late);assert.ok(!b.quit,'fades away at its last stop')}
  }
  assert.ok(from&&j>0&&j<30,`${from} ${j}`)
}

// ---- 40 minutes in the lane, where the buses turn at Memorial Union and at
// Linden and Charter: each goes round the visitor in the end
for(const [x,z] of [[-43.5,119],[-516.8,215.1]]){
  const fleet=buses(12*3600),me=eyes(x,z),was=new Map();let deep=0,most=0,gone=0;
  for(let k=1;k<24000;k++){
    fleet.step(k*DT,DT,nobody,me);
    const list=fleet.near.filter(b=>b.alpha>0&&!b.over);deep=Math.max(deep,deepest(list));
    for(const b of fleet.near){
      const o=was.get(b)??[b.x,b.z,b.alpha];most=Math.max(most,b.late);
      const away=Math.hypot(b.x-x,b.z-z);
      if(b.quit&&o[2]===1)gone++;
      assert.ok(away>200||Math.hypot(b.x-o[0],b.z-o[1])<1.6||!o[2]||!b.alpha,'jumps in sight');
      if(away<60&&k>1)assert.ok(Math.abs(b.alpha-o[2])<DT/3.9+.01||b.alpha>o[2]&&!b.calm,'pops');
      was.set(b,[b.x,b.z,b.alpha])
    }
    assert.ok(fleet.near.length<9,'they pile up')
  }
  assert.ok(gone>4&&deep<.1&&most<290,`${gone} give up, ${deep} m deep, ${most} s late`)
}
// Nobody who sits in it or gets on loses the bus.
for(const keep of ['ridden','hold']){
  const fleet=buses(43200);fleet.step(1,0,nobody,eyes(-60,470));
  const [b]=fleet.near;Object.assign(b,{loose:true,late:900,debt:300,stuck:99,[keep]:true});
  fleet.fade(b,b,DT);assert.ok(!b.quit&&b.alpha===1);
  b[keep]=false;fleet.fade(b,b,DT);assert.ok(b.quit)
}
// A late bus goes to its place only where nobody sees it. In high quality
// one sees 230 m far.
for(const [q,moves] of [[1,true],[2,false]]){
  const fleet=buses(43200);fleet.step(1,0,nobody,eyes(-60,470));
  const [b]=fleet.near,away={x:b.x+212,z:b.z};
  fleet.near=[];fleet.draw({position:away},q);fleet.near=[b];
  b.loose=true;b.s-=9;const {s}=b;fleet.fade(b,away,DT);assert.equal(b.s!==s,moves)
}

// ---- a bus that rests before its next trip stands where it was driven to,
// also for a visitor who comes later: others pass it
{
  let seen=0;
  for(const [x,z] of [[-2265,-12],[-43,130]])for(let t=40000;t<50000;t+=13){
    const fleet=buses(t);fleet.step(1,0,nobody,eyes(x,z));seen+=fleet.near.length;
    const deep=deepest(fleet.near);assert.ok(deep<.08,`${deep} m deep at ${t}, ${x},${z}`)
  }
  assert.ok(seen>2000)
}

// ---- hours with cars: no bus and car lock each other, and none turns
// through a waiting car
{
  const scene=new T.Scene();
  const stay=(from,[x,z],minutes)=>{
    const traffic=new Traffic(scene,world,light,{uniforms:{}});let deep=0,most=0;
    const fleet=traffic.buses=buses(from*3600,traffic),me=eyes(x,z),cars=new Map();
    traffic.group.visible=true;const flow=traffic.flow=new TrafficFlow(world,0);
    for(let k=1;k<=minutes*600;k++){
      const time=k*DT;fleet.step(time,DT,nobody,me);fleet.share(flow,time);flow.step(time,DT,[]);
      for(const v of flow.units){
        const s=v.speed<.05?(cars.get(v)??0)+DT:0;cars.set(v,s);most=Math.max(most,s);
        for(const b of fleet.near)if(b.alpha>.5&&!b.over&&Math.hypot(b.x-v.x,b.z-v.z)<18&&
          Math.hypot(v.x-x,v.z-z)<150)deep=Math.max(deep,overlap(b,{boxes:[v]}))
      }
    }
    assert.ok(deep<.2&&most<100,`${from} h at ${x},${z}: ${deep} m deep, a car stands ${most|0} s`)
  };
  // a car that still stands in the junction when the bus gets green goes first
  {
    const fleet=buses(43200),flow=new TrafficFlow(world,0),me=eyes(-30,425);let car,k=0,at=0,b;
    const step=()=>{
      const time=++k*DT;fleet.step(time,DT,nobody,me);fleet.share(flow,time);
      b=fleet.near.find(b=>b.line.key==='28 west'&&Math.abs(b.s-1124.4)<.2);
      if(b&&!car&&signalPhase(time,'EW')==='green'){
        car=flow.units.filter(v=>v.lane.ns&&v.lane.sign<0).sort((a,b)=>Math.abs(a.z-407)-Math.abs(b.z-407))[0];
        Object.assign(car,{s:376.1-car.half,speed:0,entered:time});car.lane.at(car.s,car);at=k
      }
      flow.step(time,DT,[])
    };
    while(!car&&k<3000)step();while(k<at+80)step();
    assert.ok(at&&car.s>390,`${at} ${car?.s}`);
    // and if they wait for each other all the same, the cars go
    b=fleet.near.find(b=>b.line.key==='28 west');b.why='car';b.stuck=4;
    fleet.near=[b];fleet.share(flow,k*DT);
    const guests=flow.lanes.flatMap(l=>l.units).filter(u=>u.guest);
    assert.ok(guests.length&&guests.every(u=>u.past))
  }
  stay(16,[-97,574],90);stay(8.5,[-7.2,400.5],60);stay(19,[-480,425],60)
}
console.log('bus held: curb, bridge, drone, long stays, resting buses and cars');
