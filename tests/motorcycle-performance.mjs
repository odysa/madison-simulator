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
// Seconds to 60 and 100 mph, seconds and mph at the quarter mile, top speed in mph, feet to a stop from
// 60 and from 30 mph with the brakes fully on.
// on and far: from 60 to 130 and from 100 to 150 mph, both by GPS from the same tuner.
const targets={
  sport:{sixty:[3.5,.3],hundred:[10.7,.8],quarter:[12.41,.3],trap:[103,3],top:[120,3],stop:[132,3],short:[33,2]},
  tourer:{sixty:[4.17,.35],hundred:[11.29,.7],quarter:[12.91,.35],trap:[104.9,2.5],top:[112,1],stop:[126.6,3],short:[35.2,3]},
  vfour:{sixty:[3.1,.25],hundred:[5.4,.3],quarter:[10,.25],trap:[149,4],top:[186,3],stop:[129.2,3],short:[32.4,2],on:[5,.35],far:[5.6,.8]},
  racer:{sixty:[3.15,.25],hundred:[5.7,.3],quarter:[10.35,.25],trap:[149.7,3],top:[188,4],stop:[124.9,3],short:[30.9,2],on:[4.9,.35]},
  cruiser:{sixty:[3.9,.4],hundred:[10.8,.8],quarter:[12.7,.4],trap:[104.5,4],top:[118,2],stop:[130,5],short:[32.7,2]}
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
// Stick is no key but a thumb that pushes the stick halfway up. That holds the posted limit.
function hold(p,keys,seconds,each,dt=1/60){
  p.keys.clear();for(const k of keys.split(' '))if(k&&k!=='Stick')p.keys.add(k);
  p.pad=[0,keys.includes('Stick')?.55:0];
  for(let i=0,n=Math.round(seconds/dt);i<n;i++){p.tick(dt);if(each?.((i+1)*dt)===false)break}
  return p
}
// Times count from the first foot on, as on a drag strip.
function measure(bike,fps){
  const p=straight(bike),s=p.state,dt=1/fps,m={};let x=0,v=0,start;
  hold(p,'KeyW',90,t=>{
    const far=-5-s.z,fast=p.forward,when=(from,to,goal)=>t-dt+dt*(goal-from)/(to-from);
    if(start===undefined&&far>=foot)start=t-dt+dt*Math.sqrt((foot-x)/(far-x));
    for(const [name,goal] of [['sixty',60],['hundred',100],['b130',130],['b150',150]])if(!(name in m)&&fast>=goal*mph)m[name]=when(v,fast,goal*mph)-start;
    if(!m.quarter&&far>=402.336+foot){m.quarter=when(x,far,402.336+foot)-start;m.trap=fast/mph}
    x=far;v=fast
  },dt);
  m.top=v/mph;if(m.b150){m.on=m.b130-m.sixty;m.far=m.b150-m.hundred}
  for(const [name,speed] of [['stop',60],['short',30]]){
    const q=straight(bike);q.forward=(speed+(fps<20?4:2))*mph;let z=q.state.z,from;v=q.forward;
    hold(q,'Space',9,()=>{
      if(from===undefined&&q.forward<=speed*mph)from=z+(q.state.z-z)*(v-speed*mph)/(v-q.forward);
      z=q.state.z;v=q.forward
    },dt);
    assert.equal(v,0);m[name]=(from-z)/foot
  }
  return m
}
// Every change of gear on the way: from, to, speed and revs.
function gears(p,keys,seconds,until){
  const e=p.ride.engine,list=[];let was=e.gear,rpm=e.rpm;
  hold(p,keys,seconds,()=>{
    if(e.gear!==was)list.push([was,was=e.gear,p.forward,rpm]);
    rpm=e.rpm;return !until?.()
  });
  return list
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
  const {id,ride:b,engine:{idle,best,redline,gap,limiter,clutch:[launch],ratios}}=bike,last=ratios.length;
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
    // Back on the limit with the stick, and not below it.
    let least=99;hold(p,'Stick',30,()=>{least=Math.min(least,p.forward)});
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
  // Gears change one at a time. On the brakes only down, not into first before it nearly stands, and with
  // the throttle shut. A tap on W stays in its gear, a longer pull goes down for more push.
  {
    const p=straight(id),up=gears(p,'KeyW',30,()=>p.forward>100*mph);
    assert.ok(up.length&&up.every(([a,b,v,rpm])=>b===a+1&&(!a||rpm>.95*Math.min(best,redline))),id+' up at '+up);
    for(const keys of ['Space','KeyS']){
      const p=straight(id);p.forward=80*mph;hold(p,'Stick',.02);let burns=0;
      const down=gears(p,keys,9,()=>{burns=Math.max(burns,p.ride.engine.drive===1?p.ride.engine.open:0);return p.forward<=0});
      assert.equal(p.forward,0);assert.ok(burns<.02,`${id} pulls against its brakes with ${burns}`);
      assert.ok(down.filter(([a,b])=>b).every(([a,b,v])=>b===a-1&&(b>1||v<16*mph)),`${id} on ${keys}: ${down}`);
      assert.ok(down.length>1&&down.every(([,b,v])=>!b||p.ride.engine.revs(v,b)<.62*redline),`${id} screams on ${keys}: ${down}`)
    }
    const q=straight(id,{limit:45});hold(q,'Stick',20);const {gear}=q.ride.engine;
    assert.deepEqual(gears(q,'KeyW',.2),[],id+' changes gear for a tap');hold(q,'Stick',2);assert.ok(Math.abs(q.ride.engine.gear-gear)<2);
    const more=gears(q,'KeyW',1.2);assert.ok(more.length>1&&more.every(([a,b])=>b===a-1),`${id} for more push: ${more}`)
  }
  // Let go of W in town, it stays in its gear for a moment, then goes up and rolls.
  for(const v of [20,30,40,60]){
    const p=straight(id),e=p.ride.engine;hold(p,'KeyW',30,()=>p.forward<v*mph);const {gear}=e;
    assert.deepEqual(gears(p,'',.5).filter(([a,b])=>b>a),[],`${id} goes up at once at ${v} mph`);
    hold(p,'',1.2);const next=e.gear;assert.ok(next>gear||v*mph<e.up[gear]*1.3,`${id} rolls on in gear ${next} from ${v} mph`);
    const more=gears(p,'',12);assert.ok(more.every(([a,b])=>b<a)||more.findLastIndex(([a,b])=>b>a)<=more.findIndex(([a,b])=>b<a),`${id} from ${v} mph: ${more}`)
  }
  // Tapping W to hold a speed, it rides in a gear for that speed and does not hunt.
  for(const v of [25,35,45,60])for(const tap of [.1,.2,.3,.4,.5,.7]){
    const p=straight(id),e=p.ride.engine;hold(p,'KeyW',30,()=>p.forward<v*mph);
    const ride=seconds=>{const list=[];for(let t=0;t<seconds;){const k=p.forward<v*mph?'KeyW':'',far=k?tap:.05;list.push(...gears(p,k,far));t+=far}return list};
    ride(8);const list=ride(12);
    assert.ok(e.gear>1&&e.revs(p.forward,e.gear)<.6*redline,`${id} taps along at ${v} mph in gear ${e.gear}, ${tap} s each`);
    assert.ok(list.length<4,`${id} hunts at ${v} mph with taps of ${tap} s: ${list}`)
  }
  // Right behind a car nobody rides at high revs, however far W is open.
  {
    const p=straight(id),e=p.ride.engine,car={x:p.state.x,z:p.state.z-14,y:p.state.foot,dx:0,dz:-1,half:2.23,width:.954,speed:11};let revs=0;
    p.ride.around=()=>({cars:[car],people:[]});
    hold(p,'KeyW',18,t=>{car.z-=11/60;if(t>14)revs+=e.rpm/240});
    near(p.forward,11,1,id+' keeps up with the car');assert.ok(e.gear>1&&revs<.4*redline,`${id} turns ${revs} in gear ${e.gear} behind a car`)
  }
  // S squeezes: a touch at first, all the brakes can do after a second. It takes a little longer than Space.
  {
    const slow=(keys,wait)=>{const p=straight(id);p.forward=60*mph;hold(p,keys,wait);const v=p.forward;hold(p,keys,.1);return (v-p.forward)*10};
    const [first,full,hard]=[slow('KeyS',.15),slow('KeyS',1.1),slow('Space',1.1)];
    assert.ok(first<.7*hard&&Math.abs(full-hard)<.7,`${id} slows with ${first}, then ${full} m/s2 on S and ${hard} on Space`);
    const far=keys=>{const p=straight(id),z=p.state.z;p.forward=60*mph;hold(p,keys,9);assert.equal(p.forward,0);return z-p.state.z};
    const s=far('KeyS')/far('Space');assert.ok(s>1.05&&s<1.25,`${id} takes ${s} times as far on S`)
  }
  // At speed the air takes more than a rider asks of the brakes in town. S still adds to it. A stick
  // that asks for the limit again slows down no less than no key at all: the throttle is shut.
  for(const v of [80,60,40].filter(v=>v<(b.cap??99))){
    const [none,s,w]=['','KeyS','Stick'].map(keys=>{
      const p=straight(id);p.forward=v;hold(p,keys,.5);const from=p.forward;hold(p,keys,.5);
      if(keys!=='KeyS')assert.ok(p.ride.engine.load<.02,`${id} at ${v} m/s with ${keys||'no key'} opens the throttle by ${p.ride.engine.load}`);
      return (from-p.forward)*2
    });
    assert.ok(s>none+1.5,`${id} at ${v} m/s slows with ${s} m/s2 on S and ${none} without`);
    assert.ok(w>none-.1&&w>2.9,`${id} at ${v} m/s slows with ${w} m/s2 on the stick and ${none} without`)
  }
  // The stick keeps to the limit uphill, downhill and on the flat: calmly, in one gear, with more throttle
  // uphill. At any frame rate.
  {
    const loads=[-.12,0,.12].map(slope=>{
      let load=0;
      for(const fps of [10,30,60,120]){
        const p=straight(id,{slope}),e=p.ride.engine;hold(p,'Stick',18,null,1/fps);
        const {gear}=e;let v=p.forward,most=0;
        hold(p,'Stick',10,()=>{most=Math.max(most,Math.abs(p.forward-v)*fps);v=p.forward;near(v,25*mph,.15,id+' at the limit on '+slope);assert.equal(e.gear,gear,id+' hunts')},1/fps);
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
      // Already in first, so that no gear changes in between.
      Object.assign(p.ride.engine,{speed:12,gear:1,slip:false});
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
