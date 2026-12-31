// Check the folded hardwood projections themselves, including the sparse
// Terrace shoot formerly sliced along its centre seam when looking up.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {identity,stand} from '../src/foliage.js';
import {hardwood} from '../src/botany.js';
import {enrollLaterals} from '../src/near-canopy.js';
import {shootSlope} from '../src/shoot.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
const at=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i);
const between=(a,b)=>b.clone().sub(a);
const face=(a,b)=>new T.Vector3().crossVectors(a,b).normalize();

// Expand only the two repeated points of the older 4 + 4 layout.
// The projection test below uses the same eight logical corners for both
// meshes and still checks every triangle against the unmodified batch.
function expandRibs(mesh){
  const {tile,normal}=mesh.attributes;
  assert(normal.normalized&&normal.array instanceof Int16Array);
  const src=[],dst=new Uint32Array(tile.count);
  for(let i=0;i<tile.count;){
    const code=tile.getX(i);
    if(code>=61&&code<=69.5&&code%1!==0){
      src.push(i,i+1,i+2,i+3,i+1,i+4,i+5,i+2);
      i+=6
    }else{
      src.push(i,i+1,i+2,i+3);
      i+=4
    }
  }
  for(let i=src.length-1;i>=0;i--)dst[src[i]]=i;
  assert.equal(new Set(mesh.index.array).size,tile.count);
  const g=new T.BufferGeometry();
  g.setIndex(Array.from(mesh.index.array,i=>dst[i]));
  for(const [key,attr] of Object.entries(mesh.attributes)){
    const n=attr.itemSize,expanded=new Float32Array(src.length*n);
    for(let i=0;i<src.length;i++)for(let j=0;j<n;j++){
      expanded[i*n+j]=attr.getComponent(src[i],j)
    }
    g.setAttribute(key,new T.BufferAttribute(expanded,n))
  }
  return g
}

// An orthographic sweep over all directions has mean projected area
// proportional to surface area. Track it independently of the shared mask.
function measure(geometry,i,visit,compare){
  const {uv}=geometry.attributes,index=geometry.index;
  let area=0;
  for(let k=i/4*6;k<i/4*6+12;k+=3){
    const a=index.getX(k),b=index.getX(k+1),c=index.getX(k+2);
    const p=visit(a),q=visit(b),r=visit(c);
    const u=between(p,q),v=between(p,r);
    const normal=new T.Vector3().crossVectors(u,v);
    area+=normal.length()*.5;
    if(!compare)continue;
    // Reconstruct the signed derivative frame used by the plant shader.
    const tangent=u.clone().multiplyScalar(uv.getY(c)-uv.getY(a))
      .addScaledVector(v,uv.getY(a)-uv.getY(b)).normalize();
    const left=uv.getX(a)+uv.getX(b)+uv.getX(c)<1.5;
    const plane=normal.normalize().addScaledVector(tangent,left?shootSlope:-shootSlope).normalize();
    compare(plane,p.add(q).add(r).multiplyScalar(1/3))
  }
  return area
}

const separate=[];
let sprays=0,undersides=0,worst=0,minimum=1,before=0,after=0;
for(const id of [1251,5911,8584,4089])for(const lod of [0,1])for(const q of [0,2]){
  const tree=world.trees.find(t=>t.id===id);
  const ground=world.altitude(tree[0],tree[1]),crown=new Batch(),tips=[];
  hardwood(tree,ground,lod,new Batch(),crown,identity(tree),tips,world,q>0);
  if(!lod&&q)enrollLaterals(crown,tips,0,ground);
  const raw=crown.geometry();
  light.u.highQuality.value=q;
  const streamed=stand([tree],world,light,lod).children[0].geometry;
  const mesh=lod===1?expandRibs(streamed):streamed;
  const {position:p,tile}=mesh.attributes,original=raw.attributes.position;
  if(!lod&&q===2)separate.push({tree,positions:p.array});
  assert.deepEqual(mesh.index.array,raw.index.array);
  assert.deepEqual(Object.keys(mesh.attributes),Object.keys(raw.attributes));
  for(const name of ['uv','tint','tile'])assert.deepEqual(mesh.attributes[name].array,raw.attributes[name].array);
  const a=mesh.attributes.normal.array,b=raw.attributes.normal.array;
  if(lod===1){
    assert.equal(a.length,b.length);
    // At most half a signed short step plus two Float32 roundings.
    for(let j=0;j<a.length;j++)assert(Math.abs(a[j]-b[j])<=.5/32767+1e-7)
  }else assert.deepEqual(a,b);
  for(let i=0;i<tile.count;i+=4){
    const code=tile.getX(i);
    if(code<61||code>69.5||code%1===0){
      for(let j=i;j<i+4;j++)assert(at(p,j).equals(at(original,j)));
      continue
    }
    sprays++;
    for(const j of [1,2,4,7])assert(at(p,i+j).equals(at(original,i+j)),'A branch attachment moved');
    const span=between(at(p,i),at(p,i+5)),other=between(at(original,i),at(original,i+5));
    assert(span.distanceTo(other)<.0004,'The paired twig changed its span');
    const root=at(p,i+1),axis=between(root,at(p,i+2)),normal=face(span,axis);
    const area=measure(raw,i,j=>at(original,j));
    const fitted=measure(mesh,i,j=>at(p,j),n=>{worst=Math.max(worst,n.angleTo(normal))});
    assert(fitted>.84*area&&fitted<1.1*area);
    before+=area;after+=fitted;
    // Both flanks remain visible from several points on the Terrace steps.
    if(id===1251&&code===61.34375&&Math.hypot(root.x-39.176,root.z-22.814)<.01){
      for(const [x,z] of [[42,31],[37,31],[46,31],[42,38],[35,32],[50,35]]){
        const eye=new T.Vector3(x,world.floor(x,z)+1.71,z);
        for(let t=0;t<16;t+=.25){
          const moving=j=>{
            const v=at(p,j);
            if(!mesh.attributes.uv.getY(j))return v;
            const phase=v.x*.77+t*1.51+v.z*.51;
            const sway=Math.sin(phase)+.62*Math.cos(v.z*1.41+t*1.89);
            return v.add(new T.Vector3(.042*sway,.016*Math.sin(phase*1.59),.029*sway))
          };
          measure(mesh,i,moving,(n,pt)=>{
            const view=between(pt,eye).normalize();
            minimum=Math.min(minimum,Math.abs(n.dot(view)));
            undersides++
          })
        }
      }
    }
    i+=4
  }
}
// A streamed stand can contain several trees. As new trees are appended,
// an already fitted projection must remain unchanged.
light.u.highQuality.value=2;
const standMesh=stand(separate.map(t=>t.tree),world,light,0).children[0].geometry;
let start=0;
for(const {positions} of separate){
  assert.deepEqual(standMesh.attributes.position.array.subarray(start,start+positions.length),positions);
  start+=positions.length
}
assert(sprays>4000&&after/before>.94&&after/before<1.04);
assert(worst<Math.PI/180,'Neighbouring faces no longer describe a single spray');
assert(undersides>=1500&&minimum>.335,'A moving facet clipped through the Terrace leader');
console.log({sprays,undersides,areaRatio:after/before,worstDegrees:worst*180/Math.PI,minimum});
