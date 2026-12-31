// Buses that somebody or something holds up: they stop, run late, stay out
// of each other and catch up. node tests/bus-late.mjs
import assert from 'node:assert/strict';
import * as T from 'three';
import {world,net,load,duties,light,Clock,buses,eyes,dice} from './bus-near.mjs';
import {at} from '../src/bus-plan.js';
import {overlap} from '../src/bus-chassis.js';
import {signalPhase} from '../src/road-controls.js';
import {Buses} from '../src/bus-fleet.js';
import {Traffic} from '../src/life-traffic.js';
import {TrafficFlow} from '../src/life-traffic-flow.js';

const nobody=new Map(),DT=.1;
const near=(a,b,r)=>Math.hypot(a.x-b.x,a.z-b.z)<r;

// ---- somebody stands in front of a bus for 5, 20 or 60 seconds
// Narrow corners first: there two buses cannot pass each other.
const places={'Observatory and Babcock':[-1040,80],'Marsh and Highland':[-2480,-200],
  'Linden and Charter':[-520,200],'Observatory and Elm':[-1500,60],
  'Memorial Union':[20,125],'University and Park':[-60,415],
  'State Street':[760,245],'Highland':[-2360,-80]};
const HARD=3.4,all={trials:0,touch:0,deep:0,late:0,back:0,lights:0,held:0,catching:0};
function moving(random,[x,z]){
  const list=duties();
  for(;;){
    const d=list[random()*list.length|0],t=d.begin+random()*(d.end-d.begin);
    if(t<6.5*3600||t>21*3600)continue;
    const p=at(d,t,{});
    if(!p||p.stands||p.v<3||p.s<25||p.s>p.line.length-90)continue;
    if(near(p.line.at(p.s),{x,z},90))return {d,t,p}
  }
}
function block(random,place,hold){
  const {d,t:second,p}=moving(random,place);
  const spot=p.line.at(p.s+d.kind.front+p.v*p.v/2.2+8);
  const me=eyes(spot.x,spot.z),fleet=buses(second-DT),{clock}=fleet;
  const was=new Map(),pairs=new Map();let time=0,stood=null,most=0;
  for(;;){
    fleet.step(time+=DT,DT,nobody,me);
    const list=fleet.near.filter(b=>b.alpha>0&&!b.over),own=list.find(b=>b.duty===d);
    if(stood===null&&(own?.speed===0&&own.why==='person'||time>150)){
      stood=time;if(own?.why==='person')all.held++
    }
    const free=stood!==null&&time>=stood+hold;
    if(free)me.y=999;
    for(const b of list){
      const plan=at(b.duty,clock.second,{}),o=was.get(b.duty),nose=b.s+b.kind.front;
      if(plan?.leg===b.leg)assert.ok(b.s<plan.s+.02,'ahead of the stored day');
      most=Math.max(most,b.late);
      if(o?.line===b.line&&Math.abs(b.s-o.s)<5){
        const brake=(o.v-b.speed)/DT;
        // only for a person it brakes harder, or behind a bus that does
        const next=b.why==='bus'&&b.by?.why==='person';
        if(o.loose&&b.loose&&b.why!=='person'&&o.why!=='person'&&!next)
          assert.ok(brake<HARD+.01,`${b.line.key} ${b.s} brakes with ${brake} ${b.why}`);
        assert.ok(b.s>o.s-.02,'backwards');
        for(const l of b.line.lights)if(b.loose&&l.s>=o.nose&&l.s<nose){
          all.lights++;
          assert.ok([-.4,0,.4].some(e=>signalPhase(time-DT+e,l.axis)!=='red'),'red light')
        }
      }
      was.set(b.duty,{line:b.line,s:b.s,nose,v:b.speed,loose:b.loose,why:b.why})
    }
    // whoever stands in front of a bus is not touched
    if(!free)for(const b of list)assert.ok(!b.boxes.some(o=>{
      const u=me.x-o.x,v=me.z-o.z;
      return Math.abs(u*o.dx+v*o.dz)<o.half+.3&&Math.abs(v*o.dx-u*o.dz)<o.width+.3
    })||b.speed<.3||!b.loose,'touched somebody');
    for(const [i,a] of list.entries())for(const b of list.slice(i+1)){
      if(!a.loose&&!b.loose||!near(a,b,30)||a.line.raised(a.s)!==b.line.raised(b.s))continue;
      const deep=overlap(a,b),key=a.id+' '+b.id;
      if(deep>.1)pairs.set(key,Math.max(pairs.get(key)??0,deep))
    }
    if(free&&time>stood+hold+.2&&!fleet.near.some(b=>b.loose&&b.late>.3))break;
    assert.ok(time<stood+hold+500||!free,'never on time again')
  }
  all.trials++;all.touch+=pairs.size;all.deep=Math.max(all.deep,...pairs.values());
  all.late=Math.max(all.late,most);all.catching+=time-stood-hold;
  all.back=Math.max(all.back,time-stood-hold)
}
for(const [i,place] of Object.values(places).entries()){
  const random=dice(101+i);
  for(const hold of [5,20,60])for(let n=0;n<10;n++)block(random,place,hold)
}
// At the narrowest corner two mirrors may still come 20 cm too close.
assert.ok(all.touch<=all.trials*.01&&all.deep<.3,JSON.stringify(all));
assert.ok(all.held>all.trials*.9&&all.lights>100&&all.catching/all.trials<75);

