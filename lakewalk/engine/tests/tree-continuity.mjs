// Compare the same living branches at all three distances, including
// shore trees that lean towards the Temin Path. No GPU or atlas decoding.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,clamp} from '../src/geo.js';
import {stand} from '../src/foliage.js';
import {loadCrowns} from '../src/treeline.js';
import {release} from '../src/mesh.js';

const load=file=>gunzipSync(readFileSync(new URL('../public/world/'+file+'.gz',import.meta.url)));
const dem=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(dem.buffer,dem.byteOffset,dem.length/2));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),crowns:new T.ShaderMaterial(),
  u:{highQuality:{value:2}}};
const sample=[1687,8592,1251,5911,7941,280,1329,20120,20121,20133,4089,4269,13422,16704,
  13046,15806,18064,19767,12656,14128,1799,2563,12427,11901,14297,18444,13918,14593];
const trees=w.trees.filter((t,i)=>sample.includes(t.id)||(process.argv.includes('--wide')&&i%151===0));
assert(trees.length>=sample.length);
const at=(attribute,i)=>new T.Vector3().fromBufferAttribute(attribute,i);
const key=p=>p.toArray().join(',');
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;

function standing(tree,lod){
  const group=stand([tree],w,light,lod);
  for(const mesh of group.children){
    const {normal,position}=mesh.geometry.attributes;
    assert.equal(normal.count,position.count);
    if(lod===1){
      assert(normal.array instanceof Int16Array&&normal.normalized);
      assert.equal(normal.array.byteLength,6*normal.count);
      const n=new T.Vector3();
      for(let i=0;i<normal.count;i+=29){
        const m=n.fromBufferAttribute(normal,i).lengthSq();
        assert(m>.765&&m<1.04,'Unexpected middle-distance normal on '+tree.id);
      }
    }
  }
  return group
}

function deciduous(tree,lod){
  const group=standing(tree,lod);
  const [leaves,bark]=group.children;
  const {position:p,tint,tile}=leaves.geometry.attributes;
  const wood=bark.geometry.attributes.position;
  const roots=new Set(),buds=new Map();
  for(let i=0;i<wood.count;i++)roots.add(key(at(wood,i)));
  for(let i=0;i<p.count;){
    const id=tile.getX(i);
    if(id<60.5||id>69.5){i+=4;continue}
    const origin=at(p,i+1),axis=at(p,i+2).sub(origin);
    // Every exposed terminal has a physical, pointed end in the wood.
    // Other sprays can be midway along an internode.
    const where=key(origin);
    if(roots.has(where))buds.set(where,{origin,axis,paint:at(tint,i),
      layer:Math.floor(id),shed:id%.25>.0625});
    i+=lod===1?6:8
  }
  release(group);return buds
}

function pine(tree,lod){
  const group=standing(tree,lod);
  const {position:p,tile,uv}=group.children[0].geometry.attributes;
  const buds=new Map();
  for(let i=0;i<p.count;i+=6){
    assert.equal(tile.getX(i),35);
    // The split runs along the actual base of the photographed stem.
    assert(Math.abs(uv.getX(i)-210/512)<.0001);
    assert.equal(uv.getX(i),uv.getX(i+1));
    assert.equal(uv.getY(i),0);
    assert.equal(uv.getY(i+1),1);
    const start=at(p,i);
    buds.set(key(start),at(p,i+1).sub(start))
  }
  assert(buds.size>=35);
  const first=p.getY(0);
  release(group);return {buds,first}
}

// Estimate each tier's footprint with the actual terminal endpoints,
// independently of the branch generator and the far-profile lookup.
function moments(tree,buds){
  const [x,z,h]=tree,grade=w.altitude(x,z);
  let low=0,ax=0,az=0,bx=0,bz=0,xx=0,xz=0,zz=0;
  for(const p of buds){
    const u=p.x-x,v=p.z-z;
    const weight=clamp((.799-(p.y-grade)/h)/.298);
    low+=weight;ax+=u*weight;az+=v*weight;
    bx+=u;bz+=v;xx+=u*u;xz+=u*v;zz+=v*v
  }
  const n=buds.length;
  const high=n-low;
  xx-=bx*bx/n;zz-=bz*bz/n;xz-=bx*bz/n;
  return {
    centers:[ax/low,az/low,(bx-ax)/high,(bz-az)/high],
    axes:[(xx-zz)/(xx+zz),2*xz/(xx+zz)]
  }
}

