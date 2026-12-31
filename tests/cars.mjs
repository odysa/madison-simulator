// Getting in and out, driving, traffic and curb parking on the real campus.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,Grid,closest} from '../src/geo.js';
import {oneWay} from '../src/oneway.js';
import {Player} from '../src/player.js';
import {Cars} from '../src/cars.js';
import {SolidTraffic} from '../src/solid-traffic.js';
import {TrafficFlow} from '../src/life-traffic-flow.js';
import {signalPhase} from '../src/road-controls.js';
import {parkAlongStreets} from '../src/street-parking.js';
import {CAR,beside,blockBody,gapTo,overlaps} from '../src/car-shape.js';
import {streets} from '../src/streets.js';
import {bridgeDeck} from '../src/park-bridge.js';
import {overpasses} from '../src/overpasses.js';
import {onGrade} from '../src/life-traffic.js';
import {RoadShadows} from '../src/life-traffic-shadow.js';

const load=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const world=new Campus(JSON.parse(load('campus')),new Int16Array(load('height').buffer));
const FRAME=1/60;

// Curb parking: on side streets, clear of everything, facing with traffic.
const tiles=new Grid(52);
parkAlongStreets(world,tiles);
const parked=[...new Set([...tiles.cells.values()].flat())];
assert(parked.length>300,'enough cars to find one: '+parked.length);
for(const o of parked){
  const at={x:o.x,z:o.z,dx:-Math.sin(o.a),dz:Math.cos(o.a)};
  const [road,near]=world.street.get(o.x,o.z).filter(r=>r[0]===2).map(r=>[r,closest(r[4],o.x,o.z)]).sort((a,b)=>a[1].dist-b[1].dist)[0];
  assert(near.dist+CAR.width<road[1]*.5+.1,'on the pavement');
  assert(near.dist-CAR.width>.9,'the middle of the street stays open');
  const along=Math.cos(near.angle)*at.dx+Math.sin(near.angle)*at.dz,way=oneWay(road);
  if(way)assert(along*way>.9,'with a one-way street');
  assert.equal(o.solid.length,3);
  assert.equal(world.collide(o.x,o.z,.2),'furniture')
}

const state={x:0,z:0,yaw:0,pitch:0,foot:0,speed:0,mode:'walk'};
const notices=[],player=new Player(world,state,{step(){}},text=>notices.push(text));
const flow=new TrafficFlow(world);
const removed=[],street={
  parkedCars:(x,z,r)=>[...tiles.near(x,z,r)],
  remove(o){removed.push(o);tiles.get(o.x,o.z).splice(tiles.get(o.x,o.z).indexOf(o),1);for(const part of o.solid)world.clearCircle(part)}
};
const active=new Map(),game={world,state,player,scene:new T.Scene(),character:'f09',
  life:{street,people:{active},traffic:{group:{visible:true},flow,riders:[]}}};
const cars=game.cars=new Cars(game),solid=new SolidTraffic(game);
cars.board=()=>{state.mode='car'};
const stand=(p,mode='walk')=>Object.assign(state,{x:p.x,z:p.z,mode,foot:world.floor(p.x,p.z)});
const drive=(seconds,...keys)=>{
  player.keys=new Set(keys);
  for(let t=0;t<seconds;t+=FRAME)player.tick(FRAME);
  player.keys.clear()
};
const out=()=>{const ok=cars.leave();if(ok)state.mode='walk';return ok};