// ---- somebody walks into the way, and one who only stands beside it
{
  const random=dice(5),{d,t,p}=moving(random,[-60,415]);
  for(const [side,stops] of [[2.4,false],[.8,true]]){
    const s=p.line.at(p.s+d.kind.front+p.v*p.v/2.2+12),me=eyes(s.x+s.dz*side,s.z-s.dx*side);
    const fleet=buses(t-DT);let why=false;
    for(let k=1;k<70;k++){
      fleet.step(k*DT,DT,nobody,me);
      why||=fleet.near.find(b=>b.duty===d)?.why==='person'
    }
    assert.equal(why,stops,'person at '+side)
  }
  // The same with a friend or a student instead of the visitor.
  const s=p.line.at(p.s+d.kind.front+p.v*p.v/2.2+12),mesh=new T.Object3D();
  mesh.position.copy(eyes(s.x,s.z,0));
  const fleet=buses(t-DT),actors=new Map([[{idle:true},{mesh}]]);let why=false;
  for(let k=1;k<70;k++){
    fleet.step(k*DT,DT,actors,eyes(s.x+40,s.z+30));
    why||=fleet.near.find(b=>b.duty===d)?.why==='person'
  }
  assert.ok(why,'drove over a student');
  // The camera of a photo or a car is not the visitor.
  const far=buses(t-DT),camera={position:eyes(s.x,s.z)};why=false;far.draw=()=>{};
  for(let k=1;k<70;k++){
    far.update(camera,k*DT,DT,1,nobody,eyes(s.x+40,s.z+30));
    why||=far.near.find(b=>b.duty===d)?.why==='person'
  }
  assert.ok(!why,'stopped for a camera');
  // The Hot Dog Mobile, left across the lane or driven ahead of the bus.
  for(const speed of [0,3]){
    const scene=new T.Group(),van=new T.Group(),group=new T.Group();
    van.name='Hotdog mobile';group.visible=false;scene.add(group,van);
    const fleet=buses(t-DT,{world,group}),bus=()=>fleet.near.find(b=>b.duty===d);
    let from=p.s+d.kind.front+p.v*p.v/2.2+14,least=99;
    for(let k=1;k<150;k++){
      const o=p.line.at(from+=speed*DT);van.position.set(o.x,0,o.z);
      van.rotation.y=Math.atan2(-o.dx,-o.dz)+(speed?0:1.57);
      fleet.step(k*DT,DT,nobody,eyes(s.x+40,s.z+30));
      least=Math.min(least,from-(speed?2.65:1)-bus().s-d.kind.front)
    }
    assert.ok(least>.3&&least<9,`${least} m behind the van`);
    assert.ok(speed?bus().speed>1:bus().speed===0)
  }
}

