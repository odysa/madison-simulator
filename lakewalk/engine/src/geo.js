import {hagenah,gradeMall} from './hagenah-site.js';
import {gradeDayton} from './dayton-grade.js';
import {courtPaving,courtFloor,courtBlock,courtEntrance} from './white-site.js';
import {finish,prepareScenery} from './scenery-build.js';
import {asset} from './game-assets.js';
import {francesSidewalks,outdoorDining} from './frances-site.js';
import {onStateMall} from './state-street.js';
import {addHenry,buildHenryHeight,henryFixtures,henryHeight,terrain} from './henry.js';
import {unionFloor,unionWall,summitGrade} from './landmark-floor.js';
import {gradePorticoes,porticoRings} from './portico-floor.js';
import {libraryId,prepareLibrary,registerArcade} from './library-site.js';
import {creekLevel,reserveSpans,restoreSurfaces} from './campus-surfaces.js';
import groves from './groves.json' with {type:'json'};
import {restoreLinks} from './overpasses.js';
import {crossingTreatment} from './crossings.js';
import {hillWalks} from './hill-paths.js';
import {preparePiers,pierLayout,waterfrontHeight,swim,isShore} from './waterfront.js';
import {WaterAccess,berthRadius,paddleRadius} from './water-access.js';
/** Local coordinates are meters east (x) and south (z) of 43.077 N, 89.4 W.
 * Heights are relative to Lake Mendota. Rings are flat [x,z,x,z,…] arrays. */