// An ordinary car's pace with Shift: 60 mph in seven seconds or so, then well past it. W alone
// keeps to 25 mph, as no street is listed out here.
{
  const open={...world,collide:()=>null,deck:()=>0,floor:()=>0,altitude:()=>0,roadway:()=>true,paved:world.paved};
  const s={...state,x:5000,z:5000},p=new Player(open,s,{step(){}},()=>{});
  p.driving.begin({x:5000,z:5000,dx:0,dz:-1,seed:1,distance:0,braking:0});
  s.mode='car';p.keys=new Set(['KeyW','ShiftLeft']);
  const mph=v=>v/.44704;let seconds=0;
  while(mph(p.speed)<60&&seconds<20){p.tick(FRAME);seconds+=FRAME}
  assert(seconds>5&&seconds<10,'60 mph after '+seconds);
  for(let i=0;i<3000;i++)p.tick(FRAME);
  assert(Math.abs(mph(p.speed)-120)<1.5,'reaches 120');
  p.keys.delete('ShiftLeft');for(let i=0;i<1200;i++)p.tick(FRAME);
  assert.equal(p.driving.limit,25);
  assert(Math.abs(mph(p.speed)-25)<.01,'eases back to 25');
  // The stick: most of the way is the limit, past the rim is everything.
  p.keys.clear();p.pad=[0,.7];p.tick(FRAME);assert(Math.abs(mph(p.speed)-25)<.01,'a thumb short of the rim');
  p.pad=[0,1];p.stickBoost=true;for(let i=0;i<300;i++)p.tick(FRAME);
  assert(mph(p.speed)>40,'past the rim');
  p.pad=[0,0];p.stickBoost=false;p.keys=new Set(['KeyW','ShiftLeft']);for(let i=0;i<3000;i++)p.tick(FRAME);
  p.keys.add('KeyD');const yaw=s.yaw,v=p.speed;for(let i=0;i<60;i++)p.tick(FRAME);
  assert((s.yaw-yaw+360)%360*Math.PI/180*v<8.5,'no sharp turns at speed');
  // The body is stopped by a wall between two frames at full speed.
  p.keys=new Set(['KeyW','ShiftLeft']);const wallZ=s.z-40,wallX=s.x;Object.assign(s,{yaw:0});
  open.collide=(x,z)=>z<wallZ?'building':null;
  for(let i=0;i<120;i++)p.tick(FRAME);
  assert(s.z>wallZ,'no tunnelling')
}

// A parked car on a straight stretch.
const level=parked.filter(o=>o.x>-1500&&o.x<500).find(o=>{
  const at={x:o.x,z:o.z,dx:-Math.sin(o.a),dz:Math.cos(o.a)};
  return [6,12,18,24,30,36].every(d=>{const p=beside(at,1.4,d);return !world.collide(p.x,p.z,1.3)&&world.roadway(p.x,p.z)})
});
const spot={x:level.x,z:level.z,dx:-Math.sin(level.a),dz:Math.cos(level.a)};
stand(beside(spot,6,0));
assert.equal(cars.find(),null,'too far to reach');
stand(beside(spot,1.5,0));
assert.equal(cars.find().kind,'parked');
state.mode='bike';assert.equal(cars.find(),null,'on foot only');state.mode='walk';
assert.equal(cars.take(),'parked');
assert.equal(state.mode,'car');assert.deepEqual(removed,[level]);
assert.equal(world.collide(level.x,level.z,.2),null,'its old place is free');
assert(Math.hypot(state.x-spot.x,state.z-spot.z)<1e-9);
const heading=()=>[Math.sin(state.yaw*Math.PI/180),-Math.cos(state.yaw*Math.PI/180)];
assert(Math.abs(heading()[0]-spot.dx)<1e-6&&Math.abs(heading()[1]-spot.dz)<1e-6,'keeps its heading');

// W holds the posted limit down Campus Drive, 35, then 30, then 25 mph, and is down to each new
// limit at its sign. Shift goes past it.
{
  const net=streets(world);
  const at=(x,road)=>{
    const s=net.pieces.find(p=>p.name===road&&Math.min(p.a,p.c)<=x&&Math.max(p.a,p.c)>=x),f=(x-s.a)/s.u;
    return {x,z:s.b+s.v*f,dx:Math.abs(s.u),dz:s.v*Math.sign(s.u)}
  };
  const drop=(x,...keys)=>{
    const s={...state,mode:'car'},p=new Player(world,s,{step(){}},()=>{}),signs=[];
    p.driving.begin({...at(x,'Campus Drive'),seed:1,distance:0,braking:0});p.driving.blocked=()=>null;
    p.keys=new Set(keys);
    for(let i=0;i<60*70&&s.x<-1040;i++){
      // Stay on the centre line. This is about speed, not steering.
      const lane=at(s.x,'Campus Drive');
      Object.assign(s,{z:lane.z,yaw:Math.atan2(lane.dx,-lane.dz)*180/Math.PI});
      p.tick(FRAME);
      if(signs.at(-1)?.limit!==p.driving.limit)signs.push({limit:p.driving.limit,mph:p.speed/.44704,top:0});
      signs.at(-1).top=Math.max(signs.at(-1).top,p.speed/.44704)
    }
    return signs
  };
  const signs=drop(-1700,'KeyW');
  assert.deepEqual(signs.map(s=>s.limit),[35,30,25],JSON.stringify(signs));
  for(const {limit,top} of signs)assert(top<limit+1.5&&top>limit-1,`${top} mph where ${limit} is posted`);
  assert(drop(-1700,'KeyW','ShiftLeft')[0].top>60,'Shift goes past the limit')
}

