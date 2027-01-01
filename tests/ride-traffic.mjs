// node tests/ride-traffic.mjs [meetings] [seed]
// The motorcycle among the game's own cars, buses and people. It never touches a car. It brakes for
// people or they step aside, and nobody walks through it or fades away beside it.
import assert from 'node:assert/strict';
import * as T from 'three';
import {RAD,random} from '../src/geo.js';
import {CampusLife} from '../src/life.js';
import {People} from '../src/people.js';
import {Traffic} from '../src/life-traffic.js';
import {bridgeDeck} from '../src/park-bridge.js';
import {truck} from '../src/ride.js';
import {BIKES} from '../src/motorcycle-garage.js';
import {chosen} from './motorcycles.mjs';
import {bearing,course,net,onward,rider,steer,w} from './riding.mjs';
import {buses} from './bus-near.mjs';

const [meetings=70,seed=1]=process.argv.slice(2).map(Number),r=random(seed);
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.62,.64,.47)};
const camera=new T.PerspectiveCamera(70,1.8,.07,10500),dt=1/30;
// The part of campus life that a rider meets, without its street furniture.
function campus(cars,day){
  const life=Object.create(CampusLife.prototype),scene=new T.Scene();
  life.street={update(){}};life.people=new People(scene,w,light);
  life.traffic=cars?new Traffic(scene,w,light,{uniforms:{wisconsin:{value:null}}}):{group:{visible:false},update(){}};
  // The clock of the test moves lamps and buses, not the time at which it runs.
  life.traffic.buses=day?buses(12*3600,life.traffic):{update(){},share(){},near:[],solid:()=>[]};
  return life
}
function advance(life,p,time,flying){
  const {x,z}=p.state;
  if(flying){camera.position.set(x+17,p.eye+9,z+17);camera.lookAt(x,p.eye,z);camera.updateMatrixWorld(true)}
  else p.camera(camera,true);
  life.update(camera,time,dt,1,p.ride.body)
}
// Measure contact from the shapes alone: a line of two meters, and a box or a point.
function touching(s,{x,z,dx,dz,half=0,width=0},from=-.95,to=1.05){
  let least=Infinity;const u=Math.sin(s.yaw*RAD),v=-Math.cos(s.yaw*RAD);
  for(let n=0;n<=20;n++){
    const e=from+(to-from)*n/20;
    const a=s.x+u*e-x,b=s.z+v*e-z;
    const f=dx===undefined?a:Math.abs(a*dx+b*dz)-half,o=dx===undefined?b:Math.abs(b*dx-a*dz)-width;
    least=Math.min(least,dx===undefined||f>0&&o>0?Math.hypot(f,o):Math.max(f,o))
  }
  return least
}
// To the outline of the motorcycle, .8 m wide and round at both ends.
const outline=(s,car)=>touching(s,car,-.55,.65)-.4;

// Six minutes through moving traffic, first at the limit and then as fast as it goes. The last third
// of every minute is wild, with any keys at all.
let nearest=Infinity,busy=0,km=0;
const any=['KeyW','KeyW','KeyW','KeyA','KeyD','KeyS','ShiftLeft','Space'];
for(const [name,keys] of [['University Avenue','Stick'],['West Johnson Street','Stick'],['North Park Street','Stick'],
  ['University Avenue','KeyW'],['West Johnson Street','KeyW ShiftLeft'],['North Park Street','KeyW']]){
  const life=campus(true,true),starts=net.pieces.filter(s=>s.name===name&&s.a>-700&&s.a<380&&s.length>10);
  const [s,p]=rider(0,0,0,'moto',()=>life.around());
  let line,run,time=12,change=40;
  const begin=()=>{const q=starts[Math.floor(r()*starts.length)];line=course(q,q.way||(r()<.5?1:-1),900);run={i:0};p.relocate({x:line[0][0],z:line[0][1],yaw:bearing(line)})};
  begin();advance(life,p,time);
  for(let t=0;t<60;t+=dt){
    if(t>=change){change=t+.05+3*r()**2;p.pad=[0,0];p.keys.clear();for(let n=0;n<3;n++)p.keys.add(any[Math.floor(r()*any.length)])}
    if(t>=40)p.tick(dt);else if(!steer(p,line,run,dt,keys))begin();
    time+=dt;km+=s.speed*dt/1000;advance(life,p,time);
    const {cars,people}=life.around();
    for(const car of cars){const gap=outline(s,car);nearest=Math.min(nearest,gap);if(gap<8)busy+=dt}
    for(const person of people)assert.ok(t<.5||touching(s,person)>.6,'rode into someone in traffic')
  }
}
assert.ok(nearest>0,'touched a car or bus: '+nearest);
assert.ok(busy>10,'hardly any traffic, '+busy+' s');

