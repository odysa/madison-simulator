import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {decodeVisitors,visitorTextures} from '../src/visitor-library.js';
import {visitorPack} from '../scripts/visitor-packs.mjs';
const read=f=>readFileSync(new URL('../public/'+f,import.meta.url));
const compressed=read('world/visitors.gz'),b=gunzipSync(compressed);
const cast=decodeVisitors(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
assert.equal(cast.size,13);
const files=[0,0];
const collections=[false,true].map(compact=>{
  const packed=visitorPack(compact);
  const data=packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength);
  assert.throws(()=>visitorTextures(data.slice(0,-1)));
  const result=visitorTextures(data);
  assert.equal(result.size,cast.size*2);
  return result
});
let triangles=0,farTriangles=0,dynamic=0;
for(const {id,geometry,distant,joints,opacity} of cast.values()){
  assert(joints['R Thigh'][0]<0&&joints['L Thigh'][0]>0);
  assert(joints.Head[1]>1.37&&joints.Head[1]<1.85);
  for(const link of ['L','R'])for(const bone of ['Thigh','Calf','Foot','UpperArm','Forearm','Hand','Finger2'])
    assert(joints[link+' '+bone].every(Number.isFinite));
  const {position:p,normal:n,weights:w,jointIds:j,region,mimic:m}=geometry.attributes;
  const used=new Set();
  const regions=new Set();
  let floor=Infinity,brow=0;
  for(let i=0;i<p.count;i++){
    const s=w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i);
    assert(Math.abs(s-1)<1e-6,'Skin weights must sum to 1');
    if(w.getY(i)>.025)dynamic++;
    for(let k=0;k<4;k++)if(w.getComponent(i,k)>0)used.add(j.getComponent(i,k));
    const len=Math.hypot(n.getX(i),n.getY(i),n.getZ(i));
    assert(Math.abs(len-1)<.011,'Bad reconstructed normal');
    floor=Math.min(floor,p.getY(i));
    regions.add(region.getX(i));
    brow+=m.getW(i)
  }
  assert.equal(used.size,15,'Expected each segment of the pose rig');
  assert.equal(regions.size,opacity?3:2);
  assert(Math.abs(floor)<.003);
  assert(brow>1);
  assert(geometry.index.array.every(i=>i<p.count));
  triangles+=geometry.index.count/3;

  // Switching element buffers must retain skin weights, jacket UVs and
  // material region boundaries. No per-tier duplicate vertices.
  for(const [key,attr] of Object.entries(geometry.attributes))
    assert.equal(distant.attributes[key],attr);
  const index=distant.index.array,bones=new Set(),materials=new Set();
  assert.equal(index.length%3,0);
  assert(index.length<.26*geometry.index.count&&index.length<6000);
  assert(index.every(i=>i<p.count));
  let minimum=Infinity,maximum=-Infinity,top=-Infinity;
  for(let i=0;i<p.count;i++)top=Math.max(top,p.getY(i));
  for(let k=0;k<index.length;k++){
    const i=index[k],piece=region.getX(i);
    assert.equal(piece,region.getX(index[k-k%3]));
    bones.add(j.getX(i));materials.add(piece);
    minimum=Math.min(minimum,p.getY(i));maximum=Math.max(maximum,p.getY(i))
  }
  assert.equal(materials.size,regions.size);
  assert.equal(bones.size,15);
  assert(minimum-floor<.003&&top-maximum<.018,'Losing head or soles at distance');
  // A loose tolerance on the hair can remove a whole ponytail. Check
  // surviving card area as well as triangle count and overall height.
  const areas=mesh=>{
    const area=[0,0,0],ix=mesh.index.array;
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i],b=ix[i+1],c=ix[i+2];
      const dx=p.getX(b)-p.getX(a),dy=p.getY(b)-p.getY(a),dz=p.getZ(b)-p.getZ(a);
      const x=p.getX(c)-p.getX(a),y=p.getY(c)-p.getY(a),z=p.getZ(c)-p.getZ(a);
      area[region.getX(a)]+=Math.hypot(dy*z-dz*y,dz*x-dx*z,dx*y-dy*x)
    }
    return area
  };
  const full=areas(geometry),far=areas(distant);
  for(let part=0;part<3;part++)assert(far[part]>=full[part]*[.95,.88,.8][part]);
  farTriangles+=index.length/3;
  for(let small=0;small<2;small++)for(const suffix of ['','-surface']){
    const path='../art-source/'+(small?'compact/':'')+'visitors/'+id+suffix+'.webp';
    const data=read(path);
    const texture=collections[small].get(id+suffix);
    assert.equal(texture.type,'image/webp');
    assert(data.equals(Buffer.from(await texture.arrayBuffer())),path);
    assert.equal(data.toString('ascii',8,12),'WEBP');
    files[small]+=data.byteLength
  }
}
assert(files[1]<files[0]*.44&&dynamic>4000);
assert(read('credits.txt').toString().includes('Copyright (c) 2020 Microsoft'));
console.log({models:cast.size,triangles,farTriangles,dynamic,geometry:compressed.byteLength,textureBytes:files})