// A dead end stops the motorcycle, not a car: it may go on into a lot.
{
  const net=streets(world);let ends=0;
  for(const s of net.pieces){
    if(!s.open[1]||s.length<8)continue;
    const yaw=Math.atan2(s.u,-s.v)*180/Math.PI,x=s.c-s.u*2,z=s.d-s.v*2;
    assert(net.cruise(s,x,z,yaw)<3);assert.equal(net.cruise(s,x,z,yaw,false),s.mph*.44704);ends++
  }
  assert(ends>3,'only '+ends+' dead ends')
}

// Pull out around the next car, then brake.
drive(.8,'KeyW','KeyA');drive(1,'KeyW');
const v=player.speed;
assert(v>2&&v<10,'pulls away at '+v);
assert(cars.current.distance>1,'wheels roll');
const before={...state};
drive(1.6,'Space');
assert(player.speed<.01,'hand brake');
assert(Math.hypot(state.x-before.x,state.z-before.z)<v*1.2);
const yaw=state.yaw;
drive(1,'KeyD');
assert.equal(state.yaw,yaw,'no turning on the spot');
drive(1,'KeyS');
assert(player.forward<-1&&player.forward>=-3.61,'reverses slowly');
drive(1.2,'Space');

// Looking around turns the view and leaves the car alone.
const course=state.yaw;
player.turnView(120,-5);
assert.equal(state.yaw,course);
assert(Math.abs(player.driving.viewYaw-state.yaw-120)<1);

// Someone in the way: the car stops short and never touches them.
const [dx,dz]=heading(),person={x:state.x+dx*11,z:state.z+dz*11};
active.set({ride:false},{mesh:{visible:true,position:person}});
drive(6,'KeyW','ShiftLeft');
assert(player.speed<.05&&gapTo(cars.current,person)>.4,'waits for a pedestrian '+gapTo(cars.current,person));
active.clear();

// Out on the left, and the car blocks the way again.
const car=cars.current;
assert(out());
assert(gapTo(car,state)>.2&&gapTo(car,state)<1.6);
assert.equal(world.collide(state.x,state.z,.3),null,'steps onto free ground');
assert.equal(world.collide(car.x,car.z,.2),'furniture');
assert.equal(cars.find().item,car);
assert.equal(cars.take(),'left');
assert.equal(world.collide(car.x,car.z,.2),null);
assert(out());

// Walls stop it at any speed.
const wall=world.buildings.find(b=>b.x>-400&&b.x<100&&b.z>100&&b.z<400&&b.r>18);
for(let turn=0;turn<360;turn+=45){
  const a=turn*Math.PI/180,ux=Math.sin(a),uz=-Math.cos(a);
  const from={x:wall.x-ux*(wall.r+16),z:wall.z-uz*(wall.r+16),dx:ux,dz:uz,seed:1};
  if(world.collide(from.x,from.z,3))continue;
  player.driving.begin(Object.assign(car,from));cars.current=car;car.solid=null;state.mode='car';
  drive(9,'KeyW','ShiftLeft');
  for(const d of [-1.43,0,1.43]){const p=beside(car,0,d);assert(!['building','tree','lake','boundary'].includes(world.collide(p.x,p.z,.75)),'through a wall from '+turn)}
}
// The lake too.
player.driving.begin(Object.assign(car,{x:60,z:14,dx:0,dz:-1}));
drive(6,'KeyW');
assert(world.floor(state.x,state.z)>.14&&!world.deck(state.x,state.z),'stays ashore');
cars.leave(true);state.mode='walk';

