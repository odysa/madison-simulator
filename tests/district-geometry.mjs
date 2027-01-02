import {doors as morgridgeDoors} from '../src/morgridge-place.js';
import {ecbId,northDoor} from '../src/ecb-site.js';
// Run with node tests/district-geometry.mjs. Geometry, doorway projection
// and pedestrian continuity. No renderer, external data or GPU required.
import {checkMedicalCenter} from './district-medical-center.mjs';
import {checkLanding,checkLandings} from './academic-landings.mjs';
import {checkAcademicWalks} from './academic-walks.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,dist} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {STAIR,GLASS,PAVING} from '../src/landmark-surfaces.js';
import {building} from '../src/architecture.js';
import {streetFrontages} from '../src/building-reveals.js';
import {academicDoors} from '../src/directory-doors.js';
import {weeksId,museumDoor} from '../src/weeks-site.js';
import {loftsId,artEntrance} from '../src/art-lofts-site.js';
import {rises} from '../src/district-roofs.js';
import {apartments} from '../src/district-apartments.js';
import {decks} from '../src/district-parking.js';
import {districtStyles} from '../src/district-materials.js';
import {labBase,arcade,underLab} from '../src/district-arcade.js';
import {watersPoint} from '../src/district-waters-site.js';
import {mills,chemistryId} from '../src/chemistry-site.js';
import {morgridgePiers,levyPiers,alongJohnson,kronEntries,kronPositions} from '../src/district-ground.js';
import {checkStrips} from './district-strips.mjs';
import {checkChildrens} from './district-childrens.mjs';
import {middletonId,entrance,lobby} from '../src/district-middleton-site.js';
import {checkMiddleton} from './district-middleton.mjs';
import {checkDeluca} from './district-deluca.mjs';
import {checkRennebohm} from './district-rennebohm.mjs';
import {checkHeights} from './district-heights.mjs';
import {checkNielsen} from './district-nielsen.mjs';
import {gym,farm,upper,lower,lateral,henry,plaza} from '../src/district-climbs.js';

// A buried footing stays hidden at every ground resolution. The two
// ends alone can miss a dip at the diagonal or a coarse tile vertex.
{
  const slab=(height,p)=>{
    const batch=new Batch();
    const district={street:{get:()=>[]},altitude:height};
    const b=[0,null,null,0,8,2,[p]];
    apartments(batch,b,district,1,'heights');
    return batch.tile.filter(t=>t===10).length/4
  };
  const rectangle=[-16,-16,-16,16,16,16,16,-16];
  assert.equal(slab(()=>.5,rectangle),0);
  assert.equal(slab(()=>-.2,rectangle),4);
  assert.equal(slab((x,z)=>x===0&&z===16?-.2:.5,rectangle),1);
  // At z=9 only the 16 m grid includes the low point in the edge.
  assert.equal(slab((x,z)=>x===0&&z===0?-2:.5,[-16,9,-16,18,16,18,16,9]),1);
  // x+z=16 crosses a coarse triangle at (8,8). Neither endpoint lies
  // on a low part of that grid, and none of the finer cells meet it.
  assert.equal(slab((x,z)=>x+z===16&&x*z===0?-.09:.5,[7,7,7,9,9,9]),1)
}

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));
// The district worker passes a reduced environment to the building modules.
const env={altitude:(x,z)=>w.altitude(x,z),floor:(x,z)=>w.floor(x,z),street:w.street};
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),ray=new T.Raycaster();
const pharmacy=[];
const models=new Map(),community=[],office=[],deluca=[],nielsen=[];
const center=[];
const medical=new Map([[107463303,[]],[870590652,[]]]);
const sideDoors=new Set([37749300,37727228,37751511]);
const focus=new Set([56997838,1543013592,295708135,-18849422,49982700,38856039,37748615,39201160,39015616,37749302,39201161,38953076,1391651477,1531310168]);
const fitted=new Set([-19566386,37516020,37550804,37550805,37550807,37550815,37723613,37749296,
  37862323,38019749,38019750,38263368,38342302,38855397,38855398,38856041,
  38856046,38953056,38953057,38953058,38953059,39015619,39015620,39015624,
  39201158,56997837,60320800,103242254,103321356,139958463,172980983,172992066,
  173499562,173506603,490171328,870590639]);
