import {nativeKernels} from './walk-bridge.js';
import {pedestrianBatch} from './traffic-kernel.js';
import {clamp} from './geo.js';
import {signalPhase,signalTime} from './road-controls.js';
import {trafficLanes} from './life-traffic-lanes.js';
import {CHANGE_SPEED,LaneChanges,STEERING_ROOM,moveTo,steerIn} from './life-traffic-change.js';

const HOLD_DOORS=1.4;
// The hardest a car and a bus can brake for a player who cuts across, m/s².
const EMERGENCY=7.5,BUS_EMERGENCY=4.8;
// yieldGap keeps .91 m. An emergency stop may use most of it.
const LAST_GAP=.6;
// Initial positions are world coordinates (east for EW, south for NS).
// Keep long open intervals between small groups of cars. No turns or
// lane changes near the bike strips, and no traffic on pedestrian ways.
// The buses come from bus-fleet.js.
function positions(l){
  if(l.track==='bus')return [];
  if(l.ns)return l.sign>0?[229,395.15,505,643]:[718,582,432.73,299];
  if(l.sign<0)return l.track==='inner'?[282,138,-24,-246,-463,-676]:
    [365,172,47,-62,-279,-534,-737];
  return l.track==='inner'?[-508,-351,-202,-106,56,241]:
    [-441,-298,-142,-58,124,328]
}
function reset(v,station,time){
  const {lane,half,bus}=v;
  v.s=station;v.speed=v.cruise;v.dwell=0;v.entered=-1e6;v.around=null;v.hold=0;
  if(signalPhase(time,lane.axis)!=='green'){
    for(const {s} of lane.stops){
      const line=s-half-.79;
      if(v.s>=line-2&&v.s<s+34){
        v.s=line;v.speed=0
      }
    }
  }
  v.berth=lane.berths.findIndex(o=>o.s>v.s-.05);
  if(bus&&v.berth>=0&&Math.abs(v.s-lane.berths[v.berth].s)<.05){
    v.speed=0;v.dwell=2.9;v.berth++
  }
  v.braking=v.speed===0?1:0;
  lane.at(v.s,v)
}

// Find each pair of crossing trajectories once. A driver entering on a
// green still yields to a vehicle clearing the intersection, e.g. one
// held up by a rider in a crosswalk at the other side.
function crossroads(lanes){
  const result=[];
  for(const a of lanes)if(a.ns)for(const b of lanes)if(!b.ns){
    let pa=a.length*.5,pb;
    for(let i=0;i<5;i++){
      pb=b.project(a.at(pa).x,0);
      pa=a.project(0,b.at(pb).z)
    }
    const approach=(l,s)=>l.stops.findLast(o=>o.s<s&&o.s>s-33)?.s;
    const ca=approach(a,pa),cb=approach(b,pb);
    if(ca!==undefined&&cb!==undefined)result.push({a,b,pa,pb,ca,cb})
  }
  return result
}
function clearance({a,b,pa,pb,ca,cb}){
  for(const u of a.units){
    if(u.past)continue;
    const A=pa-u.s-u.half;
    if(A< -2*u.half-3.4||A>46)continue;
    for(const v of b.units){
      if(v.past)continue;
      const B=pb-v.s-v.half;
      if(B< -2*v.half-3.4||B>46)continue;
      const first=u.s+u.half>ca,second=v.s+v.half>cb;
      if(!first&&!second)continue;
      if(second&&(!first||v.entered<u.entered)){
        u.blocked=Math.min(u.blocked,first?A-v.width-1.14:ca-u.s-u.half-.79)
      }else{
        v.blocked=Math.min(v.blocked,second?B-u.width-1.14:cb-v.s-v.half-.79)
      }
    }
  }
}

