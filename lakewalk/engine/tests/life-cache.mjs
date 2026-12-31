import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD} from '../src/geo.js';
import {People} from '../src/people.js';
import {PLACES} from '../src/places.js';
import {Terrace} from '../src/terrace.js';

const w=new Campus(JSON.parse(gunzipSync(readFileSync('public/world/campus.gz'))),new Int16Array(gunzipSync(readFileSync('public/world/height.gz')).buffer));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.595,.686,.452).normalize(),u:{}};
new Terrace(scene,w,light);
const people=new People(scene,w,light),camera=new T.PerspectiveCamera(65,1.65,.073,10000);
const bytes=g=>g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0);
const models=()=>new Set(people.geometry.values());
const refs=()=>new Set([...people.group.children.map(m=>m.geometry),...[...people.active.values()].map(a=>a.mesh.geometry)]);
const disposed=new Set(),loaded=new Set();
function watch(g){
  if(loaded.has(g))return;
  loaded.add(g);
  g.addEventListener('dispose',()=>{
    assert.ok(!refs().has(g),'disposed model still attached to an actor');
    assert.ok(!disposed.has(g),'disposed same model twice');
    disposed.add(g)
  })
}
function check(){
  const kept=models(),pinned=refs();
  let used=0;
  for(const g of kept){
    assert.ok(!disposed.has(g),'disposed model returned to cache');
    watch(g);used+=bytes(g)
  }
  assert.equal(used,people.geometryBytes);
  assert.ok(used<=people.geometryLimit||[...kept].every(g=>pinned.has(g)));
  for(const g of pinned)assert.ok(kept.has(g),'missing pinned geometry')
}

// Deliberately force a tiny cache. Retain a revisited model over an older
// one and exhaust the budget with multiple invisible instances sharing it.
const budget=people.geometryLimit;
const person=style=>({style,scale:1,ride:false,speed:1.34});
const a=people.model(person(2),0),b=people.model(person(3),0);
people.model(person(2),0);check();
people.geometryLimit=bytes(a)+82400;
people.model(person(4),0);
assert.ok(disposed.has(b)&&!disposed.has(a),'incorrect LRU ordering');
const first=people.outfit(person(2),0),second=people.outfit(person(2),0);
assert.equal(first.mesh.geometry,second.mesh.geometry);
first.mesh.visible=second.mesh.visible=false;
people.active.set(first,first);
people.group.remove(first.mesh);
people.geometryLimit=0;
people.trimModels();check();
assert.ok(!disposed.has(a),'shared model evicted');
people.active.delete(first);people.trimModels();check();
assert.ok(!disposed.has(a),'invisible mesh lost its geometry');
people.group.remove(second.mesh);people.trimModels();check();
assert.ok(disposed.has(a));
people.geometryLimit=budget;
const fresh=people.model(person(2),0);
assert.notEqual(fresh,a);
check();

let cumulative=0;
for(const detail of [0,1,2])for(const ride of [false,true])for(let style=0;style<24;style++){
  const g=people.model({...person(style),ride},detail);
  cumulative+=bytes(g);check()
}
assert.ok(people.geometryBytes<cumulative*.31);
let seconds=0;
for(const q of [0,1,2])for(const place of PLACES){
  const {x,z,yaw,pitch}=place;
  camera.position.set(x,w.floor(x,z)+1.62,z);
  camera.rotation.set(pitch*RAD,-yaw*RAD,0,'YXZ');
  for(let i=0;i<9;i++){
    seconds+=.46;people.update(camera,seconds,.046,q);check()
  }
}
const mib=n=>(n/1048576).toFixed(2)+' MiB';
console.log('All walking and cycling variants',mib(cumulative),'resident after campus tour',mib(people.geometryBytes),'limit',mib(budget));
people.geometryLimit=0;
camera.position.set(100000,0,100000);
people.update(camera,seconds+4,.02,2);check();
assert.equal(people.geometryBytes,0);
assert.equal(disposed.size,loaded.size);
console.log(disposed.size,'models safely retired. Shared actors, LRU eviction, byte accounting and reload passed.');

