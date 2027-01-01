// node tests/ride.mjs
// Throttle, brakes, posted limits, lean and view on the motorcycle, on the real map.
import assert from 'node:assert/strict';
import * as T from 'three';
import {RAD,closest,random,wrap} from '../src/geo.js';
import {oneWay} from '../src/oneway.js';
import {bridgeDeck} from '../src/park-bridge.js';
import {PLACES} from '../src/places.js';
import {roadRule} from '../src/road-rules.js';
import {turnRate} from '../src/ride.js';
import {mph} from '../src/streets.js';
import {chosen} from './motorcycles.mjs';
import {bearing,course,hold,net,notes,rider,steer,w} from './riding.mjs';

const near=(a,b,e,text='')=>assert.ok(Math.abs(a-b)<=e,`${text} ${a} is not near ${b}`);
function follow(name,x,z,length,each,way=1){
  const start=net.pieces.filter(s=>s.name===name).sort((a,b)=>Math.hypot(a.a-x,a.b-z)-Math.hypot(b.a-x,b.b-z))[0];
  const line=course(start,start.way||way,length),run={i:0},[s,p]=rider(...line[0],bearing(line));
  let t=0,more=true;
  for(;more&&t<length/2;t+=1/60){more=steer(p,line,run,1/60);each(s,p,t)}
  assert.ok(!more,name+' was not ridden to the end')
}

