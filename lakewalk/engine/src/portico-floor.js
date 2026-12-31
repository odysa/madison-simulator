import {farmBase,gradeClimbs,fitnessRings} from './district-climbs.js';
import {labBase} from './district-arcade.js';
import {gradeDistrict,galleryGrade} from './district-ground.js';

// Local grades at the two Langdon entries. A 2 m terrain cell spans
// several treads. Use the 2017 Dane County 3DEP returns at the landings,
// then interpolate from flight to flight for both riding and walking.
// Absolute levels are above Lake Mendota. Distances are local metres.
export const unionBase={x:12.58,y:5.5,z:99.72,a:.016};
export const unionAxis=-.24;
export const pyleBase={x:145.8,y:2.68,z:108.5,a:Math.atan2(.6,28)};
export const pyleAxis=17.644;
const flight=(start,end,top,bottom,n)=>({start,end,top,bottom,n});
export const main=flight(.431,5.472,8.6665,6.365,14);
export const west={
  across:flight(7.924,10.337,main.bottom,5.223,7),
  down:flight(9.782,10.991,5.223,4.787,3)
};
export const east={
  across:flight(7.924,10.337,main.bottom,5.292,6),
  down:flight(9.554,11.989,5.292,4.282,6)
};
export const porch={edge:14.629,wall:9.364,rear:5.472};
export const canopy={half:4.657,depth:4.857,pier:4.089,post:3.994,radius:.386};
export const pyleUpper=flight(5.711,7.488,3.627,2.872,5);
export const pyleLower=flight(9.164,11.061,2.872,2.145,5);
export const pyleSteps={edge:3.82,landing:4.395,side:3.504,rail:1.198};
export const pyleSign={u:-6.891,v:9.096};
// Two short flights connect the low west wing with the lobby. The
// mapped centreline is a few degrees off axis. Keep the middle landing
// wide enough for both paths and stop the raised bed at its inner edge.
export const wing={
  inner:2.028,outer:5.473,
  upper:flight(8.411,9.971,pyleUpper.top,2.982,4),
  lower:flight(14.282,15.918,2.982,2.387,4)
};
const C=Math.cos(pyleBase.a),S=Math.sin(pyleBase.a);
const fraction=t=>Math.min(1,Math.max(0,t));
const ramp=(f,t)=>f.top+(f.bottom-f.top)*fraction((t-f.start)/(f.end-f.start));

// The last flagstone slopes back onto the path. Interpolate to the same
// terrain used by the strip of paving at the foot of each flight.
function toe(f,v,ground){
  return Math.max(ground,f.bottom+(ground-f.bottom)*fraction((v-f.end)/.581))
}
export function frontFloor(X,v,ground){
  const x=X-unionAxis,u=Math.abs(x);
  if(v< -5.014||v>12.609||u>porch.edge)return ground;
  if(v<main.end){
    if(u<8.067)return Math.max(ground,ramp(main,v));
    // Short opening through the rear parapet leads to the Theater walk.
    if(x< -12.285&&v>porch.rear-.581){
      return Math.max(ground,ground+(west.down.top-ground)*fraction((v-porch.rear+.581)/.581))
    }
    return ground
  }
  const {across,down}=x<0?west:east;
  if(u<across.end)return v<porch.wall?Math.max(ground,ramp(across,u)):ground;
  if(v<=down.end)return Math.max(ground,ramp(down,v));
  return toe(down,v,ground)
}

export function frontWall(x,v,r){
  const u=Math.abs(x);
  if(v< -5.05||v>13.012||u>17.832)return false;
  if(u>7.81-r&&u<17.086+r&&v<.204+r)return true;
  if(v<main.end+r){
    // Each of the six plinths is just over 72 cm wide.
    if(Math.abs(v+1.093)<.364+r&&Math.abs(u%3.056-1.528)<.364+r)return true;
    if(v>-.318-r&&Math.abs(u-8.048)<.222+r)return true;
    if(v>.215-r&&v<main.end+.212+r&&
      (u<.068+r||Math.abs(u-7.608)<.049+r))return true;
    if(v>5.032-r&&u>7.859-r&&x<14.978+r&&x> -12.285-r)return true
  }
  if(u<10.337+r&&v>porch.wall-.191-r&&v<11.269+r)return true;
  const {down}=x<0?west:east;
  if(Math.abs(u-14.823)<.233+r&&v>5.038-r&&v<down.end+.337+r)return true;
  if(Math.abs(u-10.132)<.233+r&&v>porch.wall-.174-r&&v<down.end+.337+r)return true;
  const rail=Math.min(Math.abs(u-14.269),Math.abs(u-10.565));
  return rail<.047+r&&v>down.start-.228-r&&v<down.end+.228+r
}

