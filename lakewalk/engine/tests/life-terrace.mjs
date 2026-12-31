import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,PI,dist} from '../src/geo.js';
import {CampusLife} from '../src/life.js';
import {Terrace} from '../src/terrace.js';
import {lanePoint} from '../src/people.js';
import {onTread} from '../src/waterfront.js';

const w=new Campus(JSON.parse(gunzipSync(readFileSync('public/world/campus.gz'))),new Int16Array(gunzipSync(readFileSync('public/world/height.gz')).buffer));
const light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.76,.715,.114).normalize(),u:{}};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1.65,.073,10000);
new Terrace(scene,w,light);
const life=new CampusLife(scene,w,light),people=life.people;
function frame(x,z,t,q){
  camera.position.set(x,w.floor(x,z)+1.65,z);
  camera.rotation.set(-.13,-3.85,0,'YXZ');
  life.update(camera,t,1/60,q)
}
frame(38,6,0,1);
const terrace=people.routes.filter(p=>p.shore||p.plaza);
assert.equal(terrace.length,2);
let samples=0;
for(const path of terrace){
  const a=path.agents[0];
  const length=2*(path.length+PI*a.lane);
  let prev=null;
  for(let t=0;t<length;t+=.04){
    const pt=lanePoint(path,a,t),{x,z,dx,dz}=pt;
    if(x< -47||x>144)continue;
    assert.ok(!people.clearance.blocked(x,z,dx,dz,a),'blocked path '+x+', '+z);
    if(prev&&t-prev.t<.05)assert.ok(dist(x,z,prev.x,prev.z)<.075,'jump at '+x+', '+z);
    prev={x,z,t};samples++
  }
}

for(const q of [0,1,2]){
  const occupied=new Set();
  for(let t=0;t<180;t+=.26){
    const [x,z]=t<60?[38,6]:t<90?[45.5,4]:t<120?[42.1,24.5]:t<150?[24.2,3.7]:[60,9];
    frame(x,z,t,q);
    const visible=[...people.active.values()].filter(a=>a.mesh.visible);
    assert.equal(visible.length*54,people.shadows.g.drawRange.count);
    const seated=visible.filter(a=>a.seated&&dist(a.x,a.z,x,z)<23);
    assert.equal(seated.length*6,people.shadows.tables.g.drawRange.count);
    for(const a of visible){
      const p=a.mesh.position;
      if(p.x<8||p.x>64||p.z>39)continue;
      const world=(id,h,z)=>new T.Vector3(0,h,z).applyMatrix4(a.matrices[id]).applyMatrix4(a.mesh.matrix);
      if(a.seated){
        occupied.add(a.style);
        const seat=world('body',-.102,0);
        assert.ok(Math.abs(seat.y-p.y-.463)<.01);
        assert.ok(w.terraceSeats.some(s=>s.seats.some(([x,z])=>dist(p.x,p.z,x,z)<.002)));
        if(a.coffee)assert.ok(Math.abs(world('pedal',-.062,0).y-p.y-.763)<.008)
      }else{
        assert.ok(!onTread(p.x,p.z));
        assert.ok(!w.terraceSeats.some(s=>s.seats.some(([x,z])=>dist(p.x,p.z,x,z)<.637)))
      }
      for(const side of ['lshoe','rshoe']){
        const ankle=world(side,-.082,0);
        assert.ok(ankle.y>=w.floor(ankle.x,ankle.z)-.036,'buried foot at '+ankle.x+', '+ankle.z)
      }
    }
  }
  console.log('Quality',q,'seated',occupied.size);
  assert.ok(occupied.size>=5)
}
// Check the actual high-detail hand geometry, including fingertips.
for(const guest of people.terrace.agents.filter(a=>a.seated)){
  frame(guest.x,guest.z-1.69,12,2);
  const actor=people.active.get(guest);
  assert.equal(actor.detail,2);
  const {joint,position}=actor.mesh.geometry.attributes;
  const fingers=new T.Vector3();
  for(const [index,key] of [[7,'lfore'],[12,'rfore']]){
    const matrix=new T.Matrix4().multiplyMatrices(actor.mesh.matrix,actor.matrices[key]);
    let bottom=Infinity;
    for(let i=0;i<joint.count;i++){
      if(joint.getX(i)!==index||position.getY(i)<.28)continue;
      fingers.fromBufferAttribute(position,i).applyMatrix4(matrix);
      if(dist(fingers.x,fingers.z,actor.tableX,actor.tableZ)<.519){
        bottom=Math.min(bottom,fingers.y-actor.mesh.position.y-.763)
      }
    }
    assert.ok(bottom>-.003,'hand intersects the table');
    if(guest.coffee&&index===7)assert.ok(bottom<.003,'coffee hand floats above table')
  }
}
console.log(samples,'unobstructed path samples. Seat, foot, hand and shadow checks passed.')

