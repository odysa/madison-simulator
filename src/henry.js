// N Henry, State and W Johnson. Keep the original raster extents intact
// for the lake, sky probes and baked shoreline. Only land travel gets a spur.
import patch from './henry.json' with {type:'json'};
import {closest,dist} from './geo.js';

import {addSquare,district,squareFixtures} from './capitol-square.js';
export {district};
export const terrain={west:768,east:1536,north:0,south:512};

// OpenStreetMap has nine trunks, a lamp and a bus stop of W Johnson on or
// inside its curbs. The city's tree survey has the trunks right behind them.
function clearCurbs({roads,trees,props}){
  const streets=roads.filter(r=>r[0]===1);
  const setBack=(o,i,r)=>{
    for(const [,width,,,p] of streets){
      const {x,z,dist}=closest(p,o[i],o[i+1]),d=width*.5+.3+r;
      if(dist>=d)continue;
      o[i]=x+(o[i]-x)*d/dist;o[i+1]=z+(o[i+1]-z)*d/dist
    }
  };
  for(const t of trees)setBack(t,0,.08+t[2]*.012);
  // Signals and stops are points on the center line. Street finds their curb.
  for(const p of props)if(p[0]!=='traffic_signals'&&p[0]!=='stop')setBack(p,1,.1)
}

// Two crosswalks at N Carroll end inside the wider street. Move both ends of
// each alike, because crossings.js finds its paint by the midpoint.
function reachCurbs({roads}){
  const streets=roads.filter(r=>r[0]===1&&r[1]>7);
  for(const [kind,,,,p] of roads)if(kind===5){
    const n=p.length-2,length=dist(p[0],p[1],p[n],p[n+1]);
    let short=0;
    for(const [,width,,,q] of streets)for(const i of [0,n])
      short=Math.max(short,width*.5+.3-closest(q,p[i],p[i+1]).dist);
    const x=(p[n]-p[0])*short/length,z=(p[n+1]-p[1])*short/length;
    p[0]-=x;p[1]-=z;p[n]+=x;p[n+1]+=z
  }
}

// The walks and shop paths of W Johnson end a stride behind its curb. None
// of them reaches the street, so none of them opens the curb.
function behindCurb({roads}){
  const streets=roads.filter(r=>r[3]==='West Johnson Street'&&r[1]>7);
  return new Set(roads.filter(([kind,,,,p])=>{
    if(kind!==0)return false;
    let gap=Infinity;
    for(let i=2;i<p.length;i+=2)for(let f=0;f<=1;f+=.05){
      const x=p[i-2]+(p[i]-p[i-2])*f,z=p[i-1]+(p[i+1]-p[i-1])*f;
      for(const r of streets)gap=Math.min(gap,closest(r[4],x,z).dist-r[1]*.5)
    }
    return gap>.6&&gap<1.4
  }).map(r=>r[4]))
}

export function addHenry(w){
  if(w.bounds[2]!==terrain.west||!w.buildings.some(b=>b[0]===880849781))return;
  w.east=district;
  // A canopy return falls inside the roof of the State Street bus shelter.
  w.trees=w.trees.filter(([x,z,h])=>x!==719||z!==238||h!==6.4);
  const block=structuredClone(patch);
  clearCurbs(block);
  reachCurbs(block);
  w.behindCurb=behindCurb(block);
  for(const key of ['roads','areas','trees','props'])
    w[key]=w[key].concat(block[key]);
  addSquare(w);
  // Fill both sidewalk strips between the centerline pavement and
  // the building fronts, including the triangular corner on Henry.
  for(const p of [
    [742.6,320.6,801.2,264.4,807.6,271.4,750.1,327.6],
    [738,315,797.6,256.1,805.6,263.9,745,322.4],
    [764.7,183.4,771,178.6,820.5,231,817.3,238.6],
    [747,187,756.6,178.3,809.6,236.2,792,237,790.5,235],
    [791.4,229,805.9,231.2,809.3,242.1,790,242.1]
  ])w.areas.push([1,[p]]);
}

// Interpolate the 8 m DEM to the same 2 m triangles as terrainGeo.
// Match the measured survey edge exactly, fading its local offsets
// into the lower-resolution data over the first 32 m.
export function buildHenryHeight(w){
  const cols=129,rows=257,field=new Float32Array(cols*rows);
  for(let j=0;j<rows;j++){
    const r=Math.min(j>>2,63),v=j/4-r;
    const a=patch.grade[r],b=patch.grade[r+1];
    const y=i=>(a[i]*(1-v)+b[i]*v)*.1;
    const delta=w.survey(768,j*2)-y(0);
    for(let i=0;i<cols;i++){
      const c=Math.min(i>>2,31),f=i/4-c;
      field[j*cols+i]=y(c)*(1-f)+y(c+1)*f+.45+(delta-.45)*Math.max(0,1-i/16);
    }
  }
  gradeFronts(w.buildings,field);
  return field
}