// The circles that stand in for a car leave its corners out.
const CORNERS=.3;
// Relative swept path of a pedestrian, rider or the first-person player.
// Drivers also stop for a stationary person in an unmarked crossing.
// The player never receives a force, collision or route constraint.
export function yieldGap(v,p,horizon=42,spare=0){
  const x=p.x-v.x,z=p.z-v.z;
  const along=x*v.dx+z*v.dz;
  if(along<-.15||along>v.half+horizon)return Infinity;
  const across=z*v.dx-x*v.dz,margin=v.width+p.radius+spare;
  const gap=along-v.half;
  if(Math.abs(across)<=margin)return gap-p.radius-.91;
  const drift=p.vz*v.dx-p.vx*v.dz;
  if(across*drift>=0||Math.abs(drift)<.16)return Infinity;
  const close=Math.max(2.2,v.speed-(p.vx*v.dx+p.vz*v.dz));
  const early=clamp(gap/close-.66,0,2.45),late=clamp((gap+2*v.half)/close+.63,0,2.65);
  const a=across+early*drift,b=across+late*drift;
  return a*b<=0||Math.min(Math.abs(a),Math.abs(b))<margin?gap-p.radius-1.28:Infinity
}

function drive(v,dt,time,people,batch){
  const {lane,bus,s,half,speed}=v;
  const decel=bus?2.14:3.12,accel=bus?1.13:1.93;
  let gap=v.blocked,reason='crossing',nearest;
  for(const stop of lane.stops){
    const d=stop.s-s-half;
    if(d<0)continue;
    if(d>48)break;
    nearest=stop;
    const phase=signalPhase(time,lane.axis);
    const amber=phase==='amber'&&speed>1.25&&d<.82+speed*speed/(2*decel)&&
      d<signalTime(time,lane.axis)*speed;
    const wait=phase==='green'&&speed<.08&&
      signalTime(time,lane.axis)>(lane.ns?20:34)-.31-.067*(v.seed%5);
    if((wait||phase!=='green'&&!amber)&&d-.79<gap){
      gap=d-.79;reason='signal'
    }
    break
  }
  if(v.dwell>0){
    // Doors stay open while someone gets on or off.
    v.dwell=Math.max(v.hold?Math.min(v.dwell,HOLD_DOORS):0,v.dwell-dt);
    gap=0;reason='boarding'
  }else if(bus&&v.berth>=0&&v.berth<lane.berths.length){
    const d=lane.berths[v.berth].s-s;
    if(d<gap){
      gap=d;reason='boarding';
      if(d<.006){v.dwell=4.86;v.berth++}
    }
  }
  for(const car of lane.units)if(car!==v&&car.s>s&&!car.past?.includes(v)){
    const buffer=1.58+Math.min(4,.48*car.speed);
    const d=car.s-car.half-s-half-buffer;
    if(d<gap){gap=d;reason='queue'}
  }
  // The player's own car or motorcycle: metres to its path, to the vehicle itself once it is
  // straight ahead, and to everything else.
  let close=Infinity,contact=Infinity,room=gap,mine=Infinity;
  const pedestrian=batch?.gap(v);
  if(pedestrian!==undefined){
    room=Math.min(room,pedestrian);
    if(pedestrian<gap){gap=pedestrian;reason='yield'}
  }
  for(const p of pedestrian===undefined?people:batch.rest){
    // A driver changing lanes has seen the car it goes around, and the ones
    // in the new lane already keep their distance from it.
    if(p.car&&(p.car===v||v.around?.cars.includes(p.car)||p.car.lane===lane))continue;
    const near=yieldGap(v,p,42,p.car?CORNERS:0),d=p.car?near-STEERING_ROOM:near;
    if(p.mine){
      close=Math.min(close,near);mine=Math.min(mine,d);
      contact=Math.min(contact,yieldGap(v,{...p,vx:0,vz:0},42,p.car?CORNERS:0)+LAST_GAP)
    }
    else room=Math.min(room,d);
    if(d<gap){gap=d;reason='yield'}
  }
  v.yields=mine<room?close:Infinity;
  // A comfortable braking envelope, bounded again by the available
  // distance for a person who steps out immediately ahead of the car.
  const horizon=decel*dt;
  const cruise=v.around?CHANGE_SPEED:v.cruise;
  const slowTo=(rate,d)=>Math.sqrt((rate*dt)**2+2*rate*Math.max(0,d))-rate*dt;
  let limit=v.held||v.hold>time?Math.max(0,speed-horizon):Math.min(cruise,slowTo(decel,gap));
  // Too late for that when the player cuts across. Then brake as hard as a real car can, and use
  // up the room kept for steering.
  const hardest=bus?BUS_EMERGENCY:EMERGENCY;
  v.emergency=mine<room&&limit<speed-hardest*dt;
  if(v.emergency){
    gap=Math.min(contact,room);
    limit=Math.max(limit,Math.min(speed-hardest*dt,slowTo(hardest,gap)))
  }
  const next=Math.min(limit,speed+accel*dt);
  const brake=next<speed-.08*dt||next<.1?1:0;
  v.braking+=(brake-v.braking)*Math.min(1,dt*15);
  v.reason=limit<v.cruise?reason:'';
  const distance=Math.max(0,Math.min(gap,(speed+next)*.5*dt));
  const step=distance*Math.abs(lane.ns?v.dz:v.dx);
  v.speed=next;
  if(!v.around){v.s+=step;v.distance+=distance}
  else if(v.touching=!steerIn(v,distance))v.speed=0;
  if(nearest&&v.s+half>nearest.s)v.entered=time;
  if(v.s>=lane.length){
    v.s=lane.length;
    if(v.home.units.every(other=>other===v||other.s>26)){moveTo(v,v.home);reset(v,0,time)}
  }
  if(!v.around)v.lane.at(v.s,v)
}