const budget=[0,0,0];
let count=0,doors=0,walked=0,treads=0;
for(const b of w.buildings){
  // The Extension Building uses a separate street-specific exterior.
  const id=b[0],portal=id!==101606150&&academicDoors[id];
  const site=focus.has(id)||rises[id]||decks[id]||districtStyles.has(id);
  if(!site&&!portal&&!sideDoors.has(id))continue;
  let entry;
  if(site)count++;
  if(portal){
    const {entry:i,front}=streetFrontages(b[6][0],env,portal);
    assert.equal(i,2*portal[2],b[1]+' directory wall');
    assert(Number.isFinite(front[4])&&dist(...portal.slice(0,2),front[0],front[1])<.032,
      b[1]+' rejected directory anchor');
    entry=front;doors++
  }
  for(let lod=0;lod<(site?3:1);lod++){
    const m=new Batch();
    building(m,b,env,lod);
    if(!lod&&fitted.delete(id))checkLanding(w,id,entry,m);
    if(site){
      const tris=m.idx.length/3;
      budget[lod]+=tris;
      checkStrips(id,m,lod);
      assert(tris>0&&tris<=[9800,2540,1500][lod],b[1]+' LOD '+lod+' '+tris);
      assert(m.tile.every(t=>t> -48||t< -59),b[1]+' tile collision');
      if(kronEntries[id]||id===37965212||id===173710620||id===173710621||id===38953112)
        assert(m.tile.some(t=>t%0.25===.0625),b[1]+' missing rubble finish');
      if(id===39015616)
        assert(m.tile.includes(9.125),b[1]+' missing mosaic finish');
      assert.equal(m.pos.length,m.tile.length*3,b[1]);
      assert.equal(m.uv.length,m.tile.length*2,b[1]);
      for(const k of ['pos','ns','uv','tile'])assert(m[k].every(Number.isFinite),b[1]+' '+k);
      assert(m.idx.every(i=>Number.isInteger(i)&&i>=0&&i<m.tile.length),b[1]+' indices');
      for(let i=0;i<m.ns.length;i+=3)assert(
        m.ns[i]**2+m.ns[i+1]**2+m.ns[i+2]**2>.95,b[1]+' zero normal'
      )
    }
    if(id===-19566386)center.push(m.mesh(mat));
    if(medical.has(id))medical.get(id).push(m.mesh(mat));
    if(id===107463313)pharmacy.push(m.mesh(mat));
    if(id===37516023)deluca.push(m.mesh(mat));
    if(id===36969789)community.push(m.mesh(mat));
    if(id===38064535)nielsen.push(m.mesh(mat));
    if(id===middletonId)office.push(m.mesh(mat));
    if(!lod&&(focus.has(id)||sideDoors.has(id)))models.set(id,m.mesh(mat));
    if(!lod&&portal){
      // A door has handles and several real panes very close to its
      // anchor. A flat wall, or a stale fallback on a second elevation,
      // must not pass this check.
      // These doors sit behind the mapped roof outline.
      const [x,z]=id===38953076?farm.point(0,-3.818):id===chemistryId?[mills.x,mills.z]:
        id===middletonId?[entrance[0],lobby.south]:id===weeksId?museumDoor:
        id===loftsId?artEntrance:id===ecbId?northDoor:entry;
      const Y=id===38953076?henry.h:w.altitude(x,z),{tile,pos}=m;
      let n=0;
      for(let k=0;k<tile.length;k++){
        const i=k*3;
        if(tile[k]===GLASS&&Math.hypot(pos[i]-x,pos[i+2]-z)<1.9&&
          pos[i+1]>Y-.16&&pos[i+1]<Y+3.14)n++
      }
      assert(n>=4,'door hidden or missing at '+[id,b[1],n])
    }
  }
}
assert(count>=300&&doors>85);
// Check that the paved approaches reach all 20 stair doors.
for(const b of w.buildings.filter(b=>kronEntries[b[0]])){
  const id=b[0],entry=kronEntries[id];
  const p=b[6][0],i=entry[0]*2,j=(i||p.length)-2,dx=p[j]-p[i],dz=p[j+1]-p[i+1],a=Math.hypot(dx,dz);
  kronPositions(id,a).forEach((u,k)=>{
    for(let d=.52;d<entry[k+1];d+=.42){
      assert(!w.onLawn(p[i]+(dx*u-dz*d)/a,p[i+1]+(dz*u+dx*d)/a),'lawn at '+b[1])
    }
  })
}
for(const [x,z] of [[-751.94,276.62],[-157.44,-1.74],[-262.7,-37.4],[-265.3,-36.2],[-915,-80.85],[-975.2,-62.2],[-915.2,-36]])
  assert(!w.onLawn(x,z),'lawn across a landing '+[x,z]);
