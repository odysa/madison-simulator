import * as T from 'three/webgpu';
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
const originals=[];
for(const tree of trees){
  const [x,z,h]=tree;
  const ground=w.altitude(x,z),{wide,species}=identity(tree);
  const [wood,crown]=(await ezGrove(w,[tree],shaders,pack)).children;
  originals.push([wood,crown]);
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

// Validate each command against the original independent geometry. Shadow
// maps keep the full range even if rendered inside a culled camera draw.
const camera=new T.PerspectiveCamera(64,16/9,.065,11200);
camera.coordinateSystem=T.WebGPUCoordinateSystem;
camera.position.set(41.15,w.floor(41.15,30.75)+1.71,30.75);
camera.updateProjectionMatrix();
const shadow=new T.OrthographicCamera();
const totals=[];
for(const yaw of [341,365,90,180,270]){
  camera.rotation.set(-7*Math.PI/180,-yaw*Math.PI/180,0,'YXZ');
  camera.updateMatrixWorld();
  const f=new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
  let triangles=0,draws=0;
  for(const [layer,m] of group.children.entries()){
    const g=m.geometry,full=g.indirectOffset,args=g.indirect.array;
    assert.equal(args[full/4],g.index.count);
    m.onBeforeRender(null,{},camera);
    const visible=g.indirectOffset;
    m.onBeforeRender(null,{},shadow);
    assert.equal(g.indirectOffset,full);
    m.onAfterRender();
    assert.equal(g.indirectOffset,visible);
    const expected=[],selected=[];
    let begin=0;
    for(const pair of originals){
      const {boundingBox,index}=pair[layer].geometry;
      if(f.intersectsBox(boundingBox.clone().expandByScalar(.1)))expected.push([begin,begin+index.count]);
      begin+=index.count
    }
    for(const offset of visible){
      assert.equal(offset%20,0);
      const [count,instances,first,base,instance]=args.slice(offset/4,offset/4+5);
      assert.deepEqual([instances,base,instance],[1,0,0]);
      selected.push([first,first+count]);
      triangles+=count/3;
      draws++
    }
    const merged=[];
    for(const pair of expected){
      if(merged.at(-1)?.[1]===pair[0])merged.at(-1)[1]=pair[1];
      else merged.push(pair)
    }
    assert.deepEqual(selected,merged);
    m.onAfterRender();
    assert.equal(g.indirectOffset,full)
  }
  totals.push({yaw,triangles,draws})
}
assert(totals[0].triangles>0&&totals[0].triangles<group.children.reduce((n,m)=>n+m.geometry.index.count/3,0));
console.log(totals);