// ---- nobody who waits at a stop is left behind, printed stop or not
{
  let called=0,plain=0;const random=dice(77),list=duties();
  while(called<12||plain<12){
    const d=list[random()*list.length|0],leg=d.legs[random()*d.legs.length|0];
    if(leg.run.empty)continue;
    const {line}=leg,q=line.stops[random()*line.stops.length|0];
    if(q.s<150||q.s>line.length-60||leg.s[leg.to-1]<q.s+20)continue;
    let i=leg.from;while(i<leg.to-1&&leg.s[i+1]<q.s)i++;
    const t=leg.t[i];if(t<leg.begin+30||leg.s[leg.from]>q.s-120)continue;
    let stands=false;
    for(let j=leg.from;j<leg.to-1;j++)
      stands||=leg.open[j]&&leg.s[j]===leg.s[j+1]&&Math.abs(leg.s[j]-q.s)<30;
    if(stands?plain>11:called>11)continue;
    const fleet=buses(t-25),o=line.at(q.s+d.kind.front),side=q.left?-2.8:2.8;
    const me=eyes(o.x-o.dz*side,o.z+o.dx*side),{y}=me;
    let open=false,time=0,seen=false,here=false,v=0;
    for(;time<160;){
      // some only come when the bus is near, or give no height
      const b=fleet.near.find(b=>b.duty===d);
      here||=b&&q.s-b.s<b.speed**2/3.2+3;
      me.y=(stands?plain:called)%2?here?y:999:undefined;
      fleet.step(time+=DT,DT,nobody,me);
      if(b&&!b.gone)seen=true;else if(seen)break;
      if(b?.call&&b.why==='stop'&&v>3)assert.ok(v-b.speed<.21,'brakes too hard for a stop');
      v=b?.speed??0;
      if(b?.door>.9&&b.speed===0&&Math.abs(b.s-q.s)<30)open=true
    }
    assert.ok(open,`${line.key} passed stop ${q.stop.id} at ${t|0}`);
    if(stands)plain++;else called++
  }
  // An empty bus on its way home has no sign and takes nobody along.
  const leg=list.flatMap(d=>d.legs).find(l=>l.run.empty&&l.line.stops.some(q=>
    q.s>l.s[l.from]+120&&q.s<l.s[l.to-1]-120)),{line}=leg;
  const q=line.stops.find(q=>q.s>leg.s[leg.from]+120),o=line.at(q.s+leg.duty.kind.front);
  let i=leg.from;while(leg.s[i+1]<q.s)i++;
  const fleet=buses(leg.t[i]-20),me=eyes(o.x-o.dz*2.8,o.z+o.dx*2.8);let past=false;
  for(let k=1;k<900&&!past;k++){
    fleet.step(k*DT,DT,nobody,me);const b=fleet.near.find(b=>b.duty===leg.duty);
    if(b)assert.ok(!b.call&&!b.door);past=b?.leg===leg&&b.s>q.s+20
  }
  assert.ok(past,'an empty bus waits for a visitor')
}

// ---- late at the end of a trip, behind a bus that waits there for minutes
{
  const second=43560,stand={x:6,z:125},me=eyes(20,125),fleet=buses(second);
  const d=duties().find(d=>{
    const p=at(d,second+60,{});return p&&near(p.line.at(p.s),stand,5)
  });
  for(let k=1;k<45/DT;k++){if(k>15/DT)me.y=999;fleet.step(k*DT,DT,nobody,me)}
  const b=fleet.near.find(b=>b.duty===d);
  assert.ok(near(b,stand,1)&&!b.loose&&b.late===0,'waits as a late one')
}

