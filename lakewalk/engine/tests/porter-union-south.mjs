// node tests/porter-union-south.mjs
// Check the two recessed entrances, the staggered roof, the clear walking
// envelope and the actual facade vertices without requiring WebGL.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {Campus,inPolygon,closest} from '../src/geo.js';
import {building} from '../src/architecture.js';
import {Batch} from '../src/mesh.js';
import {BRONZE,GLASS,IRON_SASH,LETTERS} from '../src/landmark-surfaces.js';

const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const b=w.buildings.find(v=>v[0]===153660065),p=b[6][0],Y=b[3];
const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const ray=new THREE.Raycaster();
for(let lod=0;lod<3;lod++){
  const m=new Batch();
  building(m,b,w,lod);
  const model=m.mesh(mat);
  assert(m.idx.length/3<[16700,2800,670][lod]);
  console.log({lod,triangles:m.idx.length/3,vertices:m.tile.length});
  const cast=(start,dir,max=7)=>{
    ray.set(start,dir);
    ray.far=max;
    const hit=ray.intersectObject(model,false)[0];
    assert(hit,'gap at '+start.toArray().join(', '));
    return {tile:m.tile[hit.face.a],depth:hit.distance-.7,y:hit.point.y-Y}
  };
  function frame(edge,x,y){
    const i=edge*2,k=(i+2)%p.length;
    const dx=p[i]-p[k],dz=p[i+1]-p[k+1],len=Math.hypot(dx,dz),c=dx/len,s=dz/len;
    const a=p[k]+x*c-.7*s,z=p[k+1]+x*s+.7*c;
    return cast(new THREE.Vector3(a,Y+y,z),new THREE.Vector3(s,0,-c))
  }
  for(const x of [1.48,4.48,6.86]){
    const opening=frame(4,x,1.57);
    assert.equal(opening.tile,lod?IRON_SASH:GLASS,'entry glazing blocked');
    assert(opening.depth>1.37&&opening.depth<1.65,'entry must be behind the soffit');
  }
  if(lod!==2){
    assert.equal(frame(4,9.95,6.664).tile,BRONZE,'missing sunburst center');
    assert.equal(frame(4,8.52,4.65).tile,LETTERS,'missing entrance sign');
    assert(frame(6,2.9,1.401).depth>.034,'Orchard entrance needs a recess')
  }
  for(let i=0;i<p.length;i+=2){
    const k=(i+2)%p.length,dx=p[i]-p[k],dz=p[i+1]-p[k+1],len=Math.hypot(dx,dz);
    for(let u=.346;u<len-.103;u+=2.171){
      const x=p[k]+dx*u/len,z=p[k+1]+dz*u/len;
      const h=frame(i/2,u,w.floor(x,z)+1.62-Y);
      assert(h.depth<3.7,'lost edge '+i/2);
    }
  }
  for(const [x,z,ref] of [[-616,556,9.4],[-638,556,13.8],[-651,564,20.1],[-620,598,25.9]]){
    const roof=cast(new THREE.Vector3(x,Y+31,z),new THREE.Vector3(0,-1,0),26);
    assert(Math.abs(roof.y-ref)<.164,'roof setback at '+[x,z])
  }
  if(!lod){
    // The brick corner is visible straight on from the sidewalk. Check
    // every letter against the actual balcony and canopy supports.
    const eye=new THREE.Vector3(-617.2,w.floor(-617.2,539.36)+1.67,539.36);
    const c=(p[8]-p[10])/Math.hypot(p[8]-p[10],p[9]-p[11]),s=c*(p[9]-p[11])/(p[8]-p[10]);
    const aim=(u,y,z)=>{
      const pt=new THREE.Vector3(p[10]+u*c-z*s,Y+y,p[11]+u*s+z*c);
      ray.set(eye,pt.sub(eye).normalize());ray.far=20;
      return ray.intersectObject(model,false)
    };
    for(let i=0;i<11;i++){
      if(i===5)continue;
      const hits=aim(9.936+(i-5)*3.561/11,4.685,-1.413);
      assert.equal(m.tile[hits[0].face.a],LETTERS,'name obscured from opposite sidewalk')
    }
    for(let i=0;i<6;i++){
      const hits=aim(.974+(i+.5)*(7.391-.974)/6,1.642,-1.421);
      assert.equal(m.tile[hits[0].face.a],GLASS,'door '+i+' behind a post');
      assert(hits[1].distance-hits[0].distance>.021,'coplanar opaque surface behind glass')
    }
    for(let i=0;i<m.pos.length;i+=3){
      const x=m.pos[i],y=m.pos[i+1],z=m.pos[i+2],h=y-w.floor(x,z);
      if(h<.19||h>1.97||inPolygon(b[6],x,z))continue;
      const d=closest(p,x,z,true).dist;
      assert(d<.172,'detail intersects a passer-by at '+[x,z,h])
    }
  }
  model.geometry.dispose()
}
mat.dispose();