// While its rider flies a drone, the motorcycle waits in its lane. Cars still stop behind it.
{
  const life=campus(true,true),[s,p]=rider(-300,420,90,'moto',()=>life.around());
  let least=Infinity,waiting=0;advance(life,p,12);
  for(let t=dt;t<60;t+=dt){
    advance(life,p,12+t,true);
    for(const car of life.around().cars){
      const gap=outline(s,car);
      least=Math.min(least,gap);if(gap<6&&car.speed<.1)waiting++
    }
  }
  assert.ok(least>0,'a car drove into the motorcycle of a rider who flies a drone: '+least);
  assert.ok(waiting,'no car came up behind it')
}

// A car that stands across the lane. The motorcycle stops in front of it by itself.
{
  const q=net.pieces.find(s=>s.name==='Langdon Street'&&s.length>60),line=course(q,1,q.length),run={i:0};
  const car={x:q.a+q.u*50,z:q.b+q.v*50,dx:-q.v,dz:q.u,half:2.23,width:.954,speed:0};
  const [s,p]=rider(...line[0],bearing(line),'moto',()=>({cars:[car],people:[]}));
  let hardest=0,last=0;
  for(let t=0;t<9;t+=dt){steer(p,line,run,dt);hardest=Math.max(hardest,(last-s.speed)/dt);last=s.speed}
  const gap=touching(s,car);
  assert.equal(s.speed,0);assert.ok(gap>.8&&gap<3,'stops '+gap+' m from the car');
  assert.ok(hardest<8.5,'brakes harder than tires can: '+hardest);
  // Placed somewhere near, it takes a free spot of the lane.
  const spot=p.ride.berth(car.x,car.z,s.yaw);
  assert.ok(touching(spot,car)>1.9,'placed at the car')
}
// Each motorcycle, however long and wide, keeps its own ends off a car and off people, ahead and
// behind, and passes a car in the next lane. People and drivers reckon with how far it reaches.
for(const bike of chosen){
  const {nose,tail,half,id}=bike,q=net.pieces.find(s=>s.name==='Langdon Street'&&s.length>60),line=course(q,1,q.length),yaw=bearing(line);
  const own=(s,it)=>touching(s,it,half-tail,nose-half)-half,start=around=>rider(...line[0],yaw,'moto',()=>around,id);
  for(const what of ['cars','people']){
    const it={x:q.a+q.u*50-q.v*q.half/2,z:q.b+q.v*50+q.u*q.half/2,...(what==='cars'?{dx:-q.v,dz:q.u,half:2.23,width:.954,speed:0}:{vx:0,vz:0})};
    const all={cars:[],people:[],[what]:[it]},[s,p]=start(all),run={i:0};it.y=s.foot;let last=0,hardest=0;
    for(let t=0;t<9;t+=dt){steer(p,line,run,dt,'KeyW ShiftLeft');hardest=Math.max(hardest,(last-s.speed)/dt);last=s.speed}
    const gap=own(s,it);assert.equal(s.speed,0,id);assert.ok(gap>.3&&gap<3,`${id} stops ${gap} m from ${what} ahead`);
    assert.ok(hardest<bike.braking+1,`${id} brakes with ${hardest}`);
    // Behind it, two meters off its tail.
    const [b,r]=start(all),u=Math.sin(b.yaw*RAD),v=-Math.cos(b.yaw*RAD),back=tail+(what==='cars'?3.5:2);
    Object.assign(it,{x:b.x-u*back,z:b.z-v*back},what==='cars'&&{dx:u,dz:v});
    r.keys.add('KeyS');for(let t=0;t<8;t+=dt)r.tick(dt);
    assert.ok(own(b,it)>0&&own(b,it)<1,`${id} backs up to ${own(b,it)} m from ${what}`)
  }
  const [s,p]=start({cars:[],people:[]}),{body}=p.ride,u=Math.sin(s.yaw*RAD),v=-Math.cos(s.yaw*RAD),from=(ahead,side)=>body.gap(u*ahead-v*side,v*ahead+u*side);
  assert.ok(Math.abs(from(nose+1,0)-1-.4+half)<1e-9&&Math.abs(from(0,1)-1-.4+half)<1e-9,id+' is as wide as its numbers');
  assert.ok(body.radius>Math.max(nose,tail)&&body.radius<Math.max(nose,tail)+.1)
}
// Turned on the spot beside a car that stands there, no end of it swings into the car, whatever its
// length. Placed anew, it comes no closer to people than it may ride.
{
  const [first]=BIKES,q=net.pieces.filter(s=>s.name==='University Avenue'&&s.length>40).sort((a,b)=>b.half-a.half)[0],yaw=Math.atan2(q.u,-q.v)/RAD;
  const odd=[{nose:1.17,tail:1.45,half:.4525},{nose:1.3,tail:1.02,half:.5}].map((ends,i)=>({...first,id:'odd'+i,...ends}));
  BIKES.push(...odd);
  for(const {id,nose,tail,half} of [...chosen,...odd]){
    for(const keys of ['KeyA','KeyD','KeyA KeyW','KeyD KeyW','KeyA KeyS','KeyD KeyS'])for(const ahead of [1.6,-1.6]){
      const car={half:2.23,width:.954,speed:0},[s,p]=rider(q.a+q.u*20,q.b+q.v*20,yaw,'moto',()=>({cars:[car],people:[]}),id);
      const u=Math.sin(s.yaw*RAD),v=-Math.cos(s.yaw*RAD),off=(keys[3]==='A'?-1:1)*(.954+half+.5);
      Object.assign(car,{x:s.x-v*off+u*ahead,z:s.z+u*off+v*ahead,dx:u,dz:v});
      for(const key of keys.split(' '))p.keys.add(key);
      for(let t=0;t<5;t+=dt){p.tick(dt);const gap=touching(s,car,half-tail,nose-half)-half;assert.ok(gap>0,`${id} swings ${-gap} m into a car with ${keys}`)}
    }
    const free=rider(q.a+q.u*20,q.b+q.v*20,yaw,'moto',undefined,id)[0],u=Math.sin(free.yaw*RAD),v=-Math.cos(free.yaw*RAD);
    for(const back of [-1,1])for(let d=1.5;d<3;d+=.05){
      const it={x:free.x+u*back*d,z:free.z+v*back*d,vx:0,vz:0},[s]=rider(free.x,free.z,free.yaw,'moto',()=>({cars:[],people:[it]}),id);
      assert.ok(touching(s,it,-tail,nose)>half+.22,id+' is placed too close to someone')
    }
  }
  BIKES.splice(-odd.length)
}
// Backing up, it stops short of a car or a person behind it as well.
for(const [what,back,least] of [['cars',5,.04],['people',2.5,.6]]){
  const q=net.pieces.find(s=>s.name==='Langdon Street'&&s.length>60),line=course(q,1,q.length),all={cars:[],people:[]};
  const [s,p]=rider(...line[2],bearing(line),'moto',()=>all),{x,z}=s,u=Math.sin(s.yaw*RAD),v=-Math.cos(s.yaw*RAD);
  const it={x:x-u*back,z:z-v*back,...(what==='cars'?{dx:u,dz:v,half:2.23,width:.954,speed:0}:{y:s.foot,vx:0,vz:0})};
  all[what]=[it];p.keys.add('KeyS');for(let t=0;t<8;t+=dt)p.tick(dt);
  const gap=touching(s,it);
  assert.ok(Math.hypot(s.x-x,s.z-z)>.5,'did not back up');
  assert.ok(gap>=least&&gap<1.1,`stops ${gap} m from ${what} behind it`);assert.equal(s.speed,0)
}
// A friend in the lane is not ridden into either, on foot or on wheels. One who arrives on the very
// same spot does not hold the motorcycle, and one on a footbridge above is not in its way.
{
  const q=net.pieces.find(s=>s.name==='Langdon Street'&&s.length>60),line=course(q,1,q.length),yaw=bearing(line);
  const ahead=(s,mode)=>({x:q.a+q.u*45-q.v*q.half/2,z:q.b+q.v*45+q.u*q.half/2,y:s.foot,yaw,forward:0,side:0,mode});
  const ride=(place,mode)=>{
    let friends=[],least=Infinity;
    // A little way in. In the corner at its very start, the way on leads across the friend.
    const run={i:0},[s,p]=rider(...line[1],yaw,'moto',()=>({cars:[],people:[],friends})),{x,z}=s,friend=place(s,mode);
    friends=[friend];
    for(let t=0;t<9;t+=dt){steer(p,line,run,dt);least=Math.min(least,touching(s,friend))}
    return {s,p,friend,least,far:Math.hypot(s.x-x,s.z-z)}
  };
  for(const mode of ['walk','bike']){
    const {s,p,friend,least}=ride(ahead,mode);
    assert.ok(s.speed<.03,mode+' '+s.speed);assert.ok(least>.7&&least<4,`stops ${least} m from a friend, ${mode}`);
    const spot=p.ride.berth(friend.x,friend.z,s.yaw);
    assert.ok(touching(spot,friend)>1.1,'placed on a friend, '+mode);
    assert.ok(ride((s,mode)=>({...ahead(s,mode),x:s.x,z:s.z}),mode).far>40,'held by a friend on the same spot, '+mode);
    assert.ok(ride((s,mode)=>({...ahead(s,mode),y:s.foot+5}),mode).far>48,'stops for a friend on a bridge')
  }
}
// The Hot Dog Mobile stands across the lane. The motorcycle stops before it.
{
  const q=net.pieces.find(s=>s.name==='Langdon Street'&&s.length>60),line=course(q,1,q.length),yaw=bearing(line);
  let least=Infinity;const run={i:0},cars=[],[s,p]=rider(...line[0],yaw,'moto',()=>({cars,people:[]}));
  const it=truck({x:q.a+q.u*45-q.v*q.half/2,z:q.b+q.v*45+q.u*q.half/2,y:s.foot,yaw:yaw+90});cars.push(it);
  for(let t=0;t<9;t+=dt){steer(p,line,run,dt);least=Math.min(least,touching(s,it))}
  assert.equal(s.speed,0);assert.ok(least>.5&&least<4,`stops ${least} m from the truck`)
}
// Far ahead at full throttle it sees whoever stands in its lane, up and down a hill, and after a bend that
// the rider cuts. It stops, or goes past with room to spare. Cars in the next lane of a one-way
// street do not slow it down, and one ahead hardly does once the rider has changed lanes, also right
// after a corner. Nor does someone on the road under a bridge.
{
  const from=(name,x,z,length)=>{for(const q of net.pieces)if(q.name===name)for(const way of q.way?[q.way]:[1,-1]){const line=course(q,way,length);if(Math.hypot(line[0][0]-x,line[0][1]-z)<1.5)return line}};
  const place=(line,far)=>{let d=0,i=1;for(;i<line.length&&d<far;i++)d+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);const [[a,b],[x,z]]=[line[i-2],line[i-1]],l=Math.hypot(x-a,z-b)||1;return {x,z,y:w.floor(x,z),dx:(x-a)/l,dz:(z-b)/l}};
  for(const [name,x,z,far] of [['Regent Street',-1225,1018,300],['North Park Street',-60,638,420],['North Park Street',-62,519,420],['University Avenue',-2822,353,420],
    ['Amherst Drive',-3414,-451,200]])for(const {id,nose,tail,half} of chosen)for(const what of ['cars','people']){
    const line=from(name,x,z,far+80);assert.ok(line,name+' is gone');
    const {dx,dz,...spot}=place(line,far),it=what==='cars'?{...spot,dx,dz,half:2.23,width:.954,speed:0}:{...spot,vx:0,vz:0};
    const [s,p]=rider(...line[0],bearing(line),'moto',()=>({cars:[],people:[],[what]:[it]}),id),run={i:0};let most=0,least=9;
    for(let t=0;t<30&&!(t>5&&p.forward<.05);t+=1/60){if(!steer(p,line,run,1/60,'KeyW'))break;most=Math.max(most,p.forward);least=Math.min(least,touching(s,it,half-tail,nose-half)-half)}
    assert.ok(most>20,`${id} only reaches ${most} m/s on ${name}`);assert.ok(least>.3,`${id} comes within ${least} m of ${what} on ${name}`)
  }
  const q=net.pieces.filter(q=>q.name==='West Johnson Street'&&q.way&&q.half>5.3&&q.length>20).sort((a,b)=>a.a-b.a)[2],lane=2*q.half/Math.floor(q.half/1.75);
  const line=course(q,q.way,900),aside=o=>line.map(([x,z],i)=>{const [a,b]=line[Math.max(0,i-1)],[c,d]=line[Math.min(line.length-1,i+1)],l=Math.hypot(c-a,d-b)||1;return [x-(d-b)/l*o,z+(c-a)/l*o]});
  const own=aside(-lane),next=aside(0),row=[];for(let far=45;far<850;far+=45){const {x,z,y,dx,dz}=place(next,far);row.push({x,z,y,dx,dz,half:2.23,width:.954,speed:0})}
  const [free,beside]=[[],row].map(cars=>{const [s,p]=rider(...own[0],bearing(own),'moto',()=>({cars,people:[]}),'racer'),run={i:0};let far=0;for(let t=0;t<12;t+=1/60){const {x,z}=s;if(!steer(p,own,run,1/60,'KeyW'))break;far+=Math.hypot(s.x-x,s.z-z)}return far});
  assert.ok(beside>.97*free,`${beside} m past a row of cars, ${free} m without`);
  for(const {id} of chosen){
    const {x,z,y,dx,dz}=place(own,200),car={x,z,y,dx,dz,half:2.23,width:.954,speed:0},[s,p]=rider(...own[0],bearing(own),'moto',()=>({cars:[car],people:[]}),id),run={i:0};
    let least=99,near=9;p.forward=20;
    for(let t=0;t<9;t+=1/60){const far=Math.hypot(s.x-x,s.z-z);if(!steer(p,p.forward>0&&(far<100||least<99)?(least=Math.min(least,p.forward),next):own,run,1/60,'KeyW'))break;near=Math.min(near,outline(s,car))}
    assert.ok(least>17&&near>.3,`${id} slows to ${least} m/s to pass a car, ${near} m beside it`)
  }
  // From North Park Street round the corner into University Avenue, and there past a car.
  {
    const near=([x,z])=>Math.hypot(x+51,z-412),to=net.pieces.filter(q=>q.name==='University Avenue'&&q.way).map(q=>course(q,q.way,260)).sort((a,b)=>near(a[0])-near(b[0]))[0];
    const [[a,b],[c,d]]=[to[0],to[9]],l=Math.hypot(c-a,d-b),u=(c-a)/l,v=(d-b)/l,beside=(o,far)=>[a+u*far-v*o,b+v*far+u*o];
    const come=net.pieces.filter(q=>q.name==='North Park Street').flatMap(q=>(q.way?[q.way]:[1,-1]).map(k=>course(q,k,30))).filter(m=>Math.abs(Math.sin((bearing(m)-bearing(to))*RAD))>.95&&near(m.at(-1))<14).sort((m,n)=>near(m.at(-1))-near(n.at(-1)))[0];
    assert.ok(near(to[0])<12&&come,'the corner is gone');
    const [slow,swift]=[1.75,-1.75].map(o=>[...come,...Array.from({length:60},(_,i)=>beside(o,8+4*i))]),[x,z]=beside(1.75,170);
    const pass=cars=>{const [s,p]=rider(...come[0],bearing(come),'moto',()=>({cars,people:[]}),'sport'),run={i:0};let least=99,line=slow;
      for(let t=0;t<30;t+=1/60){const far=(s.x-a)*u+(s.z-b)*v,round=Math.cos((s.yaw-bearing(to))*RAD)>.97;if(far>172)break;if(round&&far>84)line=swift;if(line===swift)least=Math.min(least,p.forward);if(!steer(p,line,run,1/60,p.forward<(round?22:7)?'KeyW':''))break}return least};
    const [free,held]=[pass([]),pass([{x,z,y:w.floor(x,z),dx:u,dz:v,half:2.23,width:.954,speed:0}])];
    assert.ok(free>21&&held>19.5,`${held} m/s past a car after a corner, ${free} m/s without`)
  }
  // And in a long gentle bend, where it leans all the way.
  {
    const mid=net.pieces.filter(q=>q.name==='University Avenue'&&q.way).map(q=>course(q,q.way,400)).sort((m,n)=>Math.hypot(m[0][0]+3474,m[0][1]-205)-Math.hypot(n[0][0]+3474,n[0][1]-205))[0];
    const [slow,swift]=[1.75,-1.75].map(o=>mid.map(([x,z],i)=>{const [a,b]=mid[Math.max(0,i-1)],[c,d]=mid[Math.min(mid.length-1,i+1)],l=Math.hypot(c-a,d-b)||1;return [x-(d-b)/l*o,z+(c-a)/l*o]})),{x,z,y,dx,dz}=place(slow,208);
    const pass=cars=>{const [s,p]=rider(...slow[0],bearing(slow),'moto',()=>({cars,people:[]}),'sport'),run={i:0};let least=99,line=slow;p.forward=22;
      for(let t=0;t<14;t+=1/60){const ahead=(x-s.x)*dx+(z-s.z)*dz;if(ahead<86)line=swift;if(ahead<-2)break;if(line===swift)least=Math.min(least,p.forward);steer(p,line,run,1/60,p.forward<22?'KeyW':'')}return least};
    const [free,held]=[pass([]),pass([{x,z,y,dx,dz,half:2.23,width:.954,speed:0}])];
    assert.ok(free>21&&held>15,`${held} m/s past a car in a gentle bend, ${free} m/s without`)
  }
  // Over and under the bridges, from far away, with someone on the other level, and on the same one.
  for(const [name,x,z,over] of [['Campus Drive',-1747,355,true],['Campus Drive',-1614,343,false],['Campus Drive',-2186,441,true],['Campus Drive',-2651,430,true],['Highland Avenue',-2363,133,false],
    ['North Park Street',-59,492,false],['Walnut Street',-2058,61,false]]){
    const way=from(name,x,z,420),[a,b]=way.find(([x,z])=>bridgeDeck(x,z)-w.floor(x,z)>4.5),far=Math.hypot(a-way[0][0],b-way[0][1]),{dx,dz}=place(way,far),levels=[w.floor(a,b),bridgeDeck(a,b)];
    const ride=(what,y)=>{const all={cars:[],people:[],[what]:[what==='cars'?{x:a,z:b,y,dx,dz,half:2.23,width:.954,speed:0}:{x:a,z:b,y,vx:0,vz:0}]},[s,p]=rider(...way[0],bearing(way),'moto',()=>all,'racer'),run={i:0};let t=0,gone=0;for(;t<24&&gone<far+20;t+=1/60){steer(p,way,run,1/60,'KeyW');gone=Math.hypot(s.x-way[0][0],s.z-way[0][1])}return [gone,t]};
    const [,free]=ride('trees',0);assert.ok(free<20,`${name} takes ${free} s`);
    for(const what of ['cars','people']){
      const [,other]=ride(what,levels[over?0:1]),[same]=ride(what,levels[over?1:0]);
      assert.ok(other<free+.1,`${other} s past ${what} on the other level at ${name}, ${free} s without`);
      assert.ok(same<far-1&&same>far-8,`${same} m toward ${what} on the same level at ${far} m on ${name}`)
    }
  }
}
// Whoever stands beside it does not hold it, not even two friends on both sides. Only someone in
// front does. And turned on the spot beside the corner of a car, it never touches the car.
{
  const start=()=>{
    const all={cars:[],people:[],friends:[]},[s,p]=rider(120,131,90,'moto',()=>all),u=Math.sin(s.yaw*RAD),v=-Math.cos(s.yaw*RAD);
    const {x,z}=s,at=(ahead,side)=>({x:x+u*ahead-v*side,z:z+v*ahead+u*side});
    return {all,s,p,u,v,at,far:()=>Math.hypot(s.x-x,s.z-z)}
  };
  const run=(p,keys,seconds,each)=>{for(const k of keys.split(' '))p.keys.add(k);for(let t=0;t<seconds;t+=dt){p.tick(dt);each?.()}};
  for(const [ahead,side,free] of [[.8,.7,true],[1.5,.7,true],[0,.63,true],[1.8,.2,false]]){
    const {all,s,p,at,far}=start(),person={...at(ahead,side),y:s.foot,vx:0,vz:0};
    all.people=[person];run(p,'KeyW',4);
    assert.ok(free?far()>15:far()<.1,`${far()} m with someone ${ahead} m ahead and ${side} m aside`)
  }
  // It passes a car in the next lane at the limit, and one that is close more slowly.
  const ride=(...sides)=>{
    const {all,p,u,v,at,far}=start();
    all.cars=sides.map(side=>({...at(12,side),dx:u,dz:v,half:2.23,width:.954,speed:0}));
    run(p,'KeyW',4);return far()
  };
  const free=ride(),tight=ride(1.6);
  assert.equal(ride(3.3),free,'held up by a car in the next lane');
  assert.ok(tight>10&&tight<free*.9,`${tight} m past a car that is close`);
  // Only the far end of a bus reaches into the lane. It rides up to there. And when it comes round in
  // a curve to the side of a parked car, it brakes before it gets there.
  {
    const {all,s,p,u,v,at}=start(),c=Math.cos(30*RAD);
    all.cars=[{...at(18,-4),dx:u*c-v/2,dz:v*c+u/2,half:6,width:1.27,speed:0}];
    run(p,'KeyW',8);const gap=outline(s,all.cars[0]);
    assert.ok(s.speed===0&&gap>.5&&gap<2,`stops ${gap} m from a bus at an angle`)
  }
  for(const [ahead,side] of [[12,.75],[12,1.5],[14.5,1.5],[17,1.5],[22,.75],[22,2.25]]){
    const {all,s,p,u,v,at}=start();let last=s.speed=p.forward=9;
    all.cars=[{...at(ahead,side),dx:u,dz:v,half:2.23,width:.954,speed:0}];
    run(p,'KeyW KeyD',5,()=>{
      assert.ok(last-s.speed<.6||outline(s,all.cars[0])>.3,`hits a parked car at ${last} m/s`);last=s.speed
    })
  }
  // It sees where someone who walks across will be, and never has to stop dead for them.
  for(let ahead=20;ahead<=44;ahead+=3)for(const side of [-6,-4,-2,2,4,6]){
    const {all,s,p,u,v,at}=start(),k=1.4*Math.sign(side),person={...at(ahead,side),y:s.foot,vx:v*k,vz:-u*k};
    let last=s.speed=p.forward=11;all.people=[person];
    run(p,'KeyW',4,()=>{
      person.x+=person.vx*dt;person.z+=person.vz*dt;
      assert.ok(last-s.speed<.4,`stops dead at ${last} m/s for someone who walks across`);last=s.speed
    })
  }
  for(const keys of ['KeyW','KeyS']){
    const {all,s,p,at,far}=start();
    all.friends=[.45,-.45].map(side=>({...at(0,side),y:s.foot,yaw:0,forward:0,side:0,mode:'walk'}));
    run(p,keys,4);assert.ok(far()>1.5,'held by two friends, '+keys)
  }
  for(let n=0;n<40;n++){
    const {all,s,p,u,v,at}=start(),f=-.9+n%8*.25,o=.47+Math.floor(n/8)*.06,corner=at(f+2.23,o+.954);
    all.cars=[{...corner,dx:u,dz:v,half:2.23,width:.954,speed:0}];
    let least=Infinity;
    run(p,n%2?'KeyD':'KeyA',6,()=>{least=Math.min(least,outline(s,all.cars[0]))});
    assert.ok(least>0,`turns into the corner of a car, ${least} m`)
  }
}
// Drivers see it at every speed it has, and still ignore jumps on the map.
{
  const {traffic}=campus(true),z=409,y=w.floor(-160,z)+1.5;
  for(const [moto,speed,seen,own=0] of [[true,18,18],[true,60,0],[true,60,60,60],[true,89,89,89],[true,400,0,89],[false,18,0],[false,8,8]]){
    const at=x=>{camera.position.set(x,y,z);return traffic.vulnerable(camera.position,dt,[],moto?{x,y,z,speed:own}:undefined)[0]};
    at(-160);const user=at(-160-speed*dt);
    assert.ok(Math.abs(user.vx+seen)<.01,`${speed} m/s is seen as ${-user.vx}`);
    assert.equal(user.radius,moto?1.1:.589)
  }
}
// Cars start at fixed places. None of them starts on a motorcycle that is already there. One that
// still fades in or out at the end of its lane is hardly seen, and does not stop it.
{
  const plain=campus(true);
  camera.position.set(-160,w.floor(-160,409)+1.5,409);plain.update(camera,30,0,1);
  const [car]=plain.traffic.flow.units,{length}=car.lane;
  assert.deepEqual([2,length/2,length-2].map(s=>{car.s=s;return plain.around().cars.includes(car)}),[false,true,false]);
  for(const v of plain.traffic.flow.units.filter(v=>!v.bus).slice(0,12)){
    const life=campus(true),[s,p]=rider(v.x,v.z,Math.atan2(v.dx,-v.dz)/RAD,'moto',()=>life.around());
    if(s.mode!=='moto')continue;
    p.camera(camera,true);life.update(camera,30,0,1,p.ride.body);
    for(const car of life.around().cars)assert.ok(touching(s,car)>1,'a car starts on the motorcycle')
  }
}

