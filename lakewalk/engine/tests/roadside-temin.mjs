// Check Willow Creek geometry, grade, collision clearance and draw budget.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {creekSpans,spanGrade} from '../src/campus-surfaces.js';
import {SurfaceBridges} from '../src/creek.js';
const asset=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=asset('height');
const w=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene();
const b=new SurfaceBridges(scene,new T.ShaderMaterial(),w);
const o=creekSpans[0];
const count=m=>m.geometry.index.count/3;
const visible=()=>[...b.active.values()].reduce((a,m)=>a+count(m),0);
assert(b.update(o.x,o.z,2));
const mesh=b.active.get(o);
assert(mesh.isMesh&&mesh.userData.depth?.isShaderMaterial);
assert(mesh.material.fragmentShader.includes('litAt('));
assert.equal(mesh.children.length,0);
const g=mesh.geometry;
const byTile=new Map();
for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
const {position:p,tile,normal,tint}=g.attributes;
for(let i=0;i<p.count;i++){
  const x=p.getX(i)-o.x,z=p.getZ(i)-o.z,y=p.getY(i)-spanGrade(o,x);
  const id=tile.getX(i);
  const arr=byTile.get(id)||[];
  arr.push([x,y,z,tint.getX(i)]);byTile.set(id,arr);
  assert(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.8);
  if(id===6)assert(Math.abs(y)<.0002);
  if(Math.abs(z)<2.53&&Math.abs(x)<o.l)assert(y<.058,'geometry in the path');
}
for(let i=0;i<g.index.count;i+=3){
  const a=new T.Vector3().fromBufferAttribute(p,g.index.getX(i));
  const b=new T.Vector3().fromBufferAttribute(p,g.index.getX(i+1));
  const c=new T.Vector3().fromBufferAttribute(p,g.index.getX(i+2));
  assert(b.sub(a).cross(c.sub(a)).lengthSq()>1e-16,'collapsed triangle');
}
for(const side of [-1,1]){
  const balusters=byTile.get(5).filter(([,,z])=>side*z>0);
  const caps=byTile.get(2).filter(([,,z])=>side*z>0);
  const divisions=[-4.388,-2.217,0,2.217,4.388];
  for(let i=1;i<divisions.length;i++){
    const rings=balusters.filter(([x,y])=>Math.abs(.545-y)<.0002&&x>divisions[i-1]&&x<divisions[i]);
    assert.equal(rings.length,7*6,'seven six-sided balusters per bay');
  }
  assert(Math.max(...caps.map(([,y])=>y))>1.114);
  assert(Math.max(...caps.map(([x])=>x))<5.43);
  for(let u=-o.l+.22;u<o.l-.22;u+=.04){
    const x=o.x+u,z=o.z+side*o.r;
    assert.equal(w.collide(x,z,.219),'railing');
    assert.equal(w.collide(x,z-side*.41,.31),null);
    assert(Math.abs(w.floor(x,o.z)-spanGrade(o,u))<1e-7);
  }
}
const scarlet=byTile.get(60).filter(([x,y,z,r])=>x<0&&z<0&&r>.55&&y>.3);
const litter=[...byTile].filter(([id])=>id>=48&&id<60).reduce((n,[,a])=>n+a.length/4,0);
assert(scarlet.length>100&&litter>400);
let peak=0;
for(let q=0;q<=2;q++)for(const dir of [-1,1]){
  for(let j=-185;j<=185;j+=1.75){
    b.update(o.x,o.z+j*dir,q);
    peak=Math.max(peak,visible());
    const current=b.active.get(o);
    if(current)assert.equal(current.material,mesh.material);
  }
}
b.update(0,0,1);
assert(!scene.children.length);
console.log({peak,near:count(mesh),scarlet:scarlet.length/4,litter});
assert(peak<24000);

