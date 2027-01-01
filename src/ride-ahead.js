import {RAD,clamp} from './geo.js';
import {axle,kerb} from './streets.js';

// What a motorcycle keeps clear of: how near a car or a person is, and how fast it may go for
// whoever is ahead. Up to 45 mph it sees far enough straight ahead. At 200 mph it needs a quarter of
// a mile to stop and no street is straight that long, so further on it looks along the street.
const near=46,quick=12,town=16;
// From the sides of a car to the motorcycle, which is round at both ends. Circles cover it from one
// end to the other, at most .3 m apart.
export function room({nose,tail,half},car,x,z,u,w){
  if(Math.abs(car.x-x)>12||Math.abs(car.z-z)>12)return 9;
  const from=half-tail,long=nose-half-from,n=Math.ceil(long/.3-.01);
  let least=9;
  for(let i=0;i<=n;i++){
    const e=from+long*i/n,a=x+u*e-car.x,b=z+w*e-car.z;
    const f=Math.abs(a*car.dx+b*car.dz)-car.half,o=Math.abs(b*car.dx-a*car.dz)-car.width;
    least=Math.min(least,(f>0&&o>0?Math.hypot(f,o):Math.max(f,o))-half)
  }
  return least
}
export const reach=({nose,tail},ahead,side)=>Math.hypot(ahead-clamp(ahead,-tail,nose),side);
// How far a motorcycle at this spot keeps from a car or a person. Below 0 it is too close.
export const spare=(bike,it,x,z,u,w)=>it.half?room(bike,it,x,z,u,w)-.05:
  reach(bike,(it.x-x)*u+(it.z-z)*w,(it.z-z)*u-(it.x-x)*w)-(bike.half+.22);

// The speed from which it stops within d meters: gently from 45 mph, and from more as hard as the
// tires allow. And the speed at which it goes past with this much room, any speed with a lane between.
const stop=(ease,hard,d)=>{const soft=400/ease;return Math.sqrt(Math.min(ease,2*hard)*clamp(d,0,soft)+2*hard*Math.max(0,d-soft))};
const pass=(ease,gap)=>gap>0?1.5+ease*gap+40*Math.max(0,gap-19/ease)**2:0;
const forCar=(hard,d,v,gap)=>Math.max(stop(12,hard,d-1.2-v*.3),pass(24,gap));
const forPerson=(hard,d,v,gap)=>Math.max(stop(10,hard,d-1-Math.max(0,v-20)*.2),pass(16,gap));

