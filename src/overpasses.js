import {nearPoint,pointBlocked,pointDeck,pointExit,restorePoint} from './progress-point.js';
import {nearWhite,courtDeck,courtRail,courtExit} from './white-site.js';
import {ashmanApproach,ashmanBlocked,ashmanExit,ashmanLevel,nearAshman} from './ashman.js';

// OSM ways on either side of these underpasses stop where their layer
// becomes -1. The original general-purpose export omitted the short links
// as tunnels. Retain the separate levels of the road, sidewalk and trail.
const portals=[
  [1,8,2,'North Park Street',[-80.6,784.7,-81.6,797.9]],
  [1,8,2,'North Park Street',[-66.5,804.6,-66.3,802.1,-65.8,791.4]],
  [0,2.3,1,'',[-59.2,807.9,-58.4,794.6]],
  [0,2.3,1,'',[-87.7,781.6,-88.5,794.6]],
  [4,3.7,1,'East Campus Mall',[65.6,862.7,65.8,839.5]],
  // OSM 944416759 is at street grade beneath the Engineering Centers link.
  [3,4.7,1,'Engineering Drive',[-1057,447,-1057,450.4]],
];

// Profiles fitted to Dane County bridge returns. The East Campus Mall
// underpass is newer than the 2017 survey, so its deck follows the
// original railroad grade and the passage continues between its ends.
// x, z, eastward angle, half-length, half-width, west/center/east grades.
export const overpasses=[
  [-74,798.6,.426,24.3,1.95,5.46,5.393,5.27,'path'],
  [-73.5,791.7,.412,24.3,2.24,5.55,5.553,5.41,'track'],
  [65.8,860.3,.394,12.87,1.92,4.04,3.96,3.76,'path'],
  [65.5,850.35,.399,12.87,4.18,4.45,4.37,4.27,'tracks'],
  [-2046.95,376.7,-.078,16.67,2.14,7.34,7.61,7.32,'path'],
  [-2046.2,389.2,-.107,15.5,4.52,7.96,8.025,7.986,'tracks'],
  [-2046.9,417.61,-.154,15.9,8.51,8.81,8.741,8.67,'divided'],
  [-2342.6,449.62,-.02,26.81,8.01,13.47,13.657,13.46,'divided'],
  [-1370.25,1129.25,1.569,19.78,5.697,15.51,15.71,15.45,'street'],
].map(([x,z,angle,l,r,lo,mid,hi,style])=>({
  x,z,l,r,style,c:Math.cos(angle),s:Math.sin(angle),
  mid,b:(hi-lo)*.5/l,a:((hi+lo)*.5-mid)/(l*l),
}));
const along=(o,x,z)=>(x-o.x)*o.c+(z-o.z)*o.s;
const across=(o,x,z)=>(z-o.z)*o.c-(x-o.x)*o.s;
const height=(o,u)=>o.mid+u*(o.b+u*o.a);
const nearest=(x,z)=>x> -107&&x<92&&z>765&&z<878||
  x> -2380&&x< -2015&&z>362&&z<466||x> -1380&&x< -1360&&z>1103&&z<1157;
export const nearOverpass=(x,z)=>nearest(x,z)||nearPoint(x,z);

export function restoreLinks(w){
  for(const link of portals){
    const p=link[4];
    if(!w.roads.some(r=>r[4][0]===p[0]&&r[4][1]===p[1]&&r[4].at(-2)===p.at(-2)&&r[4].at(-1)===p.at(-1)))
      w.roads.push(link);
  }
  // Keep the elevated links in Paths. Only the lower routes are painted
  // into the ground mask. Otherwise cross-track paint cuts across a road.
  w.overhead=new WeakSet();
  for(const [k,,,name,p] of w.roads){
    if(name==='Alicia Ashman Overpass'||name==='Alumni Way'&&nearPoint(p[0],p[1])){
      w.overhead.add(p);continue
    }
    const x=p[0],z=p[1],u=p.at(-2),v=p.at(-1);
    if(!nearest(x,z)||!nearest(u,v))continue;
    for(const o of overpasses){
      const left=along(o,x,z),right=along(o,u,v);
      if(left*right>=0||Math.abs(left-right)<o.l||Math.max(Math.abs(left),Math.abs(right))>o.l+(o.style==='street'?5.6:2.2))continue;
      if(Math.max(Math.abs(across(o,x,z)),Math.abs(across(o,u,v)))>o.r+.6)continue;
      if(o.style==='path'?k===4:o.style==='divided'?k===1:o.style==='street'?k===2||k===0:k===7)
        w.overhead.add(p);
    }
  }
}

