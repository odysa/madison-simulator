import { RAD, clamp, dist, mix, wrap } from './geo.js';
import {travelSpeed,steeringRate} from './travel-speeds.js';
import {isAfloat,pilotLimit} from './sailing-rules.js';
import {sailingWater} from './sailing-chart.js';
import { bridgeBlocked } from './park-bridge.js';

const gap=(a,b)=>dist(a.x,a.z,b.x,b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const degrees=r=>(360+r/RAD)%360;
const topSpeed=mode=>mode==='recumbent'?13.4:travelSpeed(mode);
const isWheeled=mode=>mode==='bike'||mode==='recumbent';

// A straight line or a circular arc, parameterized by distance traveled.
function point(leg,d) {
  const {a,b,yaw,radius,length}=leg;
  if (d>=length) return b;
  if (!radius) return {x:mix(a.x,b.x,d/length),z:mix(a.z,b.z,d/length)};
  const t=yaw+d/radius;
  return {
    x:a.x+radius*(Math.cos(yaw)-Math.cos(t)),
    z:a.z+radius*(Math.sin(yaw)-Math.sin(t)),
  };
}

// Inscribe a tangent arc at a bend in the mapped path. Tighten the radius
// around tables and trees. At sharp switchbacks stop and turn in place.
function bend(world,p,q,r,bike,water) {
  const yaw=heading(p,q),out=heading(q,r);
  const turn=wrap(out-yaw);
  if (Math.abs(turn)<.04 || Math.abs(turn)>2.7) return null;
  const tangent=Math.tan(Math.abs(turn)*.5);
  const max=.46*Math.min(gap(p,q),gap(q,r))/tangent;
  for (let R=Math.min(water?11:bike?7:2.8,max);R>.22;R*=.6) {
    const t=R*tangent;
    const a={x:q.x-t*Math.sin(yaw),z:q.z+t*Math.cos(yaw)};
    const b={x:q.x+t*Math.sin(out),z:q.z-t*Math.cos(out)};
    const arc={a,b,yaw,radius:Math.sign(turn)*R,length:R*Math.abs(turn)};
    let clear=true;
    // The widest wheels need 33 cm of clearance. Keep half a probe
    // step in reserve at the square ends of walls and stair railings.
    const clearance=bike?.385:.34;
    const n=Math.ceil(arc.length/(bike?.1:.18));
    for (let j=0;j<=n;j++) {
      const spot=point(arc,arc.length*j/n);
      // Keep the bow outside the bank on rounded corners, including the
      // inside of a bend around a pierhead. Otherwise turn in place.
      if (water ? world.collideWater(spot.x,spot.z,2.4) :
        world.collide(spot.x,spot.z,clearance) || bridgeBlocked(spot.x,spot.z,clearance)) {
        clear=false; break;
      }
    }
    if (clear) return arc;
  }
  return null;
}

function makeCourse(world,path,mode) {
  const bike=isWheeled(mode),water=isAfloat(mode);
  if(mode==='sail')world=sailingWater(world);
  const nodes=[],legs=[];
  for (const [x,z] of path) {
    const p={x,z};
    if (!nodes.length || gap(nodes.at(-1),p)>.001) nodes.push(p);
  }
  let a=nodes[0];
  for (let i=1;i<nodes.length;i++) {
    const arc=i+1<nodes.length && bend(world,nodes[i-1],nodes[i],nodes[i+1],bike,water);
    const b=arc?arc.a:nodes[i],length=gap(a,b);
    if (length>.0001) legs.push({a,b,length,yaw:heading(a,b),radius:0});
    if (arc) legs.push(arc);
    a=arc?arc.b:b;
  }

  // Propagate braking limits backwards from the destination, then cap the
  // speed reachable from the preceding bend. Units are meters and seconds.
  const top=topSpeed(mode),accel=water?1.25:bike?2.25:2.55,brake=water?1.7:bike?3.35:3;
  let next=0;
  for (let i=legs.length-1;i>=0;i--) {
    const leg=legs[i],{a,b,length,radius,yaw}=leg;
    const R=Math.abs(radius),end=yaw+(radius?length/radius:0);
    leg.pivot=!legs[i+1] || Math.abs(wrap(legs[i+1].yaw-end))>.041;
    leg.pitch=water?-3:-3+clamp(25*(world.floor(b.x,b.z)-world.floor(a.x,a.z))/length,-6,6);
    leg.limit=R ? Math.min(top,(water?1.13:1.31)*R,Math.sqrt((water?1.75:3.5)*R)) : top;
    if(mode==='sail'){
      // Carry momentum through arcs. Scull the rudder only where the
      // channel affords no room to beat upwind under sail.
      const limit=pilotLimit(yaw);
      leg.scull=!R&&limit<1;
      leg.limit=Math.min(leg.limit,R?Math.min(2.12,.79*R):limit)
    }
    leg.exit=leg.pivot ? 0 : Math.min(next,leg.limit);
    next=Math.min(leg.limit,Math.sqrt(leg.exit**2+2*brake*length));
  }
  let entry=0;
  for (const leg of legs) {
    const {length,limit}=leg;
    const exit=Math.min(leg.exit,Math.sqrt(entry**2+2*accel*length));
    const peak=Math.min(limit,Math.sqrt((2*accel*brake*length+brake*entry**2+accel*exit**2)/(accel+brake)));
    const up=(peak-entry)/accel,down=(peak-exit)/brake;
    const rise=(entry+peak)*up*.5,fall=(exit+peak)*down*.5;
    const cruise=Math.max(0,(length-rise-fall)/peak);
    const duration=leg.duration=up+cruise+down;
    const start=entry;
    leg.travel=t=>{
      if (t>=duration) return length;
      if (t<up) return (start+.5*accel*t)*t;
      if (t<up+cruise) return rise+peak*(t-up);
      const left=duration-t;
      return length-(exit+.5*brake*left)*left;
    };
    entry=exit;
  }
  return legs;
}

// The plotted water route should follow the actual rounded course. A wide
// turn can pass several meters from the original chart vertex. Feeding its
// progress to the map avoids replanning while the paddler is still on track.
function paddleTrack(legs) {
  const points=[];
  let length=0;
  for(const leg of legs){
    leg.station=length;
    const n=leg.radius?Math.ceil(leg.length/(.19*Math.abs(leg.radius))):1;
    for(let i=1;i<=n;i++){
      const d=i*leg.length/n;
      points.push({...point(leg,d),station:length+d});
    }
    length+=leg.length;
  }
  return {points,length,distance:0,active:true};
}

/** Optional assistance for the current map destination. The caller owns the
 * target and clears it after arrival. tick() returns actual meters traveled. */
export class Guide {
  constructor(player,atlas) {
    this.player=player;
    this.atlas=atlas;
    this.active=false;
    this.reason=null;
    this.controls=[0,0];
  }
  start() {
    const {state:s,world}=this.player;
    if (!s.target) { this.stop('stopped'); return false; }
    const route=isAfloat(s.mode)?this.atlas.routeTo(s.target,s):
      this.atlas.follow?.(s) ?? this.atlas.routeTo(s.target,s);
    if (!route?.path?.length && (isAfloat(s.mode)||gap(s,s.target)>.035)) {
      this.stop('blocked');
      return false;
    }
    this.player.stop();
    s.speed=0;
    this.goal=s.target;
    this.mode=s.mode;
    // The selected pin remains the land destination. Only guide as far
    // as its charted berth and then look at the landmark from the lake.
    this.arrival=route?.water??this.goal;
    this.chart=isAfloat(s.mode)?world.waterways:null;
    this.legs=makeCourse(world,route?.path||[],this.mode);
    this.track=isAfloat(this.mode)?paddleTrack(this.legs):null;
    if(this.track)this.atlas.pilot?.(this.track);
    this.index=0;
    this.time=0;
    this.active=true;
    this.reason=null;
    this.face();
    return true;
  }
  stop(reason='stopped') {
    if (this.active) {
      const p=this.player;
      p.forward=p.side=p.turn=p.speed=p.state.speed=0;
      if(this.mode==='sail')p.sail.stop();
    }
    this.active=false;
    this.reason=reason;
    if(this.track)this.track.active=false;
    this.track=this.legs=this.chart=null;
    this.rotation=null;
  }
  face() {
    const leg=this.legs[this.index],s=this.player.state;
    const yaw=s.yaw*RAD,delta=wrap((leg?.yaw??this.arrival.yaw*RAD)-yaw);
    const pitch=s.pitch,endPitch=leg?.pitch??this.arrival.pitch;
    this.rotation={
      yaw,delta,pitch,endPitch,
      duration:Math.max(.1,1.5*Math.abs(delta)/((this.mode==='sail'?46:isAfloat(this.mode)?74:93)*RAD),1.5*Math.abs(endPitch-pitch)/58),
    };
  }
  tick(dt) {
    if (!this.active || !(dt>0) || !Number.isFinite(dt)) return 0;
    const p=this.player,s=p.state;
    const changed=this.goal!==s.target || this.mode!==s.mode ||
      (isAfloat(this.mode) && this.chart!==p.world.waterways);
    if (changed && !this.start()) return 0;
    const pad=p.pad;
    p.pad=this.controls;
    let remaining=Math.min(.5,dt),moved=0;
    try {
      while (remaining>1e-8 && this.active) {
        const rotation=this.rotation,leg=this.legs[this.index];
        const duration=(rotation||leg).duration;
        // Player.tick also caps collision steps at 15 cm. Ask for one
        // physical step at a time for precise arc tangents at cycling speed.
        // Apply shoal drag to the distance clock, retaining the exact
        // surveyed route and steering tangents through a slow landing.
        const pace=this.mode==='sail'&&!rotation?p.sail.pace:1;
        const h=Math.min(remaining,1/60,.149/travelSpeed(this.mode),(duration-this.time)/pace);
        this.time+=h*pace;
        remaining-=h;
        if (rotation) {
          const t=this.time/duration,u=t*t*(3-2*t);
          this.controls[0]=this.controls[1]=p.forward=p.turn=0;
          if(this.mode==='sail')p.sail.steerCourse(0,0,true);
          p.tick(h);
          s.yaw=degrees(rotation.yaw+rotation.delta*u);
          s.pitch=mix(rotation.pitch,rotation.endPitch,u);
        } else {
          moved+=this.advance(leg,h);
          if (!this.active) break;
        }
        if (this.time>=duration-1e-8) {
          this.time=0;
          if (rotation) {
            this.rotation=null;
            if (!leg) this.stop('arrived');
          } else {
            this.index++;
            if (leg.pivot) this.face();
          }
        }
      }
    } finally {
      p.pad=pad;
    }
    return moved;
  }
  advance(leg,h) {
    const p=this.player,s=p.state,steered=isWheeled(this.mode)||isAfloat(this.mode);
    const d=leg.travel(this.time),to=point(leg,d);
    if(this.track)this.track.distance=leg.station+d;
    const v=Math.min(gap(s,to)/h,topSpeed(this.mode));
    const previousTurn=p.turn;
    const rate=steeringRate(this.mode,v);
    const turn=steered && leg.radius ? v/(leg.radius*rate*RAD) : 0;
    const yaw=s.yaw*RAD;
    // Supply a velocity and steering angle to the same physics substep used
    // for manual input. Player handles every position change and collision,
    // including the walking gait, eye height, footsteps and bicycle lean.
    p.turn=this.controls[0]=turn;
    this.controls[1]=v/travelSpeed(this.mode);
    p.forward=v;
    s.yaw=degrees(heading(s,to))-turn*rate*h;
    if(this.mode==='sail')p.sail.steerCourse(v,turn,leg.scull);
    const moved=p.tick(h);
    p.turn=mix(previousTurn,turn,1-Math.exp(-15*h));
    const tangent=leg.yaw+(leg.radius?d/leg.radius:0);
    s.yaw=degrees(yaw+wrap(tangent-yaw)*(1-Math.exp(-18*h)));
    s.pitch=mix(s.pitch,leg.pitch,1-Math.exp(-3*h));
    if (gap(s,to)>.005) this.stop('blocked');
    return moved;
  }
}
