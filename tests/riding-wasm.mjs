// Exercise the actual campus courses rather than a duplicate fixture for
// routing rules. The retained JS samples must survive another WASM job.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {People,lanePoint} from '../src/people.js';
import {RidingCourse} from '../src/life-riding.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const api=nativeKernels('riding');
let calls=0,traps=0,points=0,poses=0;
const wasm={...api,riding_path(...args){
  const p=api.riding_path(...args);
  if(++calls%9===1)api.memory.grow(1);
  return p
}};
function verify(path,rider,actual){
  const ref=new RidingCourse(path,rider,lanePoint);
  const next=new RidingCourse(path,rider,lanePoint,wasm);
  if(actual)assert.deepEqual(actual,ref);
  assert.deepEqual(next,ref);
  points+=ref.path.length;
  for(const t of [-.05,0,.11,1.3,ref.duration/2,ref.duration-.002,ref.duration,3.1*ref.duration]){
    assert.deepEqual(next.at(t),ref.at(t));
    poses++
  }
  assert.equal(next.startTime(rider.start),ref.startTime(rider.start));
  return ref
}
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.595,.686,.452).normalize(),u:{}};
const cam=new T.PerspectiveCamera(65,1.65,.073,10000);
const people=new People(scene,world,light);
const paths=new Set();
for(const [code,,,,p] of world.roads){
  if(code!==4||p.length<4)continue;
  const [x,z]=p;
  cam.position.set(x,world.floor(x,z)+1.62,z);
  people.update(cam,0,.02,1);
  for(const path of people.routes)if(path.circuit)paths.add(path)
}
for(const path of paths)verify(path,path.agents.find(a=>a.ride),path.circuit);
assert(paths.size>5);
assert.equal(calls,paths.size);

// Sharp corners, the Terrace lane squeeze and the seam of the loop.
const line=[];
let length=0;
for(const [x,z] of [[74,1],[67,0],[64,2],[60,2],[57,3],[56.998,2.98],[54,5],[3,4],[-5,2]]){
  const last=line.at(-1);
  if(last)length+=Math.hypot(x-last.x,z-last.z);
  line.push({x,z,s:length})
}
const path={line,length,shore:true},rider={ride:true,lane:.94,speed:4.58,start:6};
const ref=verify(path,rider);
for(const key of ['riding_line','riding_path']){
  const fail={...api,[key](){traps++;api.memory.grow(1);throw Error('trap')}};
  assert.deepEqual(new RidingCourse(path,rider,lanePoint,fail),ref);
  assert.deepEqual(new RidingCourse(path,rider,lanePoint,fail),ref)
}
assert.equal(traps,2);
assert.equal(calls,paths.size+1);
console.log({routes:paths.size,calls,traps,points,poses});
