import {onDistrict} from './capitol-square.js';
import {Grid,RAD,clamp} from './geo.js';
import {bridgeBlocked,bridgeDeck} from './park-bridge.js';
import {oneWay} from './oneway.js';
import {roadRule} from './road-rules.js';

// The streets a motorcycle may use, as straight pieces that keep the painted width.
// Every question about being on the street is answered here.
export const kerb=.4;        // from the rider and both axles to the painted edge
export const axle=.7;        // from the rider to each axle, on a wheelbase of 1.41 m
export const bodyRadius=.4;  // against posts, trees and walls
export const berthReach=200;
export const mph=.44704;
export const unposted=25;      // mph where no limit is listed, as in most of the city
const level=.56;             // same tolerance as the railings in overpasses.js
const easing=2.5;            // slowing down for a lower limit, m/s²

const networks=new WeakMap();
export function streets(world){
  let net=networks.get(world);
  if(!net)networks.set(world,net=new Streets(world));
  return net
}
const inside=(w,x,z)=>x>=w.minX&&z>=w.minZ&&z<=w.maxZ&&
  (x<=w.maxX||onDistrict(w.east,x,z));

export class Streets{
  constructor(world,rule=roadRule){
    this.world=world;this.grid=new Grid(16);
    const joints=new Map(),pieces=[];
    for(const road of world.roads){
      const limits=rule(road);
      if(!limits)continue;
      const [kind,width,,name,p]=road,over=world.overhead.has(p),way=oneWay(road);
      let run=0;
      for(let i=2;i<p.length;i+=2){
        const a=p[i-2],b=p[i-1],length=Math.hypot(p[i]-a,p[i+1]-b);
        if(length<.001)continue;
        const u=(p[i]-a)/length,v=(p[i+1]-b)/length,cuts=[0,length];
        for(const {from} of limits)if(from>run&&from<run+length)cuts.push(from-run);
        // Streets stop at the edge of the map.
        if(inside(world,a,b)!==inside(world,p[i],p[i+1])){
          let lo=0,hi=length;
          for(let n=0;n<30;n++){
            const mid=(lo+hi)/2;
            if(inside(world,a+u*mid,b+v*mid)===inside(world,a,b))lo=mid;else hi=mid
          }
          cuts.push(lo)
        }
        cuts.sort((x,y)=>x-y);
        for(let n=1;n<cuts.length;n++){
          const from=cuts[n-1],to=cuts[n],mid=(from+to)/2;
          if(to-from<.001||!inside(world,a+u*mid,b+v*mid))continue;
          const {mph}=limits.findLast(l=>l.from<=run+mid);
          const s={road,kind,name,over,way,mph,half:width/2,length:to-from,u,v,
            a:a+u*from,b:b+v*from,c:a+u*to,d:b+v*to,ends:[null,null],open:[false,false],root:null};
          pieces.push(s);
          for(const end of [0,1]){
            const key=Math.round((end?s.c:s.a)*10)+','+Math.round((end?s.d:s.b)*10);
            if(!joints.has(key))joints.set(key,[]);
            joints.get(key).push([s,end])
          }
        }
        run+=length
      }
    }
    // Keep the one network that a rider can go round. A few scraps at the edge of the map join
    // it only outside the map. Nobody could ever leave them again.
    const root=s=>{while(s.root)s=s.root;return s};
    for(const joint of joints.values())for(const [s] of joint){
      const a=root(joint[0][0]),b=root(s);
      if(a!==b)b.root=a
    }
    const size=new Map();let main;
    for(const s of pieces){
      const r=root(s);size.set(r,(size.get(r)||0)+s.length);
      if(!main||size.get(r)>size.get(main))main=r
    }
    this.pieces=pieces.filter(s=>root(s)===main);
    const kept=new Set(this.pieces),raised=new Set();
    for(const all of joints.values()){
      const joint=all.filter(([s])=>kept.has(s));
      for(const [s,end] of joint)s.ends[end]=joint;
      // The paint is round at every joint. Where a street ends for good, stop square at its end.
      if(joint.length===1)joint[0][0].open[joint[0][1]]=true;
      // A bridge meets its approach at the same height, so the approach counts on both levels.
      if(joint.some(([s])=>s.over))for(const [s] of joint)raised.add(s.road)
    }
    for(const s of this.pieces){
      s.raised=raised.has(s.road);
      const r=s.half;
      this.grid.insert(s,Math.min(s.a,s.c)-r,Math.min(s.b,s.d)-r,Math.max(s.a,s.c)+r,Math.max(s.b,s.d)+r)
    }
    this.length=this.pieces.reduce((sum,s)=>sum+s.length,0)
  }
  // Signed distance from a point to the line .4 m inside the painted edge, positive on the street.
  room(s,x,z){
    const f=(x-s.a)*s.u+(z-s.b)*s.v,side=s.half-kerb-Math.abs((z-s.b)*s.u-(x-s.a)*s.v);
    for(const end of [0,1]){
      const past=end?f-s.length:-f;
      if(s.open[end]&&past>-kerb)return side<0?-Math.hypot(side,past+kerb):Math.min(side,-kerb-past);
      if(past>0)return s.half-kerb-Math.hypot(past,s.half-kerb-side)
    }
    return side
  }
  // Pieces around a point on the rider's level. Streets cross under two bridges of Campus Drive.
  *around(x,z,foot,reach=0){
    const deck=bridgeDeck(x,z),high=deck!==null&&Math.abs(foot-deck)<level;
    for(const s of reach?this.grid.near(x,z,reach):this.grid.get(x,z))
      if(high?s.raised:!s.over||deck===null)yield s
  }
  // How far a point is off the street. 0 on it.
  off(x,z,foot){
    let most=-Infinity;
    for(const s of this.around(x,z,foot)){
      const room=this.room(s,x,z);
      if(room>=0)return 0;
      if(room>most)most=room
    }
    if(most<-3)for(const s of this.around(x,z,foot,24))most=Math.max(most,this.room(s,x,z));
    return -most
  }
  // The same for the whole motorcycle, the rider and both axles.
  outside(x,z,yaw,foot){
    const u=Math.sin(yaw*RAD)*axle,v=-Math.cos(yaw*RAD)*axle;
    return Math.max(this.off(x,z,foot),this.off(x+u,z+v,foot),this.off(x-u,z-v,foot))
  }
  // Nearest point on the street, for one point of the motorcycle.
  pull(x,z,foot){
    let best=null;
    for(const s of this.around(x,z,foot,2)){
      const f=(x-s.a)*s.u+(z-s.b)*s.v,o=(z-s.b)*s.u-(x-s.a)*s.v,h=s.half-kerb-1e-4;
      const lo=s.open[0]?kerb+1e-4:0,hi=s.length-(s.open[1]?kerb+1e-4:0);
      let along=clamp(f,lo,hi),side=clamp(o,-h,h);
      const past=f<lo&&!s.open[0]?f:f>hi&&!s.open[1]?f-s.length:0;
      if(past){
        const k=Math.min(1,h/Math.hypot(past,o));
        along+=past*k;side=o*k
      }
      const dx=s.a+s.u*along-s.v*side-x,dz=s.b+s.v*along+s.u*side-z,gap=Math.hypot(dx,dz);
      if(!best||gap<best.gap)best={dx,dz,gap}
    }
    return best
  }
  // Push a motorcycle that points this way back from the kerbs until it is on the street.
  settle(x,z,yaw,foot,reach){
    const u=Math.sin(yaw*RAD)*axle,v=-Math.cos(yaw*RAD)*axle;
    let X=x,Z=z;
    for(let n=0;n<8;n++){
      let push=null;
      for(const e of [1,-1,0]){
        if(!this.off(X+u*e,Z+v*e,foot))continue;
        const p=this.pull(X+u*e,Z+v*e,foot);
        if(!p)return null;
        if(!push||p.gap>push.gap)push=p
      }
      if(!push)return {x:X,z:Z};
      X+=push.dx;Z+=push.dz;
      if(Math.hypot(X-x,Z-z)>reach)return null
    }
    return null
  }
  // The street under the rider. Painted streets overlap at every junction. Stay with the one being
  // ridden until the motorcycle points along another, so its limit does not flicker.
  find(x,z,yaw,foot,last){
    const u=Math.sin(yaw*RAD),v=-Math.cos(yaw*RAD);
    let best=null,most=-Infinity;
    for(const s of this.around(x,z,foot)){
      const room=this.room(s,x,z);
      if(room<-kerb)continue;
      const same=!last?0:s.road===last.road?.45:s.name&&s.name===last.name?.3:0;
      const score=Math.abs(u*s.u+v*s.v)+same+.1*clamp(room);
      if(score>most){most=score;best=s}
    }
    return best
  }
  // The way straight on, as pieces with the distance to each and 1 or -1 for the direction along it.
  // No piece where the street ends for good.
  *ahead(s,f,sign,reach=60){
    let d=sign>0?s.length-f:f;
    while(d<reach){
      const joint=s.ends[sign>0?1:0];
      let next=null,most=.6;
      for(const [p,end] of joint){
        if(p===s)continue;
        const way=end?-1:1,score=sign*way*(s.u*p.u+s.v*p.v)+(p.road===s.road?.4:p.name===s.name?.3:0)-(p.way&&p.way!==way?.5:0);
        if(score>most){most=score;next=[p,way]}
      }
      if(!next){
        if(joint.length===1)yield [null,d];
        return
      }
      [s,sign]=next;
      yield [s,d,sign];
      d+=s.length
    }
  }
  // The speed to hold here, so that the motorcycle is down to a lower limit when it gets there,
  // and rolls to a stop where the street ends. A car may drive on from there.
  cruise(s,x,z,yaw,stops=true){
    const sign=Math.sin(yaw*RAD)*s.u-Math.cos(yaw*RAD)*s.v>=0?1:-1;
    const f=clamp((x-s.a)*s.u+(z-s.b)*s.v,0,s.length);
    let speed=s.mph*mph;
    for(const [next,d] of this.ahead(s,f,sign)){
      if(next)speed=Math.min(speed,Math.hypot(next.mph*mph,Math.sqrt(2*easing*d)));
      else if(stops)speed=Math.min(speed,Math.sqrt(2*easing*Math.max(0,d-axle-kerb))+.5)
    }
    return speed
  }
  // The nearest clear lane within reach, on the right-hand side and facing with its traffic. On a
  // street that runs both ways, take the side that suits the way the visitor looks, unless the
  // street ends right there.
  berth(x,z,yaw=0,busy=()=>false){
    const w=this.world,list=[];
    let best=null;
    for(const s of this.pieces){
      const f=clamp((x-s.a)*s.u+(z-s.b)*s.v,0,s.length);
      const d=Math.hypot(x-s.a-s.u*f,z-s.b-s.v*f)-s.half;
      if(d<berthReach)list.push([d,s,f])
    }
    list.sort((a,b)=>a[0]-b[0]);
    for(const [d,s,middle] of list){
      if(best&&d>best.distance)break;
      const heading=Math.atan2(s.u,-s.v)/RAD,ends=way=>[...this.ahead(s,middle,way)].some(([next])=>!next);
      let way=s.way||(Math.cos((heading-yaw)*RAD)>=0?1:-1);
      if(!s.way&&ends(way)&&!ends(-way))way=-way;
      const lanes=Math.max(1,Math.floor(s.half/1.75)),off=(!s.way?s.half*.5:lanes%2?0:s.half/lanes)*way;
      for(const slip of [0,3,-3,6,-6,10,-10,15,-15]){
        const f=clamp(middle+slip,Math.min(1.5,s.length/2),Math.max(s.length-1.5,s.length/2));
        const X=s.a+s.u*f-s.v*off,Z=s.b+s.v*f+s.u*off,distance=Math.hypot(X-x,Z-z);
        if(distance>=(best?.distance??berthReach))continue;
        const deck=bridgeDeck(X,Z),foot=s.raised&&deck!==null?deck:w.floor(X,Z),angle=(heading+(way<0?180:0)+360)%360;
        if(this.outside(X,Z,angle,foot)||w.collide(X,Z,bodyRadius+.06)||bridgeBlocked(X,Z,bodyRadius+.06,foot))continue;
        if(busy(X,Z,angle))continue;
        best={x:X,z:Z,yaw:angle,foot,distance,name:s.name||(s.kind===3?'alley':'ramp'),street:s}
      }
    }
    return best
  }
}
