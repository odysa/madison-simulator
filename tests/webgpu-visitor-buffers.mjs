// Exercise both LOD orders and both first-person cuts on the shipped rigs.
// Compare vertex values after GPU normalization against WebGL's CPU view.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DynamicDrawUsage} from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {limbGeometry} from '../src/character-limbs.js';
import {prepareGeometry} from '../src/webgpu/game-materials.js';

const data=gunzipSync(readFileSync('public/world/visitors.gz'));
const archive=()=>decodeVisitors(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
const original=archive(),adapted=archive(),early=archive();
const unique=new Set();
let rigs=0,cuts=0,vertices=0;
function compare(actual,expected){
  assert.equal(actual.index.count,expected.index.count);
  assert.deepEqual(actual.index.array,expected.index.array);
  for(const name in expected.attributes){
    const a=actual.attributes[name],b=expected.attributes[name];
    assert.equal(a.count,b.count,name);
    for(let i=0;i<b.count;i++)for(let j=0;j<b.itemSize;j++){
      assert.equal(Math.fround(a.getComponent(i,j)),Math.fround(b.getComponent(i,j)),name)
    }
  }
}
for(const [id,asset] of adapted){
  const reference=original.get(id),{geometry:g,distant:d}=asset;
  const prior=early.get(id);
  for(const part of ['arms','legs'])prepareGeometry(limbGeometry(prior,part));
  // The very first visible actor might be on either LOD.
  const first=rigs%2?d:g,second=first===g?d:g;
  prepareGeometry(first);
  prepareGeometry(second);
  prepareGeometry(first);
  compare(g,reference.geometry);compare(d,reference.distant);
  for(const name of ['jointIds','normal','region']){
    const attr=g.attributes[name];
    assert.equal(attr,d.attributes[name],id+' '+name);
    assert.equal(attr.array.byteLength%4,0);
    unique.add(attr)
  }
  assert.equal(g.attributes.region.normalized,false);
  for(const part of ['arms','legs']){
    const expected=limbGeometry(reference,part),late=limbGeometry(asset,part);
    prepareGeometry(late);
    compare(late,expected);
    compare(limbGeometry(prior,part),expected);
    cuts+=2
  }
  rigs++;vertices+=g.attributes.position.count
}
const bytes=Array.from(unique).reduce((sum,a)=>sum+a.array.byteLength,0);
assert.ok(rigs>=13);assert.equal(unique.size,3*rigs);
assert.equal(bytes,vertices*12);
// A dynamic stream must retain the generic update link, including
// changes to an already-rendered geometry's source array.
const sample=archive().get('f09').geometry;
const {normal,region}=sample.attributes;
normal.setUsage(DynamicDrawUsage);region.setUsage(DynamicDrawUsage);
prepareGeometry(sample);
normal.setXYZ(0,0,1,0);region.setX(0,2);
normal.needsUpdate=region.needsUpdate=true;
prepareGeometry(sample);
assert.equal(sample.attributes.normal.getY(0),1);
assert.equal(sample.attributes.region.getX(0),2);
console.log({rigs,cuts,vertices,adaptedVertexBytes:bytes});