// A car in traffic yields to someone in front, then its driver gets out.
let time=12;
const taxi=flow.units.find(u=>!u.bus&&u.lane.name==='University Avenue'&&u.s>200&&u.lane.length-u.s>300);
stand({x:taxi.x+taxi.dx*16,z:taxi.z+taxi.dz*16});
for(let i=0;i<200;i++){time+=.05;flow.step(time,.05,[{x:state.x,z:state.z,vx:0,vz:0,radius:.59}])}
assert(taxi.speed<.3,'stops for a walker');
stand(beside(taxi,1.5,.4));
assert.equal(cars.find().kind,'traffic');
const count=flow.units.length,said=[];
cars.say=text=>said.push(text);
// Ask first. Walking off calls it off, and the driver keeps the car.
assert.equal(cars.take(),'traffic');
assert(taxi.held&&flow.units.includes(taxi)&&!cars.list.includes(taxi),'the driver is asked first');
assert.equal(cars.find(),null,'one car at a time');
const stood=taxi.s;
for(let i=0;i<30;i++){time+=.05;flow.step(time,.05)}
assert(taxi.s-stood<.5,'waits while being asked');
stand(beside(taxi,8,0));cars.handOver(FRAME);
assert(!taxi.held&&!cars.boarding&&flow.units.includes(taxi),'walked away');
const walker={x:taxi.x+taxi.dx*9,z:taxi.z+taxi.dz*9,vx:0,vz:0,radius:.59};
for(let i=0;i<200;i++){time+=.05;flow.step(time,.05,[walker])}
stand(beside(taxi,1.5,.1));said.length=0;
assert.equal(cars.take(),'traffic');
const wait=seconds=>{for(let t=0;t<seconds;t+=FRAME){if(cars.boarding)cars.handOver(FRAME);for(const d of cars.drivers.list)cars.drivers.move(d,FRAME)}};
wait(3.6);
assert(said[0].includes('?')&&said[1]&&said.length===2,'a question and an answer');
assert(!flow.units.includes(taxi)&&!taxi.lane.units.includes(taxi));
assert.equal(state.mode,'walk','waits for the driver');
const [driver]=cars.drivers.list;
assert(driver&&driver.character!==game.character);
wait(1.2);
assert.equal(state.mode,'car');assert.equal(said.at(-1),'Thank you!');
assert(cars.drivers.waving(driver)>=0&&cars.drivers.waving(driver)<1.87&&!driver.speed,'a wave at the door');
assert(gapTo(cars.current,driver)>.3,'clear of the car');
for(let t=0;t<18;t+=FRAME)cars.drivers.move(driver,FRAME);
assert(!world.roadway(driver.x,driver.z),'walks to the curb');
assert(!world.collide(driver.x,driver.z,.25));
assert.equal(cars.drivers.waving(driver),Infinity);
cars.current.speed=4;
assert.equal(cars.drivers.waving(driver),0,'and one goodbye');
cars.current.speed=0;

// The street fills up again, and traffic waits behind a car left in a lane.
out();
for(let i=0;i<1300;i++){time+=.05;flow.step(time,.05,cars.roadUsers())}
assert.equal(flow.units.length,count,'another car joins the road');
for(const u of flow.units)assert(gapTo(cars.list.at(-1),u)>1,'nobody drives through it');

// The person at the wheel is the one who gets out, for every car.
for(let seed=0;seed<24;seed++){
  const [other]=[{...taxi,seed}];
  cars.drivers.getOut(other);
  assert.equal(cars.drivers.list.at(-1).character,cars.drivers.who(other));
  assert.notEqual(cars.drivers.who(other),game.character)
}
cars.drivers.clear();

// Moving cars are solid on foot and on both bikes, from every side.
cars.list.length=0;flow.reset(time);
const van=flow.units.find(u=>!u.bus&&u.lane.name==='University Avenue'&&u.s>150&&u.lane.length-u.s>200);
for(const mode of ['walk','bike','recumbent'])for(const [left,ahead] of [[2.4,0],[-2.4,0],[0,3.6],[0,-3.6],[2.2,2.6]]){
  const from=beside(van,left,ahead);
  stand(from,mode);
  Object.assign(state,{yaw:Math.atan2(van.x-from.x,from.z-van.z)*180/Math.PI});
  let nearest=Infinity;
  for(let i=0;i<120;i++){player.keys=new Set(['KeyW','ShiftLeft']);player.tick(FRAME);nearest=Math.min(nearest,gapTo(van,state))}
  player.stop();
  assert(nearest>.15,mode+' went into a car from '+[left,ahead]+': '+nearest)
}
// Standing in contact, a visitor can still walk away.
stand(beside(van,van.width+.1,0));
state.yaw=Math.atan2(van.dz,van.dx)*180/Math.PI;
player.keys=new Set(['KeyW']);for(let i=0;i<60;i++)player.tick(FRAME);player.stop();
assert(gapTo(van,state)>1,'steps away');
// A car that rolls into someone pushes them aside.
stand(beside(van,van.width-.2,.5));
for(let i=0;i<30;i++)solid.makeWay(FRAME);
assert(gapTo(van,state)>.2,'pushed clear');
state.mode='walk';