export function henryHeight(h,x,z){
  const u=(x-768)*.5,v=z*.5,i=Math.min(127,u|0),j=Math.min(255,v|0);
  const f=u-i,g=v-j,n=j*129+i;
  return f+g<=1?h[n]*(1-f-g)+h[n+1]*f+h[n+129]*g:
    h[n+130]*(f+g-1)+h[n+1]*(1-g)+h[n+129]*(1-f)
}

// The 2 m walking grid ends at x=1024. Beyond that point a clamped
// elevation was burying shop windows by a full storey. Use a separate
// grade for the streamed square and the skyline. Mirror the west slope
// beyond the last transect to estimate the unsurveyed east side.
// USGS 3DEP transects [z, y1056, y1088, ..., y1280] relative to Mendota.
// The first column, x=1024, comes from the actual Henry tile edge.
const transects=[
  [180,13.1,14.2,14.9,15.7,16.5,17.4,19.8,21.6],
  [218,12.4,13.5,14.5,15.1,17.2,20.7,22.4,22.7],
  [250,12,12.8,14,15.5,19.6,22.5,22.6,22.7],
  [262,11.6,12.6,14,15.8,20,22.6,22.6,22.7],
  [288,11.3,12.5,14.3,15.4,18.7,21.9,22.5,22.7],
  [330,10.9,12.4,13.2,16.7,17.7,19.5,21.5,22.6]
];
export function squareGrade(field,x,z){
  if(x<=1024)return henryHeight(field,x,z);
  // Grade a level apron under all four entrances. The outer paths
  // blend back into the measured slope before reaching the street.
  const radius=Math.hypot(x-1289.55,z-256.45);
  if(radius<=73)return 22.7;
  if(x>1280)x=Math.max(1024,2560-x);
  const col=(x-1024)/32,i=Math.min(7,Math.floor(col)),u=col-i;
  let j=1;
  while(j<transects.length-1&&z>transects[j][0])j++;
  const a=transects[j-1],b=transects[j],v=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])));
  const height=k=>k===0?henryHeight(field,1024,z):a[k]*(1-v)+b[k]*v;
  const y=height(i)*(1-u)+height(i+1)*u;
  return y+(22.7-y)*Math.max(0,(102-radius)/29)
}

// Only the ungraded parcels fronting State beyond the station. Keep
// Overture and the other authored landmarks on their own foundations.
const raisedFronts=new Set([
  359839966,102371335,359839960,359839961,359839962,314912398,
  655265219,655263773,655265218,655263775,655263774,245018511,655263772,
  655263771,245018513,314912397,245018514,314912396,245018512,305446413
]);
// The trim and door thresholds sample each bay separately. Their
// State Street may cross the survey edge in the middle of a frontage.
export function frontageGrade(w,id,x,z){
  return x>1024&&w.east&&raisedFronts.has(id)?squareGrade(w.henryField,x,z):w.floor(x,z)
}
function gradeFronts(buildings,field){
  for(const b of buildings)if(raisedFronts.has(b[0])){
    const ring=b[6][0];
    let nearest=Infinity,base;
    for(let i=0;i<ring.length;i+=2){
      const x=ring[i],z=ring[i+1],distance=Math.abs(z-249.9-(x-1024)*.026);
      if(distance<nearest){nearest=distance;base=squareGrade(field,x,z)}
    }
    b[3]=base-.16;
  }
}

export function henryFixtures(w){
  squareFixtures(w);
  // Match projecting lobby columns, planters and the 311 Henry stoop.
  function fixture(x,z,dx,dz,left,right,depth,back=0){
    const corner=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
    const p=[...corner(left,back),...corner(right,back),...corner(right,depth),...corner(left,depth)];
    w.solid.extent({type:'furniture',rings:[p]},p,.6)
  }
  // Irish Pub terrace. Leave the shopfront walk and the State St axis open.
  fixture(745.4,253.5,-.99991,-.01316,1.54,4.03,4.81,2.53);
  for(const sign of [-1,1]){
    const c=sign*1.907;
    fixture(788.1,290.55,-.7233,.6905,c-.227,c+.227,1.35);
    fixture(788.1,290.55,-.7233,.6905,c+sign*1.03-.666,c+sign*1.03+.666,.96)
  }
  fixture(781.7,296.2,-.7205,.6935,.36,3.65,.96);
  fixture(791.7,202.2,.693,.721,5.175,6.565,.93)
}
