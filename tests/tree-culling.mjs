// Verify the close-leaf budget against a camera with no angular culling.
// The tight bounds must still cover a camera step before stream refresh.
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {twigRadius} from '../src/leaf-range.js';
import {stand} from '../src/foliage.js';
import {registerTree,updateCanopy} from '../src/near-canopy.js';
import {PLACES} from '../src/places.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const mat={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
const pivot=new T.Vector3(0,.45,0),point=new T.Vector3();
// Exercise all six templates of each species, including the folded ones.
for(let species=0;species<3;species++){
  const group=new T.Group(),basis=[-1,0,0, 0,0,0, 0,1,0, 0,0,0, 0,0,0, 1,0,0];
  group.userData.folds=new T.Float32BufferAttribute(basis,3);
  const source=Array.from({length:6},(_,variant)=>({
    variant,shade:[1,1,1],offset:0,
    ...(variant<3?{m:new T.Matrix4()}:{root:[0,0,0]})
  }));
  registerTree(group,[0,0],species,source,mat);
  updateCanopy(new Map([[0,{lod:0,node:group}]]),0,0,2);
  assert.equal(group.children.length,6);
  for(const m of group.children){
    const {position,hinge}=m.geometry.attributes;
    assert.equal(hinge.count,position.count);
    for(const p of [position,hinge])for(let j=0;j<p.count;j++){
      point.fromBufferAttribute(p,j);
      assert(point.distanceToSquared(pivot)<.64**2,'Template needs larger culling bounds')
    }
  }
}
// A turn can change a few shoots while a hidden mesh still has writes
// pending from a previous update. Reusing a prefix needs no upload.
{
  const group=new T.Group(),xs=[1,5,2,7,3,8,4,9];
  const tips=xs.map(x=>({variant:0,shade:[x,1,1],m:new T.Matrix4().makeTranslation(x,2,0)}));
  registerTree(group,[0,0],0,tips,mat);
  updateCanopy(new Map([[0,{node:group,lod:0}]]),0,0,2);
  const [mesh]=group.children,{apply}=group.userData.detail[0];
  const attrs=[mesh.instanceMatrix,mesh.instanceColor];
  const gpu=attrs.map(a=>a.array.slice());
  for(const a of attrs)a.clearUpdateRanges();
  function draw(range,start,count,skip=false){
    const versions=attrs.map(a=>a.version);
    apply(range,false,null);
    const expected=xs.filter(x=>x<=range);
    assert.equal(mesh.count,expected.length);
    for(const [i,a] of attrs.entries()){
      const width=a.itemSize,offset=start*width,size=count*width;
      assert.equal(a.version,versions[i]+Number(count>0));
      assert.deepEqual(a.updateRanges,count?[{start:offset,count:size}]:[]);
      if(skip)continue;
      gpu[i].set(a.array.subarray(offset,offset+size),offset);
      a.clearUpdateRanges();
      assert.deepEqual(expected.map((_,k)=>gpu[i][width*k+(i?0:12)]),expected)
    }
  }
  draw(6,3,2,true);
  draw(2.5,1,4);
  draw(1.5,0,0);
  draw(2.5,0,0);
  draw(10,1,4);
  mesh.dispose()
}
const matrix=new T.Matrix4(),frustum=new T.Frustum(),ball=new T.Sphere();
const scan=new T.OrthographicCamera(-120,120,120,-120,-120,120);
function camera(p,quality,move=0,turn=0){
  const pos=scan.position;
  const phone=quality===0;
  const c=new T.PerspectiveCamera((phone?77:64)+(move?1.95:0),phone?9/16:16/9,.065,11200);
  c.position.copy(pos);
  c.position.x+=Math.cos(move)*1.424*(move?1:0);c.position.z+=Math.sin(move)*1.424*(move?1:0);
  c.position.y+=Math.sin(move*2)*.598;
  c.rotation.set(p.pitch*Math.PI/180,-p.yaw*Math.PI/180+turn,0,'YXZ');
  c.updateMatrixWorld(true);
  return c
}
for(const id of ['lakeshore','terrace'])for(const q of [0,1,2]){
  mat.u.highQuality.value=q;
  const pose=PLACES.find(p=>p.id===id),{x,z}=pose;
  scan.position.set(x,w.floor(x,z)+1.71,z);
  scan.updateMatrixWorld(true);
  const trees=w.trees.filter(t=>!t[3]&&Math.hypot(x-t[0],z-t[1])<37);
  const node=stand(trees,w,mat,0),stands=new Map([[0,{lod:0,node}]]);
  updateCanopy(stands,x,z,q,scan);
  const all=new Map();
  for(const m of node.children)if(m.isInstancedMesh){
    for(let j=0;j<m.count;j++){
      m.getMatrixAt(j,matrix);
      const key=m.id+'-'+m.userData.ids[j];
      all.set(key,{m:matrix.clone(),r:m.name==='Leaves'?13+3.6*q:twigRadius(q,1,m.name==='Low leaves')+1.897,count:m.geometry.index.count/3})
    }
  }
  const candidates=all.size;
  updateCanopy(stands,x,z,q,camera(pose,q));
  for(const m of node.children)if(m.isInstancedMesh){
    for(let j=0;j<m.count;j++)all.delete(m.id+'-'+m.userData.ids[j])
  }
  let examined=0;
  for(let j=1;j<=16;j++){
    const c=camera(pose,q,j*.47,j%2?.071:-.071);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
    for(const {m,r} of all.values()){
      point.setFromMatrixPosition(m);
      if(point.distanceTo(c.position)>r)continue;
      ball.center.copy(pivot).applyMatrix4(m);
      ball.radius=.64*m.getMaxScaleOnAxis()+.1;
      assert(!frustum.intersectsSphere(ball),'Live twig cut during a turn');
      ball.center.y*=-1;
      if(q>0)assert(!frustum.intersectsSphere(ball),'Reflected twig cut during a turn');
      examined++
    }
  }
  assert(examined>400&&all.size>candidates*.21);
  const omitted=[...all.values()].reduce((n,t)=>n+t.count,0);
  console.log(id,{q,candidates,offscreen:all.size,omittedTriangles:omitted,examined})
}
