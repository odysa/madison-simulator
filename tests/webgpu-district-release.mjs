// A geometry can be replaced in place. In Three r188 its disposal does
// not remove the object from RenderObjects. Check the real store across
// streamed district retirement with shared drawing and shadow materials.
import assert from 'node:assert/strict';
import * as T from 'three/webgpu';
import {WorldStream} from '../src/stream.js';
import {makeStore} from './webgpu-release-driver.mjs';

const store=makeStore(),scene=new T.Scene(),camera=new T.PerspectiveCamera();
const contexts=[{buildKey:1},{buildKey:2}],lights=new T.EventDispatcher();
const paint=new T.MeshBasicNodeMaterial(),shadow=new T.MeshBasicNodeMaterial(),prototype=new T.BoxGeometry();
let destroyed=0,sharedDisposals=0,localDisposals=0,geometryDisposals=0;
for(const resource of [paint,shadow,prototype])resource.addEventListener('dispose',()=>sharedDisposals++);
function register(root){
  root.traverse(obj=>{
    if(!obj.isMesh)return;
    obj.addEventListener('dispose',()=>destroyed++);
    for(const [i,context] of contexts.entries())
      store.get(obj,i?shadow:obj.material,scene,camera,lights,context,null)
  });
  scene.add(root)
}
const sentinel=new T.Mesh(prototype,paint);
register(sentinel);
const resident=store._renderObjects.size;
assert.equal(resident,2);
const stream=Object.assign(Object.create(WorldStream.prototype),{
  active:new Map(),forests:new Map(),dirtyForests:new Set(),jobs:[],quality:1
});
for(let round=0;round<6;round++){
  for(let i=0;i<24;i++){
    const node=new T.Group();
    const building=new T.Mesh(new T.BoxGeometry(),paint);
    building.geometry.addEventListener('dispose',()=>geometryDisposals++);
    const crown=new T.InstancedMesh(prototype,paint,4);
    crown.userData.shared=true;
    crown.userData.dispose=()=>{crown.dispose();localDisposals++};
    node.add(building,crown);
    register(node);
    stream.active.set(i,{node});
    const forest=new T.Group();
    forest.add(new T.Mesh(new T.PlaneGeometry(),paint));
    register(forest);
    stream.forests.set(i,{node:forest})
  }
  for(let i=0;i<12;i++)stream.drop(i,stream.active.get(i));
  stream.clear();
  assert.deepEqual(scene.children,[sentinel]);
  assert.equal(store._renderObjects.size,resident,'Detached draws retained after streaming');
  assert.equal(destroyed,(round+1)*72);
  assert.equal(localDisposals,(round+1)*24);
  assert.equal(geometryDisposals,(round+1)*24);
  assert.equal(sharedDisposals,0)
}
console.log('6 district cycles, 432 retired meshes, 864 retired draws, 2 resident draws');
