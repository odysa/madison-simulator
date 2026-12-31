// node tests/human-visitor-budget.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {Campus,RAD} from '../src/geo.js';
import {CampusLife} from '../src/life.js';
import {PLACES} from '../src/places.js';
import {Terrace} from '../src/terrace.js';
const read=key=>gunzipSync(readFileSync(new URL('../public/world/'+key+'.gz',import.meta.url)));
const bytes=read('visitors');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(read('height').buffer));
const scene=new T.Scene(),light={
  solid:new T.ShaderMaterial(),sun:new T.Vector3(.654,.602,.458).normalize(),u:{},
  visitors:decodeVisitors(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
};
new Terrace(scene,w,light);
const life=new CampusLife(scene,w,light);
const {people}=life,camera=new T.PerspectiveCamera(65,1.65,.073,10000);
const frustum=new T.Frustum(),vp=new T.Matrix4(),retired=new Set(),watched=new Set();
let dropped=0;
function observe(actor){
  if(actor.observed)return;
  actor.observed=true;
  actor.visitor.shader.addEventListener('dispose',()=>dropped++);
  watched.add(actor.visitor.shader);
}
for(const source of light.visitors.values())for(const g of [source.geometry,source.distant])
  g.addEventListener('dispose',()=>assert.fail('static library disposed'));
const results=[];
for(const quality of [0,1,2]){
  let total=0,rides=0,peak=0,maxDraw=0,crowd=0,invalid=0;
  const elapsed=[];
  for(const {x,z,yaw,pitch} of PLACES){
    camera.position.set(x,w.floor(x,z)+1.69,z);
    camera.rotation.set(pitch*RAD,-yaw*RAD,0,'YXZ');
    camera.updateMatrixWorld(true);
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(let t=0;t<=60;t+=1.5){
      const start=performance.now();
      life.update(camera,t,.018,quality);
      if(t>0)elapsed.push(performance.now()-start);
      const {shadows}=people;
      let tris=(shadows.g.drawRange.count+shadows.tables.g.drawRange.count)/3;
      let calls=1+Number(shadows.tables.mesh.visible),actors=0;
      scene.updateMatrixWorld(true);
      for(const a of people.active.values()){
        if(!a.mesh.visible)continue;
        observe(a);
        assert(a.mesh.geometry===(a.close?a.source.geometry:a.source.distant));
        if(a.props)assert(!retired.has(a.props.geometry));
        for(const m of a.visitor.pose)assert(m.elements.every(Number.isFinite));
        total++;
        if(a.ride)rides++;
        const block=w.collide(a.mesh.position.x,a.mesh.position.z,.15);
        if(block&&!(a.seated&&block==='table'))invalid++;
        a.mesh.traverseVisible(obj=>{
          if(!frustum.intersectsObject(obj))return;
          calls++;actors++;tris+=obj.geometry.index.count/3
        })
      }
      crowd=Math.max(actors,crowd);
      life.street.group.traverseVisible(obj=>{
        if(!obj.isMesh||!frustum.intersectsObject(obj))return;
        tris+=obj.geometry.index.count/3;calls++
      });
      peak=Math.max(peak,tris);maxDraw=Math.max(maxDraw,calls);
      for(const model of people.geometry.values())if(!model.userData.observed){
        model.userData.observed=true;
        model.addEventListener('dispose',()=>retired.add(model))
      }
    }
  }
  elapsed.sort((a,b)=>a-b);
  results.push({quality,total,rides,invalid,peak,maxDraw,crowd,
    medianMs:+elapsed[elapsed.length>>1].toFixed(3),
    p95Ms:+elapsed[Math.floor(.95*elapsed.length)].toFixed(3),
    accessoryKiB:Math.ceil(people.geometryBytes/1024)})
}
console.table(results);
for(const row of results){
  assert(row.total>1000&&row.rides>30);
  assert.equal(row.invalid,0);
  assert(row.maxDraw<62&&row.crowd<=42);
  assert(row.accessoryKiB<12288)
}
people.geometryLimit=0;
camera.position.set(100000,1,100000);
people.update(camera,92,.016,2);
assert.equal(people.geometryBytes,0);
assert.equal(dropped,watched.size);
console.log('Retired',dropped,'actor materials and',retired.size,'accessory geometries without releasing shared models.')
