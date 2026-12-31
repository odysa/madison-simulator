// Axes follow Memorial Union's masonry. The central stage opening is (0,0).
// The radius, sill and front-door coordinates come from the exterior model.
// First-floor bay proportions are estimated from NPS 15000255, figure 3A.
import {unionBase} from './portico-floor.js';

export const floor=4.26;
export const angle=unionBase.a;
const C=Math.cos(angle),S=Math.sin(angle);
export const origin={
  x:unionBase.x-.41*C+33.327*S, z:unionBase.z-.41*S-33.327*C
};
export const roomPoint=(x,z)=>({x:origin.x+x*C-z*S,z:origin.z+x*S+z*C});
export const inside=(x,z)=>[(x-origin.x)*C+(z-origin.z)*S,(z-origin.z)*C-(x-origin.x)*S];
export const pose=(x,z,yaw,pitch=0)=>({...roomPoint(x,z),yaw:(yaw+angle*180/Math.PI+360)%360,pitch});

export const exits=[
  pose(12.606,-3.62,2.24),  // Rathskeller east return
  pose(-8.79,-3.633,270.59), // Rathskeller west return
  pose(27.176,-24.31,.065), // Lakeview north doors
  pose(15.39,-20.353,269.64)
];
export const counters=[
  {id:'rathskeller',...pose(13.003,7.27,98.25,3.35)},
  {id:'stiftskeller',...pose(-13.08,5.28,0,2)},
  {id:'lakeview-lounge',...pose(36.89,-18.83,180,-1)}
];
// These positions sit in the staff-only strips behind the order ledges.
export const staff=[
  {room:'rathskeller',...pose(15.694,7.688,275),y:floor,tableY:floor+1.089},
  {room:'stiftskeller',...pose(-13.058,2.656,180),y:floor,tableY:floor+1.096},
  {room:'lakeview-lounge',...pose(36.89,-16.211,0),y:floor,tableY:floor+1.1285}
];
export const spawn=pose(7.21,-2.18,213,2);
export const row=[0,5.188,9.552,13.916];
export const post=4.064;
export const sides=[-1,1];
export const pi=Math.PI,turn=2*pi;
export const front=33.327-58.848;
export const corner=13.78+.41;
export const westX=z=>corner+(z-front)*.131/20.701;
export const northZ=x=>front+(x-corner)*.047/40.806;
export const wing=corner+40.806;
export const returnZ=33.327-38.147;
export const bow={x:0,z:33.327-35.615,r:7.8};

// Ends of the nine-sided fan, followed by the angled return walls.
// Share this outline with the depth and collision tests. Its bounding
// rectangle otherwise includes two unreachable wedges on the Terrace.
export const shoulders=[
  [-9.941,-5.534],[-8.15,-5.534],[-bow.r*Math.sin(1),bow.z-bow.r*Math.cos(1)],
  [bow.r*Math.sin(1),bow.z-bow.r*Math.cos(1)],[8.468,-5.133],[10.891,-4.945]
];
function pastBay(u,v){
  if(u<shoulders[0][0]||u>shoulders[5][0]||v>=shoulders[5][1])return false;
  if(Math.abs(u)<=shoulders[3][0])return u*u+(v-bow.z)**2>bow.r**2;
  const i=u<shoulders[1][0]?0:u<0?1:u<shoulders[4][0]?3:4;
  const [x,z]=shoulders[i],[a,b]=shoulders[i+1];
  return (v-z)*(a-x)<(u-x)*(b-z)
}

const distToBox=(u,v,x,z)=>Math.max(0,Math.abs(u)-x)**2+Math.max(0,Math.abs(v)-z)**2;

// Long walls, curved returns and the actual table arrangements are all
// registered where they are drawn. Empty space under bar tops and table
// edges stays solid. This keeps narrow aisles and both doorways navigable.
const bin=p=>Math.floor(p/2.5),key=(i,j)=>i*4096+j,empty=[];
export class Walkable {
  constructor(){
    this.floor=[];
    this.fixed=[];
    this.bins=new Map();
  }
  area(x1,z1,x2,z2){
    this.floor.push([(x1+x2)*.5,(z1+z2)*.5,Math.abs(x2-x1)*.5,Math.abs(z2-z1)*.5])
  }
  obstacle(x,z,width,depth,a=0,round=0){
    const u=width*.5,v=depth*.5;
    const c=Math.cos(a),s=Math.sin(a);
    const shape={x,z,u,v,c,s,r:round,e:Math.hypot(u,v)+round};
    this.fixed.push(shape);
    // Inflate the rotated bounds once for all normal walking radii.
    // The minimap samples the complete plan, including all 132 chairs.
    const dx=Math.abs(u*c)+Math.abs(v*s)+round+.501;
    const dz=Math.abs(v*c)+Math.abs(u*s)+round+.501;
    for(let i=bin(x-dx);i<=bin(x+dx);i++)for(let j=bin(z-dz);j<=bin(z+dz);j++){
      const k=key(i,j),list=this.bins.get(k);
      if(list)list.push(shape);else this.bins.set(k,[shape])
    }
  }
  circle(x,z,r){this.obstacle(x,z,0,0,0,r)}
  blocked(x,z,r=.34){
    const u=(x-origin.x)*C+(z-origin.z)*S,v=(z-origin.z)*C-(x-origin.x)*S;
    if(!Number.isFinite(u+v+r)||r<0)return true;
    // Crop the flat floor beneath the nine semi-circular fan triangles.
    // This also rejects direct position probes in the unreachable wedges
    // just outside the Terrace glass, even for a radius of zero.
    if(pastBay(u,v))return true;
    let foot=false;
    for(const a of this.floor)if(Math.abs(u-a[0])<=a[2]&&Math.abs(v-a[1])<=a[3]){foot=true;break}
    if(!foot)return true;
    const nearby=r>.5?this.fixed:(this.bins.get(key(bin(u),bin(v)))||empty);
    for(const b of nearby){
      const p=u-b.x,q=v-b.z;
      if(Math.abs(p)>r+b.e||Math.abs(q)>r+b.e)continue;
      if(distToBox(p*b.c+q*b.s,q*b.c-p*b.s,b.u,b.v)<=(b.r+r)**2)return true
    }
    return false
  }
}
