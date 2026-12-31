// node tests/house-entries.mjs
// Compare actual treads, the moving walker and a worker's reduced site data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {Player} from '../src/player.js';
import {building} from '../src/architecture.js';
import {PICKETS,STREET_BRICK} from '../src/landmark-surfaces.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const worker=openDistrict(structuredClone(districtSeed(w)));
const near=(a,b)=>assert(Math.abs(a-b)<.0001,a+' vs '+b);
const s={mode:'walk'},walker=new Player(w,s,{step(){}},()=>{});
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const ray=new T.Raycaster();
let porch,crown;
for(const id of [442675605,439630183]){
  for(const lod of [0,1,2]){
    const a=new Batch(),b=new Batch();
    building(a,w.buildings.find(b=>b[0]===id),w,lod);
    building(b,worker.buildings.find(b=>b[0]===id),worker,lod);
    for(const key of ['pos','idx','tile','col','ns','uv'])assert.deepEqual(a[key],b[key]);
    assert(a.pos.every(Number.isFinite));
    if(id===442675605){
      if(!lod)porch=a.mesh(material);
      if(lod<2)for(let i=0;i<a.tile.length;i++){
        if(a.tile[i]===PICKETS)assert.equal(w.collide(a.pos[3*i],a.pos[3*i+2],.02),'wall')
      }
      continue
    }
    // Preserve the original location and silhouette. No corner of the flue
    // may miss the actual crown, even when the roof is simplified.
    const cap=[];
    for(let i=0;i<a.tile.length;i++){
      const [x,y,z]=a.pos.slice(3*i,3*i+3);
      if(a.tile[i]===STREET_BRICK&&y>34.9)cap.push([x,y,z]);
    }
    assert.equal(cap.length,12);
    const mesh=a.mesh(material);
    for(const [x,y,z] of cap){
      near(Math.abs(x+1350.379),.36);near(y,35.0536);near(Math.abs(z-510.65),.36);
      ray.set(new T.Vector3(x,34.8,z),new T.Vector3(0,-1,0));
      const roof=ray.intersectObject(mesh,false).find(v=>v.point.y<34);
      assert(roof,'missing roof beneath chimney');
      near(roof.point.y,33.0536)
    }
    if(crown)assert.deepEqual(cap,crown);
    crown=cap
  }
}
function checkContact(x,z){
  ray.set(new T.Vector3(x,24,z),new T.Vector3(0,-1,0));
  const hit=ray.intersectObject(porch,false)[0];
  assert(hit,'missing tread');
  near(hit.point.y,w.floor(x,z))
}
for(let i=0;i<=20;i++){
  const x=-3024.21+i*.09;
  for(const z of [718.61,718.82,718.9,719.14,719.17,719.48,720.1])checkContact(x,z)
}
for(let i=0;i<52;i++)checkContact(-3023.96+i*.12,720.05);
assert.equal(w.collide(-3022.08,719.23),'wall');
assert.equal(w.collide(-3024.55,720),'wall');
assert.equal(w.collide(-3017.15,720),'wall');
for(const x of [-3025,-3016.92])near(w.floor(x,720),w.altitude(x,720));
const go=(yaw,dt,done)=>{
  walker.stop();s.yaw=yaw;walker.keys.add('KeyW');
  const heights=new Set();
  for(let i=0;i<Math.ceil(2/dt);i++){
    walker.tick(dt);
    if(s.z>718.595)heights.add(s.foot.toFixed(4));
    if(done())break
  }
  walker.stop();return [...heights]
};
for(const dt of [1/20,1/60,1/120]){
  walker.relocate({x:-3023.34,z:717,yaw:180,pitch:-5});
  const climb=go(180,dt,()=>s.z>=720);
  assert.equal(climb.length,2);near(s.foot,23.11);
  for(let frame=0;frame<120;frame++)walker.tick(dt);
  near(walker.eye,24.82);
  go(90,dt,()=>s.x>=-3021.1);
  assert(s.x>=-3021.1);near(s.foot,23.11);
  go(270,dt,()=>s.x< -3024.55);
  assert(s.x> -3024.55&&s.x< -3024.25);
  go(90,dt,()=>s.x>=-3023.4);
  go(0,dt,()=>s.z<718.49);
  assert(s.z<718.49);near(s.foot,w.altitude(s.x,s.z));
  // Approaching the platform from the lawn cannot bypass the stairs.
  for(const [x,z,yaw,blocked] of [
    [-3025.2,720,90,()=>s.x< -3024.55],
    [-3016.5,720,270,()=>s.x> -3017.15],
    [-3021,718.4,180,()=>s.z<719.23]
  ]){
    walker.relocate({x,z,yaw,pitch:-5});
    go(yaw,dt,()=>!blocked());
    assert(blocked());near(s.foot,w.altitude(s.x,s.z))
  }
}
console.log('Chamberlain motion and tread contact, North Prospect chimney, three LODs and worker parity passed.');