// W opens the throttle, a stick part of the way up holds the posted limit, and the bike stops as a
// motorcycle does. How
// fast it is and how hard it brakes is measured in motorcycle-performance.mjs.
{
  const [s,p]=rider(-160,409,270);
  assert.equal(p.ride.berth(-160,409,270).name,'University Avenue');
  hold(p,'Stick',8);near(s.speed,25*mph,.01,'stick');
  assert.equal(p.ride.values.limit,25);
  // Run on foot stays switched on, but it is not for the motorcycle.
  for(let i=0;i<120;i++)p.tick(1/60,true);
  near(s.speed,25*mph,.01,'stick with Run switched on');
  // No sign holds W back.
  hold(p,'KeyW',4);const top=s.speed;assert.ok(top>60*mph,'only '+top/mph+' mph with W');
  // The stick rolls off to the limit again, and does not overdo it.
  let least=99;hold(p,'Stick',9,()=>{least=Math.min(least,s.speed)});near(s.speed,25*mph,.01,'stick after W');assert.ok(least>24.9*mph,'rolls off to '+least/mph);
  hold(p,'KeyW',2);
  let x=s.x;const v=s.speed;hold(p,'Space',6);
  assert.equal(s.speed,0);assert.ok(Math.abs(s.x-x)<v*v/2/p.ride.bike.braking+.3*v,'Space brakes in '+Math.abs(s.x-x));
  hold(p,'Stick',8);x=s.x;hold(p,'KeyS',3);
  const far=Math.abs(s.x-x);assert.ok(far>9&&far<15,'S brakes in '+far);
  assert.equal(s.speed,0,'S must stop, not reverse');
  // With no key at all the engine slows it down, in its gear, and it comes to a stand.
  hold(p,'Stick',8);hold(p,'',2);assert.ok(s.speed>6&&s.speed<10,'coasts at '+s.speed);
  let gear=9;hold(p,'',18,()=>{assert.ok(p.ride.engine.gear<=gear&&p.ride.brake<.3,'shifts up or brakes');gear=p.ride.engine.gear});assert.equal(s.speed,0);
  // A second press walks back, and D turns the same way as ever.
  hold(p,'',.2);x=s.x;hold(p,'KeyS',2);
  assert.ok(s.x-x>.8&&s.x-x<1.3,'walks back '+(s.x-x));near(s.speed,.6,.01,'walking back');
  const yaw=s.yaw;hold(p,'KeyS KeyD',1);
  const turned=wrap((s.yaw-yaw)*RAD)/RAD;assert.ok(turned>5&&turned<35,'backing turned '+turned)
}
// A phone has no Space. A stick pulled past its rim brakes as hard, from any speed.
{
  const stop=pull=>{
    const [s,p]=rider(-160,409,270);hold(p,'KeyW ShiftLeft',4);const x=s.x;pull(p);assert.equal(s.speed,0);return Math.abs(s.x-x)
  };
  const stick=boost=>stop(p=>{p.pad=[0,-1];p.stickBoost=boost;hold(p,'',9)});
  const space=stop(p=>hold(p,'Space',7)),far=stick(true);
  near(far,space,.01,'pulled past the rim');near(stop(p=>hold(p,'KeyS ShiftLeft',7)),space,.01,'Shift and S');
  // Pushed to its rim it opens the throttle like W. Past it, it may also be a little aside, not far.
  const go=(x,y,keys='')=>{const [s,p]=rider(-160,409,270);p.pad=[x,y];p.stickBoost=!keys;hold(p,keys,3);return s.speed};
  near(go(0,1),go(0,0,'KeyW'),.01,'pushed past the rim');near(go(0,1),go(0,0,'KeyW ShiftLeft'),.01,'W and Shift');
  {const [s,p]=rider(-160,409,270);p.pad=[0,1];hold(p,'',3);near(s.speed,go(0,1),.01,'pushed to the rim')}
  near(go(.1,.8),go(0,1),1.5,'a little aside');assert.ok(go(.9,.4)<25*mph,'far aside')
  // At its rim it squeezes the brakes like S. Less than that never asks for all they can do.
  const rim=stick(false),half=stop(p=>{p.pad=[0,-.45];hold(p,'',14)});
  near(rim,stop(p=>hold(p,'KeyS',9)),.01,'pulled to the rim');assert.ok(rim>far+2&&rim<far*1.35,`S takes ${rim} m, Space ${far} m`);
  assert.ok(half>far*1.35,'a light pull brakes gently')
}
// A thumb that does not push the stick to its rim holds the limit, or less.
for(const [push,part] of [[.88,1],[.5,1],[.25,.5]]){
  const [s,p]=rider(-160,409,270);p.pad=[0,push];
  hold(p,'',8);near(s.speed,25*mph*part,.01,'stick at '+push)
}
// 30 degrees of lean in a turn, 45 at the very most. No sudden turn at any speed.
{
  for(let v=-1;v<90;v+=.25){
    const lean=Math.atan(Math.abs(v)*turnRate(v,45)*RAD/9.81)/RAD;
    assert.ok(lean<=45.001);assert.ok(turnRate(v)<=90&&turnRate(v)>=(Math.abs(v)<1?20*Math.abs(v):v<21?15:3.5))
  }
  const [s,p]=rider(-60,560,180);let most=0,early=0;
  hold(p,'Stick',4);
  hold(p,'KeyW KeyD',2,t=>{most=Math.max(most,Math.abs(p.ride.lean));if(t<.6)early=most});
  assert.ok(early<=30.01&&most<=45.01,`leans ${early}, ${most}`);
  // W eases off in a held turn, to get round a street corner. Shift does not.
  near(p.ride.most,45,.01,'lean in a held turn');near(p.ride.aim,6.7,.01,'W in a held turn');
  hold(p,'KeyW ShiftLeft KeyD',.1);assert.equal(p.ride.aim,Infinity,'Shift in a held turn');
  // Only in town. In a bend at speed the throttle stays open, also when the turn is a long one.
  const [t,q]=rider(-160,409,270);hold(q,'KeyW',3);assert.ok(t.speed>40*mph);
  hold(q,'KeyW KeyD',1.5,()=>{assert.equal(q.ride.aim,Infinity,'W in a bend at '+t.speed/mph+' mph')});
  // A thumb at the rim points aside in a bend, and the throttle stays open. Not in a street corner.
  for(const [x,y] of [[.5,.866],[.77,.64]]){
    const [t,q]=rider(-160,409,270);hold(q,'KeyW',3);q.pad=[x,y];
    hold(q,'',1,()=>{assert.equal(q.ride.aim,Infinity,'the stick in a bend at '+t.speed/mph+' mph')});
    const [,r]=rider(-160,409,270);hold(r,'Stick',4);r.pad=[x,y];hold(r,'',1);assert.ok(r.ride.aim<=25*mph+.01,'the stick in a street corner')
  }
  // Who brakes into a street corner and then opens the throttle gets round it too.
  const [c,r]=rider(-160,409,270);Object.defineProperty(r.ride,'net',{value:Object.create(net,{outside:{value:()=>0}})});
  hold(r,'KeyW',2.5);hold(r,'KeyS KeyD',9,()=>c.speed>7);hold(r,'KeyW KeyD',.5);assert.ok(r.ride.aim<7,'W after S in a corner, to '+r.ride.aim)
}
// Each one turns on the circle of the real one: held at the lock with no other key, it creeps round on
// it. The front wheel draws the figure of the makers, the rear wheel stays inside. W gets there too, once
// the turn goes on. Nothing turns on the spot.
for(const bike of chosen)for(const [keys,side] of [['KeyD',1],['KeyA',-1],['KeyW KeyD',1]]){
  const [s,p]=rider(-160,414,270,'moto',undefined,bike.id),{size:{circle,wheelbase,lock}}=bike,half=wheelbase/2,front=[],rear=[];
  p.tick(1/60);const still=s.yaw;p.tick(1/60);assert.equal(s.yaw,still,bike.id+' turns without a key');
  // On open ground, so that no kerb is in the way.
  Object.defineProperty(p.ride,'net',{value:Object.create(net,{outside:{value:()=>0}})});let turned=0,last=s.yaw;
  hold(p,keys,24,t=>{
    const step=(s.yaw-last+540)%360-180,u=Math.sin(s.yaw*RAD)*half,v=-Math.cos(s.yaw*RAD)*half;last=s.yaw;
    if(s.speed<.01)assert.ok(Math.abs(step)<.2,bike.id+' turns on the spot');
    if(t<8)return;
    turned+=step;front.push([s.x+u,s.z+v]);rear.push([s.x-u,s.z-v])
  });
  const wide=points=>[0,1].map(k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]))).reduce((a,b)=>(a+b)/2);
  assert.ok(turned*side>360,`${bike.id} gets ${turned} degrees round with ${keys}`);
  near(wide(front),2*circle,.06*circle,`${bike.id} circle with ${keys}`);near(wide(rear),2*Math.sqrt(circle**2-wheelbase**2),.06*circle,bike.id+' rear wheel');
  assert.ok(-p.ride.bars*side>.8*lock,`${bike.id} bars at ${p.ride.bars}`)
}
// Each motorcycle leans as far as its own numbers say, gets round a street corner of 5.45 m in a held
// turn, and stops in the distance of its own brakes. Its rider sits at the height of its own seat.
for(const bike of chosen){
  const [s,p]=rider(-60,560,180,'moto',undefined,bike.id),{lean:[usual,full]}=bike,town=v=>Math.min(full,44+v/2);let most=0,early=0,gain=0,last=0;
  assert.equal(p.ride.bike,bike);near(p.eye,s.foot+bike.eye.y,.001,bike.id+' eyes');
  hold(p,'Stick',4,()=>{gain=Math.max(gain,(s.speed-last)*60);last=s.speed});near(gain,4.2,.3,bike.id+' pulls away');
  hold(p,'KeyW KeyD',2,t=>{most=Math.max(most,Math.abs(p.ride.lean));if(t<.6)early=most});
  assert.ok(early<=usual+.01&&most<=full+.01&&full>=usual,`${bike.id} leans ${early}, ${most}`);
  near(p.ride.most,town(p.forward),.3,bike.id+' in a held turn');near(p.ride.aim,bike.cornering,.001,bike.id+' in a held turn');
  assert.ok(bike.cornering/(turnRate(bike.cornering,town(bike.cornering))*RAD)<5.47,bike.id+' runs wide in a street corner');
  const [t,q]=rider(-160,409,270,'moto',undefined,bike.id);
  hold(q,'KeyW',5);const x=t.x,v=t.speed;assert.ok(v>45*mph,bike.id+' reaches '+v/mph);
  hold(q,'Space',8);assert.equal(t.speed,0);assert.ok(Math.abs(t.x-x)<v*v/2/bike.braking+.3*v,bike.id+' brakes in '+Math.abs(t.x-x))
}
// With an open throttle into the edge of the street. It scrapes along and loses speed.
{
  const [s,p]=rider(-160,409,270);
  hold(p,'KeyW',6);const before=s.speed;assert.ok(before>60*mph);hold(p,'KeyW KeyD',3);
  assert.ok(s.speed>5&&s.speed<30*mph,`${s.speed/mph} mph along the edge`)
}
// The limit follows the street that is ridden, not the ones that cross it. Hawthorne Court joins
// University Avenue at x 271, Campus Drive drops to 30 at x -1286 and to 25 at x -1059.
{
  const limits=new Set();
  follow('University Avenue',480,418,1300,(s,p,t)=>{
    limits.add(p.ride.limit);
    if(t>6)assert.ok(s.speed>24*mph,`only ${s.speed/mph} mph at ${s.x},${s.z}`)
  });
  assert.deepEqual([...limits],[25]);
  const signs=[];
  follow('Campus Drive',-2400,520,2200,(s,p)=>{
    if(signs.at(-1)?.[0]!==p.ride.limit)signs.push([p.ride.limit,s.x,s.speed/mph])
  });
  assert.deepEqual(signs.map(v=>v[0]),[35,30,25]);
  near(signs[1][1],-1286,3,'30 mph sign');near(signs[2][1],-1056,6,'25 mph sign');
  // Down to the new limit when the sign goes by.
  assert.ok(signs[1][2]<31&&signs[2][2]<26,JSON.stringify(signs));
  // Babcock Drive leaves Campus Drive at x -903. The 25 there does not count for a rider on
  // Babcock Drive, also when they weave a little.
  const start=net.pieces.find(s=>s.name==='Babcock Drive'&&Math.hypot(s.a+903,s.b-392)<2);
  const line=course(start,1,200).map(([x,z],i)=>[x,z+1.2*Math.sin(i/1.6)]),run={i:0},shown=new Set();
  const [,p]=rider(...line[0],bearing(line));
  for(let t=0;t<60&&steer(p,line,run,1/60);t+=1/60)shown.add(p.ride.limit);
  assert.equal(run.i,line.length-1);assert.deepEqual([...shown],[20])
}
// Every place where a limit drops along a street. The stick never carries more than a trace over it.
{
  let drops=0;const r=random(5);
  for(const s of net.pieces)for(const end of [0,1]){
    const way=end?1:-1;
    if(s.way&&s.way!==way||s.length<14)continue;
    const next=s.ends[end].find(([p,e])=>p!==s&&p.name===s.name&&p.mph<s.mph&&(!p.way||p.way===(e?-1:1))&&way*(e?-1:1)*(s.u*p.u+s.v*p.v)>.9);
    if(!next||r()<.2)continue;
    drops++;
    const back=Math.min(s.length-1,60),f=end?s.length-back:back,off=(s.way?0:s.half/2)*way;
    const [st,p]=rider(s.a+s.u*f-s.v*off,s.b+s.v*f+s.u*off,Math.atan2(s.u*way,-s.v*way)/RAD);
    p.forward=net.cruise(net.find(st.x,st.z,st.yaw,st.foot),st.x,st.z,st.yaw);
    hold(p,'Stick',6,()=>{assert.ok(st.speed<=(p.ride.limit+1.5)*mph,`${(st.speed/mph).toFixed(1)} mph past ${p.ride.limit} on ${s.name}`)})
  }
  assert.ok(drops>5,'only '+drops+' places')
}
// Looking around leaves the heading alone. The eyes return to the road, but not at a stop.
{
  const [s,p]=rider(-160,409,270),camera=new T.PerspectiveCamera(70,1.6,.07,9000),yaw=s.yaw;
  p.turnView(70,12);p.tick(1/60);
  assert.equal(s.yaw,yaw);near(p.ride.viewYaw,(yaw+70)%360,.001);
  p.camera(camera,true);
  near(wrap(-camera.rotation.y-(yaw+70)*RAD),0,1e-6,'camera');
  hold(p,'',4);near(p.ride.look,70,.001,'look at a stop');
  p.moveToPoint(camera,600,500);assert.equal(p.goal,null,'a click must not steer');
  hold(p,'KeyW',6);near(p.ride.look,0,.5,'look on the road');near(s.pitch,-4,.5);
  near(wrap((s.yaw-yaw)*RAD),0,.02,'heading');
  p.turnView(70,0);const seen=p.ride.viewYaw;p.ride.leave();assert.equal(s.yaw,seen,'the view turns when getting off')
}
// From outside the rider looks all the way round the motorcycle, and a little longer. Back in the seat no
// head turns that far.
{
  const [s,p]=rider(-160,409,270);p.ride.outside=true;for(let i=0;i<10;i++)p.turnView(200,0);
  const all=p.ride.look;assert.ok(all>=-180&&all<180);p.ride.look=179;p.ride.lookAround(5,900);near(p.ride.look,-176,1e-9,'stops behind the motorcycle');near(s.pitch,20,1e-9,'no lower than the road');
  hold(p,'KeyW',2.5);assert.ok(p.ride.look<-120,'looks ahead too soon');hold(p,'KeyW',5);near(p.ride.look,0,.5);
  p.ride.look=90;p.stop();assert.equal(p.ride.look,90,'a pause or a photo looks from another side');
  p.ride.look=-175;p.ride.outside=false;p.camera(new T.PerspectiveCamera(),false);assert.equal(p.ride.look,-150)
}
// Along a kerb it still turns away from it.
{
  const [s,p]=rider(-2060.7,265.5,270,'moto',undefined,'tourer');hold(p,'Stick',.55);hold(p,'Stick KeyD',.27);hold(p,'Stick',3.58);
  const was=s.yaw;assert.ok(p.forward>4&&p.forward<8,'along the kerb at '+p.forward);hold(p,'Stick KeyA',1);
  assert.ok(wrap((was-s.yaw)*RAD)/RAD>20,'the kerb holds on to it')
}
// Round in a corner of the kerb without room either way, and with a thumb that is not quite level.
for(const [x,z,yaw,id,pad] of [[-2352.8,423.42,170.9,'sport',[1,0]],[-2949.07,330.13,13.5,'tourer',[1,0]],[-2060.7,265.5,270,'sport',[.97,.1]],[-2060.7,265.5,270,'tourer',[-.94,.3]]]){
  const [s,p]=rider(x,z,yaw,'moto',undefined,id);Object.assign(s,{x,z,yaw});p.pad=pad;
  let turned=0,t=0,flips=0,last=s.yaw,{way}=p.ride;
  for(;turned<180&&t<20;t+=1/60){p.tick(1/60);turned+=wrap((s.yaw-last)*RAD)/RAD*Math.sign(pad[0]);last=s.yaw;if(way!==p.ride.way){flips++;way=p.ride.way}}
  assert.ok(turned>=180&&flips<7,`${id} at ${x}, ${z}: ${turned.toFixed()} degrees in ${t.toFixed(1)} s, back and forth ${flips} times`)
}
// With the nose against the kerb and the throttle held, steering is enough to get away.
for(const [x,z,yaw,id,keys] of [[-3472.87,183.5,271.67,'racer','Stick'],[-3472.87,183.5,271.67,'racer','KeyW'],[-3472.87,183.5,271.67,'racer','KeyW ShiftLeft'],[68.45,949.56,3.5,'tourer','Stick'],[68.45,949.56,3.5,'tourer','KeyW']]){
  const [s,p]=rider(x,z,yaw,'moto',undefined,id);Object.assign(s,{x,z,yaw});hold(p,keys,3);assert.ok(p.speed<.3&&Math.hypot(s.x-x,s.z-z)<1,'not at the kerb');
  hold(p,keys+' KeyD',12,()=>Math.hypot(s.x-x,s.z-z)<4);assert.ok(Math.hypot(s.x-x,s.z-z)>=4,`the ${id} stays at the kerb at ${x}, ${z}`)
}
// From a boat, it faces the way the sailor looks.
for(const look of [0,180]){
  const [s,p]=rider(216,262,3,'walk');s.mode='sail';p.sail.look=look;
  assert.ok(p.ride.mount(s));near(wrap((s.yaw-3-look)*RAD),0,.2,'after sailing')
}
// Off the street, only a step that leads back is allowed.
{
  const s0=net.pieces.find(s=>s.name==='Langdon Street'&&s.length>40),[s,p]=rider(s0.a+s0.u*20,s0.b+s0.v*20,0);
  const out=s0.half+.5,yaw=Math.atan2(-s0.v,-s0.u)/RAD; // straight across the street, outward
  Object.assign(s,{x:s0.a+s0.u*20-s0.v*out,z:s0.b+s0.v*20+s0.u*out,yaw:(yaw+360)%360});
  const off=net.outside(s.x,s.z,s.yaw,s.foot);assert.ok(off>.8);
  hold(p,'KeyW',1.5);near(net.outside(s.x,s.z,s.yaw,s.foot),off,.02,'rode on outward');
  assert.ok(notes.includes('The motorcycle stays on public streets'));
  s.yaw=(s.yaw+180)%360;p.stop();hold(p,'KeyW',2);
  assert.equal(net.outside(s.x,s.z,s.yaw,s.foot),0,'did not get back')
}
// Up North Lake Street and right at the corner. State Street is closed, so the motorcycle stays on
// Lake Street. A rider who keeps steering toward it reads why, one who rides on does not.
for(const keys of ['Stick','KeyW','Stick KeyD','KeyW KeyD','KeyW ShiftLeft KeyD']){
  const [s,p]=rider(216,262,3);
  hold(p,'Stick',20,()=>s.z>240);notes.length=0;
  hold(p,keys,4);
  assert.equal(p.ride.street.name,'North Lake Street');assert.ok(s.z<225,'stuck at the corner');
  assert.deepEqual(notes,!keys.includes('KeyD')?[]:['The motorcycle stays on public streets'],keys)
}
// Highland Avenue is open below the hospital's skywalk. Streets have dead ends. The motorcycle stops
// there at any speed. Its rider reads why, turns round, back and forth if the
// street is narrow, and rides away.
{
  const speeds=['Stick','KeyW'];
  const leave=(p,text)=>{
    const s=p.state;let angle=0,last=s.yaw;
    hold(p,'KeyD',30,()=>{angle+=wrap((s.yaw-last)*RAD)/RAD;last=s.yaw;return angle<180});
    assert.ok(angle>=180,`${text}: turned only ${angle}`);
    const {x,z}=s;hold(p,'KeyW',4);assert.ok(Math.hypot(s.x-x,s.z-z)>3,text+': cannot ride away')
  };
  for(const keys of speeds){
    const [s,p]=rider(-2371,-70,340);assert.equal(p.ride.spot.name,'Highland Avenue');
    notes.length=0;hold(p,keys,12,()=>s.z>-150);
    assert.ok(s.z<=-150&&s.speed>10,`${keys}: ${s.speed} m/s at ${s.x},${s.z}`);
    assert.equal(p.ride.street.name,'Highland Avenue');assert.deepEqual(notes,[])
  }
  let ends=0;
  for(const s0 of net.pieces)for(const end of [0,1]){
    // A few ends lie on another street or beside it.
    const way=end?1:-1,f=end?Math.max(.5,s0.length-25):Math.min(s0.length-.5,25);
    if(!s0.open[end]||net.off((end?s0.c:s0.a)+s0.u*way*2,(end?s0.d:s0.b)+s0.v*way*2,0)<2.3)continue;
    for(const keys of speeds){
      const [s,p]=rider(0,0,0,'walk'),off=(s0.way?0:s0.half/2)*way;
      Object.assign(s,{mode:'moto',x:s0.a+s0.u*f-s0.v*off,z:s0.b+s0.v*f+s0.u*off,yaw:Math.atan2(s0.u*way,-s0.v*way)/RAD});
      s.foot=(s0.raised?bridgeDeck(s.x,s.z):null)??w.floor(s.x,s.z);
      if(w.collide(s.x,s.z,.46))continue;
      const text=`${s0.name||'alley'} at ${s.x.toFixed(0)},${s.z.toFixed(0)} with ${keys}`;
      let jolt=0,v=0;notes.length=0;
      hold(p,keys,9,()=>{jolt=Math.max(jolt,v-s.speed);v=s.speed});
      assert.equal(s.speed,0,text+' does not stop');assert.equal(notes.length,1,text+': '+notes);
      // A calm rider knows where a street ends, not that a wall stands across it a little earlier.
      if(keys==='Stick')assert.ok(jolt<2.5,text+' does not roll to a stop');
      leave(p,text);ends++
    }
  }
  assert.ok(ends>150,'only '+ends+' dead ends')
}
// One network. Nobody is placed on a street that never leads to the others.
{
  const met=new Set([net.pieces[0]]);
  for(const s of met)for(const joint of s.ends)for(const [p] of joint)met.add(p);
  assert.equal(met.size,net.pieces.length,'streets without a way out')
}
// Getting on, from every start place and from anywhere else: the nearest clear lane within 200 m, on
// its right-hand side and with its traffic. Farther out the visitor stays on foot. A few open
// streets are cut off from all others on this map. Nobody is placed there.
{
  const joined=new Set(net.pieces.map(s=>s.road)),open=w.roads.filter(road=>roadRule(road)&&joined.has(road));
  const r=random(11),spots=[...PLACES];
  for(let i=0;i<200;i++)spots.push({x:-2600+3100*r(),z:1200*r()-250,yaw:360*r()});
  const measure=(x,z)=>open.map(road=>({road,...closest(road[4],x,z)})).sort((a,b)=>a.dist-road(a)-b.dist+road(b))[0];
  const road=m=>m.road[1]/2,lengths=[];let away=0,one=0,both=0;
  for(const place of spots){
    const [s,p]=rider(place.x,place.z,place.yaw),{spot}=p.ride,from=measure(place.x,place.z);
    if(!spot){
      assert.equal(s.mode,'walk');assert.ok(from.dist>180,(place.id??'spot')+' has a street');
      assert.equal(p.ride.street,null);away++;continue
    }
    const text=`${place.id??'spot'} ${s.x.toFixed(1)},${s.z.toFixed(1)} on ${spot.name}`;
    assert.equal(s.mode,'moto');assert.notEqual(place.id,'picnic');
    assert.equal(net.outside(s.x,s.z,s.yaw,s.foot),0,text);assert.equal(w.collide(s.x,s.z,.46),null,text);
    assert.ok(spot.distance<200&&spot.distance<from.dist+24,text+` is ${spot.distance} away, not ${from.dist}`);
    near(spot.distance,Math.hypot(s.x-place.x,s.z-place.z),.001,text);
    const {road:way,a,b}=spot.street,{u,v}=spot.street,go=Math.sin(s.yaw*RAD)*u-Math.cos(s.yaw*RAD)*v;
    near(Math.abs(go),1,1e-6,text);
    if(oneWay(way)){one++;near(go,oneWay(way),1e-6,text+' faces the traffic')}
    else{both++;assert.ok(((s.z-b)*u-(s.x-a)*v)*go>.8,text+' is not on the right-hand side')}
    lengths.push(spot.distance)
  }
  assert.ok(one>25&&both>80&&away>5,JSON.stringify({one,both,away}));
  // North Park Street ends at the lake, 20 m ahead of a visitor who looks that way.
  const [s]=rider(PLACES[0].x,PLACES[0].z,0);assert.ok(Math.cos(s.yaw*RAD)<-.9,'starts toward a dead end');
}
// In the middle of a jump, or up on a bench. The rider sits in the saddle at once.
for(const up of ['airborne','perched']){
  const [s,p]=rider(216,262,3,'walk');
  if(up==='perched')w.circle(s.x,s.z,.6,'furniture',{height:.5});
  p.jump();hold(p,'',up==='airborne'?.3:1.5);assert.ok(p[up]);
  assert.ok(p.ride.mount(s));assert.ok(!p.raised,'gets on '+up);
  near(p.eye,w.floor(s.x,s.z)+p.ride.bike.eye.y,.001,up);hold(p,'KeyW',2);near(s.foot,w.floor(s.x,s.z),.001,up)
}
console.log('riding ok',{pieces:net.pieces.length,km:+(net.length/1000).toFixed(1)});
