import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,inflate} from '../src/geo.js';
import {ezGrove} from '../src/webgpu/ez-grove.js';
import {identity} from '../src/foliage.js';

const load=id=>gunzipSync(readFileSync('public/world/'+id+'.gz'));
const h=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
w.setPiers(true);
const trees=w.trees.filter(([x,z])=>Math.hypot(x-41,z-30)<42);
const shaders={leaves:{},textured:{}};
const asset=readFileSync('src/webgpu/ez-grove.bin.gz');
const pack=await inflate(new Response(asset));
const group=await ezGrove(w,trees,shaders,pack);
assert.equal(group.userData.ezTrees,trees.length);
assert.equal(group.children.length,2);
for(const [i,mesh] of group.children.entries()){
  assert.equal(mesh.material,i?shaders.leaves:shaders.textured);
  assert(mesh.castShadow&&mesh.receiveShadow);
  const {index,attributes:a}=mesh.geometry;
  for(const attr of Object.values(a)){
    assert.equal(attr.count,a.position.count);
    assert(attr.array.every(Number.isFinite));
  }
  assert(index.array.every(j=>j<a.position.count));
}
for(const tree of trees){
  const [x,z,h]=tree;
  const ground=w.altitude(x,z),{wide,species}=identity(tree);
  const [wood,crown]=(await ezGrove(w,[tree],shaders,pack)).children;
  wood.geometry.computeBoundingBox();
  crown.geometry.computeBoundingBox();
  assert(Math.abs(wood.geometry.boundingBox.min.y-ground+.1)<.001);
  assert(Math.abs(crown.geometry.boundingBox.max.y-ground-h)<.001);
  assert(crown.geometry.boundingBox.min.y-ground>2.4);
  const {position:p,tile}=crown.geometry.attributes;
  let radius=0;
  for(let i=0;i<p.count;i++){
    radius=Math.max(radius,Math.hypot(p.getX(i)-x,p.getZ(i)-z));
    assert.equal(Math.floor((tile.getX(i)-61)/3),species);
  }
  assert(Math.abs(radius-wide)<.001);
}
console.log({trees:trees.length,bytes:asset.length,triangles:group.children.reduce((n,m)=>n+m.geometry.index.count/3,0)});
