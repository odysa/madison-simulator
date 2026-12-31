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
const near=(a,b)=>assert(Math.abs(a-b)<.0001,a+' vs '+b);
const material=new T.MeshBasicMaterial(),ray=new T.Raycaster();
const orig=[-1013.3934,718.6066],old=w.stadiumSeats;
function collisionBefore(x,z,r){
  w.stadiumSeats=null;
  try{return w.collide(x,z,r)}finally{w.stadiumSeats=old}
}
for(let lod=0;lod<3;lod++){
  const batch=new Batch(),copy=new Batch();
  for(const [b,world] of [[batch,w],[copy,worker]])
    building(b,world.buildings.find(b=>b[0]===-21128419),world,lod);
  for(const k of ['pos','idx','tile','col','ns','uv'])assert.deepEqual(copy[k],batch[k]);
  const mesh=batch.mesh(material);
  for(const dx of [0,.5]){
    const x=orig[0]+dx,z=orig[1];
    assert.equal(collisionBefore(x,z,.219),null);
    assert.equal(w.collide(x,z,.219),'building');
    ray.set(new T.Vector3(x,10,z),new T.Vector3(0,-1,0));
    const hit=ray.intersectObject(mesh,false)[0];
    assert(hit);near(hit.point.y,dx?6.76975:6.59278);
    near(w.floor(x,z),5.04)
  }
  // A ray through each facet at knee height must see the front, including
  // from inside the field when backface culling is enabled.
  for(let i=0;i<48;i++){
    const edge=t=>[34.271*Math.sin(t*Math.PI/24),68.8*Math.cos(t*Math.PI/24)];
    const [u,v]=edge(i),[U,V]=edge(i+1),x=(u+U)/2-1032,z=(v+V)/2+778;
    const outward=new T.Vector3(v-V,0,U-u).normalize();
    ray.set(new T.Vector3(x,5.65,z).addScaledVector(outward,-.5),outward);
    const wall=ray.intersectObject(mesh,false)[0];
    assert(wall,'facet '+i);near(wall.distance,.5);
    for(const r of [.219,.302,.33]){
      const hit=d=>w.collide(x-outward.x*d,z-outward.z*d,r);
      assert.equal(hit(r-.002),'building');
      assert.equal(hit(r+.002),collisionBefore(x-outward.x*(r+.002),z-outward.z*(r+.002),r))
    }
  }
  mesh.geometry.dispose()
}
for(let x=-1150;x<=-920;x+=2)for(let z=640;z<=920;z+=2){
  if(x>=-1071&&x<=-996&&z>=707&&z<=848)continue;
  assert.equal(w.collide(x,z,.33),collisionBefore(x,z,.33))
}
for(const [x,z] of [[-1032,778],[-1016,719],[-1146,826],[-1032,728],[-1032,828]])
  assert.equal(w.collide(x,z,.46),null);
for(const mode of ['walk','bike','recumbent'])for(const hz of [20,60,120]){
  const s={mode},walker=new Player(w,s,{step(){}},()=>{});
  const radius=mode==='walk'?.219:mode==='bike'?.302:.33;
  for(const [x,z] of [orig,[-1063,844],[-1004,844],[-997.9,778]]){
    assert.equal(collisionBefore(x,z,radius),null);
    assert.equal(w.collide(x,z,radius),'building');
    const pin={x,z,yaw:90,pitch:-5};
    walker.relocate(pin);
    assert.equal(w.collide(s.x,s.z,radius),null);
    Object.assign(s,pin);walker.tick(1/hz);
    assert.equal(w.collide(s.x,s.z,radius),null)
  }
  walker.relocate({x:-1016,z:719,yaw:90,pitch:0});
  walker.keys.add('KeyW');walker.keys.add('ShiftLeft');
  for(let j=0;j<2*hz;j++){
    walker.tick(1/hz);assert.equal(w.collide(s.x,s.z,radius),null)
  }
  assert(s.x> -1015.7)
}
console.log('Camp Randall: 48 wall faces at all three LODs, worker parity, old pins, field and approaches clear.');