// ---- held at a stop, as by somebody who gets on; then it leaves
{
  const leg=duties().flatMap(d=>d.legs).find(l=>l.begin>9*3600&&l.line.key==='80 short loop');
  const d=leg.duty;let i=leg.from+1;while(!leg.open[i]||leg.s[i]<900||leg.s[i+1]!==leg.s[i])i++;
  const p=leg.line.at(leg.s[i]),me=eyes(p.x+60,p.z+40),fleet=buses(leg.t[i]-20);let time=0;
  const run=seconds=>{for(const end=time+seconds;time<end-1e-6;)fleet.step(time+=DT,DT,nobody,me)};
  const bus=()=>fleet.near.find(b=>b.duty===d);
  while(bus()?.door!==1)run(DT);
  bus().hold=true;run(90);
  assert.ok(bus().speed===0&&bus().door===1&&Math.abs(bus().s-leg.s[i])<.1,'did not wait');
  bus().hold=false;run(9);assert.ok(bus().speed>0&&bus().door===0&&bus().late>20);
  // Nobody who sits in it is in its way, and it moves once in a frame.
  fleet.draw=()=>{};
  for(let k=0;k<400&&bus();k++){
    const b=bus(),{x,z,s}=b,seat={...eyes(x,z),vx:0};time+=DT;
    fleet.step(time,DT,nobody,seat);const {s:next}=b;
    fleet.update({position:seat},time,DT,1,nobody);
    assert.ok(b.why!=='person'&&b.s===next,'stops for its own passenger '+s)
  }
}

// ---- pause, and a clock that jumps: hidden tab, or back from indoors
{
  const fleet=buses(8.2*3600),me=eyes(-60,470);let time=0;
  const run=n=>{for(let k=0;k<n;k++)fleet.step(time+=DT,DT,nobody,me)};
  run(200);const place=()=>fleet.near.map(b=>[b.id,b.x,b.z,b.speed,b.door]);
  const still=place();
  for(let k=0;k<50;k++)fleet.step(time,0,nobody,me);
  assert.deepEqual(place(),still,'moves in a pause');
  assert.ok(still.length>2);
  fleet.clock.second+=1800;
  fleet.clock.tick=function(dt){this.jumped=true;this.second+=dt;delete this.tick};
  run(1);
  assert.ok(fleet.near.length);
  for(const b of fleet.near){
    const q=at(b.duty,fleet.clock.second,{});
    assert.ok(q&&!b.loose&&Math.abs(b.s-q.s)<.01,'not where the clock has it')
  }
}

// ---- no data: no buses, and all else goes on. The next pause tries again.
{
  let asked=0;const warn=console.warn;console.warn=()=>{};
  const none=new Buses({world,group:{visible:false}},{clock:new Clock(3e4),
    read:async()=>{asked++;throw Error('offline')}});
  none.step(1,DT,nobody,eyes(0,130));await new Promise(r=>setTimeout(r));
  none.update({position:eyes(0,130)},1.1,DT,1,nobody);
  assert.ok(!none.near.length&&asked===2);
  none.clock.tick=function(){this.jumped=true;this.second+=99};
  none.step(1.2,DT,nobody,eyes(0,130));await new Promise(r=>setTimeout(r));
  assert.equal(asked,4);console.warn=warn;
  // From one day to the next. Without the new day no bus of the old one runs.
  const read=n=>{if(n==='bus-class')throw Error('offline');return load(n)};
  const some=new Buses({world,group:{visible:false}},{clock:new Clock(3e4),read});
  const routes=()=>new Set(some.duties.flatMap(d=>d.legs.map(l=>l.route)));
  await some.open('2026-12-30');assert.ok(routes().has('84')&&routes().has('80'));
  await some.open('2026-12-31');assert.ok(!routes().has('84')&&routes().has('80'));
  console.warn=()=>{};await some.open('2027-01-20');
  assert.equal(some.duties.length,0);
  // Lines and times are there, but no day: the poles of the map have to stay.
  const poles=new Buses({world,group:{visible:false}},{clock:new Clock(3e4),read});
  await poles.open('2027-01-20');console.warn=warn;
  assert.ok(!poles.net&&!poles.card);
  // The clock is put right while the first files load, and the later question
  // is answered first: one card, and it knows the lines of the buses.
  for(const slow of [0,1]){
    const wait=[];let asked=0,cards=0,card;
    const clock=Object.assign(new Clock(3e4),{check(){asked++}});
    const two=new Buses({world,group:{visible:false}},{clock,
      read:n=>new Promise(done=>wait.push([wait.length>1,()=>done(load(n))]))});
    Object.defineProperty(two,'card',{set(o){cards++;card=o},get:()=>card});
    const both=[two.open('2026-12-29'),two.open('2027-01-20')];
    for(const later of slow?[true,false]:[false,true])for(let i=0;i<9;i++){
      for(const o of wait)if(o[0]===later)o[1]();
      await new Promise(done=>setTimeout(done))
    }
    for(const o of wait)o[1]();await Promise.all(both);
    assert.deepEqual([asked,cards],[1,1]);
    assert.ok(two.net.lines.includes(two.duties[0].legs[0].line)&&card.net===two.net);
    assert.ok(two.duties.some(d=>d.legs.some(l=>l.route==='84')),'the wrong day')
  }
}
// ---- a bus that is gone leaves no agreement behind for the next one
{
  const fleet=buses(3e4),[a,b,c]=[3,70,4095].map(id=>({id}));fleet.wins.clear();
  for(const [p,q] of [[a,b],[a,c],[b,c]])fleet.wins.set(p.id*4096+q.id,p);
  fleet.leave(a);assert.deepEqual([...fleet.wins],[[b.id*4096+c.id,b]]);
  fleet.clear();assert.equal(fleet.wins.size,0)
}

