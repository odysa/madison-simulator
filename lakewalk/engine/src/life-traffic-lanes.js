import {clamp,mix} from './geo.js';
import {approaches,lanes} from './road-controls.js';

const university='University Avenue',johnson='West Johnson Street',park='North Park Street';
const routes=[
  [university,'bus',434,-817],[university,'inner',434,-817],[university,'through',434,-817],
  [johnson,'inner',-550,430],[johnson,'through',-550,430],
  [park,'south',149,781],[park,'north',781,149]
];

// Signed lateral displacement from the source way, measured to the right
// of its direction. The near side of North Park has just one surveyed
// centerline. Its paired carriageways rejoin at the University junction.
function offset({name,track,sign},x,z,r){
  const {cycle,count,split,paired}=lanes(name,x,z,r);
  if(name===park){
    if(!paired){
      if(split)return sign>0?-1.33:3.665;
      return -sign*(r-Math.min(1.66,r*.39))*.5
    }
    return mix(-r+.33,r-Math.min(1.66,r*.39),1-.5/count)
  }
  if(track==='bus')return (cycle+.739+r-.01)*.5;
  const left=-r+.33,west=name===university;
  const right=west?cycle-.739:r-.33;
  const n=count-(west?1:0),back=track==='through'?0:1;
  return mix(left,right,(n-.5-back-(west?0:1))/n)
}

// The routes here are monotone in their main coordinate. Record each
// lane at 1 m intervals once and smooth the steering at changes in width.
function centerline(roads,lane){
  const {ns,from,sign,length}=lane;
  const raw=new Float32Array(length+1).fill(NaN);
  for(const [,width,,,p] of roads){
    for(let i=2;i<p.length;i+=2){
      const a=p[i-2],b=p[i-1],x=p[i],z=p[i+1],u=x-a,v=z-b;
      if(ns&&(b+z)*.5>412.1&&Math.sign(v)!==sign)continue;
      const start=lane.project(a,b),end=lane.project(x,z);
      const first=Math.max(0,Math.ceil(Math.min(start,end))),last=Math.min(length,Math.floor(Math.max(start,end)));
      if(first>last||start===end)continue;
      const delta=offset(lane,(a+x)*.5,(b+z)*.5,width*.5)*Math.hypot(u,v)/(ns?-v:u);
      for(let s=first;s<=last;s++){
        const t=(s-start)/(end-start);
        raw[s]=(ns?mix(a,x,t):mix(b,z,t))+delta
      }
    }
  }
  if(!raw.every(Number.isFinite))return null;
  if(ns){
    // Interpolate independently through the shared intersection node.
    // Otherwise opposite lanes converge toward the same point.
    const a=(402-from)*sign,b=(433-from)*sign;
    for(let k=1;k<31;k++)raw[a+k*sign]=mix(raw[a],raw[b],k/31)
  }
  const points=new Float32Array(length+1);
  for(let s=0;s<=length;s++){
    let sum=0;
    for(let j=-10;j<=10;j++)sum+=raw[clamp(s+j,0,length)]*(11-Math.abs(j));
    points[s]=sum/121
  }
  return points
}

class Lane{
  constructor(w,bars,roads,name,track,from,to){
    this.name=name;this.track=track;this.from=from;
    this.length=Math.abs(to-from);this.sign=Math.sign(to-from);
    this.ns=name===park;this.axis=this.ns?'NS':'EW';
    this.points=centerline(roads.get(name),this);
    this.stops=[];this.berths=[];this.units=[];
    if(!this.points)return;
    for(const bar of bars){
      if(bar.name!==name)continue;
      const {x,z,u,v}=bar;
      let s=this.project(x,z);
      if(s<0||s>this.length)continue;
      const pt=this.at(s),k=pt.dx*u+pt.dz*v;
      if(k<.87)continue;
      // Intersect the lane with the oblique line of paint.
      s-=((pt.x-x)*u+(pt.z-z)*v)/k;
      this.stops.push({s,bar})
    }
    this.stops.sort((a,b)=>a.s-b.s);
    if(track==='bus'){
      for(const [kind,x,z] of w.props){
        if(kind!=='bus_stop')continue;
        const s=this.project(x,z)-4.69;
        if(s<20||s>this.length-20)continue;
        const p=this.at(s),side=(z-p.z)*p.dx-(x-p.x)*p.dz;
        if(side>1.3&&side<10)this.berths.push({s,x,z})
      }
      this.berths.sort((a,b)=>a.s-b.s)
    }
  }
  project(x,z){return ((this.ns?z:x)-this.from)*this.sign}
  at(s,out={}){
    const {points,sign,from,length,ns}=this;
    const i=clamp(Math.floor(s),0,length-1);
    const lateral=mix(points[i],points[i+1],s-i),axis=from+s*sign;
    const slope=j=>(points[clamp(j+2,0,length)]-points[clamp(j-2,0,length)])*.25;
    const d=mix(slope(i),slope(i+1),s-i),k=1/Math.sqrt(1+d*d);
    out.x=ns?lateral:axis;out.z=ns?axis:lateral;
    out.dx=(ns?d:sign)*k;out.dz=(ns?sign:d)*k;
    return out
  }
}

export function trafficLanes(w){
  const bars=approaches(w).near(-175,462,700);
  const roads=new Map([[university,[]],[johnson,[]],[park,[]]]);
  for(const road of w.roads)if(road[0]===1)roads.get(road[3])?.push(road);
  return routes.map(r=>new Lane(w,bars,roads,...r)).filter(l=>l.points)
}
