// Getting on, riding and getting off the buses of Madison.
import assert from 'node:assert/strict';
import * as T from 'three';
import {world,net,duties,light,buses,next} from './bus-near.mjs';
import {BusRiders} from '../src/bus-riders.js';
import {CHARACTERS} from '../src/characters.js';
import {Player} from '../src/player.js';
import {BusRide} from '../src/bus-ride.js';
import {Cars} from '../src/cars.js';
import {CampusLife} from '../src/life.js';
import {SolidTraffic} from '../src/solid-traffic.js';
import {gapTo} from '../src/car-shape.js';
import {place,stand} from '../src/bus-chassis.js';
import {when} from '../src/bus-driver.js';
import {coaches,seatsOf} from '../src/bus-coach.js';
import {Traffic} from '../src/life-traffic.js';
import {TrafficFlow} from '../src/life-traffic-flow.js';
import {standUp} from '../src/indoor-chair.js';
import {upperLevel} from '../src/overpasses.js';

const state={x:0,z:0,yaw:0,pitch:0,foot:0,speed:0,mode:'walk'};
const player=new Player(world,state,{step(){}},()=>{});
const traffic=new Traffic(new T.Scene(),world,light,{uniforms:{}});
const active=new Map(),said=[];
const game={world,state,player,settings:{reduce:false},thirdPerson:{active:false},life:{traffic,people:{active}}};
const solid=game.solidTraffic=new SolidTraffic(game);
const ride=game.bus=new BusRide(game,text=>said.push(text));
const line=key=>net.lines.find(l=>l.key===key);
let time=0,FRAME=1/30;
const eyes=()=>({x:state.x,y:player.eye,z:state.z});
const tick=()=>{
  time+=FRAME;player.tick(FRAME);ride.advance(time,FRAME);
  if(traffic.buses.time!==time)traffic.buses.step(time,FRAME,active,eyes());
  if(traffic.group.visible)traffic.step(time,FRAME,active,eyes())
};
const until=(done,seconds,what)=>{
  for(let t=0;t<seconds;t+=FRAME){tick();if(done())return t}
  assert.fail('waited too long: '+what)
};
/** Another time of the day. */
const go=second=>{traffic.buses=buses(second,traffic)};
// Beside the pole, where the front door comes. Shows how the bus stands there.
const at=(l,o,left=-2.9,ahead=-1)=>{
  const p=l.at(o.s+l.kind.front+ahead);
  return {x:p.x+p.dz*left,z:p.z-p.dx*left,yaw:90,pitch:0}
};
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const inside=bus=>{
  const [side,,ahead]=ride.local(bus,state);
  return Math.abs(side)<1.2&&Math.abs(ahead)<bus.boxes[0].half
};
/** Seconds before the next bus of a line opens its doors at a stop. */
const before=(l,o,from,lead=20)=>go(next(l,o.s,from).t-lead);

// Waiting at a stop. The bus comes, and only then can anyone get on.
const loop=line('80 short loop'),[mills]=loop.stops.filter(o=>o.stop.name==='Linden at Babcock');
const after=loop.stops[loop.stops.indexOf(mills)+1];
before(loop,mills,43200,30);player.relocate(at(loop,mills));tick();
assert.equal(ride.find(),null);assert.equal(ride.board(),false);
until(()=>ride.find(),60,'a bus at the stop');
let bus=ride.find();
assert(bus.speed<.1&&Math.abs(bus.s-mills.s)<.3&&bus.line===loop);
state.mode='bike';assert.equal(ride.find(),null,'on foot only');state.mode='walk';
// The driver waits for someone at the door, then goes, and makes up for it.
let held=until(()=>!ride.find(),40,'the bus leaves without them');
assert(held>10&&held<22,'held the doors for '+held);
until(()=>bus.speed>3,20,'and drives on');
player.relocate(at(loop,mills,-12));
until(()=>!bus.loose||bus.s>mills.s+1500,300,'on time again');assert(bus.late<1);

before(loop,mills,43200);player.relocate(at(loop,mills));
until(()=>ride.find(),60,'the bus again');
assert(ride.board());
const mine=ride.bus,start=mine.s;
assert.equal(ride.label,'','nothing to press while walking in');
until(()=>ride.seated,12,'a seat');
assert(Math.abs(mine.s-start)<.05,'nobody drives off while someone walks in');
assert(inside(mine));
assert(Math.abs(player.eye-state.foot-1.216)<1e-6,'at eye level in the seat');
{
  const c=coaches.long,[seat]=seatsOf(c),[side,,ahead]=ride.local(mine,state);
  assert(Math.abs(side-seat.x)<.06&&Math.abs(ahead-(c.nose-seat.d))<.06,'on a seat of the bus');
  assert(player.eye-mine.y>1.6&&player.eye-mine.y<2.2,'eyes between sill and top of the window')
}

