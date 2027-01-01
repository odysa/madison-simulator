import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {Player} from '../src/player.js';
import {building} from '../src/architecture.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const worker=openDistrict(structuredClone(districtSeed(w)));
const opening=w.stadiumField;
function oldHit(x,z,r){
  w.stadiumField=null;
  try{return w.collide(x,z,r)}finally{w.stadiumField=opening}
}
const seats=[[-1035,709],[-1028,709.5],[-1049,844.3],[-1061,836],[-1063,828],[-1064.5,829]];
const ray=new T.Raycaster(),material=new T.MeshBasicMaterial({side:T.DoubleSide});
let detail;
for(let lod=0;lod<3;lod++){
  const batch=new Batch(),copy=new Batch();
  for(const [b,world] of [[batch,w],[copy,worker]])
    building(b,world.buildings.find(b=>b[0]===-21128419),world,lod);
  for(const k of ['pos','idx','tile','col','ns','uv'])assert.deepEqual(copy[k],batch[k]);
  const mesh=batch.mesh(material);
  if(!lod)detail=mesh;
  // The north entrance ramp must meet the turf before it starts climbing.
  // Look just above the turf through the middle and both concrete cheeks.
  if(lod<2)for(const dx of [-1.89,-1.7,-1.5,-1,0,1,1.5,1.7,1.89]){
    const x=-1032+dx,z=709.2+Math.abs(dx)*2.5/13,ground=w.floor(x,z);
    ray.set(new T.Vector3(x,ground+.2,712),new T.Vector3(0,0,-1));
    const wall=ray.intersectObject(mesh,false)[0];
    assert(wall&&wall.point.z>706,'light leak under north entrance '+[lod,dx]);
    if(Math.abs(dx)>1.6){
      assert(Math.abs(wall.point.z-z)<.002,'open cheek '+[lod,dx]);
      continue
    }
    for(const Z of [z-.005,708.3,706]){
      ray.set(new T.Vector3(x,9,Z),new T.Vector3(0,-1,0));
      const ramp=ray.intersectObject(mesh,false)[0];
      assert(ramp&&(Z===706?ramp.point.y>ground+.3:ramp.point.y<=ground),
        'disconnected ramp '+[lod,dx,Z])
    }
  }
  for(const [x,z] of seats){
    assert.equal(oldHit(x,z,.219),null);
    assert.equal(w.collide(x,z,.219),'building');
    // The south box front and floor are intentionally omitted at LOD 2.
    if(lod===2&&z>843.962)continue;
    ray.set(new T.Vector3(x,15,z),new T.Vector3(0,-1,0));
    const hit=ray.intersectObject(mesh,false)[0];
    assert(hit&&hit.point.y>w.floor(x,z)+.2,'missing stand '+[x,z,lod])
  }
}
// Clear approaches, the field and both tunnels. The previous elliptical
// bowl would incorrectly obstruct the two points on the northeast arc.
for(const [x,z] of [[-1032,778],[-1146,826],[-1032,708.6],[-1032,844],[-1060,844.3],
  [-1056,844.3],[-1013.3934,718.6066],[-1012.8934,718.6066],[-997.9,778]])
  assert.equal(w.collide(x,z,.33),null,[x,z].join(','));
let changed=0,solid=0;
const s={mode:'walk'},walker=new Player(w,s,{step(){},ring(){}},()=>{});
for(let x=-1071;x<=-996;x+=.5)for(let z=708;z<=845;z+=.5){
  if(!w.stadiumWall(x,z,.219)||oldHit(x,z,.219))continue;
  changed++;
  walker.relocate({x,z,yaw:0,pitch:0});
  assert.equal(w.collide(s.x,s.z,.219),null,'trapped pin '+[x,z]);
  // At the margin a shoulder meets the wall before the centre does.
  if(!w.stadiumWall(x,z,0))continue;
  ray.set(new T.Vector3(x,15,z),new T.Vector3(0,-1,0));
  assert(ray.intersectObject(detail,false).length,'invisible obstacle '+[x,z]);
  solid++
}
assert(solid>800&&changed>solid);
for(const mode of ['walk','bike','recumbent'])for(const hz of [20,60,120]){
  const r=mode==='walk'?.219:mode==='bike'?.302:.33;
  for(const [x,z] of seats){
    Object.assign(s,{x,z,mode,yaw:0,pitch:0,foot:w.floor(x,z)});
    walker.tick(1/hz);
    assert.equal(w.collide(s.x,s.z,r),null)
  }
  walker.relocate({x:-1049,z:841,yaw:180,pitch:0});
  walker.keys.add('KeyW');walker.keys.add('ShiftLeft');
  for(let i=0;i<hz*2;i++){
    walker.tick(1/hz);
    assert.equal(w.collide(s.x,s.z,r),null)
  }
  assert(s.z>843&&s.z<843.962-r);
  walker.stop()
}
console.log({relocated:changed,verifiedSurfaces:solid})