// How far someone steps aside for a motorcycle that comes up behind them, or null if they are gone.
function step({x,z,vx,vz},time,speed,far,aside=0){
  const l=Math.hypot(vx,vz),u=vx/l,v=vz/l,X=x-u*far,Z=z-v*far,y=w.floor(X,Z)+1.4,{people}=campus(false);
  camera.position.set(X,y,Z);camera.rotation.set(0,-Math.atan2(u,-v)-aside,0,'YXZ');camera.updateMatrixWorld(true);
  for(let i=0;i<12;i++)people.update(camera,time,.05,1,{x:X,y,z:Z,u,v,speed,gap:Math.hypot});
  const agent=[...people.active].find(([,{mesh}])=>mesh.visible&&Math.hypot(mesh.position.x-x,mesh.position.z-z)<2.7)?.[0];
  return agent?Math.abs(agent.slide||0):null
}
// Someone waits beside the rider, with a wall behind them. They stay in sight and stay put.
{
  const {people}=campus(false),[s,p]=rider(-160,409,315),{x,z}=s,wait=[x,z+.94];
  const agent={ride:false,style:3,scale:1,seed:3,speed:1.2,lane:0,start:12,slide:1.44,passSide:1,stood:wait};
  Object.assign(people,{lastX:x,lastZ:z,routes:[{length:24,agents:[agent],line:[-12,12].map(d=>({x:x+d,z:z-.5,s:d+12}))}]});
  people.clearance.blocked=(a,b)=>b>z+1;
  s.yaw=315;camera.position.set(x,p.eye,z);camera.rotation.set(-.5,Math.PI,0,'YXZ');camera.updateMatrixWorld(true);
  for(let t=0;t<3;t+=.05){
    people.update(camera,t,.05,1,p.ride.body);
    const mesh=people.active.get(agent)?.mesh;
    assert.ok(mesh?.visible,'someone who waits beside the motorcycle blinks');
    assert.deepEqual([mesh.position.x,mesh.position.z],wait)
  }
}
// Someone steps aside for a motorcycle, and then a photo is taken. Time stands still in photo mode,
// so nobody moves while the motorcycle rides past them, to either side of them or off. Nobody jumps
// when time goes on, and nobody does when the rider gets off beside them or is suddenly far away.
for(const speed of [0,7,20])for(const then of ['photo','walk','away']){
  const {people}=campus(false),x=-160,z=409,y=w.floor(x,z)+1.4,dt=1/60;
  const agent={ride:false,style:3,scale:1,seed:3,speed:1.2,lane:0,start:12};
  Object.assign(people,{lastX:x,lastZ:z,routes:[{length:90,agents:[agent],line:[-12,78].map(d=>({x:x+d,z,s:d+12}))}]});
  people.clearance.blocked=()=>false;
  let time=0,last=null,step=0;
  const show=(ahead,side,dt,v=speed,moto=true)=>{
    const X=x+ahead,Z=z+side;time+=dt;
    people.lastX=X;people.lastZ=Z;
    camera.position.set(X,y,Z);camera.lookAt(x+1.2*time,y-.5,z);camera.updateMatrixWorld(true);
    people.update(camera,time,dt,1,moto?{x:X,y,z:Z,u:-1,v:0,speed:v,gap:Math.hypot}:undefined);
    const actor=people.active.get(agent),now=actor?.mesh.visible?[actor.mesh.position.z-z,actor.mesh.matrix.toArray(),
      Object.values(actor.matrices).map(m=>m.toArray())]:null;
    if(now&&last)step=Math.max(step,Math.abs(now[0]-last[0]));
    return last=now
  };
  let far=9.5+speed;
  for(let n=0;n<400&&!(Math.abs(agent.slide)>.5);n++)show(far=Math.max(2.2,far-speed*dt),.3,dt);
  assert.ok(Math.abs(agent.slide)>.5,'nobody steps aside at '+speed+' m/s');
  const held=last;step=0;
  if(then==='photo')for(const [ahead,side,v] of [[far,.3,0],[far-1,.8,5],[2.5,1.6,12],[2.5,-1.6,0],[-9,-2,20],[30,1,0],[far,-1.2,0]]){
    const now=show(ahead,side,0,v);
    if(now)assert.deepEqual(now,held,'moved while time stood still')
  }
  let most=0;
  for(let n=0;n<150;n++){
    if(then==='away')show(1.2*time-1,-40,dt);else show(far,then==='photo'?-1.2:.3,dt,0,then==='photo');
    most=Math.max(most,Math.abs(agent.slide))
  }
  assert.ok(step<.04,`jumped by ${step} m, ${speed} m/s, ${then}`);
  // The motorcycle is on their other side after the photo. They do not walk across in front of it.
  if(then!=='walk')assert.ok(most<=Math.abs(held[0])+.001,`steps out to ${most} m, ${speed} m/s, ${then}`);
  if(then==='away')assert.equal(agent.slide,0,'stays beside the path')
}
// Meet people who are on a street, at the limit and at 45 mph.
let met=0,closest=Infinity,vanished=0;const scout=campus(false),aside=[[],[]];let there=0,gone=0;
for(let n=0;met<meetings&&n<meetings*60;n++){
  const q=net.pieces[Math.floor(r()*net.pieces.length)],time=20+r()*3000;
  if(q.length<6)continue;
  const x=q.a+q.u*q.length/2,z=q.b+q.v*q.length/2;
  camera.position.set(x,w.floor(x,z)+1.5,z);camera.rotation.set(0,-Math.atan2(q.u,-q.v),0,'YXZ');camera.updateMatrixWorld(true);
  scout.people.lastX=Infinity;scout.people.update(camera,time,.02,1);
  const walker=scout.around().people.find(m=>Math.hypot(m.vx,m.vz)>.1&&net.off(m.x,m.z,w.floor(m.x,m.z))<=0);
  if(!walker)continue;
  const start=net.find(walker.x,walker.z,0,w.floor(walker.x,walker.z));
  if(!start)continue;
  // Come up the same street from 45 m away, about when they are there.
  let s0=start,way=s0.way||(r()<.5?1:-1),back=-way,far=0;
  while(far<45){const next=onward(s0,back,false);far+=s0.length;if(!next)break;[s0,back]=next}
  if(far<45)continue;
  // Every third time it stands in their way. Its rider turns it on the spot or flies a drone.
  const life=campus(false),line=course(s0,-back,160),run={i:0},stand=met%3===2,flying=stand&&met%2>0;
  const [s,p]=stand?rider(walker.x,walker.z,r()*360):rider(...line[0],bearing(line));
  p.ride.around=()=>life.around();
  if(s.mode!=='moto')continue;
  met++;
  if(met<=30){
    [3,11].forEach((speed,i)=>{const far=step(walker,time,speed,12);if(far!==null)aside[i].push(far)});
    if(step(walker,time,11,25)!==null){there++;if(step(walker,time,11,25,2.2)===null)gone++}
  }
  const beside=new Map();
  const shared=(agent,{x,z})=>[...life.people.active].some(([other,{mesh}])=>
    other!==agent&&mesh.visible&&Math.hypot(mesh.position.x-x,mesh.position.z-z)<1.3);
  for(let t=0;t<13;t+=dt){
    if(stand){if(!flying){p.keys.add(met%4?'KeyD':'KeyA');p.tick(dt)}}
    else if(!steer(p,line,run,dt,met%3?'Stick':'KeyW'))break;
    advance(life,p,time-5+t,flying&&t>.5);
    for(const [agent,{mesh}] of life.people.active){
      const {x,z}=mesh.position,gap=touching(s,{x,z});
      // Someone may be right where this test puts it down. They step away at once.
      if(t<.5)continue;
      if(mesh.visible){closest=Math.min(closest,gap);beside.set(agent,gap)}
      // The game draws only one of two people who meet on the same spot, with or without a motorcycle.
      else{if(beside.get(agent)<1.2&&!shared(agent,mesh.position))vanished++;beside.delete(agent)}
    }
  }
}
assert.equal(met,meetings,'too few people on the streets');
assert.ok(closest>.6,'rode into someone: '+closest);
assert.equal(vanished,0,'someone faded away beside the motorcycle');
// Twelve meters ahead of it people step aside at 25 mph, not at a crawl. The game keeps drawing the
// ones on the way while the rider looks elsewhere.
assert.ok(aside[0].length>9&&aside[0].every(far=>far===0),'steps aside for a crawling motorcycle');
assert.ok(aside[1].filter(far=>far>.2).length>aside[1].length*.7,'steps aside too late: '+aside[1]);
assert.ok(there>9&&gone<there*.2,`${gone} of ${there} people vanish while the rider looks aside`);
console.log({km:+km.toFixed(1),nearestCar:+nearest.toFixed(2),nearCars:Math.round(busy)+' s',met,closest:+closest.toFixed(2)});