// The 2 m ground raster sometimes fills a short tunnel completely. In
// each opening, interpolate the street grade between the mapped portals.
// Outside the opening leave the measured embankments in place.
function clearance(o,z){
  if(o.x>0)return .831+(z-851)*.0034;
  if(o.x> -120)return .652+(z-795)*.001;
  return 2.36+Math.max(0,z-386)*.036;
}

export function restorePassages(w){
  ashmanApproach(w);
  restorePoint(w);
  const [x0,z0]=w.bounds;
  // Cut every opening before setting grades at the abutments. Adjacent
  // rail and bicycle bridges can otherwise cut into each other's ends.
  for(const ends of [false,true])for(const o of overpasses){
    const {x,z,l,r}=o;
    const radius=Math.ceil(l+r+6);
    for(let i=Math.floor((x-radius)*.5)*2;i<=x+radius;i+=2){
      for(let j=Math.floor((z-radius)*.5)*2;j<=z+radius;j+=2){
        const u=along(o,i,j),v=across(o,i,j);
        const end=l-Math.abs(u),edge=r-Math.abs(v);
        if(end< -5||edge< -8)continue;
        const index=(j-z0)*w.cols*.5+(i-x0)*.5;
        const old=w.elevation[index];
        if(!ends){
          if(o.x===-1370.25||o.x===-2342.6)continue;
          const distance=Math.max(Math.max(0,-edge-(x>0?5.5:3.8))/4.8,Math.max(0,5.33-end)/3.16);
          if(distance<1){
            const y=clearance(o,j)*100;
            w.elevation[index]=Math.round(y+(old-y)*distance);
          }
          continue;
        }
        const fade=Math.max(0,(Math.abs(end)-2.28)/3,(-edge-1.17)/1.06);
        if(fade>=1)continue;
        const y=height(o,u)*100-2;
        w.elevation[index]=Math.round(y+(w.elevation[index]-y)*fade);
      }
    }
  }
}

function plate(x,z,pad=0){
  if(!nearest(x,z))return;
  for(const o of overpasses)if(Math.abs(along(o,x,z))<=o.l+pad&&Math.abs(across(o,x,z))<=o.r+pad)return o;
}
export function upperLevel(x,z){
  if(nearPoint(x,z))return pointDeck(x,z);
  if(nearWhite(x,z))return courtDeck(x,z);
  if(nearAshman(x,z))return ashmanLevel(x,z);
  const o=plate(x,z);
  return o?height(o,along(o,x,z)):null;
}
// Deck height at (x,z) along the overpass that supports (vx,vz), even when
// a wheel or shadow sample steps laterally past its railing.
export function upperSpan(vx,vz,x,z){
  const o=plate(vx,vz);
  if(!o)return null;
  const u=along(o,x,z);
  return Math.abs(u)<=o.l?height(o,u):null;
}
export function upperBlocked(x,z,r,last){
  if(last===undefined)return false;
  if(nearPoint(x,z))return pointBlocked(x,z,r,last);
  if(nearWhite(x,z))return courtRail(x,z,r,last);
  if(nearAshman(x,z))return ashmanBlocked(x,z,r,last);
  const o=plate(x,z,r);
  if(!o)return false;
  const u=along(o,x,z),v=Math.abs(across(o,x,z));
  const on=Math.abs(last-height(o,u))<.56;
  if(on)return Math.abs(u)<o.l-.17&&v>o.r-r;
  return Math.abs(u)>o.l-5.16-r&&Math.abs(u)<o.l-1.94&&v<o.r+.07+r;
}
export function upperExit(state,target=state.target){
  const {x,z,foot}=state;
  if(nearPoint(x,z))return pointExit(state);
  if(nearWhite(x,z))return courtExit(state);
  if(nearAshman(x,z))return ashmanExit(state,target);
  const o=plate(x,z);
  if(!o||Math.abs(foot-height(o,along(o,x,z)))>.55||!Number.isFinite(foot))return null;
  // Carry the route a bicycle turning radius beyond the railing before
  // connecting to nearby vertices. Spooner's south end is the tour limit.
  const forward=target?along(o,target.x,target.z):along(o,x,z);
  const u=(o.style==='street'||forward<0?-1:1)*(o.l+10.6);
  const v=o.style==='divided'?Math.sign(across(o,x,z))*4.33:0;
  return {x:o.x+u*o.c-v*o.s,z:o.z+u*o.s+v*o.c};
}