// At the front of a queue: patient at red, then everyone behind honks until
// the light turns red or the player moves.
{
  const lane=flow.lanes.find(l=>l.name==='University Avenue'&&l.track==='through');
  const stop=lane.stops.find(o=>o.s>250),at=lane.at(stop.s-CAR.half-1);
  const mine={...at,seed:1,bus:false,half:CAR.half,width:CAR.width,distance:0,braking:0,speed:0};
  cars.list.length=0;cars.list.push(mine);cars.current=mine;stand(at,'car');
  const heard=[];let green=0,phase='',hushed=0;
  cars.honked=h=>heard.push({...h,phase,green});
  cars.horns.quiet=()=>hushed++;
  const step=()=>{
    time+=.05;flow.step(time,.05,cars.roadUsers());
    phase=signalPhase(time,lane.axis);green=phase==='green'?green+.05:0;
    cars.horns.update(time,.05,cars.current??cars.motorcycle())
  };
  // Four cars in line, at the start of a green light.
  const line=()=>{
    flow.reset(time);
    while(signalPhase(time,lane.axis)==='green')time+=.05;
    while(signalPhase(time,lane.axis)!=='green')time+=.05;
    for(const l of new Set([lane,lane.beside]))l.units.forEach((u,i)=>{u.s=l.length-60-i*30});
    const four=lane.units.slice(0,4);
    four.forEach((u,i)=>{u.s=lane.project(at.x,at.z)-8.7-i*6.2;u.speed=0;lane.at(u.s,u)});
    for(const u of [...lane.units.slice(4),...lane.beside.units])u.lane.at(u.s,u);
    cars.horns.reset();heard.length=0;green=0;hushed=0;
    return four
  };
  const four=line();
  while(green<9.5)step();
  assert.equal(new Set(heard.map(h=>h.seed)).size,new Set(four.map(u=>u.seed)).size,'everyone in line honks');
  for(const seed of new Set(heard.map(h=>h.seed)))assert(heard.some(h=>h.seed===seed));
  assert(heard.length>=7,'and keeps honking');
  assert.equal(heard.filter(h=>h.first).length,1);
  assert(heard.every(h=>h.phase==='green'&&h.green>3.9),'only well into a green light');
  assert.equal(heard[0].distance,Math.min(...heard.map(h=>h.distance)),'the nearest one starts');

  // Then around the player, one at a time, without touching anything.
  const order=[];let nearest=Infinity;
  for(let i=0;i<1800;i++){
    step();
    const turning=flow.units.filter(u=>u.around);
    assert(turning.length<2,'one by one');
    for(const u of turning){
      if(!order.includes(u))order.push(u);
      assert(!overlaps(u,mine,.05),'clear of the player');
      for(const o of flow.units)if(o!==u)assert(!overlaps(u,o),'clear of other traffic')
    }
  }
  assert.deepEqual(order.slice(0,4),four,'in the order of the line');
  assert(four.every(u=>u.s>lane.project(at.x,at.z)||u.home!==u.lane||u.s<200),'and past the player');

  // Nobody stops exactly in the middle of a lane. Off to a side, at an angle
  // or on the line between two lanes, the cars behind still find a way.
  for(const l of flow.lanes.filter(l=>l.beside))for(const aside of [-1.4,-.4,.4,1.4])for(const angle of [-.2,0,.2]){
    const middle=l.at(l.stops.find(o=>o.s>300).s-CAR.half-1),c=Math.cos(angle),n=Math.sin(angle);
    line();
    Object.assign(mine,beside(middle,aside,0),{dx:middle.dx*c-middle.dz*n,dz:middle.dz*c+middle.dx*n});
    for(const u of flow.units){u.s=u.lane.length-60-u.lane.units.indexOf(u)*30;u.lane.at(u.s,u)}
    const two=l.units.slice(0,2);
    two.forEach((u,i)=>{u.s=l.project(middle.x,middle.z)-8.7-i*6.2;u.speed=0;l.at(u.s,u)});
    const past=u=>(u.x-mine.x)*middle.dx+(u.z-mine.z)*middle.dz>5,gone=new Set();
    const last=new Map();
    for(let i=0;i<2400&&gone.size<2;i++){
      step();
      for(const u of flow.units){
        assert(!overlaps(u,mine),`touched at ${l.name} ${l.track} ${aside} ${angle}`);
        const p=last.get(u);
        if(p&&u.s>5&&u.lane.length-u.s>5)assert(Math.hypot(u.x-p.x,u.z-p.z)<.6,'no jumps');
        last.set(u,{x:u.x,z:u.z})
      }
      for(const u of two)if(past(u))gone.add(u)
    }
    assert.equal(gone.size,2,`stuck behind ${l.name} ${l.track} ${aside} ${angle}`)
  }
  Object.assign(mine,at);

  // Where they are not allowed to leave they stay, and red cuts the horns off.
  line();const {start}=flow.changes;flow.changes.start=()=>false;
  while(phase==='green'||!heard.length)step();
  assert.equal(hushed,1,'quiet at red');
  const last=heard.length;
  while(phase!=='green')step();
  assert(heard.length===last&&heard.every(h=>h.phase==='green'));
  assert(heard.length>30&&!flow.units.some(u=>u.around));
  flow.changes.start=start;

  // A bus is not in the traffic of the lane, but its driver honks as well.
  for(const u of line())u.s=5;
  const front=beside(at,0,-10),held={id:3,why:'car',door:0,speed:0,boxes:[{...front,dx:at.dx,dz:at.dz,half:6,width:1.27}]};
  game.life.traffic.buses={near:[held],solid:()=>held.boxes};
  for(const u of [...lane.units,...lane.beside.units]){u.s=5;u.lane.at(5,u)}
  while(green<9)step();
  assert(heard.some(h=>h.bus)&&heard.filter(h=>h.bus).length<5,'a held-up bus honks, but not all the time');
  heard.length=0;cars.horns.reset();held.door=1;for(let i=0;i<160;i++)cars.horns.update(time,.05);
  assert(!heard.some(h=>h.bus),'no honking at a stop');
  delete game.life.traffic.buses;

  // Moving ends the honking and calls the lane change off.
  line();
  while(!heard.length)step();
  hushed=0;mine.speed=5;cars.horns.update(time,.05,mine);
  assert(hushed===1&&!cars.horns.waited&&!cars.horns.due.size,'quiet as soon as the player moves');
  flow.step(time,.05,cars.roadUsers());
  assert(!flow.changes.waits.get(mine).seconds,'nobody still means to go around');
  mine.speed=0;

  // Someone on foot in front is a reason to stay.
  line();
  active.set({ride:false},{mesh:{visible:true,position:beside(mine,0,5)}});
  while(green<25){step();assert(!flow.units.some(u=>u.around),'waits with the player')}
  assert.equal(heard.length,0,'no honking at someone who waits for a pedestrian');
  active.clear();
  // The same for a motorcycle that stays at a green light.
  cars.list.length=0;cars.current=null;state.mode='moto';
  Object.assign(state,{x:at.x,z:at.z,yaw:Math.atan2(at.dx,-at.dz)*180/Math.PI,speed:0});
  const queue=line(),bike=cars.motorcycle();let touched=false;
  const rider=()=>({x:state.x,z:state.z,vx:0,vz:0,radius:1.1,mine:true,car:cars.motorcycle()});
  assert.equal(rider().car,bike,'drivers remember the same motorcycle');
  for(let i=0;i<1800;i++){
    time+=.05;flow.step(time,.05,[rider()]);
    phase=signalPhase(time,lane.axis);green=phase==='green'?green+.05:0;
    cars.horns.update(time,.05,bike);
    touched||=flow.units.some(u=>overlaps(u,bike))
  }
  assert(heard.length>2&&heard.every(h=>h.phase==='green'&&h.green>3.9),'they honk at a motorcycle');
  assert(!touched&&queue.every(u=>u.s>lane.project(at.x,at.z)||u.home!==u.lane||u.s<200),'and go around it');
  cars.current=null;state.mode='walk';
  cars.list.length=0;flow.reset(time);
  assert(flow.units.every(u=>u.lane===u.home&&u.lane.units.includes(u)))
}

