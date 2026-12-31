// node tests/car-red-light.mjs
// Driving through a red light: cross traffic brakes as hard as it can, never drives into the player,
// and honks. Nobody honks at someone who had a green light, or who was in nobody's way.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {RedLights} from '../src/car-red-light.js';
import {CAR,bodyCircles,overlaps} from '../src/car-shape.js';
import {Campus} from '../src/geo.js';
import {TrafficFlow} from '../src/life-traffic-flow.js';
import {approaches,signalPhase} from '../src/road-controls.js';

const load=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const world=new Campus(JSON.parse(load('campus')),new Int16Array(load('height').buffer));
const FRAME=1/30,START=32,flow=new TrafficFlow(world);
// Every way across University Avenue and West Johnson Street from a side street.
const bars=[...new Set(approaches(world).near(-200,470,700))].filter(b=>
  /^North (Lake|Mills|Charter|Brooks|Frances) Street$/.test(b.name)&&b.z>380&&b.z<575);
assert(bars.length>=14,'side streets');

/** Cross one stop line at a steady speed. `stopAt` metres after it, stay there. */
function cross(bar,time,speed,{stopAt=Infinity,seconds=75/speed,motorcycle=false}={}){
  const middle=(bar.left+bar.right)/2,half=motorcycle?1.05:CAR.half;
  const mine={...CAR,half,dx:bar.u,dz:bar.v,x:bar.x-bar.v*middle-bar.u*START,z:bar.z+bar.u*middle-bar.v*START,speed,seed:1};
  const honks=[],lights=new RedLights(world,h=>honks.push({...h,time}));
  let run=0,phase='',hardest=0,emergencies=0;
  for(let t=0;t<seconds;t+=FRAME){
    time+=FRAME;
    const before=new Map(flow.units.map(v=>[v,v.speed])),vx=mine.dx*mine.speed,vz=mine.dz*mine.speed;
    flow.step(time,FRAME,motorcycle?[{x:mine.x,z:mine.z,vx,vz,radius:1.1,mine:true}]:
      bodyCircles(mine).map(c=>({...c,vx,vz,car:mine,mine:true})));
    for(const v of flow.units){
      if(v.emergency){emergencies++;hardest=Math.max(hardest,(before.get(v)-v.speed)/FRAME)}
      if(motorcycle||!overlaps(mine,v))continue;
      // This player never brakes, so it may hit a car. No car may hit the player with its front.
      const x=mine.x-v.x,z=mine.z-v.z,crossing=Math.abs(v.dx*mine.dx+v.dz*mine.dz)<.7;
      assert(!crossing||v.speed<.1||x*v.dx+z*v.dz<v.half+mine.width*.5,`hit by a ${v.bus?'bus':'car'} on ${v.lane.name}`)
    }
    if(run<START-half&&run+mine.speed*FRAME>=START-half)phase=signalPhase(time,'NS');
    if(run>START-half+stopAt)mine.speed=0;
    run+=mine.speed*FRAME;mine.x+=mine.dx*mine.speed*FRAME;mine.z+=mine.dz*mine.speed*FRAME;
    lights.update(time,mine,flow.units)
  }
  return {honks,phase,hardest,emergencies}
}
const settle=time=>{flow.reset(time);for(let i=0;i<30;i++){time+=.05;flow.step(time,.05)}return time};

const seen={red:0,honked:0,quiet:0,other:0,emergencies:0};
for(const [i,bar] of bars.entries())for(const speed of [6,11])for(let k=0;k<6;k++){
  const {honks,phase,hardest,emergencies}=cross(bar,settle(100+i*3+k*11),speed);
  if(phase!=='red'){seen.other++;assert.equal(honks.length,0,'nobody honks after '+phase);continue}
  seen.red++;seen[honks.length?'honked':'quiet']++;seen.emergencies+=emergencies;
  assert(hardest<7.6,`braked at ${hardest} m/s²`);
  if(honks.length){
    assert(honks[0].first&&honks[0].long&&honks[0].red);
    assert.equal(honks.filter(h=>h.first).length,1,'one message for one red light')
  }
}
assert(seen.honked>20&&seen.quiet>5&&seen.other>20&&seen.emergencies>50,JSON.stringify(seen));

// Someone who stops in the middle hears about it again and again, but not from everyone at once.
{
  const bar=bars.find(b=>b.name==='North Mills Street'&&b.z<430);
  let most=null;
  for(let k=0;k<6;k++){
    const got=cross(bar,settle(100+k*11),8,{stopAt:19,seconds:22});
    if(got.phase==='red'&&got.honks.length>(most?.length??0))most=got.honks
  }
  assert(most?.length>=3,'keeps honking');
  assert.equal(most.filter(h=>h.first).length,1);
  const [seed]=most.map(h=>h.seed),same=most.filter(h=>h.seed===seed);
  for(let i=1;i<same.length;i++)assert(same[i].time-same[i-1].time>1.7,'with a pause')
}

// A motorcycle gets the same answer.
{
  let honked=0;
  for(const bar of bars)for(let k=0;k<3;k++){
    const {honks,phase}=cross(bar,settle(104+k*13),10,{motorcycle:true});
    if(phase==='red')honked+=honks.length>0;else assert.equal(honks.length,0)
  }
  assert(honked>3,'motorcycle honked at '+honked)
}
console.log('Red lights passed',seen);
