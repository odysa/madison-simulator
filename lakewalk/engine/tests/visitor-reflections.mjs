// CPU only. Run with node tests/visitor-reflections.mjs.
import assert from 'node:assert/strict';
import * as T from 'three';
import {refitPeople,motionRows} from '../src/ray-people.js';
import {packColor,textureWidth} from '../src/ray-bvh.js';

// Exercise the real BVH and palette refit. One triangle for each kind of
// surface. Its X coordinate identifies it after the tree reorders faces.
const surfaces=[
  {name:'old jacket'}, {name:'old jeans',low:true},
  {name:'sleeve',mask:255},{name:'hand',mask:0},{name:'turnback',mask:85},
  {name:'hat',layer:[181,45,31]}, {name:'collar',layer:[84,143,26]},
  {name:'face',part:1},{name:'hair',part:2}
];
function fixture(legacyOnly){
  const positions=[],jointIds=[],weights=[],uv=[],regions=[],mask=[],index=[];
  for(const [j,s] of surfaces.entries()){
    const h=s.low?.51:1.31;
    positions.push(j,h,0,j+.214,h+.379,0,j+.417,h,.05);
    for(let i=0;i<3;i++){
      index.push(index.length);
      jointIds.push(0,0,0,0);weights.push(255,0,0,0);
      regions.push(s.part||0);uv.push(.2,.6);
      if(s.layer)mask.push(...s.layer,129);
      else if(s.mask!=null)mask.push(s.mask,3,255,0);
      else mask.push(0,0,0,0)
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('region',new T.Uint8BufferAttribute(regions,1));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('jointIds',new T.Uint8BufferAttribute(jointIds,4));
  g.setAttribute('weights',new T.Uint8BufferAttribute(weights,4,true));
  if(!legacyOnly)g.setAttribute('mimic',new T.Uint8BufferAttribute(mask,4,true));
  g.setIndex(index);
  return {distant:g,joints:{Pelvis:[0,.98,0]}}
}

const start=textureWidth,rows=1+motionRows(1);
const data=new Float32Array(textureWidth*rows*4),range=new T.Vector2();
const map=new T.DataTexture(data,textureWidth,rows,T.RGBAFormat,T.FloatType);
function render(asset,dye){
  const visitor={asset,pose:[new T.Matrix4()],shader:{uniforms:{coat:{value:dye}}}};
  const actor={mesh:new T.Object3D(),visitor};
  const {faces}=refitPeople(map,range,start,[actor],1);
  assert.equal(faces,surfaces.length);
  const output={};
  for(let i=0;i<faces;i++){
    const k=range.y*4+16*i;
    output[surfaces[Math.floor(data[k])].name]=data[k+3]
  }
  return output
}
const id=new T.Matrix3(),swap=new T.Matrix3().set(0,0,1, 1,0,0, 0,1,0);
const blue=new T.Vector3(.45,.73,1.28);
const asset=fixture(false);
const plain=render(asset,id),turned=render(asset,swap),tinted=render(asset,blue);
const raw=packColor(.487,.315,.252);
const rgb=([r,g,b])=>packColor(r/255,g/255,b/255);
const r=raw>>16,g=(raw>>8)&255,b=raw&255;
assert.equal(plain.face,raw);
for(const name of ['face','hair','hand','old jeans']){
  assert.equal(turned[name],raw,name);
  assert.equal(tinted[name],raw,name)
}
for(const name of ['sleeve','old jacket']){
  assert.equal(turned[name],rgb([b,r,g]),name);
  assert.equal(tinted[name],rgb([blue.x*r,blue.y*g,blue.z*b]),name)
}
assert.equal(turned.turnback,rgb([(2*r+b)/3,(2*g+r)/3,(2*b+g)/3]));
for(const s of surfaces)if(s.layer)for(const image of [plain,turned,tinted]){
  assert.equal(image[s.name],rgb(s.layer),s.name)
}
const old=render(fixture(true),blue);
assert.equal(old['old jacket'],tinted['old jacket']);
assert.equal(old['old jeans'],raw);
console.log('Reflected wardrobe checked for',surfaces.length,'surfaces and both dye formats.');
