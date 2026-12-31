// Surveyed OSM stairs and landing outlines on Henry Mall and University
// Avenue. Use the measured height change over the entire assembly. A
// single 2 m terrain cell cannot capture individual risers.
function frame(x,z,a){
  const c=Math.cos(a),s=Math.sin(a);
  return {x,z,a,
    point:(u,v)=>[x+c*u-s*v,z+s*u+c*v],
    along:(X,Z)=>(Z-z)*c-(X-x)*s,
    across:(X,Z)=>Math.abs((X-x)*c+(Z-z)*s)
  }
}
export const farm=frame(-837.55,165.35,-.0074);
export const gym=frame(-246.12,378.61,.01485);
export const pillared=[-5.819,-2.007,2.007,5.819];
export const farmWidth=6.749;
export const upper={l:1.821,r:7.819,h:16.798,g:13.949,n:17};
export const lower={l:12.215,r:17.152,h:13.274,g:11.076,n:13};
export const lateral={l:3.047,r:4.353,h:upper.g,g:lower.h,n:4};
export const henry={l:.547,r:3.156,h:23.103,g:21.688,n:8};
const mix=(f,x)=>f.h+(f.g-f.h)*Math.min(1,Math.max(0,(x-f.l)/(f.r-f.l)));

export function farmApproach(x,z,y){
  const u=farm.across(x,z),v=farm.along(x,z);
  if(v< -4.1||u>farmWidth||v>henry.r+.32)return y;
  if(v<henry.l)return Math.max(y,henry.h);
  if(u>3.574)return y;
  return Math.max(y,mix(henry,v)-Math.max(0,v-henry.r)*.618)
}

export function farmRail(x,z,r){
  const u=farm.across(x,z),v=farm.along(x,z);
  if(v< -4.041-r||u>farmWidth+r||v>henry.r+.197+r)return false;
  if(v<henry.l+r&&u>3.237-r&&v>.395-r)return true;
  if(v<.409+r&&u>farmWidth-.24-r)return true;
  return v>henry.l-.244-r&&Math.abs(u-3.388)<.179+r
}

export function lathropApproach(x,z,y){
  const u=gym.across(x,z),v=gym.along(x,z);
  if(v<-.18||v>lower.r+.484||u>9.611)return y;
  if(v<upper.r)return u<=3.18?Math.max(y,mix(upper,v)):y;
  if(v<=lower.l){
    if(u>7.378&&Math.hypot(u-7.378,v-10.018)>2.197)return y;
    return Math.max(y,mix(lateral,u))
  }
  if(u<3.82||u>7.422)return y;
  return Math.max(y,mix(lower,v)-Math.max(0,v-lower.r)*.594)
}

export function lathropRail(x,z,r){
  const u=gym.across(x,z),v=gym.along(x,z);
  if(u>9.656+r||v<-.081-r||v>17.487+r)return false;
  if(v<upper.r+r)return Math.abs(u-3.111)<r+.197;
  if(v<lower.l-r-.177){
    if(v<upper.r+.188+r&&u>=3.09-r&&u<=7.384+r)return true;
    if(u<7.348-r)return false;
    return Math.abs(Math.hypot(u-7.354,v-10.018)-2.18)<.178+r
  }
  if(v>lower.r+.05+r)return false;
  return u<3.904+r||Math.abs(u-7.356)<r+.142
}

// The roof is a portico, not a solid wall at grade. Leave standing
// room behind the columns while retaining the survey's roof outline.
export function farmBase(p){
  if(p.length!==68)return p;
  return p.slice(0,46).concat(p.slice(50))
}

export function gradeClimbs(w){
  const [x0,z0,x1,z1]=w.bounds;
  if(x0> -850||x1< -210||z0>125||z1<410)return;
  const apron=(frame,a,b,c,d)=>{
    const p=[...frame.point(a,b),...frame.point(c,b),...frame.point(c,d),...frame.point(a,d)];
    const patch=[1,[p]];
    w.paved.extent(patch,p);w.areasGrid.extent(patch,p,2)
  };
  if(w.buildings.some(b=>b[0]===38953076)){
    apron(farm,-6.802,-3.917,6.802,.556);
    apron(farm,-3.615,.478,3.615,4.737);
    for(const u of pillared){
      const [x,z]=farm.point(u,-.707);
      w.circle(x,z,.582,'wall')
    }
  }
  // Lower the interpolated soil immediately below the steps to keep
  // isolated terrain triangles from poking through the tread faces.
  if(!w.buildings.some(b=>b[0]===39201161))return;
  apron(gym,-3.279,-.194,3.279,8.027);
  apron(gym,-7.507,7.963,7.507,17.816);
  for(let x=-256;x<=-236;x+=2)for(let z=378;z<=396;z+=2){
    const v=gym.along(x,z),u=gym.across(x,z);
    if(v<6.663&&u>4.18||v>12.891&&(u<2.952||u>8.166))continue;
    const h=v<upper.r&&u<3.117?mix(upper,v):v<lower.l?mix(lateral,u):mix(lower,v);
    const i=(z-z0)*w.cols*.5+(x-x0)*.5;
    w.elevation[i]=v>=lower.r?Math.round(100*(h-.181)):Math.min(w.elevation[i],Math.round(100*(h-.233)))
  }
}

// Public approach from Monroe Street onto Camp Randall Veterans
// Memorial Plaza. The mapped building includes the outdoor roof terrace.
export const plaza={l:873.61,r:884.061,h:9.319,g:4.495,n:31};
export const memorialDeck=[-910.612,846.448,-866.23,846.448,-901.324,873.61,-910.612,873.61];
export function fitnessRings(p){
  return [...p.slice(0,4),-905.5,873.61,-901.324,873.61,-866.23,846.448,
    -910.612,846.448,-910.612,884,...p.slice(6)]
}
export function plazaFloor(x,z,y){
  if(x< -910.612||z<846.448)return y;
  if(z<=plaza.l){
    const edge=-901.324+(plaza.l-z)*1.29202;
    return x<=edge?Math.max(y,plaza.h):y
  }
  if(x> -905.5)return y;
  if(z<=plaza.r)return Math.max(y,plaza.g+(plaza.h-plaza.g)*(plaza.r-z)/(plaza.r-plaza.l));
  return Math.max(y,plaza.g+(y-plaza.g)*Math.min(1,(z-plaza.r)/.72))
}
