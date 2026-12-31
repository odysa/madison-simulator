import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {People} from '../src/people.js';

const w=new Campus(JSON.parse(gunzipSync(readFileSync('public/world/campus.gz'))),new Int16Array(gunzipSync(readFileSync('public/world/height.gz')).buffer));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.595,.686,.452).normalize(),u:{}};
const camera=new T.PerspectiveCamera(65,1.65,.073,10000);
const people=new People(scene,w,light);
const circuits=new Set();
for(const [code,,,,p] of w.roads){
  if(code!==4||p.length<4)continue;
  const [x,z]=p;
  camera.position.set(x,w.floor(x,z)+1.62,z);
  people.update(camera,0,.02,1);
  for(const {circuit} of people.routes)if(circuit)circuits.add(circuit)
}
let samples=0,error=0,peakYaw=0;
for(const c of circuits){
  const dt=.05;
  let p=c.at(0);
  const end=c.at(c.duration);
  assert.ok(Math.hypot(p.x-end.x,p.z-end.z)<.001,'loop seam');
  for(let time=dt;time<c.duration+dt;time+=dt){
    const q=c.at(time);
    const speed=(q.travel-p.travel)/dt;
    const measured=Math.hypot(q.x-p.x,q.z-p.z)/dt;
    const acceleration=(q.speed-p.speed)/dt;
    assert.ok(q.speed>=.60&&q.speed<=4.581&&speed>.5,'reversing or speeding');
    assert.ok(acceleration>=-2.41&&acceleration<=1.75,'sudden change of velocity');
    const yaw=Math.abs(Math.atan2(q.dx*p.dz-q.dz*p.dx,q.dx*p.dx+q.dz*p.dz))/dt;
    assert.ok(yaw<3,'offset lane doubles back near '+q.x+', '+q.z);
    assert.ok(Math.abs(q.steering)<.71&&Math.abs(q.lean)<.22,'excessive steering');
    assert.ok(q.steering*q.lean>=0,'leaning away from turn');
    peakYaw=Math.max(peakYaw,yaw);
    error=Math.max(error,Math.abs(measured-speed));
    p=q;samples++
  }
}
assert.ok(circuits.size&&samples>10000);
assert.ok(error<.09,'wheel slip exceeds 9 cm/s');
console.log(circuits.size,'cycleways',samples,'samples. Peak turn',peakYaw.toFixed(2),'rad/s. Speed error',error.toFixed(3),'m/s.');