// Riding: always in the seat, facing along, and never out of the window.
said.length=0;
let was=null;
until(()=>{
  const [side,,ahead]=ride.local(mine,state);
  assert(Math.abs(side+.8)<.06&&Math.abs(ahead-1.5)<.06,'stays in the seat');
  if(was)assert(flat(state,was)<.5,'no jumps');
  was={x:state.x,z:state.z};
  return mine.speed>6
},90,'full speed');
const forward=Math.sin(state.yaw*Math.PI/180)*mine.dx-Math.cos(state.yaw*Math.PI/180)*mine.dz;
assert(forward>.99,'looks ahead');
assert.deepEqual(said,['Next stop · '+after.stop.name]);
assert.equal(ride.label,'Request stop · '+after.stop.name);
player.keys=new Set(['KeyW','KeyD']);
for(let i=0;i<30;i++)tick();
player.keys.clear();
assert(ride.seated&&inside(mine),'walking keys do not leave the bus');
assert.equal(standUp(player),false);assert.equal(player.jump(),false);
assert.equal(traffic.buses.me,null);
assert(mine.person>99&&!traffic.vulnerable(eyes(),FRAME,active).length,'not in the way of their own bus');

// Ask for the stop, change your mind, ask again.
// Between two stops there is no way out, whatever they press.
ride.alight();assert(!ride.path&&ride.riding,'no way out between stops');
ride.press();assert(ride.riding&&!ride.path&&ride.requested);assert.equal(ride.label,'Stopping at '+after.stop.name);
ride.press();assert(!ride.requested);ride.press();
until(()=>!ride.riding,240,'the next stop');
assert(flat(state,at(loop,after))<2.5,'out at '+after.stop.name);
const clear=()=>{
  assert(!player.chair&&!world.roadway(state.x,state.z)&&!world.collide(state.x,state.z,.34),'on a clear curb');
  assert(Math.abs(state.foot-world.floor(state.x,state.z))<.01)
};
clear();assert(!mine.hold&&!mine.ridden&&!traffic.aboard);
// The camera behind them stays out of the bus.
assert(ride.blocks({x:mine.x,y:state.foot+2,z:mine.z},.2));
assert(ride.blocks({x:mine.boxes[1].x,y:state.foot+2,z:mine.boxes[1].z},.2));
assert(!ride.blocks({x:mine.x,y:state.foot+6,z:mine.z},.2));
assert(!ride.blocks({x:state.x,y:state.foot+1.7,z:state.z},.2));

// Every line, long and short, doors right and left. From its first stop to the
// next one on request, also where the stored bus would pass, then to its end.
FRAME=1/15;
const trips=new Map();
for(const d of duties())for(const g of d.legs){
  const key=g.line.key+(g.run.leaves?'':' ends');
  if(!g.run.empty&&!trips.has(key)&&g.t[g.from]>6*3600)trips.set(key,[d,g])
}
assert(trips.size>=36);
let longest=0,asked=0,ends=0;
for(const [key,[duty,leg]] of trips)for(const request of [true,false]){
  const {run,line:l}=leg,list=ride.stops(run),[o]=list,last=list.at(-1);
  go(Math.max(leg.t[leg.from]-5,when(leg,o.s-30)-20));player.relocate({x:0,z:0,yaw:0,pitch:0});
  // Right at the pole, even where the curb is narrow.
  const {x,z}=at(l,o,o.left?2.9:-2.9);Object.assign(state,{x,z,foot:world.floor(x,z)});
  // In a row of resting buses the door is some way behind the pole.
  until(()=>{
    const b=traffic.buses.near.find(b=>b.duty===duty&&b.run===run),door=b&&ride.door(b,.95);
    if(!door||door.away<2.6)return !!door;
    const p=ride.world(b,[door.door[0]*2.4,0,door.door[1]]);player.relocate({x:p.x,z:p.z,yaw:0,pitch:0})
  },500,'a bus of '+key);
  assert(ride.board(),key);until(()=>ride.seated,14,key);said.length=0;
  const {bus:b}=ride,out=stop=>{
    const p=ride.world(b,[0,0,b.boxes[0].half-1]);
    assert(flat(p,at(l,stop,0))<46&&flat(state,p)<14,`${key}: ${flat(p,at(l,stop,0))} and ${flat(state,p)} m from ${stop.stop.name}`)
  };
  if(request){
    until(()=>said.some(s=>s.startsWith('Next stop')),400,key);
    if(ride.next===last)ride.leave();
    else{
      const goal=ride.next;ride.press();
      until(()=>!ride.riding,900,key+' to '+goal.stop.name);asked++;
      out(goal);clear()
    }
  }else{
    until(()=>{longest=Math.max(longest,ride.idle);return !ride.riding},3600,key);ends++;
    assert(said.includes('Last stop · '+last.stop.name),key);out(last);clear()
  }
}
assert(asked>30&&ends>=36&&longest<40,`an ordinary wait looks blocked: ${longest}`);
FRAME=1/30;