export const PI=Math.PI, TAU=PI*2, RAD=PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const dist=(x,z,X,Z)=>Math.hypot(X-x,Z-z);
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const coords=(x,z)=>[43.077-z/111100, -89.4+x/81440];
export function random(seed) {
  return () => {let n=seed=(seed+0x6d2b79f5)|0; n=Math.imul(n^n>>>15,1|n);
    n=(n+Math.imul(n^n>>>7,61|n))^n;return ((n^n>>>14)>>>0)/4294967296};
}
export function bbox(p){
  let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
  for(let i=0;i<p.length;i+=2){a=Math.min(a,p[i]);b=Math.min(b,p[i+1]);c=Math.max(c,p[i]);d=Math.max(d,p[i+1])}
  return [a,b,c,d];
}
export function contains(p,x,z){
  let inside=false;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    if ((p[i+1]>z)!==(p[j+1]>z) && x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])inside=!inside;
  }
  return inside;
}
export function inPolygon(poly,x,z){
  if(!contains(poly[0],x,z))return false;
  for(let k=1;k<poly.length;k++)if(contains(poly[k],x,z))return false;
  return true;
}
export function closest(p,x,z,closed=false){
  let dd=Infinity,u=0,v=0,angle=0;
  for(let i=closed?0:2,j=closed?p.length-2:0;i<p.length;j=i,i+=2){
    let a=p[j],b=p[j+1],dx=p[i]-a,dz=p[i+1]-b;
    let f=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1));
    let X=a+f*dx,Z=b+f*dz,k=(x-X)**2+(z-Z)**2;
    if(k<dd){u=X;v=Z;dd=k;angle=Math.atan2(dz,dx)}
  }
  return {x:u,z:v,dist:Math.sqrt(dd),angle}
}
export class Grid {
  constructor(step=128){this.step=step;this.cells=new Map()}
  key(x,z){return Math.floor(x/this.step)+Math.floor(z/this.step)*65536}
  get(x,z){return this.cells.get(this.key(x,z))||empty}
  insert(o,a,b,c=a,d=b){
    const s=this.step;
    for(let i=Math.floor(a/s);i<=Math.floor(c/s);i++)for(let j=Math.floor(b/s);j<=Math.floor(d/s);j++){
      let k=i+65536*j,v=this.cells.get(k);
      if(!v)this.cells.set(k,v=[]);v.push(o);
    }
  }
  extent(o,p,r=0){const [a,b,c,d]=bbox(p);this.insert(o,a-r,b-r,c+r,d+r)}
  near(x,z,r){
    const s=this.step,found=new Set();
    for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++)for(let j=Math.floor((z-r)/s);j<=Math.floor((z+r)/s);j++){
      const arr=this.cells.get(i+65536*j);
      if(arr)for(const o of arr)found.add(o)
    }
    return found;
  }
}
const empty=[];
export {file} from './game-assets.js';
export function unpack(name,folder='world'){
  return asset(folder+'/'+name+'.gz',inflate)
}
export async function inflate(response){
  const buf=await response.arrayBuffer();
  if(new Uint8Array(buf)[0]!==31)return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
export async function readCampus(){
  const [pack,raw,backdrop]=await Promise.all([unpack('campus'),unpack('height'),unpack('backdrop')]);
  return prepareScenery(Campus,JSON.parse(new TextDecoder().decode(pack)),new Int16Array(raw),new Uint8Array(backdrop))
}
export class Campus {
  constructor(data,elevation,backdrop=null){finish(this.assemble(data,elevation,backdrop))}
  *assemble(data,elevation,backdrop=null){
    this.backdrop=backdrop;
    Object.assign(this,data);
    // Way 182888668 in the bundled survey repeats the 25 mph limit as
    // its lane count. Match both adjoining one-way carriageways before
    // constructing the spatial indices, including for older world packs.
    for(const road of this.roads)if(road[3]==='Observatory Drive'&&road[1]===78.8)road[1]=8;
    // The detected peak above the Pyle Center falls on the entrance
    // canopy. Place its estimated trunk on the lawn beside the doors,
    // before indexing the tree for walking, shadows and reflections.
    const pyle=this.trees.find(t=>t[0]===165&&t[1]===110&&t[2]===15.2);
    if(pyle){pyle[0]=168.8;pyle[1]=112}
    // Keep the surveyed trees clear of the two crossing approaches before indexing.
    for(const [x,z,height,X,Z] of [[-1223,405,11.8,-1222.1,408.8],[-1128,1009,10.2,-1128,1008]]){
      const t=this.trees.find(t=>t[0]===x&&t[1]===z&&t[2]===height&&!t[3]);
      if(t){t[0]=X;t[1]=Z}
    }
    yield;
    restoreLinks(this);
    this.hillWalks=hillWalks(this.roads);
    prepareLibrary(this);
    yield;
    addHenry(this);
    francesSidewalks(this);
    courtPaving(this);
    yield;
    const [a,b,c,d]=this.bounds,cols=this.cols=(c-a)/2+1;
    for(let i=0;i<elevation.length;i+=cols)for(let j=i+1;j<i+cols;j++)elevation[j]+=elevation[j-1];
    this.elevation=elevation;
    if(this.east)this.henryField=buildHenryHeight(this);
    for(const key of ['buildings','roads','areas','trees','props','walls','gardens']){
      yield;
      const grid=this[key+'Grid']=new Grid();
      for (const o of this[key]){
        if(key==='buildings') grid.extent(o,o[6][0],3);
        else if(key==='roads'){
          // Keep all pedestrian links in the routing graph. A crossing
          // with no paint or only edge lines gets no distant zebra mask.
          const style=o[0]===5?crossingTreatment(o[4]):'';
          if(!this.overhead.has(o[4])&&style!=='no'&&style!=='lines')grid.extent(o,o[4],o[1]/2+3);
        }
        else if(key==='areas')grid.extent(o,o[1][0],2);
        else if(key==='walls')grid.extent(o,o[1],1);
        else if(key==='gardens')grid.extent(o,o,1);
        else if(key==='trees')grid.insert(o,o[0]-1,o[1]-1,o[0]+1,o[1]+1);
        else grid.insert(o,o[1],o[2]);
      }
    }
    yield;
    this.solid=new Grid(12);
    if(this.east)henryFixtures(this);
    outdoorDining(this);
    courtEntrance(this);
    restoreSurfaces(this);
    yield;
    gradeDrive(this);
    gradeDayton(this);gradeMall(this);
    preparePiers(this);
    this.setPiers(false);
    this.circle(-300.52,186.88,1.5,"monument");this.circle(hagenah.x,hagenah.z,hagenah.radius,"fountain");
    this.street=new Grid(40);
    this.paved=new Grid(40);
    for (const r of this.roads)this.street.extent(r,r[4],r[1]/2+2);
    for (const p of this.areas)if([1,2,3,4,7,9].includes(p[0]))this.paved.extent(p,p[1][0]);
    reserveSpans(this.paved);
    yield;
    gradePorticoes(this);
    // OSM plaza outlines may contain landscaped traffic islands as separate
    // features. Preserve those islands without painting over smaller footpaths.
    this.islands=new Map();
    for(const a of this.areas)if(a[0]===0){
      const p=a[1][0],[x,z,X,Z]=bbox(p);
      for(const plaza of this.paved.get(x,z)){
        if(plaza[0]!==1)continue;
        const [u,v,U,V]=bbox(plaza[1][0]);
        if(u>x+.6||v>z+.6||U<X-.6||V<Z-.6)continue;
        let inside=0;
        for(let i=0;i<p.length;i+=2)if(inPolygon(plaza[1],p[i],p[i+1]))inside++;
        if(inside<p.length*.365)continue;
        if(!this.islands.has(plaza))this.islands.set(plaza,[]);
        this.islands.get(plaza).push(a[1])
      }
    }
    yield;
    let count=0;
    for (const b of this.buildings) {
      if(++count%1024===0)yield;
      const [x,z,X,Z]=bbox(b[6][0]);
      b.x=(x+X)/2;b.z=(z+Z)/2;b.r=Math.hypot(X-x,Z-z)*.5;
      this.solid.extent({type:'building',rings:b.groundRings??porticoRings(b),b},b[6][0],.6);
      if(b[0]===-21128419&&b[6][1])this.setStadium(b[6][1]);
      if(b[0]===libraryId&&b.groundRings)registerArcade(this,b);
    }
    yield;
    for (let i=0;i<this.trees.length;i++){
      if(i%4096===4095)yield;
      const t=this.trees[i];t.id=i;
      this.circle(t[0],t[1],.08+t[2]*.012,'tree');
    }
    this.minX=a+110;this.minZ=b+50;this.maxX=c-150;this.maxZ=d-128;
    yield;
    this.grovesGrid=new Grid(16);
    if(a===-3584&&b===-1792)this.addShoreGroves();
  }
  // The city-scale peak detector can merge both sides of a wooded
  // trail. Supplemental shore returns are screened against the final
  // roads and obstructions before we turn them into playable trees.
  addShoreGroves(){
    this.trees=this.trees.slice();
    for(const [x,z,h] of groves.canopy){
      if(!this.onLawn(x,z)||this.collide(x,z,.71)||this.deck(x,z))continue;
      if([...this.street.near(x,z,6)].some(r=>closest(r[4],x,z).dist<r[1]*.5+.723))continue;
      if(this.altitude(x,z)<.51)continue;
      const t=[x,z,h,0];
      t.id=this.trees.length;t.shore=true;
      this.trees.push(t);this.treesGrid.insert(t,x-1,z-1,x+1,z+1);
      this.circle(x,z,.08+h*.012,'tree')
    }
    for(const [x,z,h] of groves.brush){
      if(!this.onLawn(x,z)||this.deck(x,z))continue;
      const near=Array.from(this.street.near(x,z,5));
      if(near.some(r=>closest(r[4],x,z).dist<r[1]*.5+.427))continue;
      this.grovesGrid.insert([x,z,h],x,z)
    }
  }
  setPiers(summer=false){
    pierLayout(this,summer);
    this.moorings=this.waterAccess=null;
    this.piersGrid=new Grid();
    for(const p of this.piers)this.piersGrid.extent(p,p[0],2);
  }
  altitude(x,z){
    if(this.east&&x>terrain.west&&x<=terrain.east&&z>=terrain.north&&z<=terrain.south)
      return henryHeight(this.henryField,x,z);
    const y=this.survey(x,z);
    if(x> -309&&x< -295&&z>177&&z<197)return summitGrade(x,z,y);
    return x>=-42&&x<=144&&z>=-20&&z<=60?waterfrontHeight(x,z,y):y;
  }
  survey(x,z){
    const [a,b,c,d]=this.bounds;
    const u=(clamp(x,a,c-.01)-a)*.5,v=(clamp(z,b,d-.01)-b)*.5;
    const i=u|0,j=v|0,f=u-i,g=v-j,w=this.cols,n=j*w+i,y=this.elevation;
    // The same diagonal as the triangulated ground.
    return .01*(f+g<=1?y[n]*(1-f-g)+y[n+1]*f+y[n+w]*g:
      y[n+w+1]*(f+g-1)+y[n+1]*(1-g)+y[n+w]*(1-f));
  }
  deck(x,z){
    for(const o of this.piersGrid.get(x,z))if(inPolygon(o,x,z))return o===this.swimPier?swim.level:.86;
    return 0;
  }
  // Chamberlain Avenue, house 442675605. The walkable deck starts
  // behind the pickets. Leave the terrain sample under the front edge
  // intact because the porch builder uses it to measure both risers.
  chamberlainFloor(x,z,y){
    const deck=22.66+.45;
    if(z>=719.23)return Math.max(y,deck);
    if(x< -3024.4||x> -3022.233333333333)return y;
    if(z>=718.87)return Math.max(y,deck);
    const ground=this.altitude(-3020.85,719.15);
    return Math.max(y,(deck+ground)*.5)
  }
  chamberlainWall(x,z,r){
    // The two returns meet the wall. Keep the western stair bay open,
    // including the passage behind the first post leading to the door.
    const west=-3024.55,east=-3017.15,bay=(east-west)/3;
    const front=719.23,gate=west+bay;
    if(z>front-r&&z<721+r&&
       (Math.abs(x-west)<r+.025||Math.abs(x-east)<r+.025))return true;
    if(Math.abs(z-front)<r+.025&&x>gate-r&&x<east+r)return true;
    if(Math.abs(z-719.25)<r+.075){
      for(let i=0;i<3;i++)if(Math.abs(x-(east-.09-i*bay))<r+.075)return true
    }
    return false
  }
  floor(x,z){
    const y=this.altitude(x,z);
    if(x>=-3024.55&&x<=-3017.15&&z>=718.595&&z<=721)return this.chamberlainFloor(x,z,y);
    if(x> -115&&x< -108&&z>44&&z<55)return courtFloor(x,z,y);
    if(x> -1790&&x< -1726&&z> -106&&z<178)return creekLevel(x,z,y);
    return unionFloor(x,z,driveFloor(x,z,Math.max(y,this.deck(x,z))));
  }
  circle(x,z,r,type='object'){
    const v=r+.46;this.solid.insert({x,z,r,type},x-v,z-v,x+v,z+v)
  }
  setStadium(field){
    // The mapped opening extends underneath the first rows of seats.
    // Match the 48 straight edges drawn by field() in landmark-stadium.
    const rim=[];
    for(let i=0;i<48;i++){
      const a=2*Math.PI*i/48;
      rim.push(-1032+34.271*Math.sin(a),778+68.8*Math.cos(a))
    }
    this.stadiumSeats=[field,rim]
  }
  stadiumWall(x,z,r=0){
    if(!this.stadiumSeats||x< -1071-r||x> -996+r||z<708-r||z>847+r)return false;
    return inPolygon(this.stadiumSeats,x,z)||
      r>0&&closest(this.stadiumSeats[1],x,z,true).dist<r
  }
  collide(x,z,r=.26){
    if(this.stadiumWall(x,z,r))return 'building';
    if(x>=-3025-r&&x<=-3017+r&&z>=719-r&&z<=721+r&&this.chamberlainWall(x,z,r))return 'wall';
    if(x<this.minX||z<this.minZ||z>this.maxZ)return 'boundary';
    if(x>this.maxX&&(!this.east||z<this.east.north||z>this.east.south||x>this.east.east))return 'boundary';
    if(this.floor(x,z)<.14)return 'lake';
    if(unionWall(x,z,r)||x> -116&&x< -97&&z>37&&z<56&&courtBlock(x,z,r))return 'wall';
    for(const o of this.solid.get(x,z)){
      if(o.type==='swimObject'&&!this.summerPiers)continue;
      if(o.rings){
        if(inPolygon(o.rings,x,z))return o.type;
        for(const p of o.rings)if(closest(p,x,z,true).dist<r)return o.type;
      } else if((x-o.x)**2+(z-o.z)**2<(r+o.r)**2)return o.type;
    }
    return null;
  }
  onWater(x,z){
    if(!this.water?.length)return false;
    return inPolygon(this.water[0],x,z)&&this.altitude(x,z)<.08&&!this.deck(x,z)
  }
  // Lazy because walking and biking do not need the lake navigation index.
  get waterways(){
    if(!this.water?.length)return null;
    if(!this.waterAccess||this.waterAccess.moorings!==this.moorings)
      this.waterAccess=new WaterAccess(this,Grid,inPolygon);
    return this.waterAccess
  }
  collideWater(x,z,r=paddleRadius){
    const area=this.waterways;
    return area?area.blocked(x,z,r):'shore'
  }
  findWater(x,z,r=berthRadius){
    return this.waterways?.transfer(x,z,true,r)??null
  }
  findLand(x,z,r=.46){
    return this.waterways?.transfer(x,z,false,r)??null
  }
  roadway(x,z){
    for(const r of this.street.get(x,z))if(r[0]!==5&&closest(r[4],x,z).dist<=r[1]*.5+.06)return r;
  }
  onLawn(x,z){
    if((x-hagenah.x)**2+(z-hagenah.z)**2<hagenah.apron**2)return false;
    if(onStateMall(x,z)||isShore(x,z)||this.altitude(x,z)<.42||this.roadway(x,z)||this.collide(x,z,.06))return false;
    for(const a of this.paved.get(x,z))if(inPolygon(a[1],x,z)){
      if(!this.islands.get(a)?.some(p=>inPolygon(p,x,z)))return false
    }
    return true;
  }
}

// The surface survey records the floor of the sloped service drive between
// Alumni Park and the Red Gym. Resolve the narrow retaining walls explicitly.
const west=93.4,east=101.4;
const road=z=>.31+clamp((z-80)/36)*2.29;
function top(side,z){
  return side===0?mix(4.8,2.72,Math.pow(clamp((z-82)/34),1.35)):mix(3.17,2.64,clamp((z-76)/23))
}
export function gradeDrive(w){
  const [x0,z0]=w.bounds;
  for(let z=74;z<=116;z+=2){
    for(let x=92;x<=102;x+=2){
      const y=z<80?mix(top(0,z),top(1,z),clamp((x-92)/10)):x===92?top(0,z):x===102?top(1,z):road(z);
      w.elevation[(z-z0)*w.cols*.5+(x-x0)*.5]=Math.round(100*y)
    }
  }
  for(let i=0;i<2;i++){
    for(let z=79;z<115;z+=.48)w.circle(i?east:west,z,.194,'wall')
  }
  for(let x=west;x<east;x+=.5)w.circle(x,80,.22,'wall')
}
export function driveFloor(x,z,y){
  if(z<78||z>116||x<92||x>102)return y;
  if(z<80)return Math.max(y,mix(top(0,z),top(1,z),(x-92)/10));
  if(x<west||x>east)return top(x<west?0:1,z);
  return road(z)
}
export const driveGrade={road,west,east,top};
