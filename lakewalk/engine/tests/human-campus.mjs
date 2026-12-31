import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,dist} from '../src/geo.js';
import {People,lanePoint} from '../src/people.js';
import {Terrace} from '../src/terrace.js';
import {PLACES} from '../src/places.js';
import assert from 'node:assert/strict';

const w=new Campus(JSON.parse(gunzipSync(readFileSync('public/world/campus.gz'))),
  new Int16Array(gunzipSync(readFileSync('public/world/height.gz')).buffer));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.68,.60,.46),u:{}};
new Terrace(scene,w,light);
const people=new People(scene,w,light);
const camera=new T.PerspectiveCamera(65,1.4,.06,1000);
const tests=[
 ['lakeshore',-966250,36.5],['lakeshore',-966251,8],
 ['bascom',2387816,53.5],['bascom',2387819,7.5],
 ['avenue',5719582,95],['avenue',5719581,9],
 ['terrace',498752,62],['terrace',614142,16.5]
];
const sole=(actor,id,z)=>new T.Vector3(0,-.082,z).applyMatrix4(actor.matrices[id]).applyMatrix4(actor.mesh.matrix);
const stats=[];
for(const [name,seed,near] of tests){
 const site=PLACES.find(p=>p.id===name);
 people.lastX=Infinity;
 camera.position.set(site.x,w.floor(site.x,site.z)+1.61,site.z);
 camera.rotation.set(site.pitch*Math.PI/180,-site.yaw*Math.PI/180,0,'YXZ');
 people.update(camera,0,1/60,1);
 const p=people.routes.find(p=>p.agents.some(a=>a.seed===seed));
 assert.ok(p);
 const agent=p.agents.find(a=>a.seed===seed);
 people.routes=[{...p,agents:[agent]}];
 const prior={};
 let buried=0,hover=0,maxSpeed=0,slip=0,contact=0,passed=0,miss=0,height=0,prev;
 const fps=60;
 for(let j=-6*fps;j<6*fps;j++){
   const t=near+j/fps;
   const {x,z,dx,dz}=lanePoint(p,agent,agent.start+t*agent.speed);
   const d=4;
   people.lastX=x;people.lastZ=z;
   camera.position.set(x+dz*d,w.floor(x,z)+1.61,z-dx*d);
   camera.lookAt(x,w.floor(x,z)+.93,z);
   people.update(camera,t,1/fps,1);
   const actor=people.active.get(agent);
   if(!actor?.mesh.visible){miss++;prev=null;continue}
   const center=actor.mesh.position;
   const head=actor.matrices.head.elements[13]*agent.scale+center.y;
   if(prev!=null)maxSpeed=Math.max(maxSpeed,Math.abs(head-prev)*fps);
   prev=head;
   passed++;
   let gap=1;
   for(const id of ['lshoe','rshoe']){
     const heel=sole(actor,id,-.069),toe=sole(actor,id,.193);
     const a=heel.y-w.floor(heel.x,heel.z),b=toe.y-w.floor(toe.x,toe.z);
     const h=Math.min(a,b);
     gap=Math.min(gap,h);buried=Math.min(buried,h);
     height=Math.max(height,h);
     const grounded=h<.003;
     const old=prior[id];
     let travelled=0;
     if(grounded&&old?.grounded){
       const pt=a<b?heel:toe,prev=a<b?old.heel:old.toe;
       travelled=old.travelled+dist(pt.x,pt.z,prev.x,prev.z);
       slip=Math.max(slip,travelled)
     }
     if(grounded)contact++;
     prior[id]={grounded,heel,toe,travelled}
   }
   hover=Math.max(hover,gap);
 }
 const round=x=>Number(x.toFixed(4));
 stats.push({name,style:agent.style,grip:people.active.get(agent)?.walk?.grip,passed,miss,buried:round(buried),
   hover:round(hover),slip:round(slip),height:round(height),
   duty:round(contact/(2*passed)),headSpeed:round(maxSpeed)})
}
console.table(stats);
for(const row of stats){
  assert.equal(row.miss,0);
  assert.ok(row.buried>-.003&&row.hover<.003,'foot contact on '+row.name);
  assert.ok(row.slip<.007,'planted foot travel on '+row.name);
  assert.ok(row.duty>.55&&row.duty<.65);
  assert.ok(row.headSpeed<.93,'vertical motion on '+row.name)
}
