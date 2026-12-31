import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {groundcover} from '../src/near-groundcover.js';
import {release} from '../src/mesh.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2),load('backdrop'));
const roots=[[-226,0,198,.7,.8,41,0xccffbb],[-227,0,198,.65,.9,42,0xe4ffcc]];
const a=new T.Group(),b=new T.Group(),material=new T.MeshBasicMaterial();
for(const g of [a,b]){
  groundcover(g,roots,w,-232,192,16,material,436);
  assert.equal(g.children.length,3);
  const ids=m=>Array.from({length:m.count},(_,i)=>[
    ...m.instanceMatrix.array.slice(i*16,i*16+16),...m.instanceColor.array.slice(i*3,i*3+3)
  ].join(',')).sort();
  const before=g.children.map(ids);
  g.userData.detail(-232-59,192);
  assert(g.children.some((m,i)=>m.count<before[i].length));
  g.userData.detail(-232,192);
  assert.deepEqual(g.children.map(ids),before);
  g.userData.detail(-232-59,192);
  assert(g.children.every(m=>m.visible));
  g.userData.detail(-232-64,192);
  assert(g.children.every(m=>!m.visible));
  g.userData.detail(-232,192);
}
let disposed=0;
for(const [i,m] of a.children.entries()){
  const ref=b.children[i],geom=m.geometry;
  assert.equal(geom,ref.geometry);
  assert.deepEqual(m.instanceMatrix.array,ref.instanceMatrix.array);
  assert.deepEqual(m.instanceColor.array,ref.instanceColor.array);
  assert(m.instanceMatrix.array.every(Number.isFinite));
  assert(geom.attributes.position.array.every(Number.isFinite));
  assert(geom.attributes.tile.array.every(t=>t===-i-1));
  assert(geom.index.count/3<140);
  if(!i)for(let k=0;k<m.count;k++){
    const [x,,z]=m.instanceMatrix.array.slice(k*16+12,k*16+15);
    assert(w.onLawn(x,z))
  }
  m.addEventListener('dispose',()=>disposed++);
  geom.addEventListener('dispose',()=>assert.fail('Shared geometry disposed'));
  console.log(m.name,m.count,geom.index.count/3)
}
release(a);release(b);assert.equal(disposed,3);