// Buses are solid on foot and on both bikes, from every side.
const long=line('A west'),short=line('28 west'),straight=l=>l.stops.find(o=>/East Campus/.test(o.stop.name)).s-70;
for(const l of [short,long]){
  go(next(l,straight(l),43200).t);
  const p=l.at(straight(l));Object.assign(state,{x:p.x-20,z:p.z+9});tick();
  bus=traffic.buses.near.find(b=>b.line===l);bus.alpha=1;
  assert(solid.vehicles.includes(bus.boxes[0]));
  assert.equal(solid.vehicles.length,traffic.buses.near.flatMap(b=>b.alpha>.5?b.boxes:[]).length);
  for(const [n,v] of bus.boxes.entries())for(const mode of ['walk','bike','recumbent'])
    for(const [left,ahead] of [[1,0],[-1,0],[0,n?-1:1],[1,.6],[-1,-.6]]){
      const side=left*(v.width+1.6),along=left?ahead*v.half:ahead*(v.half+1.6);
      Object.assign(state,{mode,x:v.x+v.dz*side+v.dx*along,z:v.z-v.dx*side+v.dz*along});
      state.foot=world.floor(state.x,state.z);
      const aim=left?[v.x+v.dx*along,v.z+v.dz*along]:[v.x,v.z];
      state.yaw=Math.atan2(aim[0]-state.x,state.z-aim[1])*180/Math.PI;
      let nearest=Infinity;
      for(let i=0;i<90;i++){player.keys=new Set(['KeyW','ShiftLeft']);player.tick(1/60);nearest=Math.min(nearest,gapTo(v,state))}
      player.stop();
      assert(nearest>.15&&nearest<1,`${mode} went into a bus from ${left},${ahead}: ${nearest}`);
      // Pushed against it, they can still turn around and walk off.
      state.yaw+=180;player.keys=new Set(['KeyW']);for(let i=0;i<60;i++)player.tick(1/60);player.stop();
      assert(gapTo(v,state)>.6,mode+' is stuck to it')
    }
  // One that rolls into someone moves them aside.
  const [v]=bus.boxes;
  Object.assign(state,{mode:'walk',x:v.x+v.dz*1.1,z:v.z-v.dx*1.1});
  for(let i=0;i<30;i++)solid.makeWay(1/60);
  assert(gapTo(v,state)>.2,'pushed clear')
}
// One on a bridge is in nobody's way on the street below.
{
  const l=line('A west');let s=l.deck[0];
  do{place(bus,l,s+=2);bus.stand=stand(bus,world,upperLevel)}while(bus.stand.bodies[0].y<world.altitude(bus.x,bus.z)+3);
  for(const [i,o] of bus.boxes.entries())o.y=bus.stand.bodies[i].y;
  traffic.buses.near=[bus];const {x,z}=bus;
  assert(!traffic.buses.solid(world.altitude(x,z)).includes(bus.boxes[0]));
  assert(traffic.buses.solid(bus.stand.bodies[0].y).includes(bus.boxes[0]));
  assert(ride.blocks({x,y:bus.stand.bodies[0].y+1,z},.2)&&!ride.blocks({x,y:world.altitude(x,z)+1,z},.2))
}

