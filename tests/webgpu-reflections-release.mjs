// Source districts and visitors can retire while their ray facets and
// opaque depth meshes are off-screen. Exercise r188's real render cache.
import assert from 'node:assert/strict';
import * as T from 'three/webgpu';
import {RayReflections} from '../src/webgpu/game-reflections.js';
import {makeStore} from './webgpu-release-driver.mjs';

const store=makeStore(),camera=new T.PerspectiveCamera(),lights=new T.EventDispatcher();
const u={rayReflection:{value:null},rayViewport:{value:new T.Vector4()}};
const pass=new RayReflections({light:{u},renderer:{backend:{}}});
const paint=new T.MeshBasicNodeMaterial(),geometry=new T.BoxGeometry();
const contexts=[{buildKey:1},{buildKey:2}];
let shared=0;
for(const resource of [paint,geometry])resource.addEventListener('dispose',()=>shared++);
function draw(mesh){
  pass.attach(pass.scene,mesh,paint);
  pass.attach(pass.opaque,mesh,pass.wall,pass.solids,true);
  for(const [scene,cache] of [[pass.scene,pass.proxies],[pass.opaque,pass.solids]]){
    const proxy=cache.get(mesh);
    assert.equal(proxy.parent,scene);
    assert.equal(proxy.geometry,mesh.geometry);
    assert.ok(proxy.matrix.equals(mesh.matrixWorld));
    for(const context of contexts)store.get(proxy,proxy.material,scene,camera,lights,context,null)
  }
}

const occupied=()=>store._renderObjects.size;
const sentinel=new T.Mesh(geometry,paint);
draw(sentinel);
assert.equal(occupied(),4);
for(let i=0;i<24;i++){
  const mesh=new T.Mesh(geometry,paint);
  mesh.position.set(i+1,0,-3);
  draw(mesh);
  const initial=pass.proxies.get(mesh);
  pass.scene.clear();pass.opaque.clear();
  mesh.rotation.y=.9;
  draw(mesh);
  assert.equal(pass.proxies.get(mesh),initial,'stable geometry must reuse its proxy');
  assert.equal(occupied(),8);
  mesh.geometry=new T.BoxGeometry();
  draw(mesh);
  assert.notEqual(pass.proxies.get(mesh),initial);
  assert.equal(occupied(),8,'geometry exchange must retire both old proxies');
  assert.equal(initial.parent,null);
  if(i%2){
    mesh.geometry.dispose();
    assert.equal(occupied(),4,'geometry retirement must release draws without source disposal');
    mesh.dispose()
  }else{
    pass.scene.clear();pass.opaque.clear();
    mesh.dispose();
    assert.equal(occupied(),4,'source retirement must release draws without geometry disposal');
    mesh.geometry.dispose()
  }
  assert.equal(pass.solids.has(mesh)||pass.proxies.has(mesh),false);
  assert.equal(pass.scene.children.length+pass.opaque.children.length,0);
  assert.equal(occupied(),4,'offscreen disposal must release both cache entries')
}
pass.release();
assert.equal(occupied(),0,'disabling ray tracing must retire cached proxies');
assert.equal(pass.solids.has(sentinel)||pass.proxies.has(sentinel),false);
draw(sentinel);
assert.equal(occupied(),4);
pass.dispose();
assert.equal(occupied(),0,'shutdown must release both caches');
assert.equal(shared,0,'shared source geometry and materials must outlive the proxies');
console.log('Retired both reflection passes across 24 mesh exchanges, disable, re-enable and shutdown');
