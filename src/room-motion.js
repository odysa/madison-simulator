import {stepHeight} from './indoor-level.js';
import {pose} from './room-wire.js';
import {occupiedChair} from './indoor-chair.js';

// Receive timestamps use this browser's monotonic clock. Interpolate a small
// distance behind the newest sample. Brief prediction covers late packets,
// but a lost connection must not send anyone coasting across the lake.
const yawDelta=(a,b)=>(b-a+540)%360-180;
const mix=(a,b,f)=>a+(b-a)*f;
// Resolve a remote walk on the same continuous stair plane as the
// local player. Do not extrapolate over a handrail or through a floor.
function follow(room,from,s){
  if(!room?.upper||s.interior!==room.id||s.mode!=='walk')return s;
  const dx=s.x-from.x,dz=s.z-from.z;
  if(Math.abs(dx)+Math.abs(dz)<.001)return s;
  const n=Math.ceil(Math.hypot(dx,dz)/.12);
  let y=from.y;
  for(let i=1;i<=n;i++){
    const next=stepHeight(room,from.x+dx*i/n,from.z+dz*i/n,.19,y);
    if(next===null)return {...from};
    y=next
  }
  s.y=y;
  return s
}
// A message holds no speed above 35 m/s. A motorcycle goes up to 90, on land. One message can be late
// and the next on time, so allow for .3 s more than there was between them.
const most=35,fastest=95;
const racing=(a,b)=>b.mode==='bike'&&!b.interior&&Math.max(a.forward,b.forward)>21;
export class FriendMotion{
  samples=[];
  receive(sample,now,fast,age=0){
    const a=this.samples.at(-1),b=pose(sample);
    if(a&&a.seq>=b.seq)return;
    b.fast=fast;b.at=now;
    if(age>1400||b.paused){b.forward=b.side=0}
    const way=a?Math.hypot(b.x-a.x,b.z-a.z):0,ms=a?Math.max(0,now-a.at):0,race=a&&racing(a,b);
    if(a&&(a.mode!==b.mode||a.interior!==b.interior||now-a.at>2100||
      b.interior&&Math.abs(b.y-a.y)>.15+.65*way||
      way>(race?4+.001*fastest*(ms+300):Math.min(26,1.2+.001*most*ms)))){
      this.samples.length=0
    }else if(race&&b.forward>most-.1){
      // Messages come unevenly. Several of them tell the speed better than two.
      const c=this.samples.at(-6)??this.samples[0];
      b.forward=Math.min(fastest,Math.max(most,Math.hypot(b.x-c.x,b.z-c.z)/Math.max(50,now-c.at)*1000))
    }
    this.samples.push(b);
    if(this.samples.length>14)this.samples.shift()
  }
  read(now,room){
    const last=this.samples.at(-1);
    if(!last)return null;
    const t=now-(last.fast?112:310);
    let prev=this.samples[0];
    if(t<=prev.at)return {...prev};
    for(let i=1;i<this.samples.length;i++){
      const next=this.samples[i];
      if(t<=next.at){
        const f=(t-prev.at)/(next.at-prev.at||1);
        // Sit and stand move directly between a safe aisle and the seat.
        // Sliding a standing guest through the chair back looks like a fall.
        if(room&&room.id===next.interior&&occupiedChair(room,prev)!==occupiedChair(room,next))
          return {...(f<.5?prev:next)};
        const s={...next};
        for(const key of ['x','z','y','forward','side'])s[key]=mix(prev[key],next[key],f);
        s.yaw=(prev.yaw+f*yawDelta(prev.yaw,next.yaw)+360)%360;
        for(const name of ['sail','fishing']){
          if(!prev[name]||!next[name])continue;
          const extra=s[name]={};
          for(const key in next[name])extra[key]=mix(prev[name][key],next[name][key],f)
        }
        return follow(room,prev,s)
      }
      prev=next
    }
    const s={...last};
    // Ease into a stop as the last verified position becomes old. A
    // single missing update must not snap a fast rider backwards by 6 m.
    const late=t-last.at,cap=last.fast?105:228;
    const fade=Math.min(1,Math.max(0,(late-1.15*cap)/(last.fast?440:860)));
    const strength=1-fade*fade*(3-2*fade);
    const dt=Math.min(cap,late)*.001,a=s.yaw*Math.PI/180;
    s.forward*=strength;s.side*=strength;
    const u=Math.sin(a),v=Math.cos(a);
    s.x+=(s.forward*u+s.side*v)*dt;
    s.z+=(-s.forward*v+s.side*u)*dt;
    return follow(room,last,s)
  }
}
