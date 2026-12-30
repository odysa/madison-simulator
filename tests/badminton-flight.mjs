// Shuttle flight against published measurements, then every planned stroke.
import assert from 'node:assert/strict';
import {COURT,CEILING,LENGTH,STEP,RAD,advance,shoot,classify,netTop,plan} from '../src/badminton-flight.js';

const near=(a,b,tol,label)=>assert(Math.abs(a-b)<=tol,label+': '+a+' is not '+b+' ± '+tol);
const launch=(speed,elev,y=0)=>
  ({x:0,y,z:0,vx:speed*Math.cos(elev*RAD),vy:speed*Math.sin(elev*RAD),vz:0,age:0});
const middle=()=>.5;

{
  const b=launch(0,0,200);
  for(let i=0;i<2400;i++)advance(b);
  near(-b.vy,Math.sqrt(9.81*LENGTH),.02,'terminal speed')
}
{
  const fly=h=>{
    const b=launch(45,27,2.5);
    for(let i=0;i<Math.round(1/h);i++)advance(b,h);
    return b
  };
  const a=fly(STEP),b=fly(STEP/8);
  near(a.x,b.x,.004,'step size, x');near(a.y,b.y,.004,'step size, y')
}
// Nine trajectories read from figure 10 of Cohen et al. 2015, to about 15 cm.
// Speed, angle, distance back to the launch height, peak.
let sum=0;
for(const [speed,elev,x,top] of [
  [6.8,55,2.318,1.023],[9.5,30,3.61,.698],[9.6,18,2.934,.244],[9.7,44,3.728,1.256],
  [13.4,58,4.043,2.5],[19.8,39,6.485,2.256],[24.7,44,7.02,3.099],[32.3,12,7.403,.674],[37.6,38,8.871,3.599]
]){
  const b=launch(speed,elev);
  let peak=0,p;
  do{p={...b};advance(b);peak=Math.max(peak,b.y)}while(b.y>0||b.vy>0);
  const error=Math.abs(p.x+(b.x-p.x)*p.y/(p.y-b.y)-x);
  sum+=error;
  assert(error/x<.14,'range at '+speed+' m/s');
  near(peak,top,.4,'peak at '+speed+' m/s')
}
assert(sum/9<.52,'mean range error '+sum/9);
{
  // A smash filmed at the French Open crossed 9.5 m in 300 ms. Collet 2026.
  const b=launch(105.28,-13.6,3);
  while(b.x<9.5)advance(b);
  near(b.age,.3,.055,'smash time')
}

// Cleanly hit, every stroke clears the net, lands in and stays under the lights.
let count=0;
for(const y of [.25,.6,1,1.4,1.8,2.2,2.6])for(const z of [.5,1.4,2.6,4,5.4,6.6])
  for(const kind of ['high','soft','hard'])for(const x of [-1,0,1])for(const cx of [-2.2,0,2.2])
    for(const power of [0,.5,1]){
      const s=plan(kind,{x:cx,y,z},1,{x,d:0},1,middle,{power});
      const b={x:cx,y,z,vx:s.vx,vy:s.vy,vz:s.vz,age:0};
      let over=null,apex=0;
      while(b.y>.02){
        const p={...b};
        advance(b);apex=Math.max(apex,b.y);
        if(p.z>0&&b.z<=0)over=p.y+(b.y-p.y)*p.z/(p.z-b.z)-netTop(b.x)
      }
      const label=s.type+' from '+[cx,y,z]+' to '+x+' at '+power;
      assert(over>.03,label+' clears by '+over);
      assert(Math.abs(b.x)<COURT.single&&b.z<0&&-b.z<COURT.back,label+' lands at '+[b.x,b.z]);
      assert(apex<=CEILING+.02,label+' climbs to '+apex);
      count++
    }
assert.equal(classify('hard',2.5,4),'smash');
assert.equal(classify('hard',1.5,4),'drive');
assert.equal(classify('hard',1.8,1),'kill');
assert.equal(classify('soft',.8,1),'net');
assert.equal(classify('high',.8,5),'lift');

// Bad contact can miss, but never into the lights.
const seeded=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
for(let i=1;i<=1500;i++){
  const r=seeded(i*104729),c={x:r()*5-2.5,y:.2+r()*2.4,z:.4+r()*6};
  const s=plan('high',c,1,{x:r()*2-1,d:r()*2-1},.3+.7*r(),r);
  assert(shoot(s.speed,s.elev,c.y).apex<=CEILING+.02,'seed '+i)
}
// A shuttle dying on the net has no answer. The solver must still be quick.
let slowest=0;
for(const y of [.12,.25,.6,1.2])for(const z of [.05,.15,.3,.5,1])for(const kind of ['high','soft','hard']){
  const times=Array.from({length:6},()=>{
    const start=performance.now();
    plan(kind,{x:0,y,z},1,{x:0,d:0},1,middle);
    return performance.now()-start
  });
  slowest=Math.max(slowest,Math.min(...times))
}
assert(slowest<(process.env.CI?40:12),'slowest shot takes '+slowest+' ms');

// A full backswing speeds up a smash and flattens a clear.
const hard=power=>plan('hard',{x:0,y:2.6,z:4},1,{x:0,d:0},1,middle,{power});
assert(hard(1).speed>hard(0).speed*1.25);
const [soft,full]=[0,1].map(power=>{
  const s=plan('high',{x:0,y:2.5,z:5.5},1,{x:0,d:0},1,middle,{power});
  return shoot(s.speed,s.elev,2.5)
});
assert(full.apex<soft.apex-1&&full.time<soft.time-.25);
console.log('Badminton flight passed · '+count+' strokes · slowest '+slowest.toFixed(1)+' ms')
