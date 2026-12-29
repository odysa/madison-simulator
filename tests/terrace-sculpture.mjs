// Test camera submission and ray coverage without a WebGL context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {Terrace} from '../src/terrace.js';
import {followSun} from '../src/light-grid.js';
import {buildField} from '../src/ray-bvh.js';

// Only the Vite worker URL needs a stand-in. Run the actual selection
// code and the worker's BVH builder on this thread.
const hooks=registerHooks({load:(url,ctx,next)=>url.endsWith('?worker&url')?
  {format:'module',source:"export default ''",shortCircuit:true}:next(url,ctx)});
const {nearbyGeometry}=await import('../src/ray-world.js');
hooks.deregister();
const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{},compact:true};
const terrace=new Terrace(scene,w,light),root=terrace.root;
const art=root.getObjectByName('Alumni Park sculpture'),g=art.geometry;
assert(art.material.isShaderMaterial&&!art.material.transparent);
assert.equal(art.material.uniforms,light.u);
assert(art.frustumCulled&&g.boundingSphere.radius<1.5);
assert.equal(w.collide(92,12.5),'monument');
assert.equal(w.solid.get(92,12.5).filter(o=>o.type==='monument'&&o.x===92&&o.z===12.5).length,1);
const triangles=g.index.count/3;
// Allow the sculpted face, folded sleeves and book bindings, but keep
// the statue indexed, within its culling volume, in a single draw call.
assert(triangles>0&&triangles<=16384);
assert.equal(g.groups.length,0);
const v=new T.Vector3();
for(const attr of Object.values(g.attributes)){
  assert.equal(attr.count,g.attributes.position.count);
  assert(attr.array.every(Number.isFinite))
}
for(let i=0;i<g.attributes.position.count;i++){
  assert(g.boundingSphere.distanceToPoint(v.fromBufferAttribute(g.attributes.position,i))<1e-5);
  assert(Math.abs(v.fromBufferAttribute(g.attributes.normal,i).length()-1)<1e-4)
}
assert(g.index.array.every(i=>i<g.attributes.position.count));
function submitted(camera){
  if(!root.visible)return [];
  camera.updateMatrixWorld();
  const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  return root.children.filter(o=>o.visible&&(o.material===light.solid||o.material===art.material)&&camera.layers.test(o.layers)&&f.intersectsObject(o))
}
const phone=new T.PerspectiveCamera(77,390/812,.065,11200);
const {x,z,pitch,yaw}=PLACES.find(p=>p.id==='terrace');
terrace.update(x,z);
scene.updateMatrixWorld();
phone.position.set(x,w.floor(x,z)+1.71,z);
phone.rotation.set(pitch*RAD,-yaw*RAD,0,'YXZ');
const start=submitted(phone);
assert.equal(start.length,1);
assert(!start.includes(art));
// No duplicate vertices left in the stage and seat wall mesh.
const p=start[0].geometry.attributes.position;
for(let i=0;i<p.count;i++)assert(Math.hypot(p.getX(i)-92,p.getZ(i)-12.5)>1);
phone.fov=10;phone.updateProjectionMatrix();phone.lookAt(g.boundingSphere.center);
const photo=submitted(phone);
assert(photo.includes(art),'Full sculpture in a telephoto view');
assert.equal(photo.length,start.length+1);

function collect(){
  const known=new Set();
  scene.traverse(o=>{if(o.geometry&&o!==art)known.add(o.geometry.id)});
  return nearbyGeometry({scene,light,terrace,lake:{}},phone.position,32,known)
}
assert(!collect().keys.includes(g.id),'Distant compact ray field skips the sculpture');
terrace.update(90,7);
phone.position.set(90,w.floor(90,7)+1.71,7);
phone.lookAt(90,phone.position.y,-20);
assert(!submitted(phone).includes(art));
// Facing away must still allow the sculpture to cast shadows and
// appear in the reflection of a nearby window.
const shadow=new T.OrthographicCamera(-36,36,36,-36,1,270);
shadow.layers.set(1);
for(const sun of [[.654203,.601815,.458079],[-.863976,.275637,.421389]]){
  followSun(shadow,{width:1536,height:1536},new T.Vector3(...sun).normalize(),90,0,9,140);
  assert(submitted(shadow).includes(art))
}
const {added,bytes}=collect();
assert(bytes<448*1024,'Budget for a single local ray copy');
assert.equal(added.length,1);assert.equal(added[0].id,g.id);
assert.equal(added[0].kind,'solid');
assert(buildField(added,phone.position.toArray(),24000,32).histogram.solid>0);
terrace.update(-500,50);terrace.update(90,7);
assert(root.visible&&art.visible&&art.parent===root&&art.geometry===g);
console.log({culledAtStart:triangles,extraCallsInView:photo.length-start.length,rayBytesSkippedAtStart:bytes});