export function pyleFloor(x,z,ground){
  const X=(x-pyleBase.x)*C+(z-pyleBase.z)*S-pyleAxis,u=Math.abs(X);
  const v=(z-pyleBase.z)*C-(x-pyleBase.x)*S;
  if(v<-.4||v>11.667)return ground;
  if(X< -pyleSteps.landing){
    const {upper,lower,inner,outer}=wing;
    if(u>lower.end+.581||v>outer||u>upper.start&&v<inner)return ground;
    if(u<lower.start)return Math.max(ground,ramp(upper,u));
    return u<lower.end?Math.max(ground,ramp(lower,u)):toe(lower,u,ground)
  }
  if(u>pyleSteps.landing+.581)return ground;
  if(u>pyleSteps.landing){
    if(v>4.368)return ground;
    return Math.max(ground,pyleUpper.top+(ground-pyleUpper.top)*fraction((u-pyleSteps.landing)/.581))
  }
  if(v<=pyleUpper.start)return Math.max(ground,pyleUpper.top);
  if(u>pyleSteps.edge)return ground;
  if(v<=pyleLower.start)return Math.max(ground,ramp(pyleUpper,v));
  if(v<=pyleLower.end)return Math.max(ground,ramp(pyleLower,v));
  return toe(pyleLower,v,ground)
}
export function pyleWall(x,z,r){
  const X=(x-pyleBase.x)*C+(z-pyleBase.z)*S-pyleAxis,u=Math.abs(X);
  const v=(z-pyleBase.z)*C-(x-pyleBase.x)*S;
  if(X< -pyleSteps.landing+r){
    const {upper,lower,inner,outer}=wing;
    if(u<lower.end+.211+r){
      if(v>outer-r&&v<6.445+r)return true;
      if(u>upper.start-r&&v<inner+r)return true;
      const rail=Math.min(Math.abs(v-inner-.21),Math.abs(v-outer+.21));
      if(rail<.047+r&&((u>upper.start-.228-r&&u<upper.end+.228+r)||
        (u>lower.start-.228-r&&u<lower.end+.228+r)))return true
    }
  }
  if(X>pyleSteps.landing-r&&X<4.989+r&&v>4.368-r&&v<4.746+r)return true;
  if(Math.abs(X-pyleSign.u)<1.246+r&&Math.abs(v-pyleSign.v)<.056+r)return true;
  if(Math.abs(v-canopy.post)<canopy.radius+r&&Math.abs(u-canopy.pier)<canopy.radius+r)return true;
  if(u>pyleSteps.edge-r&&u<pyleSteps.landing+r&&v>4.368-r&&v<11.305+r)return true;
  const rail=Math.min(Math.abs(u-pyleSteps.side),Math.abs(u-pyleSteps.rail));
  return rail<.047+r&&((v>pyleUpper.start-.228-r&&v<pyleUpper.end+.228+r)||
    (v>pyleLower.start-.228-r&&v<pyleLower.end+.228+r))
}

// Only the ground-floor arcade recedes beyond the roof outline. Keep
// the original outline intact for the map, roofs and upper wall faces.
export function porticoRings(b){
  const rings=b[6];
  if(b[0]===1543013592&&rings[0].length===50)return [fitnessRings(rings[0])];
  if(b[0]===38953076)return [farmBase(rings[0])];
  if(b[0]===37749302)return [labBase];
  if(b[0]===295708135&&rings[0].length===46)return [galleryGrade(rings[0])];
  if(b[0]!==-19355831)return rings;
  const p=rings[0].slice();
  for(let i=0;i<p.length-3;i+=2){
    if(p[i]!==20.5||p[i+1]!==98.6||p[i+2]!==4.2||p[i+3]!==98.5)continue;
    p.splice(i+2,0,20.319,94.875,4.523,94.622);
    break
  }
  return [p,...rings.slice(1)]
}

export function gradePorticoes(w){
  gradeDistrict(w);
  gradeClimbs(w);
  const [x0,z0,x1,z1]=w.bounds;
  if(x0> -4||z0>96||x1<170||z1<122)return;
  // Trim only the DEM samples underneath the explicit decks. This leaves
  // the street, doorway backings, adjacent lawns and all links unchanged.
  const trim=(x,z,cm)=>{
    const i=(z-z0)*w.cols*.5+(x-x0)*.5;
    w.elevation[i]=Math.min(w.elevation[i],cm)
  };
  for(let x=4;x<=20;x+=2){
    trim(x,104,653);
    trim(x,106,598);
    trim(x,108,599);
    // The raw grid averages the dedication wall into the raised bed,
    // overtopping its low stone front lip near the middle.
    trim(x,110,520)
  }
  for(const x of [-2,0,2,22,24,26,28]){
    if(x!==-2&&x!==28){trim(x,100,507);trim(x,102,511)}
    for(let z=104;z<=108;z+=2)trim(x,z,501);
    trim(x,110,x<3?466:464);
    trim(x,112,x<3?473:419)
  }
  for(let x=158;x<=168;x+=2){
    for(let z=108;z<=112;z+=2)trim(x,z,358);
    trim(x,114,338);
    trim(x,116,270);
    trim(x,118,257);
    trim(x,120,204)
  }
  for(let z=110;z<=116;z+=2){
    trim(146,z,236);trim(148,z,235);
    trim(150,z,291);trim(152,z,291);
    trim(154,z,289);trim(156,z,353)
  }
  // Keep grass and shrubs off paving wider than its mapped centerline.
  function landing({x,z,a},c,u,start,end,apron=false){
    const co=Math.cos(a),si=Math.sin(a),p=[];
    for(const [l,v] of [[-u,start],[u,start],[u,end],[-u,end]]){
      p.push(x+(c+l)*co-v*si,z+(c+l)*si+v*co)
    }
    const patch=[1,[p]];
    w.paved.extent(patch,p);
    if(apron)w.areasGrid.extent(patch,p,2)
  }
  landing(unionBase,unionAxis,8.062,-5,porch.wall);
  landing(unionBase,unionAxis,14.978,5.036,11.185);
  // The real concrete aprons at both sides of the dedication wall
  // run all the way out to the sidewalk. The map only has their axes.
  for(const s of [-1,1])landing(unionBase,unionAxis+s*12.488,2.161,10.778,17.756,true);
  landing(pyleBase,pyleAxis,4.427,-.41,11.412);
  landing(pyleBase,pyleAxis,3.84,10.897,11.957,true);
  landing(pyleBase,pyleAxis,4.998,-.19,4.371);
  landing(pyleBase,pyleAxis-10.38,6.119,wing.inner,6.461);
  landing(pyleBase,pyleAxis-10.322,5.852,-.19,wing.inner)
}