export class TrafficFlow{
  constructor(w,time=12){
    this.lanes=trafficLanes(w);this.units=[];this.waiting=[];
    this.crossings=crossroads(this.lanes);
    for(const lane of this.lanes){
      for(const start of positions(lane)){
        const bus=lane.track==='bus',seed=(this.units.length*7+3)%24;
        const cruise=(bus?7.4:lane.ns?7.1:8.12)+seed%5*.36;
        const v={lane,home:lane,start,bus,seed,cruise,half:bus?6.12:2.23,width:bus?1.27:.954,distance:0,yields:Infinity};
        lane.units.push(v);this.units.push(v)
      }
    }
    this.changes=new LaneChanges(this,w);
    this.reset(time)
  }
  reset(time){
    this.changes.reset();
    for(const v of this.units)moveTo(v,v.home);
    for(const v of this.units)reset(v,v.lane.project(v.start,v.start),time)
  }
  // Cars start at fixed places. If a motorcycle already stands there, send them a little further.
  makeRoom(x,z,time){
    for(const v of this.units){
      const {lane,half}=v,far=()=>Math.hypot(v.x-x,v.z-z)>half+9;
      if(far())continue;
      const from=v.s;
      for(let d=8;d<lane.length;d+=8){
        const s=[from-d,from+d].find(s=>{
          if(s<0||s>lane.length)return false;
          reset(v,s,time);
          return far()&&lane.units.every(o=>o===v||Math.abs(o.s-v.s)>o.half+half+2)
        });
        if(s!==undefined)break
      }
    }
  }
  // Take a car off the road. Another one enters at the start of its lane as
  // soon as there is room, so the street never empties.
  release(v){
    this.units.splice(this.units.indexOf(v),1);
    v.lane.units.splice(v.lane.units.indexOf(v),1);
    const {home,start,cruise,half,width}=v;
    this.waiting.push({lane:home,home,start,bus:false,seed:(v.seed+5)%24,cruise,half,width,distance:0})
  }
  refill(time){
    this.waiting=this.waiting.filter(v=>{
      const {lane}=v;
      if(lane.units.some(other=>other.s<=26))return true;
      reset(v,0,time);lane.units.push(v);this.units.push(v);
      return false
    })
  }
  step(time,dt,people=[],kernels=nativeKernels()){
    this.refill(time);
    const count=Math.ceil(dt/.05);
    for(let i=0;i<count;i++){
      for(const v of this.units)v.blocked=Infinity;
      for(const c of this.crossings)clearance(c);
      const clock=time-dt*(1-(i+1)/count);
      this.changes.update(clock,dt/count,people);
      const users=people.concat(this.changes.between());
      const batch=pedestrianBatch(kernels,users,this.units.length);
      for(const v of this.units)drive(v,dt/count,clock,users,batch)
    }
  }
}