assert(budget.every((n,k)=>n<[390000,60000,33000][k]),'district triangles '+budget);

const near=(a,b,eps=.015,label='')=>assert(Math.abs(a-b)<=eps,label+' '+a+' vs '+b);
function cast(id,o,d,far){
  ray.set(new T.Vector3(...o),new T.Vector3(...d).normalize());
  ray.far=far;
  const mesh=models.get(id),hit=ray.intersectObject(mesh,false)[0];
  assert(hit,'missing surface '+[id,...o]);
  return {tile:mesh.geometry.attributes.tile.getX(hit.face.a),y:hit.point.y,depth:hit.distance}
}
function walk(r,...points){
  let old;
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[c,d]=points[i],n=Math.ceil(Math.hypot(c-a,d-b)/.071);
    for(let j=0;j<=n;j++){
      const x=a+(c-a)*j/n,z=b+(d-b)*j/n,y=w.floor(x,z);
      assert.equal(w.collide(x,z,r),null,'blocked '+[x,z]);
      if(old!=null)near(y,old,.055,'vertical jump at '+[x,z]);
      old=y;walked++
    }
  }
}
function stairs(frame,f,at){
  for(let j=0;j<=f.n;j++){
    for(const s of [-.36,0,.36]){
      const k=(j+s)/f.n;
      if(k<=.001||k>=.999)continue;
      const [x,z]=frame.point(...at(f.l+(f.r-f.l)*k)),y=w.floor(x,z);
      const hit=cast(frame===farm?38953076:39201161,[x,y+.137,z],[0,-1,0],.317);
      assert.equal(hit.tile,STAIR,'tread '+[x,z]);
      near(hit.y,f.h+(f.g-f.h)*j/f.n,.004,'tread');
      near(y,hit.y,.081,'eye height');
      assert(w.altitude(x,z)<hit.y-.001,'terrain above tread '+[x,z]);
      assert(!w.onLawn(x,z),'grass on tread '+[x,z]);treads++
    }
  }
}
for(const s of [-1,1]){
  walk(.41,gym.point(0,.797),gym.point(0,10.11),gym.point(s*5.671,10.11),gym.point(s*5.671,18.594));
  stairs(gym,lateral,u=>[s*u,10.11]);stairs(gym,lower,v=>[s*5.671,v]);
  assert(w.collide(...gym.point(s*3.111,5.61),.31),'missing handrail');
  assert(w.collide(...farm.point(s*2.007,-.707),.31),'missing column')
}
stairs(gym,upper,v=>[0,v]);
walk(.41,farm.point(0,-3.361),farm.point(0,5.539));
stairs(farm,henry,v=>[0,v]);
for(const v of [1.81,2.66,3.57]){
  walk(.41,underLab(-3.72,v),underLab(35.79,v));
  for(let u=.78;u<31.51;u+=1.49){
    const [x,z]=underLab(u,v),y=w.floor(x,z);
    near(y,arcade.deck,.004,'covered walk');
    near(cast(37749302,[x,y+.314,z],[0,-1,0],.62).y,y,.013,'slab');
    const roof=cast(37749302,[x,y+1.77,z],[0,1,0],2.01);
    assert(roof.depth>1.046,'headroom '+[u,v])
  }
}
assert(w.collide(labBase[0],labBase[1],.18),'Hasler lower wall');
assert(w.collide(...underLab(12.43,.74),.29),'Hasler railing');
walk(.39,[-265.613,-32.542],[-260.73,-34.60],[-257.21,-36.13],[-225.05,-34.05],[-222.50,-33.82]);
// Waters' upper Observatory Drive entrance. Follow the two ordinary
// doors, the bridge around the east corner and the lower path beside it.
for(const r of [.219,.342]){
  walk(r,[-582.5,42.7],[-568.9,43.9],[-563.3,44.6],[-554.8,46.6],[-549.9,48.4]);
  walk(r,[-554.8,46.6],[-554.7,44.6],[-559.7,36.5],[-560,31.9]);
  walk(r,[-558.1,33.7],[-548.3,34.6],[-548.7,39.1]);
  walk(r,[-568.9,43.9],[-568.2,33.02]);
  for(const u of [-3.857,3.857]){
    walk(r,watersPoint(u,12),watersPoint(u,.54));
    for(let v=.55;v<11;v+=.22)assert(!w.onLawn(...watersPoint(u,v)))
  }
}
for(const [u,v] of [[-3.857,1],[3.857,1],[7.784,-.4]]){
  const [x,z]=watersPoint(u,v);
  assert.equal(cast(37751511,[x,28.414,z],[.08766,0,-.99615],1.34).tile,GLASS)
}
for(const [x,z] of [[-559.97,31.97],[-559.7,36.5],[-557.2,40.55],[-554.83,44.42]]){
  const slab=cast(37751511,[x,27.3,z],[0,-1,0],1.08);
  assert.equal(slab.tile,PAVING);
  near(slab.y,w.floor(x,z),.005,'Waters ramp')
}
assert(w.floor(-557.2,40.55)>w.altitude(-557.2,40.55)+1);
assert(w.floor(-558.1,33.7)<24.22,'lower side path');
assert.equal(w.collide(-572.78,36.91,.15),'furniture');
assert.equal(w.collide(...watersPoint(9.673,3.619),.13),'railing');
assert.equal(w.collide(...watersPoint(-5.934,6.8),.18),'wall');
// The three paths under the glazed gallery at East Campus Mall.
for(const path of [
  [[78.7,334.9],[78.3,355.1],[78,370.6],[78,371.5]],
  [[68.2,356.1],[68.1,370.4]],
  [[86.5,356.6],[86.2,368]],
])walk(.41,...path);
for(const x of [68.2,72.4,78.2,86.37])for(const z of [357.325,363.215,369.44]){
  const h=cast(295708135,[x,w.floor(x,z)+1.674,z],[0,1,0],6.13);
  assert(h.depth>4.775,'Chazen clearance '+[x,z])
}
walk(.41,[78.7,334.9],[87.493,334.851]);
walk(.41,[48.604,312.64],[48.601,317.276]);
walk(.41,[262.37,741.6],[262.44,772.291]);
// Veterans Memorial Plaza. Check the whole flight from Monroe Street.
walk(.37,[-908.09,890.2],[-908.09,857.1],[-885.94,857.1],[-885.94,846.911]);
for(let i=0;i<=plaza.n;i++){
  const z=plaza.l+(plaza.r-plaza.l)*i/plaza.n;
  const y=w.floor(-908,z);
  const hit=cast(1543013592,[-908,y+.137,z],[0,-1,0],.327);
  near(hit.y,y,.029,'Kellner stair');treads++
}
assert(w.collide(-888,868.71,.27),'Kellner deck boundary');
for(let k=3;k<25;k++){
  const t=(k+.47)/28,x=-917.571+60.711*t;
  const underside=cast(1543013592,[x,25.11,846.691],[0,1,0],8);
  near(underside.y,24.166+7.814*(1-(t*2-1)**2),.014,'Kellner eaves')
}
// Engineering Hall. Keep both the new directory approach under the
// northern clerestory and the earlier route to the west door.
walk(.37,[-841.1,518.1],[-841.1,535.5]);
walk(.37,[-903,533.6],[-841.1,533.6],[-841.1,535.5]);
walk(.37,[-940.31,606.65],[-918.87,606.86]);
for(const [x,z,dx,dz] of [[-841.1,535.5,0,1],[-919.1,607.06,1,0],[-864.8,535.55,0,1]]){
  const hit=cast(56997838,[x,w.floor(x,z)+1.61,z],[dx,0,dz],2.6);
  assert.equal(hit.tile,GLASS,'Engineering Hall door at '+[x,z])
}
for(let z=518.5;z<535;z+=.5){
  const y=w.floor(-841.1,z);
  near(cast(56997838,[-841.1,y+.19,z],[0,-1,0],.23).y,y,z>520&&z<524?.149:.077,'Engineering Hall approach')
}
const engineering=w.buildings.find(b=>b[0]===56997838);
for(const x of [-873,-855,-837,-819]){
  const pt=cast(56997838,[x,engineering[3]+33,540],[0,-1,0],14);
  near(pt.y-engineering[3],22.3,.15,'Engineering Hall silver crown')
}
// Door approaches from the directory, and a covered cut-through.
walk(.37,[-217.8,-24.6],[-225.021,-25.21]);
walk(.37,[-589.51,476.23],[morgridgeDoors[0].x,morgridgeDoors[0].z]);
for(const {x,z,yaw} of morgridgeDoors){
  const a=yaw*Math.PI/180,dx=Math.sin(a),dz=-Math.cos(a);
  const hit=cast(1391651477,[x-.45*dz,w.floor(x,z)+1.67,z+.45*dx],[dx,0,dz],2);
  assert.equal(hit.tile,GLASS,'Morgridge entrance '+yaw);
  near(hit.depth,1.598,.09,'Morgridge door setback '+yaw)
}
walk(.37,[-81.42,566.5],[-91.684,565.7]);
walk(.37,alongJohnson(51.36,48.24),alongJohnson(51.36,41.64));
walk(.37,alongJohnson(5.61,-1.5),alongJohnson(5.61,11.348),alongJohnson(-1.384,11.348));
for(const p of [...levyPiers,...morgridgePiers])assert(w.collide(...p,.34),'missing pier '+p);
for(const [id,x,z,dx,dz] of [
  [37749300,-103.942,40.48,0,-1],
  [37727228,-520.103,157.81,-1,0],
  [1531310168,-91.187,565.196,-1,0],
  [1531310168,...alongJohnson(51.862,42.18),0,-1],
]){
  const hit=cast(id,[x,w.floor(x,z)+1.673,z],[dx,0,dz],1.37);
  assert.equal(hit.tile,GLASS,'door glazing '+id);
  near(hit.depth,.998,.106,'door setback')
}
checkRennebohm(w,pharmacy);
checkDeluca(w,deluca);
checkHeights(w,community);
checkNielsen(w,nielsen);
checkChildrens(w,medical);
checkMedicalCenter(w,center,walk);
checkAcademicWalks(w);
checkMiddleton(w,office);
assert.equal(fitted.size,0,'untested landings '+[...fitted]);
checkLandings(w);
console.log({count,doors,budget,walked,treads});