// ---- an hour with cars, in two places
const scene=new T.Scene();
function drive(second,place,minutes,share=true){
  const traffic=new Traffic(scene,world,light,{uniforms:{}});
  const fleet=traffic.buses=buses(second,traffic),me=eyes(...place,40),dt=1/20;
  traffic.group.visible=true;const flow=traffic.flow=new TrafficFlow(world,0);
  const start=flow.units.map(v=>v.distance),late=[];let touch=new Map(),guests=0;
  for(let k=1;k<=minutes*60/dt;k++){
    const time=k*dt;
    fleet.step(time,dt,nobody,me);if(share)fleet.share(flow,time);flow.step(time,dt,[]);
    if(k%5)continue;
    for(const l of flow.lanes)guests+=l.units.filter(v=>v.guest).length;
    for(const b of fleet.near){
      if(b.alpha<.5||b.over)continue;
      late.push(b.late);
      for(const v of flow.units)if(near(b,v,20)){
        const deep=overlap(b,{boxes:[v]}),key=b.id+' '+flow.units.indexOf(v);
        if(deep>.1)touch.set(key,Math.max(touch.get(key)??0,deep))
      }
    }
  }
  late.sort((a,b)=>a-b);
  const slowest=Math.min(...flow.units.map((v,i)=>v.distance-start[i]))/minutes/60;
  return {touch:[...touch.values()],guests,late:late[late.length*.95|0],slowest}
}
{
  const a=drive(8*3600,[-60,500],30),b=drive(16*3600,[-300,540],30);
  for(const o of [a,b]){
    assert.ok(o.guests>1000&&o.late<60,JSON.stringify(o));
    assert.ok(o.touch.length<2&&!o.touch.some(d=>d>.3),'in a car '+o.touch);
    assert.ok(o.slowest>3.5,'cars stuck behind a bus: '+o.slowest)
  }
  // the test would see it: cars that do not know the buses drive into them
  assert.ok(drive(8*3600,[-60,500],30,false).touch.length>4)
}
// ---- cars that start inside a bus move away before anybody sees them
{
  const random=dice(9),flow=new TrafficFlow(world,0);let before=0,after=0;
  const inside=fleet=>fleet.near.flatMap(b=>flow.units.filter(v=>near(b,v,20)&&
    overlap(b,{boxes:[v]})>.05)).length;
  for(let k=0;k<200;k++){
    const traffic={world,group:{visible:true},flow},fleet=buses((7+random()*12)*3600,traffic);
    const time=random()*600;fleet.step(time,DT,nobody,eyes(...[[-60,470],[-400,470],[300,470]][k%3]));
    flow.reset(time);before+=inside(fleet);fleet.share(flow,time);after+=inside(fleet)
  }
  assert.ok(before>3&&!after,`${before} ${after}`)
}
console.log('late buses:',Object.fromEntries(Object.entries(all).map(([k,v])=>[k,+v.toFixed(2)])));
