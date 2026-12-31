// Run with node tests/district-geometry.mjs. Geometry, doorway projection
// and pedestrian continuity. No renderer, external data or GPU required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,dist} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {STAIR,GLASS} from '../src/landmark-surfaces.js';
import {building} from '../src/architecture.js';
import {streetFrontages} from '../src/building-reveals.js';
import {academicDoors} from '../src/directory-doors.js';
import {rises} from '../src/district-roofs.js';
import {decks} from '../src/district-parking.js';
import {districtStyles} from '../src/district-materials.js';
import {labBase,arcade,underLab} from '../src/district-arcade.js';
import {morgridgePiers,levyPiers,alongJohnson,kronEntries,kronPositions} from '../src/district-ground.js';
import {gym,farm,upper,lower,lateral,henry,plaza} from '../src/district-climbs.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));
// The district worker passes a reduced environment to the building modules.
const env={altitude:(x,z)=>w.altitude(x,z),floor:(x,z)=>w.floor(x,z),street:w.street};
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),ray=new T.Raycaster();
const models=new Map();
const sideDoors=new Set([37749300,37727228]);
const focus=new Set([1543013592,295708135,-18849422,49982700,38856039,37748615,39201160,39015616,37749302,39201161,38953076,1391651477,1531310168]);
const budget=[0,0,0];
let count=0,doors=0,walked=0,treads=0;
for(const b of w.buildings){
  // The Extension Building and Hamel Music Center have separate
  // street-specific exteriors. Their directory stops remain valid.
  const id=b[0],portal=id!==101606150&&id!==484383229&&academicDoors[id];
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
    if(site){
      const tris=m.idx.length/3;
      budget[lod]+=tris;
      assert(tris>0&&tris<=[9800,2540,1500][lod],b[1]+' LOD '+lod+' '+tris);
      assert(m.tile.every(t=>t> -48||t< -59),b[1]+' tile collision');
      if(kronEntries[id]||id===37965212)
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
    if(!lod&&(focus.has(id)||sideDoors.has(id)))models.set(id,m.mesh(mat));
    if(!lod&&portal){
      // A door has handles and several real panes very close to its
      // anchor. A flat wall, or a stale fallback on a second elevation,
      // must not pass this check.
      // The Henry Mall anchor is on the original roof outline.
      const [x,z]=id===38953076?farm.point(0,-3.818):entry;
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
for(const [x,z] of [[-751.94,276.62],[-157.44,-1.74],[-262.7,-37.4],[-265.3,-36.2]])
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
// Door approaches from the directory, and a covered cut-through.
walk(.37,[-217.8,-24.6],[-225.021,-25.21]);
walk(.37,[-589.51,476.23],[-586.212,474.56]);
walk(.37,[-81.42,566.5],[-91.684,565.7]);
walk(.37,alongJohnson(51.36,48.24),alongJohnson(51.36,41.64));
walk(.37,alongJohnson(5.61,-1.5),alongJohnson(5.61,11.348),alongJohnson(-1.384,11.348));
for(const p of [...levyPiers,...morgridgePiers])assert(w.collide(...p,.34),'missing pier '+p);
for(const [id,x,z,dx,dz] of [
  [37749300,-103.942,40.48,0,-1],
  [37727228,-520.103,157.81,-1,0],
  [1531310168,-91.187,565.196,-1,0],
  [1531310168,...alongJohnson(51.862,42.18),0,-1],
  [1391651477,-586.798,475.045,1,0],
]){
  const hit=cast(id,[x,w.floor(x,z)+1.673,z],[dx,0,dz],1.37);
  assert.equal(hit.tile,GLASS,'door glazing '+id);
  near(hit.depth,.998,.106,'door setback')
}
console.log({count,doors,budget,walked,treads});