const block=stand(trees,w,light,2);
assert.equal(block.children.length,1);
const geometry=block.children[0].geometry;
const {normal,flanks,span}=geometry.attributes;
assert.equal(geometry.index.count,6*trees.length);
assert.equal(flanks.data,span.data);
assert(flanks.normalized&&span.normalized&&flanks.array instanceof Int8Array);
assert.equal(flanks.array.byteLength,32*trees.length);
const {uv,tint}=geometry.attributes;
assert(tint.normalized&&tint.array instanceof Uint8Array);
assert.equal(tint.itemSize,4);
assert.equal(tint.array.byteLength,16*trees.length);
assert.equal(uv.array.byteLength,8*trees.length);
assert(!uv.normalized);
for(let i=0;i<trees.length;i++){
  assert.deepEqual(Array.from(uv.array.subarray(8*i,8*i+8)),[0,0,1,0,1,1,0,1])
}
// A forest cell may return in a different order after near trees unload.
// Every interleaved signed byte must be copied to the new vertex offset.
const reverse=stand(trees.slice().reverse(),w,light,2);
const refreshed=reverse.children[0].geometry.attributes.flanks.array;
const colors=reverse.children[0].geometry.attributes.tint.array;
for(let i=0;i<trees.length;i++){
  const src=i*32,dst=(trees.length-i-1)*32;
  assert.deepEqual(flanks.array.subarray(src,src+32),refreshed.subarray(dst,dst+32));
  assert.deepEqual(tint.array.subarray(src/2,src/2+16),colors.subarray(dst/2,dst/2+16))
}
release(reverse);
const material=loadCrowns(light,{width:1,height:1});
const profiles=material.uniforms.modelInfo.value;
const deviations=[],centers=[],axes=[],whorls=[];
let terminals=0,leaders=0;
for(const [i,t] of trees.entries()){
  const h=t[2],isPine=t[3],k=i*4,width=normal.getX(k);
  const read=(v,slot)=>new T.Vector4().fromBufferAttribute(v,slot);
  const pos=read(flanks,k),shape=read(span,k),paint=read(tint,k);
  for(const value of [paint.x,paint.y,paint.z]){
    const c=value*255/192;
    assert(c>.7&&c<1.31,'Unexpected decoded autumn tint on '+t.id)
  }
  assert(paint.w<=254/255);
  if(isPine)assert.equal(paint.w,127/255);
  for(let j=1;j<4;j++){
    assert(paint.equals(read(tint,k+j)));
    assert(pos.equals(read(flanks,k+j)));
    assert(shape.equals(read(span,k+j)))
  }
  if(isPine){
    const {buds:near}=pine(t,0),{buds:middle,first}=pine(t,1);
    // The first pine whorl rises far above the bank along exposed
    // stretches of the trail. Compare it to the same atlas landmark.
    const p=geometry.attributes.position,root=p.getY(k);
    const live=(first-root)/(p.getY(k+2)-root);
    const fitted=clamp(profiles[normal.getY(k)*3+2]-.5*shape.z,.124,.717);
    whorls.push(Math.abs(fitted-live));
    let joined=0;
    for(const [origin,axis] of middle){
      const match=near.get(origin);
      if(!match)continue;
      assert(axis.angleTo(match)<.004);
      joined++
    }
    assert(joined>middle.size*.45,'Lost needle leaders on '+t.id);
    leaders+=joined;
    continue
  }
  const near=deciduous(t,0),middle=deciduous(t,1);
  const buds=[];
  for(const [origin,b] of middle){
    const a=near.get(origin);
    if(!a)continue;
    assert.equal(a.layer,b.layer);
    assert.equal(a.shed,b.shed);
    assert(a.paint.equals(b.paint),'The same leading shoot changed pigment');
    deviations.push(a.axis.angleTo(b.axis));
    buds.push(a.origin)
  }
  assert(buds.length>=90,'Lost woody terminals on '+t.id);
  terminals+=buds.length;
  const observed=moments(t,buds);
  const center=pos.multiplyScalar(.5*width).toArray();
  centers.push(...observed.centers.map((c,j)=>Math.abs(c-center[j])/h));
  axes.push(Math.hypot(shape.x-observed.axes[0],shape.y-observed.axes[1]))
}
release(block);material.uniforms.crowns.value.dispose();material.dispose();
const report={
  trees:trees.length,terminals,leaders,
  averageAngle:mean(deviations)*180/Math.PI,maxAngle:Math.max(...deviations)*180/Math.PI,
  centroidError:mean(centers),peakCentroidError:Math.max(...centers),
  spreadError:mean(axes),peakSpreadError:Math.max(...axes),
  whorlError:mean(whorls),peakWhorlError:Math.max(...whorls)
};
// Distances below are fractions of the full measured tree height.
assert(report.averageAngle<.65&&report.maxAngle<20);
assert(report.centroidError<.016&&report.peakCentroidError<.067);
assert(report.spreadError<.079&&report.peakSpreadError<.17);
assert(report.whorlError<.085&&report.peakWhorlError<.17);
console.log(report);
