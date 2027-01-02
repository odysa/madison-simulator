import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest,dist,RAD} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {Wildlife} from '../src/wildlife.js';
const w=new Campus(JSON.parse(gunzipSync(readFileSync('public/world/campus.gz'))),new Int16Array(gunzipSync(readFileSync('public/world/height.gz')).buffer));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{}},camera=new T.PerspectiveCamera(64,16/9,.075,11200);
const life=new Wildlife(scene,w,light);
if(!life.ducks.some(d=>d.raft.length>=4)||new Set(life.gulls.map(g=>g.loop)).size===life.gulls.length)throw Error('Missing groups');
let shore=Infinity,pier=Infinity,clearance=Infinity;
for(const {loop,raft} of life.ducks)for(const [,lane] of raft){
  for(let i=0;i<400;i++){
    const {x,z}=loop.at(i*loop.length/400,lane);
    if(w.altitude(x,z)>-.08||w.deck(x,z))throw Error('Mallard intersects land');
    shore=Math.min(shore,closest(w.water[0][0],x,z,true).dist);
    for(const p of w.piers)if(dist(x,z,p[0][0],p[0][1])<151)pier=Math.min(pier,closest(p[0],x,z,true).dist)
  }
}
for(const {loop,h,lane} of life.gulls){
  for(let i=0;i<400;i++){
    const {x,z}=loop.at(i*loop.length/400,lane);
    if(w.altitude(x,z)>-.08)throw Error('Gull passes over land');
    clearance=Math.min(clearance,h-2.01-w.floor(x,z))
  }
}
console.log('Minimum distances',{shore,pier,clearance});
console.log('triangles by LOD',life.birds.map(o=>o.mesh.geometry.index.count/3));
if(shore<1.1||pier<1.1||clearance<1)throw Error('Wildlife clearance');
let peak=0,draws=0,total=0,frames=0;
const views=PLACES.concat([{id:'dock',x:55,z:-26,pitch:-8,yaw:326},{id:'rocks',x:-1233,z:-1417,pitch:-14,yaw:101}]);
for(const {id,x,z,pitch,yaw} of views){
  camera.position.set(x,w.floor(x,z)+1.69,z);
  camera.rotation.set(pitch*RAD,-yaw*RAD,0,'YXZ');
  let high=0,n=0;
  for(let i=0;i<300;i++){
    const t=i*.317;
    life.update(camera,t,1/60,1);
    if(life.wakes.count>life.wakes.p.count)throw Error('Wake buffer overflow');
    let triangles=life.wakes.geometry.drawRange.count/3,calls=life.wakes.mesh.visible?1:0;
    for(const {mesh} of life.birds){
      if(!mesh.visible)continue;
      if(mesh.count>8||!mesh.instanceMatrix.array.every(Number.isFinite))throw Error('Invalid bird mesh');
      n+=mesh.count;calls++;triangles+=mesh.count*mesh.geometry.index.count/3
    }
    peak=Math.max(peak,triangles);draws=Math.max(draws,calls);high=Math.max(high,triangles);total+=triangles;frames++
  }
  if(n)console.log(id,'peak',high,'average birds',(n/300).toFixed(1))
}
console.log('peak triangles',peak,'peak calls',draws,'average triangles',Math.round(total/frames));
if(peak>4000||draws>9||!total)throw Error('Wildlife draw budget');
