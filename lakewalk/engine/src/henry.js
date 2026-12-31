// N Henry, State and W Johnson. Keep the original raster extents intact
// for the lake, sky probes and baked shoreline. Only land travel gets a spur.
import patch from './henry.json' with {type:'json'};

export const district={north:128,south:384,east:874};
export const terrain={west:768,east:1024,north:0,south:512};

export function addHenry(w){
  if(w.bounds[2]!==terrain.west||!w.buildings.some(b=>b[0]===880849781))return;
  w.east=district;
  // A canopy return falls inside the roof of the State Street bus shelter.
  w.trees=w.trees.filter(([x,z,h])=>x!==719||z!==238||h!==6.4);
  for(const key of ['roads','areas','trees','props'])
    w[key]=w[key].concat(structuredClone(patch[key]));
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
  return field
}

export function henryHeight(h,x,z){
  const u=(x-768)*.5,v=z*.5,i=Math.min(127,u|0),j=Math.min(255,v|0);
  const f=u-i,g=v-j,n=j*129+i;
  return f+g<=1?h[n]*(1-f-g)+h[n+1]*f+h[n+129]*g:
    h[n+130]*(f+g-1)+h[n+1]*(1-g)+h[n+129]*(1-f)
}

export function henryFixtures(w){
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
