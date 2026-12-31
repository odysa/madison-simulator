// What a magazine would measure, through the real riding code: a long, wide, straight street of its
// own, and the keys a visitor has. The numbers are from road tests of these motorcycles or of the
// ones closest to them, with how far apart such tests are. An estimate has a wider margin.
import assert from 'node:assert/strict';
import {BIKES} from '../src/motorcycle-garage.js';
import {gravity} from '../src/motorcycle-frame.js';
import {Player} from '../src/player.js';
import {Streets} from '../src/streets.js';

const mph=.44704,foot=.3048;
const near=(a,b,tol,text)=>assert.ok(Math.abs(a-b)<=tol,`${text}: ${a}, not ${b} +- ${tol}`);
// Seconds to 60 and 100 mph, seconds and mph at the quarter mile, top speed in mph, feet from 60 mph.
// on and far: from 60 to 130 and from 100 to 150 mph, both by GPS from the same tuner.
const targets={
  sport:{sixty:[3.5,.3],hundred:[10.7,.8],quarter:[12.41,.3],trap:[103,3],top:[120,3],stop:[132,7]},
  tourer:{sixty:[4.17,.35],hundred:[11.29,.7],quarter:[12.91,.35],trap:[104.9,2.5],top:[112,1],stop:[126.6,7]},
  vfour:{sixty:[3.1,.25],hundred:[5.4,.3],quarter:[10,.25],trap:[149,4],top:[186,3],stop:[129.2,6],on:[5,.35],far:[5.6,.8]},
  racer:{sixty:[3.15,.25],hundred:[5.7,.3],quarter:[10.35,.25],trap:[149.7,3],top:[188,4],stop:[124.9,6],on:[4.9,.35]},
  cruiser:{sixty:[3.9,.4],hundred:[10.8,.8],quarter:[12.7,.4],trap:[104.5,4],top:[118,2],stop:[130,7]}
};
// slope is how far it climbs in a meter, limit the sign in mph.
function straight(bike,{slope=0,limit=25,start=true}={}){
  const x=40000,length=14000,floor=(x,z)=>-z*slope;
  const w={minX:3e4,maxX:5e4,minZ:-2e4,maxZ:100,roads:[[2,30,0,'Straight',[x,0,x,-length]]],overhead:new Set(),collide:()=>null,floor,support:()=>0};
  const s={mode:'moto',bike,x,z:-5,yaw:0,pitch:0,foot:floor(x,-5),speed:0},p=new Player(w,s,{step(){}},()=>{});
  const net=new Streets(w,()=>[{from:0,mph:limit}]);
  Object.defineProperty(p.ride,'net',{value:net});
  if(start)while(!p.ride.engine.running)p.tick(1/60);
  return p
}
function hold(p,keys,seconds,each,dt=1/60){
  p.keys.clear();for(const k of keys.split(' '))if(k)p.keys.add(k);
  for(let i=0,n=Math.round(seconds/dt);i<n;i++){p.tick(dt);if(each?.((i+1)*dt)===false)break}
  return p
}
// Times count from the first foot on, as on a drag strip.
function measure(bike,fps){
  const p=straight(bike),s=p.state,dt=1/fps,m={};let x=0,v=0,start;
  hold(p,'KeyW ShiftLeft',90,t=>{
    const far=-5-s.z,fast=p.forward,when=(from,to,goal)=>t-dt+dt*(goal-from)/(to-from);
    if(start===undefined&&far>=foot)start=t-dt+dt*Math.sqrt((foot-x)/(far-x));
    for(const [name,goal] of [['sixty',60],['hundred',100],['b130',130],['b150',150]])if(!(name in m)&&fast>=goal*mph)m[name]=when(v,fast,goal*mph)-start;
    if(!m.quarter&&far>=402.336+foot){m.quarter=when(x,far,402.336+foot)-start;m.trap=fast/mph}
    x=far;v=fast
  },dt);
  m.top=v/mph;if(m.b150){m.on=m.b130-m.sixty;m.far=m.b150-m.hundred}
  const q=straight(bike);q.forward=62*mph;let z=q.state.z,from;v=q.forward;
  hold(q,'Space',9,()=>{
    if(from===undefined&&q.forward<=60*mph)from=z+(q.state.z-z)*(v-60*mph)/(v-q.forward);
    z=q.state.z;v=q.forward
  },dt);
  assert.equal(v,0);m.stop=(from-z)/foot;
  return m
}
const table={};
for(const {id} of BIKES){
  const runs=[10,30,60,120].map(fps=>measure(id,fps));
  for(const [name,[goal,off]] of Object.entries(targets[id])){
    const list=runs.map(m=>m[name]);
    for(const value of list)near(value,goal,off,id+' '+name);
    assert.ok(Math.max(...list)<Math.min(...list)*1.01,`${id} ${name} depends on the frame rate: ${list}`)
  }
  // The list names what the ride gives, not what its file wishes for.
  const {sixty,top}=BIKES.find(b=>b.id===id).performance;
  near(runs[2].sixty,sixty,.25,id+' in the list');near(runs[2].top,top,3,id+' in the list');
  table[id]=Object.fromEntries(Object.entries(runs[2]).filter(([name])=>name[0]!=='b').map(([name,value])=>[name,+value.toFixed(2)]))
}
for(const bike of BIKES){
  const {id,ride:b,engine:{idle,best,gap,limiter,clutch:[launch],ratios}}=bike,last=ratios.length;
  // Hard from a stop: the clutch slips at steady revs, then grips. The front wheel stays down.
  {
    const p=straight(id),e=p.ride.engine;let slipped=0,revs=0,most=0,v=0;
    assert.equal(e.gear,0);
    hold(p,'KeyW ShiftLeft',4,t=>{
      if(e.clutch>0&&e.clutch<1){slipped+=1/60;revs=Math.max(revs,e.rpm)}
      most=Math.max(most,(p.forward-v)*60);v=p.forward
    });
    assert.ok(slipped>.1&&slipped<2.5,`${id} slips its clutch for ${slipped} s`);
    near(revs,launch,launch*.12,id+' revs with a slipping clutch');
    assert.ok(most>5&&most<gravity*(b.front*b.base/b.height)*1.05,`${id} pulls away with ${most} m/s2`)
  }
  // Up through all gears at the best revs, never at the limiter, with no drive while it shifts.
  {
    const p=straight(id),e=p.ride.engine,shifts=[];let gear=1,cut=0,rpm=0;
    hold(p,'KeyW ShiftLeft',60,()=>{
      assert.ok(!e.limiting,id+' runs into the limiter');
      if(e.gear>gear){shifts.push(rpm);assert.equal(e.gear,gear+1)}
      gear=Math.max(gear,e.gear);if(e.clutch===0||e.cut)cut+=1/60;rpm=e.rpm
    });
    assert.equal(gear,last,id+' does not reach its last gear');
    // One held back by its electronics takes the last gear there.
    for(const at of b.cap?shifts.slice(0,-1):shifts)near(at,best,best*.05,id+' shifts up');
    near(cut,gap*(last-1),.04*last,id+' without drive');
    if(b.cap){near(p.forward,b.cap,.15,id+' held by its electronics');assert.ok(p.ride.grab===0&&e.load<1)}
    // Back on the limit when Shift is let go, and not below it.
    let least=99;hold(p,'KeyW',30,()=>{least=Math.min(least,p.forward)});
    near(p.forward,25*mph,.02,id+' back at the limit');assert.ok(least>24.5*mph)
  }
  // Thrown beyond its highest revs down a steep hill, it gets no drive until it is back below them.
  // Electronics hold the others at their top speed there, with the brakes if they must.
  {
    const p=straight(id,{slope:-.2}),e=p.ride.engine;let met=0;
    p.forward=b.cap??limiter[1]*1.05/bike.perMeter[last];
    hold(p,'KeyW ShiftLeft',30,()=>{if(e.limiting){met++;assert.ok(e.push(9999)<=0,id+' pulls beyond its limiter')}});
    if(b.cap)near(p.forward,b.cap,.6,id+' held downhill');
    else assert.ok(met>10&&e.gear===last&&e.revs(p.forward,last)<limiter[1]*1.005,`${id} at its limiter ${met} times, ${e.rpm} revs`)
  }
  // As sold in the United States, some give less in single gears. The push of the others follows from
  // torque, gearing and tire alone.
  {
    const e=straight(id).ride.engine,{gearCut,torque}=bike.engine;let less=0;
    for(let gear=2;gear<=last;gear++)for(const [rpm,nm] of torque){
      if(rpm<3000||rpm>best)continue;
      const v=rpm/bike.perMeter[gear];e.update({speed:v,throttle:1,pace:1},1/60);
      Object.assign(e,{gear,gap:0,slip:false,hold:9});e.turn(v,0,.001);
      const share=e.ends[0]*b.radius/ratios[gear-1]/nm;
      if(share<.93){less++;assert.ok(gearCut?.gears.includes(gear)&&share>.3,`${id} gives ${share} in gear ${gear}`)}
    }
    assert.equal(less>0,!!gearCut,id+' as sold in the United States')
  }
  // With no key the engine holds it back, more than the air alone and most in a low gear, and it
  // burns nothing. It comes to a stand at idle, out of gear.
  {
    const p=straight(id),e=p.ride.engine;p.forward=50*mph;hold(p,'',.5);
    const v=p.forward;hold(p,'',1);const loss=v-p.forward;
    const free=(.6*b.air[1]*v*v+(b.mass+80)*gravity*b.roll[0]*1.2)/(b.mass+80);
    assert.ok(loss>free*1.1&&loss<3,`${id} coasts with ${loss} m/s2, ${free} without its engine`);
    let burns=0;hold(p,'',60,()=>{if(p.forward>5&&e.load>.4)burns++;assert.ok(e.rpm>idle*.9,id+' stalls');return p.forward>0});
    assert.equal(p.forward,0);assert.ok(burns<20,id+' keeps pulling with a shut throttle');
    hold(p,'',3);assert.equal(e.gear,0);near(e.rpm,idle,40,id+' at idle')
  }
  // At speed the air takes more than a rider asks of the brakes in town. S still adds to it. W, once
  // Shift is let go, slows down no less than no key at all: its throttle is shut.
  for(const v of [80,60,40].filter(v=>v<(b.cap??99))){
    const [none,s,w]=['','KeyS','KeyW'].map(keys=>{
      const p=straight(id);p.forward=v;hold(p,keys,.5);const from=p.forward;hold(p,keys,.5);
      if(keys!=='KeyS')assert.ok(p.ride.engine.load<.02,`${id} at ${v} m/s with ${keys||'no key'} opens the throttle by ${p.ride.engine.load}`);
      return (from-p.forward)*2
    });
    assert.ok(s>none+1.5,`${id} at ${v} m/s slows with ${s} m/s2 on S and ${none} without`);
    assert.ok(w>none-.1&&w>2.9,`${id} at ${v} m/s slows with ${w} m/s2 on W and ${none} without`)
  }
  // W keeps to the limit uphill, downhill and on the flat: calmly, in one gear, with more throttle
  // uphill. At any frame rate.
  {
    const loads=[-.12,0,.12].map(slope=>{
      let load=0;
      for(const fps of [10,30,60,120]){
        const p=straight(id,{slope}),e=p.ride.engine;hold(p,'KeyW',18,null,1/fps);
        const {gear}=e;let v=p.forward,most=0;
        hold(p,'KeyW',10,()=>{most=Math.max(most,Math.abs(p.forward-v)*fps);v=p.forward;near(v,25*mph,.15,id+' at the limit on '+slope);assert.equal(e.gear,gear,id+' hunts')},1/fps);
        assert.ok(most<.15,`${id} jerks at the limit with ${most} m/s2`);load=e.load
      }
      return load
    });
    assert.ok(loads[0]<=loads[1]&&loads[1]+.05<loads[2],id+' throttle on hills: '+loads);
    // Hills count with an open throttle and with the brakes too.
    const [down,flat,up]=[-.1,0,.1].map(slope=>hold(straight(id,{slope}),'KeyW ShiftLeft',12).forward);
    assert.ok(up<flat-1&&down>=flat-.01,`${id} after 12 s: ${up} up, ${flat}, ${down} down`)
  }
  // A held turn takes it to the lean its maker allows, at any speed out of town. In passing, and with
  // the brakes on hard, it stays more upright.
  for(const v of [25,45]){
    const lean=(keys,seconds)=>{const p=straight(id);p.forward=v;let most=0;hold(p,keys,seconds,()=>{most=Math.max(most,Math.abs(p.ride.lean))});return most};
    near(lean('KeyW KeyD ShiftLeft',2.4),b.lean,.1,`${id} leans at ${v} m/s`);
    assert.ok(lean('KeyD',.4)<=30.01);assert.ok(lean('KeyD Space',1.2)<=b.lean*.7+.1,id+' leans as far while it brakes hard')
  }
  // The faster, the longer it takes to tip in: the wheels are gyroscopes.
  {
    const [slow,quick]=[30,b.cap??80].map(v=>{const p=straight(id);p.forward=v;let took=9;hold(p,'KeyD',2,t=>{if(Math.abs(p.ride.lean)>15){took=t;return false}});return took});
    assert.ok(quick>slow*1.05,`${id} tips in within ${slow} s when slow, ${quick} s when fast`);
    // And it comes up faster than it went down.
    const p=straight(id),turn=(keys,done)=>{let took=9;hold(p,keys,3,t=>{if(done(Math.abs(p.ride.lean))){took=t;return false}});return took};
    p.forward=30;const down=turn('KeyD',l=>l>b.lean*.95),up=turn('',l=>l<b.lean*.05);
    assert.ok(up<down*.8,`${id} leans within ${down} s and comes up within ${up} s`)
  }
  // In a bend the tires have less left to push and to brake with.
  {
    const pull=(keys,lean)=>{
      const p=straight(id);p.forward=12;p.turn=lean?1:0;Object.assign(p.ride,{lean,held:2,side:1});
      hold(p,keys,.5);const v=p.forward;hold(p,keys,.3);return Math.abs(p.forward-v)/.3
    };
    const go=pull('KeyW ShiftLeft KeyD',b.lean)/pull('KeyW ShiftLeft',0),stop=pull('Space KeyD',b.lean*.7)/pull('Space',0);
    assert.ok(go<(b.lean>40?.65:.95)&&stop<.97,`${id} leaning pulls ${go} and brakes ${stop} of upright`)
  }
  // The starter turns for a second before it goes.
  {
    const p=straight(id,{start:false}),e=p.ride.engine;let waited=0;
    assert.equal(e.running,false);
    hold(p,'KeyW ShiftLeft',2,t=>{if(!e.running){waited=t;assert.equal(p.forward,0)}});
    near(waited,1,.1,id+' starter');assert.ok(p.forward>1)
  }
}
console.table(table);
