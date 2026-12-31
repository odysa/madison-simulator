// CPU checks on crossing traffic, continuous detours and wake stamps.
import assert from 'node:assert/strict';
import {clamp,RAD} from '../src/geo.js';
import {PaddleWake} from '../src/paddle-wake.js';
import {SailingWake} from '../src/sailing-wake.js';
import {makeRoom} from '../src/sailing-traffic.js';

const w=new PaddleWake(),sails=new SailingWake(),{u}=w;
const state={x:25,z:-158,yaw:0,speed:3.63};
sails.update(w,state,12);
assert.equal(u.bladeWaves.value,sails.track);
for(let i=1;i<29;i++){
  state.x+=.16;state.z-=.31;state.yaw+=2;
  sails.update(w,state,12+.1*i)
}
assert.deepEqual(u.boatPose.value.toArray().slice(0,2),[state.x,state.z]);
assert(Math.abs(u.boatPose.value.z-Math.sin(56*RAD))<1e-7);
assert(u.boatState.value.y>2.7&&u.boatState.value.y<=3);
let t=15;
for(const p of sails.track){
  assert(p.z<t&&p.w>.79);
  t=p.z
}
const trail=sails.track.map(m=>m.toArray());
state.speed=0;
sails.update(w,state,15.42);
assert.deepEqual(sails.track.map(m=>m.toArray()),trail);
state.x+=100;
sails.update(w,state,16);
assert(sails.track.every(p=>p.w===0));
sails.reset(w);
assert.equal(u.bladeWaves.value,w.marks);

// Each frame restores the authored track before making room. Test both
// steady steps and uneven frames, closing quickly and overtaking slowly.
let passes=0,minimum=Infinity,maxSpeed=0,maxSpin=0,updates=0;
function pass(L,frame,yaw,speed,offset){
  const heading=yaw*RAD,npc=1.66;
  const boat={visible:true,position:{x:0,y:0,z:0},rotation:{y:0}};
  const player={x:0,z:0,speed,yaw},vessel={open:true,boat,L,speed:npc};
  const lake={fleet:[vessel],wake:{update(){updates++}}};
  const rate=Math.hypot(npc-Math.sin(heading)*speed,Math.cos(heading)*speed);
  const span=42/rate;
  let last;
  const {position:p,rotation:r}=boat;
  for(let k=0,t=-span;t<=span;t+=frame[k++%frame.length]){
    player.x=t*speed*Math.sin(heading);player.z=-t*speed*Math.cos(heading)+offset;
    p.x=t*npc;p.z=0;r.y=0;
    makeRoom(lake,player,t,boat);
    const dx=p.x-player.x,dz=p.z-player.z;
    const a=r.y,x=Math.cos(a),z=-Math.sin(a);
    const y=clamp(x*dx+z*dz,-.405*L,.405*L);
    minimum=Math.min(minimum,Math.hypot(dx-y*x,dz-y*z)-.171*L);
    if(last){
      const dt=t-last.t;
      maxSpeed=Math.max(maxSpeed,Math.hypot(p.x-last.x,p.z-last.z)/dt);
      maxSpin=Math.max(maxSpin,Math.abs(r.y-last.a)/dt)
    }
    last={x:p.x,z:p.z,a:r.y,t}
  }
  passes++
}
for(const frame of [[1/60],[.117,.171,.043,.38,.246,.052]]){
  for(const size of [6.6,8.7,12])for(const speed of [0,.81,2.7,4.7]){
    for(let angle=0;angle<(speed?360:1);angle+=15)
      for(const off of [-4.2,0,2.7])pass(size,frame,angle,speed,off)
  }
}
assert(updates>passes&&minimum>2.35&&maxSpeed<4&&maxSpin<.65);
const F=v=>+v.toFixed(3);
console.log({passes,minimum:F(minimum),maxSpeed:F(maxSpeed),maxSpin:F(maxSpin)});