// Travelling away from the seat frees it. So does going home mid-ride.
const board=()=>{
  before(loop,mills,43200);player.relocate(at(loop,mills));until(()=>ride.find(),60,'a bus');
  ride.board();until(()=>ride.seated,12,'a seat')
};
board();player.relocate({x:0,z:0,yaw:0,pitch:0});tick();
assert(!ride.riding&&!traffic.aboard&&Math.hypot(state.x,state.z)<12);
board();until(()=>ride.bus.speed>5,60,'moving');
ride.leave();
assert(!ride.riding);clear();
assert(loop.stops.some(o=>flat(state,at(loop,o))<14),'a ride cut short still ends at a stop');
// The page slept for ten minutes: the bus is late now, and nobody is thrown out.
{
  board();until(()=>ride.bus.speed>5,60,'moving');
  const {bus:b}=ride,{x,z}=b,{clock}=traffic.buses;
  clock.tick=function(){this.second+=600;this.jumped=true};tick();delete clock.tick;
  assert(ride.bus===b&&flat(b,{x,z})<1&&traffic.buses.near[0]===b);tick();
  assert(b.late>500);ride.press();until(()=>!ride.riding,240,'the next stop, late');clear();
  // The timetable of another day does not know the bus.
  board();until(()=>ride.bus.speed>5,60,'moving');
  traffic.buses.duties=duties('break');traffic.buses.clear();tick();
  assert(!ride.riding);clear()
}
// In a bus that rests with open doors the way out stays open, but nobody has
// to take it.
{
  let rest;
  for(const d of duties())for(const g of d.legs)if(!rest&&g.line===loop&&!g.run.empty&&g.t[g.from]>43200)
    for(let i=g.from;i<g.to-1;i++)if(g.open[i]&&g.s[i]===g.s[i+1]&&g.t[i+1]-g.t[i]>150){
      const o=ride.stops(g.run).slice(0,-1).find(o=>Math.abs(o.s-g.s[i])<40);if(o)rest??={d,o,t:g.t[i]}
    }
  go(rest.t+10);player.relocate({x:0,z:0,yaw:0,pitch:0});
  const p=loop.at(rest.o.s);Object.assign(state,{x:p.x-p.dz*4,z:p.z+p.dx*4});tick();
  const b=traffic.buses.near.find(b=>b.duty===rest.d);until(()=>ride.door(b,.95),20,'open doors');
  const [side,z]=ride.door(b,.95).door,q=ride.world(b,[side*2.2,0,z]);
  player.relocate({x:q.x,z:q.z,yaw:0,pitch:0});until(()=>ride.find()===b,5,'a resting bus');
  ride.board();until(()=>ride.seated,14,'a seat');
  for(let t=0;t<20;t+=FRAME)tick();
  assert(ride.seated&&b.door===1&&b.speed===0,'nobody is put out of a resting bus');
  assert.equal(ride.label,'Get off');ride.press();until(()=>!ride.riding,8,'out again');clear()
}
// The page slept for one round of the loop. The next trip begins at the end of
// this one, not where the two buses meet.
for(const minutes of [41,42,43,44]){
  board();until(()=>ride.bus.speed>5,60,'moving');
  const {clock}=traffic.buses,{last}=ride;FRAME=1/15;said.length=0;
  clock.tick=function(){this.second+=minutes*60;this.jumped=true};tick();delete clock.tick;
  until(()=>!ride.riding,3600,'the last stop');FRAME=1/30;
  assert(said.includes('Last stop · '+last.stop.name)&&flat(state,at(loop,last))<40,'put out on the way, '+minutes);clear()
}
// Two buses at a platform between the lanes: both open on its side.
{
  const l=line('F east'),o=l.stops.findLast(o=>o.left);let seen=0;
  for(const d of duties())for(const g of d.legs)if(g.line===l&&!g.run.empty)for(let i=g.from;i<g.to-1;i++)
    if(g.open[i]&&o.s-g.s[i]>9&&o.s-g.s[i]<30&&g.t[i+1]-g.t[i]>5){
      const p=l.at(g.s[i]);go(g.t[i]+3);Object.assign(state,{x:p.x+20,z:p.z+20});
      for(let k=0;k<30;k++)tick();
      const b=traffic.buses.near.find(b=>b.duty===d);assert(b.door>0&&b.left,'opens on the street side');seen++
    }
  assert(seen>4)
}
// A blocked bus must not strand its passenger. An ordinary wait is not a block.
{
  const {others}=traffic;
  const stall=()=>{
    board();until(()=>ride.bus.speed>4,60,'moving');
    const {bus:v}=ride,p=loop.at(v.s+v.kind.front+18);
    // Someone's car, left across the lane.
    const car={half:2.23,width:.954,speed:0,x:p.x,z:p.z,dx:p.dx,dz:p.dz};
    traffic.others=()=>[{x:car.x,z:car.z,vx:0,vz:0,radius:1,car}];
    ride.press();assert(ride.requested);
    for(let t=0;t<44;t+=FRAME)tick();
    assert(ride.riding&&!ride.stuck,'a short wait is not stuck');
    until(()=>ride.stuck,30,'a blocked bus');
    assert(v.boxes.every(o=>gapTo(o,car)>1)&&v.why==='car');
    return v
  };
  const lands=()=>{
    assert(!ride.riding&&!traffic.aboard&&state.speed===0);clear();
    assert(traffic.buses.solid().every(b=>gapTo(b,state)>.34));
    const x=state.x,z=state.z;
    player.keys=new Set(['KeyW']);for(let i=0;i<30;i++)tick();player.keys.clear();
    assert(Math.hypot(state.x-x,state.z-z)>.3,'can walk on')
  };
  said.length=0;stall();
  assert.match(ride.label,/^Get off · (Linden|Babcock)/);
  assert(said.some(s=>s.startsWith('The bus is stuck')));
  const spot=ride.wayOut();
  ride.press();assert(flat(state,spot)<.1&&loop.stops.some(o=>flat(state,at(loop,o))<14),'out at an official stop');
  lands();traffic.others=others;
  // Someone's car stands on that curb: another place at the stop, still clear.
  const v=stall(),parked={...ride.wayOut(),dx:v.dx,dz:v.dz,half:2.23,width:.954};
  game.cars={moving:()=>[...traffic.buses.solid(),parked]};
  ride.press();assert(gapTo(parked,state)>.34);delete game.cars;lands();
  // The road clears again: back to asking for the stop, and out there.
  traffic.others=others;stall();traffic.others=others;
  until(()=>!ride.stuck,30,'the bus moves on');
  assert.equal(ride.label,'Stopping at '+after.stop.name);
  until(()=>!ride.riding,90,'the stop after all');lands()
}
// Cars share the street with the bus. Neither takes over the other's part.
{
  before(line('28 west'),short.stops.find(o=>/East Campus/.test(o.stop.name)),43200);
  player.relocate(at(short,short.stops.find(o=>/East Campus/.test(o.stop.name)),-6));
  traffic.group.visible=true;traffic.begin=function(time){this.flow=new TrafficFlow(world,time)};
  for(let i=0;i<60;i++)tick();
  Object.assign(game,{scene:new T.Scene(),character:'f09'});
  game.life.street={parkedCars:()=>[]};
  const cars=game.cars=new Cars(game),[v]=ride.buses,[box]=v.boxes;v.alpha=1;
  assert.equal(player.traffic(v.x,v.z,.2),'traffic','a bus is still solid');
  cars.current={x:0,z:0,dx:1,dz:0,speed:9,half:2.2,width:.95};cars.list.push(cars.current);
  tick();assert(traffic.aboard&&!traffic.buses.me,'a driver is not a walker');
  assert.deepEqual(traffic.buses.driven.map(c=>[c.x,c.speed]),[[0,9]],'the car is what the buses see');
  cars.current=null;cars.list.length=0;assert(!traffic.aboard);
  const left={x:v.x+60,z:v.z,dx:1,dz:0,half:2.2,width:.95};
  cars.list.push(left);
  for(const list of [solid.vehicles,cars.moving()])
    assert(list.includes(left)&&list.includes(box)&&list.includes(traffic.flow.units[0]),'cars and buses in one list');
  // A motorcycle stops for a bus as for a car, and knows how fast and how high it is.
  const {cars:around}=CampusLife.prototype.around.call({traffic,people:{active}});
  assert(around.includes(box)&&box.speed===v.speed&&Math.abs(box.y-v.y)<.5&&around.length>9);
  // And a bus sees a motorcycle at any speed, but not its rider as someone who waits.
  const moto={x:0,z:0,y:20,speed:40,radius:1.1};
  traffic.buses.people(eyes(),1/60,active,moto);moto.x=40/60;
  const [seen]=traffic.buses.people(eyes(),1/60,active,moto);
  assert(Math.abs(seen.vx-40)<.1&&seen.radius===1.1&&!traffic.buses.me)
}
// The view from behind draws the visitor as well. They still count once.
{
  const {buses:fleet}=traffic,you=new T.Object3D(),crowd=new T.Group();
  you.name='You';crowd.add(you);fleet.crowd=crowd;you.position.set(state.x,state.foot,state.z);
  for(const [x,n] of [[0,1],[.1,1]]){
    const list=fleet.people({x:state.x+x,y:state.foot+1.7,z:state.z},1/30,active);assert.equal(list.length,n)
  }
  assert.equal(fleet.still,0,'someone who walks is not waiting');
  you.position.x+=30;fleet.people(eyes(),1/30,active);assert.equal(fleet.me.x,state.x+30,'a drone is elsewhere')
}
// Nobody aboard is the player's double, whoever they play as, and nobody takes
// the seat of the visitor.
for(const {id} of CHARACTERS){
  const riders=new BusRiders({character:id});
  for(const bus of [0,1,77])for(let i=0;i<6;i++)assert.notEqual(riders.who(bus,i),id)
}
console.log('Bus: boarding, riding, every line, solid bodies and leaving passed',{asked,ends})
