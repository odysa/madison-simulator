// Metres. Keep the same rotated origin and door-jamb line as landmark-armory.
// This module is also usable by the outdoor player, map and network clients.
export const angle=.016,origin={x:126.92,z:105.46};
export const floor=2.86,upper=7.60,rise=upper-floor,half=(floor+upper)*.5;
const C=Math.cos(angle),S=Math.sin(angle);
export const inside=(x,z)=>[(x-origin.x)*C+(z-origin.z)*S,(z-origin.z)*C-(x-origin.x)*S];
export const roomPoint=(x,z)=>({x:origin.x+x*C-z*S,z:origin.z+x*S+z*C});
export const pose=(x,z,yaw,pitch=0,y=upper)=>({...roomPoint(x,z),y,yaw:(yaw+angle*180/Math.PI+360)%360,pitch});

// NPS 93001618, headhouse section and measured stair photograph. The broad
// front stair first climbs east along the north wall. The second run turns
// back toward Langdon. The two levels cross directly above the lower hall.
export const stair={run:4.2,n:14,start:.99,end:5.19,wall:8.108,north:-7.081,south:-1.047,split:-4.046};
export const entry=-5.712,portal=-1.714,head=-7.081,hall=-7.783;
export const west=-14.22,east=14.22,back=-57.648;
export const bays=[-8.422,-18.04,-27.658,-37.276,-46.894,-56.512];
export const lounge={x:3.406,near:bays[1],far:bays[2],z:(bays[1]+bays[2])*.5};
export const exits=[pose(entry,-2.695,180,1,floor)];
export const spawn=pose(entry,-4.045,68,5,floor);
export const approach=pose(entry,1.4,0,4,floor);

const flight=(u,v)=>u>=stair.start&&u<=stair.wall&&v>=stair.north&&v<=stair.south;
function level(u,v,foot){
  // A missing height is a useful default for clients inspecting the map,
  // chairs or an entrance. At the one overlapping corridor pass the last y.
  return Number.isFinite(foot)?foot>=half:v<head
}
export function redGymFloor(x,z,foot){
  const [u,v]=inside(x,z);
  if(flight(u,v)){
    // The centre of every tread lies on a continuous walking plane.
    if(u>=stair.end)return half;
    const k=(u-stair.start)/stair.run;
    return v<stair.split?floor+rise*.5*k:upper-rise*.5*k
  }
  return level(u,v,foot)?upper:floor
}
export function redGymArea(x,z,foot){
  const [u,v]=inside(x,z);
  if(flight(u,v))return 'Main Stair';
  if(!level(u,v,foot))return 'Entrance Hall';
  if(v>hall)return 'Main Stair';
  if(u>lounge.x&&v>lounge.far&&v<lounge.near)return 'MSC Lounge';
  if(v>bays[1]||v<bays[3])return 'Art Gallery';
  return 'Drill Hall'
}

// A collision primitive carries its level independently of its elevation.
// Both maps include the shared landing. A rejected shortcut upstairs cannot
// take the player to the corridor directly underneath it.
const empty=[];
const size=2.5,bin=x=>Math.floor(x/size),key=(a,b)=>a*2048+b;
export class Circulation {
  constructor(){
    this.deck=0;
    this.floor=[];this.fixed=[];this.bins=new Map()
  }
  area(x,z,u,v){
    this.floor.push([Math.min(x,u),Math.min(z,v),Math.max(x,u),Math.max(z,v),this.deck])
  }
  obstacle(x,z,w,d,a=0,r=0){
    const c=Math.cos(a),s=Math.sin(a),u=w*.5,v=d*.5;
    const b={x,z,c,s,u,v,r,deck:this.deck};
    this.fixed.push(b);
    const width=Math.abs(c*u)+Math.abs(s*v)+r+.501;
    const depth=Math.abs(s*u)+Math.abs(c*v)+r+.501;
    for(let i=bin(x-width);i<=bin(x+width);i++)for(let j=bin(z-depth);j<=bin(z+depth);j++){
      const k=key(i,j);
      let list=this.bins.get(k);
      if(!list)this.bins.set(k,list=[]);
      list.push(b)
    }
  }
  blocked(x,z,r=.34,foot){
    const [u,v]=inside(x,z);
    if(!Number.isFinite(u+v+r)||r<0)return true;
    const stairs=flight(u,v);
    const high=level(u,v,foot);
    const deck=stairs?(v<stair.split?0:1):high?1:0;
    let ok=false;
    for(const [l,n,h,s,k] of this.floor){
      if((k===deck||k===2)&&u>=l&&v>=n&&u<=h&&v<=s){ok=true;break}
    }
    if(!ok)return true;
    // Reject movement through the cut edge of the upper landing, including
    // probes with a very small radius. Travellers can change levels only at
    // the common half-landing on the east side of the stair.
    if(stairs&&Number.isFinite(foot)&&Math.abs(foot-half)>.034&&high!==(deck===1)&&u<stair.end-.036)return true;
    const list=r>.5?this.fixed:(this.bins.get(key(bin(u),bin(v)))||empty);
    for(const b of list){
      if(b.deck!==deck&&b.deck!==2)continue;
      const a=u-b.x,d=v-b.z;
      const p=Math.max(0,Math.abs(a*b.c+d*b.s)-b.u);
      const q=Math.max(0,Math.abs(d*b.c-a*b.s)-b.v);
      if(p*p+q*q<=(r+b.r)**2)return true
    }
    return false
  }
}
