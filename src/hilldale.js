// University Avenue and Hilldale, west of the campus survey. The rectangle
// comes with the data, so scripts/hilldale.py can extend it without a change here.
// The campus rasters (height, light, shoreline) keep their extents.
import {bbox} from './geo.js';
import {markCrossing} from './crossings.js';
import {markOneWay} from './oneway.js';

// Ground, streets and buildings continue past the limit of travel, so the
// end of the data stays out of sight.
const margin={west:110,north:216,south:112};
// Fade the small difference between the two surveys over this distance.
const seam=32;

/** Merge the streets and buildings before the world indexes them. Trees wait for plantHilldale. */
export function addHilldale(w,patch){
  const [west,north,east,south]=patch.bounds;
  if(w.bounds[0]!==east)return;
  w.west={west:west+margin.west,north:north+margin.north,south:south-margin.south,open:true,shops:patch.shops,
    terrain:{west,north,east,south}};
  // The campus pack has the first 260 m of these buildings, with heights
  // guessed from their footprints. Replace them with the surveyed ones.
  // One relation can have several footprints under the same number.
  const fresh=new Map();
  for(const b of patch.buildings)fresh.set(b[0],[...fresh.get(b[0])??[],b]);
  w.buildings=w.buildings.flatMap(b=>{
    if(fresh.has(b[0])){
      const now=fresh.get(b[0]);
      fresh.set(b[0],[]);
      return now
    }
    const [x,z,X,Z]=bbox(b[6][0]);
    return X>east||Z<north||z>south||x<west?[b]:[]
  }).concat(...fresh.values());
  for(const key of ['roads','areas','props','walls','gardens'])w[key]=w[key].concat(patch[key]);
  for(const [i,style] of patch.crossings)markCrossing(patch.roads[i][4],style);
  for(const [i,way,single] of patch.oneway)markOneWay(patch.roads[i][4],way,!!single)
}
// Canopy seeds follow the order of the tree list. Add these last.
export function plantHilldale(w,patch){
  if(w.west)for(const t of patch.trees)w.appendTree(t)
}

/** The stored samples on the 2 m triangles of the campus terrain, in metres. */
export function buildHilldaleHeight(w,{grade,step}){
  const {west,north,east,south}=w.west.terrain,k=step/2;
  const cols=(east-west)/2+1,rows=(south-north)/2+1,field=new Float32Array(cols*rows);
  const y=grade.map(row=>{let h=0;return row.map(d=>(h+=d)*.01)});
  for(let j=0;j<rows;j++){
    const r=Math.min(Math.floor(j/k),y.length-2),v=j/k-r;
    const at=i=>y[r][i]*(1-v)+y[r+1][i]*v;
    const last=y[0].length-1,delta=w.survey(east,north+j*2)-at(last);
    for(let i=0;i<cols;i++){
      const c=Math.min(Math.floor(i/k),last-1),u=i/k-c;
      field[j*cols+i]=at(c)*(1-u)+at(c+1)*u+delta*Math.max(0,1-(cols-1-i)*2/seam)
    }
  }
  return field
}
export function inHilldale({west},x,z){
  if(!west)return false;
  const t=west.terrain;
  return x<t.east&&x>=t.west&&z>=t.north&&z<=t.south
}
export function hilldaleHeight({west:{terrain:t},westField:h},x,z){
  const cols=(t.east-t.west)/2+1;
  const u=(x-t.west)*.5,v=(z-t.north)*.5;
  const i=Math.min(cols-2,u|0),j=Math.min((t.south-t.north)/2-1,v|0),f=u-i,g=v-j,n=j*cols+i;
  return f+g<=1?h[n]*(1-f-g)+h[n+1]*f+h[n+cols]*g:
    h[n+cols+1]*(f+g-1)+h[n+1]*(1-g)+h[n+cols]*(1-f)
}
// The multiplayer protocol ends at the campus boundary, on the server too. Close the
// district in a room, except for someone who is still on the way back from it.
export function limitHilldale(w,{x},online){
  if(w.west)w.west.open=!online||x<w.minX
}
/** The same state, standing at the campus edge if it is west of what the protocol can describe. */
export const roomState=(w,state)=>w.west&&state.x<w.minX?{...state,x:w.minX}:state;
/** Whether someone may travel here, west of the campus boundary. */
export const reachesWest=({west:a},x,z)=>!!a&&a.open&&x>=a.west&&z>=a.north&&z<=a.south;
