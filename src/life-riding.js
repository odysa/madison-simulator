import {clamp,PI,mix} from './geo.js';

// The optional builder is only passed by the campus lanePoint caller.
// Do not replace custom courses or callbacks. Bound the number of
// scratch samples. The course owns its data after construction.
const failed=new WeakSet();
function buildCourse(wasm,route,rider,n,step){
  if(!wasm?.riding_path||failed.has(wasm)||!rider.ride||!(rider.lane>0))return;
  const {line,length,shore}=route;
  if(n<3||n>16384||!Number.isSafeInteger(n)||line.length<2||line.length>8192)return;
  try{
    const input=wasm.riding_line(line.length);
    const data=new Float64Array(wasm.memory.buffer,input,line.length*3);
    let k=0;
    for(const p of line){data[k++]=p.x;data[k++]=p.z;data[k++]=p.s}
    const out=wasm.riding_path(n,step,length,rider.lane,rider.speed,!!shore);
    const rows=new Float64Array(wasm.memory.buffer,out,n*10);
    const path=[];
    for(let i=0;i<rows.length;i+=10)path.push({
      x:rows[i],z:rows[i+1],s:rows[i+2],span:rows[i+3],dx:rows[i+4],dz:rows[i+5],
      curve:rows[i+6],speed:rows[i+7],time:rows[i+8],dt:rows[i+9]
    });
    const last=path[n-1];
    return {path,step,length:last.s+last.span,duration:last.time+last.dt}
  }catch{failed.add(wasm)}
}

// Reparameterize the two bike lanes in metres. The inner and outer lanes
// differ in length at corners, and a rider has to slow before a turnaround.
export class RidingCourse{
  constructor(route,rider,point,wasm){
    const period=2*(route.length+PI*rider.lane);
    const n=Math.ceil(period/.518),step=period/n;
    const course=buildCourse(wasm,route,rider,n,step);
    if(course){Object.assign(this,course);return}
    const raw=Array.from({length:n},(_,i)=>point(route,rider,i*step));
    const path=this.path=[];
    for(let i=0;i<n;i++){
      const a=raw[(i+n-1)%n],b=raw[i],c=raw[(i+1)%n];
      // Damp tightly spaced control points on the insides of bends.
      const d=raw[(i+n-2)%n],e=raw[(i+2)%n];
      const k=clamp((.89-Math.hypot(c.x-a.x,c.z-a.z))/.43)*.08;
      const smooth=axis=>.144*(a[axis]+c[axis])+.712*b[axis]+k*(d[axis]+e[axis]-2*b[axis]);
      path.push({x:smooth('x'),z:smooth('z')})
    }
    let length=0;
    for(let i=0;i<n;i++){
      const a=path[(i+n-1)%n],b=path[i],c=path[(i+1)%n];
      b.s=length;
      const x=c.x-b.x,z=c.z-b.z;
      b.span=Math.max(.001,Math.hypot(x,z));length+=b.span;
      const d=Math.max(.0001,Math.hypot(c.x-a.x,c.z-a.z));
      b.dx=(c.x-a.x)/d;b.dz=(c.z-a.z)/d
    }
    for(let i=0;i<n;i++){
      const a=path[(i+n-1)%n],b=path[i],c=path[(i+1)%n];
      b.curve=Math.atan2(c.dx*a.dz-c.dz*a.dx,c.dx*a.dx+c.dz*a.dz)/(a.span+b.span);
      const k=Math.max(.001,Math.abs(b.curve));
      b.speed=Math.max(.67,Math.min(rider.speed,1.49/k,Math.sqrt(2.15/k)))
    }
    // Cap both acceleration and braking across the seam in the circuit.
    for(let i=n*2-1;i>=0;i--){
      const b=path[i%n],c=path[(i+1)%n];
      b.speed=Math.min(b.speed,Math.sqrt(c.speed*c.speed+4.81*b.span))
    }
    for(let i=0;i<n*2;i++){
      const b=path[i%n],c=path[(i+1)%n];
      c.speed=Math.min(c.speed,Math.sqrt(b.speed*b.speed+3.48*b.span))
    }
    let duration=0;
    for(let i=0;i<n;i++){
      const b=path[i],c=path[(i+1)%n];
      b.time=duration;b.dt=2*b.span/(b.speed+c.speed);duration+=b.dt
    }
    this.step=step;this.length=length;this.duration=duration
  }
  startTime(s){
    const t=s/this.step,i=Math.floor(t),p=this.path[i%this.path.length];
    return p.time+p.dt*(t-i)
  }
  at(time){
    const {duration,path}=this,laps=Math.floor(time/duration);
    const t=time-laps*duration;
    let low=0,high=path.length;
    while(high-low>1){
      const k=(high+low)>>1;
      if(path[k].time>t)high=k;else low=k
    }
    const a=path[low],b=path[high%path.length],f=(t-a.time)/a.dt;
    const speed=mix(a.speed,b.speed,f);
    const distance=(speed+a.speed)*.5*f*a.dt;
    const u=clamp(distance/a.span),v=1-u;
    // Cubic Hermite interpolation keeps the contact points on the same
    // course even when this animation is sampled at a very low frame rate.
    const p=u*u*(3-2*u),m=u*v*v*a.span,n=-u*u*v*a.span;
    const x=mix(a.x,b.x,p)+a.dx*m+b.dx*n,z=mix(a.z,b.z,p)+a.dz*m+b.dz*n;
    const ax=mix(a.dx,b.dx,u),az=mix(a.dz,b.dz,u),d=Math.max(.0001,Math.hypot(ax,az));
    const k=mix(a.curve,b.curve,u),travel=laps*this.length+a.s+distance;
    return {x,z,dx:ax/d,dz:az/d,travel,speed,steering:Math.atan(clamp(1.046*k,-.85,.85)),
      lean:Math.atan(clamp(speed*speed*k/9.81,-.22,.22))}
  }
}