export class Ahead{
  constructor(ride){this.ride=ride;this.own=this.u=this.w=this.leant=0;this.reset()}
  reset(){this.way=[];this.list=[];this.end=Infinity;this.side=this.x=this.z=0;this.far=near}
  // m/s2 it counts on, a little less than the brakes can do, and less again while it leans.
  get hard(){return .93*this.ride.bike.braking*this.ride.left}
  // Once per frame: the street the rider goes along, as far as the motorcycle needs to stop, and where it
  // ends for good.
  look(){
    const {x:X,z:Z}=this;this.reset();
    const {ride,hard}=this,{bike,street:s,net,player:{state,forward:v}}=ride,{x,z,yaw}=state;
    if(!s||v<=0)return;
    const u=Math.sin(yaw*RAD),w=-Math.cos(yaw*RAD),sign=u*s.u+w*s.v<0?-1:1,f=clamp((x-s.a)*s.u+(z-s.b)*s.v,0,s.length);
    this.x=x;this.z=z;this.far=near+v*.5+v*v/(2*hard);
    this.side=sign*((z-s.b)*s.u-(x-s.a)*s.v);
    this.way.push([s,sign>0?-f:f-s.length,sign]);
    for(const [next,d,way] of net.ahead(s,f,sign,this.far))if(next)this.way.push([next,d,way]);else this.end=d-axle-kerb;
    // The line the rider keeps to, that far beside the middle of the street. Whoever cuts a bend comes back to
    // the one they had before. So where the street bends, now or in the next second or a little way back, it
    // follows only while they sit upright, or after a lean so long that it is no cut. On a straight street
    // it is where they are, also when they change lanes to pass. A corner counts no longer than a bend.
    const gone=Math.hypot(x-X,z-Z),U=sign*s.u,W=sign*s.v,bend=(a,b)=>Math.abs(a*W-b*U)>.03;
    const keep=gone>9?0:Math.exp(-gone/40)*Math.min(1,.1/(Math.hypot(this.u-U,this.w-W)||1));
    this.u=U+(this.u-U)*keep;this.w=W+(this.w-W)*keep;this.leant=Math.abs(ride.lean)<8?0:this.leant+gone;
    if(gone>9||!bend(this.u,this.w)&&!this.way.some(([q,d,way])=>d<v&&bend(way*q.u,way*q.v)))this.own=this.side;
    else if(!this.leant||this.leant>120)this.own+=(this.side-this.own)*(1-Math.exp(-gone/20));
  }
  // Whether that way goes over a bridge at a place where one street crosses another, or under it. Null
  // beside the way.
  over(x,z){
    const at=this.on(x,z,8);
    return at&&this.way.some(([q,d])=>q.over&&at[0]>d-12&&at[0]<d+q.length+12)
  }
  // Who is on it.
  survey(cars,people){
    const {ride,hard}=this,{bike,player:{state:{x,z,yaw},forward:v}}=ride;
    if(!this.way.length||v<quick)return;
    const u=Math.sin(yaw*RAD),w=-Math.cos(yaw*RAD);
    // How far beside the rider someone will be who is more than a second ahead. A rider on the way back to a
    // line is not as far beside it as now. So nearly upright, it also counts where it goes straight on, and
    // whether it crosses over to them on the way. At the speeds in town only where it is now counts, so that
    // it does not slow down any more for a car it has just left behind in another lane.
    const beside=(it,side,far)=>{
      const on=(it.z-z)*u-(it.x-x)*w,straight=Math.abs(ride.lean)>12?Infinity:on*side<0?0:Math.abs(on);
      return Math.min(Math.abs(side),straight,far<v||v<town?Infinity:Math.abs(side+this.side-this.own))
    };
    for(const c of cars){
      const at=this.on(c.x,c.z,8);
      if(!at)continue;
      const [d,side,q,way]=at,along=way*(c.dx*q.u+c.dz*q.v),across=Math.abs(c.dz*q.u-c.dx*q.v),go=along*c.speed;
      const far=d-c.half*Math.abs(along)-c.width*across-bike.nose;
      // One that rides on needs room to stop as well. One that comes the other way takes some.
      if(far>0)this.list.push([forCar,go>0?far+go*go/7:far*v/(v-go),(go<0?Math.abs(side):beside(c,side,far))-c.half*across-c.width*Math.abs(along)-bike.half-.05])
    }
    // Where someone who walks will be half a second before and after the motorcycle gets there.
    for(const p of people){
      const at=this.on(p.x,p.z,8);
      if(!at||at[0]<=bike.nose)continue;
      const [d,side,q,way]=at,k=d/v,over=way*(p.vz*q.u-p.vx*q.v),a=side+over*(k-.5),b=side+over*(k+.5);
      this.list.push([forPerson,d-bike.nose,(a*b<=0?0:Math.min(Math.abs(a),Math.abs(b),Math.abs(side+this.side)<q.half?beside(p,side,d):Infinity))-bike.half-.22])
    }
  }
  // Where a place lies on the street ahead: how far on, how far to the right of the rider's own line,
  // and on which piece. Null when it is more than this far beside the street.
  on(x,z,wide){
    let best=null,least=Infinity;
    for(const [q,d,way] of this.way){
      const a=x-q.a,b=z-q.b,g=a*q.u+b*q.v,f=way>0?g:q.length-g,o=way*(b*q.u-a*q.v),h=q.half-kerb;
      if(f<-2||f>q.length+2||Math.abs(o)>q.half+wide||Math.abs(o)>=least)continue;
      least=Math.abs(o);best=[d+f,o-clamp(this.side,-h,h),q,way]
    }
    return best
  }
  // The speed from which the motorcycle can still stop for whatever is ahead, and at the end of a
  // street. Close by it looks at every meter of road, where someone can be, and goes past someone
  // faster the more room there is. Whoever touches it already is not in its way, like a friend who
  // arrives on the same spot.
  clear(v){
    const {ride:{bike,nearby,player:{state:{x,z,yaw},distance}},hard}=this,u=Math.sin(yaw*RAD),w=-Math.cos(yaw*RAD);
    const most=Math.min(near,4+v*.4+v*v/12),first=1-distance%1,V=Math.max(v,1.5),gone=(x-this.x)*u+(z-this.z)*w;
    // At walking pace it touches the end of the street, and then the rider reads why. Any slower and it
    // would stop short, start again and creep.
    let safe=stop(12,hard,this.end-gone-v*.25)+.62;
    if(v>quick)for(const [rule,d,gap] of this.list)if(d>gone)safe=Math.min(safe,rule(hard,d-gone,v,gap));
    // at is how far ahead it can be near, close how far either way.
    const look=(it,rule,at,close,then)=>{
      let last=spare(bike,it,x,z,u,w),back=0,d=first+Math.max(0,Math.ceil(at-close-first));
      if(last<0||d>=most)return;
      if(d>first){back=d-1;last=spare(bike,then(back),x+u*back,z+w*back,u,w)}
      for(;last>=0&&d<most&&d<at+close;back=d,d++){
        const gap=spare(bike,then(d),x+u*d,z+w*d,u,w),far=gap<0?d+gap/(last-gap)*(d-back):d;
        safe=Math.min(safe,rule(hard,far,v,gap));last=gap
      }
    };
    for(const c of nearby.cars){
      const a=(c.x-x)*u+(c.z-z)*w,o=(c.z-z)*u-(c.x-x)*w;
      if(a>-18&&Math.abs(o)<c.half+c.width+5)look(c,forCar,a,18,()=>c)
    }
    // Where someone who crosses will be half a second before and after it gets there.
    for(const p of nearby.people)for(const t of [-.5,.5]){
      const a=(p.x-x)*u+(p.z-z)*w,o=(p.z-z)*u-(p.x-x)*w,go=p.vx*u+p.vz*w,at=(a+go*t)/Math.max(.2,1-go/V);
      if(at>-10&&Math.abs(o+(p.vz*u-p.vx*w)*Math.max(0,at/V+t))<9)look(p,forPerson,at,10,d=>{
        const k=Math.max(0,d/V+t);
        return {x:p.x+p.vx*k,z:p.z+p.vz*k}
      })
    }
    return safe
  }
}