// A bus nobody can take. The real buses do not belong to the flow of cars.
const avenue=flow.lanes.find(l=>l.name==='University Avenue'),berth=avenue.length*.5;
const bus={...avenue.at(berth),half:6.095,width:1.295,speed:0};
game.life.traffic.buses={solid:()=>[bus]};
stand(beside(bus,1.8,0));
assert.notEqual(cars.find()?.item,bus);
assert(cars.moving().includes(bus)&&solid.vehicles.includes(bus));

// Ground left behind is limited.
for(let i=0;i<24;i++){
  const c={...car,mesh:undefined,x:-1400+i*9,z:0};
  c.solid=blockBody(world,c);cars.list.push(c)
}
stand({x:300,z:300});cars.tidy();
assert(cars.list.length<=16);
// Driving at a standing bus: it stops or turns the car, corners included.
{
  const v=bus;
  for(const [back,side,turn] of [[14,0,0],[14,0,8],[-14,0,180],[0,6,90]]){
    const q=avenue.at(berth-back),a=turn*Math.PI/180;
    const car={...CAR,x:q.x+q.dz*side,z:q.z-q.dx*side,dx:q.dx*Math.cos(a)-q.dz*Math.sin(a),
      dz:q.dz*Math.cos(a)+q.dx*Math.sin(a),seed:4,bus:false,distance:0,braking:0,speed:0};
    cars.list.push(car);cars.current=car;state.mode='car';player.driving.begin(car);
    let nearest=Infinity;
    for(let t=0;t<4;t+=FRAME){
      drive(FRAME,'KeyW');
      assert(!overlaps(car,v),'a corner in the bus from '+turn);
      nearest=Math.min(nearest,Math.hypot(car.x-v.x,car.z-v.z))
    }
    assert(nearest<9.5,'reached the bus from '+turn);
    // And back out again.
    const {x,z}=car;drive(3,'KeyS');
    assert(Math.hypot(car.x-x,car.z-z)>.5,'free to back away from '+turn);
    cars.list.splice(cars.list.indexOf(car),1);cars.current=null;state.mode='walk'
  }
}
// Over every street overpass, both ways where that is allowed: on the deck, level, and the posted
// limit stays in sight. The streets below them stay on the ground.
{
  const net=streets(world),decks=net.pieces.filter(s=>s.over),mesh=new T.Object3D();
  assert.deepEqual([...new Set(decks.map(s=>s.name))].sort(),['Campus Drive','South Spooner Street']);
  const cross=(s,way)=>{
    // From 30 m before the piece to 30 m past it, straight on.
    const at=f=>({x:s.a+s.u*f,z:s.b+s.v*f}),from=at(way>0?-30:s.length+30),dx=s.u*way,dz=s.v*way;
    const st={...state,mode:'car'},p=new Player(world,st,{step(){}},()=>{}),mine={...CAR,...from,dx,dz,mesh,seed:1,distance:0,braking:0};
    p.driving.begin(mine);p.keys=new Set(['KeyW']);
    const yaw=st.yaw;let last=st.foot,on=0;
    for(let i=0;i<60*20&&(st.x-from.x)*dx+(st.z-from.z)*dz<s.length+60;i++){
      st.yaw=yaw;p.tick(FRAME);
      const deck=bridgeDeck(st.x,st.z);
      assert(Math.abs(st.foot-last)<.2,`a drop of ${last-st.foot} m on ${s.name}`);last=st.foot;
      if(deck===null)continue;
      on++;assert.equal(p.driving.limit,s.mph,s.name+' keeps its sign');
      assert(Math.abs(st.foot-deck)<.1,'on the deck of '+s.name);
      onGrade(world,mine);
      assert(Math.abs(mesh.position.y-deck)<.2&&Math.abs(mine.pitch)<.1&&Math.abs(mine.roll)<.1,'the car stands level on '+s.name)
    }
    return on
  };
  let crossed=0;
  for(const s of decks)for(const way of s.way?[s.way]:[1,-1]){
    const end={x:s.a+s.u*(way>0?s.length+30:-30),z:s.b+s.v*(way>0?s.length+30:-30)};
    if(world.collide(end.x,end.z,3)==='boundary')continue;
    if(cross(s,way)>20)crossed++
  }
  assert(crossed>=4,'only '+crossed+' crossings');
  // Get out up there, and in again. Nobody below can reach the car.
  const s=decks.find(q=>q.name==='Campus Drive'&&bridgeDeck((q.a+q.c)/2,(q.b+q.d)/2)!==null),x=(s.a+s.c)/2,z=(s.b+s.d)/2,deck=bridgeDeck(x,z);
  const mine={...CAR,x,z,dx:s.u*(s.way||1),dz:s.v*(s.way||1),foot:deck,seed:1,distance:0,braking:0};
  cars.list.push(mine);cars.current=mine;state.mode='car';player.driving.begin(mine);
  assert(Math.abs(state.foot-deck)<.01);
  assert(out());assert(Math.abs(state.foot-bridgeDeck(state.x,state.z))<.05,'steps out onto the deck');
  assert.equal(cars.find()?.item,mine);
  const up=state.foot;state.foot=world.floor(state.x,state.z);
  assert.equal(cars.find(),null,'out of reach from below');
  state.foot=up;assert.equal(cars.take(),'left');assert(Math.abs(state.foot-deck)<.05);
  assert(out());cars.unblock(mine);cars.list.splice(cars.list.indexOf(mine),1);state.mode='walk';
  // Grazing the guardrail on any road bridge keeps the car level on the deck instead of
  // rolling or plunging when an outer wheel steps past the deck edge.
  const roadBridges=overpasses.filter(o=>o.style==='divided'||o.style==='street');
  assert.equal(roadBridges.length,3);
  for(const o of roadBridges){
    let contacts=0;
    for(const side of [-1,1]){
      const sx=o.x-(o.l-1.5)*o.c-side*(o.r-2.2)*o.s,sz=o.z-(o.l-1.5)*o.s+side*(o.r-2.2)*o.c;
      const st={...state,x:sx,z:sz,foot:bridgeDeck(sx,sz),mode:'car'};
      const p=new Player(world,st,{step(){}},()=>{});
      const v={...CAR,x:sx,z:sz,dx:o.c,dz:o.s,foot:st.foot,mesh,seed:1,distance:0,braking:0};
      p.driving.begin(v);
      p.keys=new Set(['KeyW',side>0?'KeyD':'KeyA']);
      for(let i=0;i<60*6;i++){
        const u=(st.x-o.x)*o.c+(st.z-o.z)*o.s;
        if(u>o.l-.5)break;
        p.tick(FRAME);
        const top=bridgeDeck(v.x,v.z);
        if(top===null||Math.abs(v.foot-top)>.51)continue;
        if(Math.abs((v.z-o.z)*o.c-(v.x-o.x)*o.s)>o.r-1)contacts++;
        onGrade(world,v);
        assert(Math.abs(Math.atan(v.roll))*180/Math.PI<5,'rolled at guardrail on '+o.style);
        assert(Math.abs(Math.atan(v.pitch))*180/Math.PI<10,'pitched at guardrail on '+o.style);
        assert(Math.abs(mesh.position.y-v.foot)<.25,'plunged below deck on '+o.style)
      }
    }
    assert(contacts>50,'reached guardrail on '+o.style);
    // Driving underneath stays on the lower roadway and never snaps to the deck above.
    const low=world.floor(o.x,o.z),under={...CAR,x:o.x,z:o.z,dx:-o.s,dz:o.c,foot:low,mesh,seed:1,distance:0,braking:0};
    onGrade(world,under);
    assert(Math.abs(mesh.position.y-low)<.25,'underpass stays below '+o.style)
  }
  // Vehicle shadows on South Spooner Street bridge stay on the deck in the right lane
  // rather than dropping vertices 5-6 m down to the underpass below.
  const spooner=roadBridges.find(o=>o.style==='street');
  for(const sun of [new T.Vector3(.5,.5,.5),new T.Vector3(.95,.25,.1)]){
    const shadows=new RoadShadows(new T.Group(),{u:{},sun:sun.normalize()});
    for(const aside of [3,4,spooner.r-.85]){
      const sx=spooner.x-aside*spooner.s,sz=spooner.z+aside*spooner.c,foot=bridgeDeck(sx,sz);
      const v={...CAR,x:sx,z:sz,dx:spooner.c,dz:spooner.s,foot,pitch:0,roll:0,seed:1,bus:false};
      shadows.place(world,v,1);
      for(let i=0;i<77;i++)assert(Math.abs(shadows.position.getY(i)-foot)<.25,'shadow plunged off Spooner deck');
      shadows.count=0
    }
  }
}
console.log(`Cars: ${parked.length} at the curb, driving, braking, walls, people, traffic and handovers passed`);
