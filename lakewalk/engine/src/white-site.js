// The hinge line runs through OSM 5448561143. Coordinates here are local
// metres east/south of that door. The inner reading rooms use the same axes.
export const whiteAngle=.0187,whiteFloor=9.47;
const C=Math.cos(whiteAngle),S=Math.sin(whiteAngle);
export const courtPoint=(u,v)=>[-104.4+C*u-S*v,39.2+S*u+C*v];
export const courtLocal=(x,z)=>[(x+104.4)*C+(z-39.2)*S,(z-39.2)*C-(x+104.4)*S];
export const piers=[-4.776,4.764,11.891];
export const stair={west:-8.034,east:-5.666,w:2.139,h:2.161,start:12.852,run:3.873,n:13};
const {west,east,w,h,start,run}=stair;
const top=start-run;
const mid=(west+east)*.5;

export function courtPaving(world){
  if(!world.buildings.some(b=>b[0]===37749300))return;
  const ring=[[-10.61,-.39],[12.65,-.45],[12.75,8.19],[35.91,31.61],[35.66,34.94],
    [29,36.55],[14,37.2],[-15.21,35.61],[-15.11,26.78],[-10.19,26.56]];
  world.areas.push([1,[ring.flatMap(([x,z])=>courtPoint(x,z))]])
}

export function courtEntrance(world){
  const b=world.buildings.find(b=>b[0]===37749300);
  if(!b)return;
  const door=[[-4.81,-.53],[4.81,-.53],[4.81,.281],[-4.81,.281]]
    .flatMap(([x,z])=>courtPoint(x,z));
  world.solid.extent({type:'building',rings:[door],b},door,.61);
  for(const x of piers)world.circle(...courtPoint(x,3.681),.385,'pillar')
}

export function courtFurniture(world,add){
  if(!world.buildings.some(b=>b[0]===37749300))return;
  // Preserve the centre walk down the court from Observatory Drive.
  for(const [x,v,a] of [[-6.35,17.99,-.14],[-3.46,18.21,.092],[10.13,14.36,.13],
    [13.04,14.43,-.025],[-5.46,21.75,-.12],[-2.36,21.99,-.09]]){
    add('bicycle_parking',...courtPoint(x,v),a+whiteAngle)
  }
  add('bench',...courtPoint(6.57,7.35),whiteAngle+Math.PI);
  add('waste_basket',...courtPoint(8.21,7.28),whiteAngle);
}

// Two opposing flights and a shared half landing. Keep the upper
// return closed to the ground-level walk underneath and the side railings.
export function courtBlock(x,z,r){
  const [u,v]=courtLocal(x,z);
  const edge=(a,b,c,d)=>u>a-r&&u<b+r&&v>c-r&&v<d+r;
  const l=west-w*.5,q=east+w*.5;
  return edge(l-.114,q+.114,top-2.128,top-1.966)||
    edge(l-.11,l+.1,top-2.126,start+.13)||
    edge(west+w*.5-.088,east-w*.5+.086,top+.069,start+.137)||
    edge(q-.08,q+.175,top-2.12,start+.127)
}
export function courtFloor(x,z,y){
  const [u,v]=courtLocal(x,z);
  if(u<west-w*.5||u>east+w*.5||v<top-2.12)return y;
  if(v<=top)return whiteFloor+h;
  if(u<mid){
    // Blend to the surveyed pavement over one tread below the foot.
    const t=Math.min(1,Math.max(0,(start-v)/run));
    return t===0?y:y+(whiteFloor-y)*Math.min(1,t*13)+h*t
  }
  if(v>start)return y;
  return whiteFloor+h*(1+(v-top)/run)
}

// The top landing crosses directly over the sidewalk and foot of the
// first flight. Only walkers coming off the upper flight stay on it.
const upper=whiteFloor+2*h,back=start+1.62;
const left=east-w*.5,right=east+w*.5;
export const nearWhite=(x,z)=>x>-116&&x<-107&&z>44&&z<55;
export function courtDeck(x,z){
  const [u,v]=courtLocal(x,z);
  return u>=-10.23&&u<=right&&v>=start&&v<=back?upper:null
}
export function courtRail(x,z,r,foot){
  const [u,v]=courtLocal(x,z);
  if(u< -10.53||u>right+r+.16||v<start-r-.124||v>back+.17+r)return false;
  if(Math.abs(foot-upper)<.51)
    return u>right-r-.097||v>back-r-.11||u<left+r+.088&&v<start+r+.085;
  // The rising flight has no pedestrian clearance near the half landing.
  // At the outer end its underside is high enough to pass freely below.
  return u>left-.068-r&&v<start+r+.021
}
const stop=(u,v)=>{
  const [x,z]=courtPoint(u,v);
  return {x,z,raised:true}
};
export function courtExit({x,z,foot}){
  if(!Number.isFinite(foot)||foot<whiteFloor+.124)return null;
  const [u,v]=courtLocal(x,z),via=[];
  if(courtDeck(x,z)&&Math.abs(foot-upper)<.5){
    if(u<left+.35)via.push(stop(east,start+.847))
  }else if(Math.abs(foot-courtFloor(x,z,0))>.51)return null;
  const turn=top-1.051;
  if(v>=start&&foot>upper-.51||u>mid){
    if(v>turn+.116)via.push(stop(east,turn));
    via.push(stop(west,turn))
  }else if(v<top+.051&&u>west+.132)via.push(stop(west,turn));
  return {...stop(west,start+2.971),via}
}
