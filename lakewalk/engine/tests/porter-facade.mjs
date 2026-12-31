// node tests/porter-facade.mjs
// Offline checks for Porter Boathouse. These exercise the actual generated
// buffers, not a second simplified collision model.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {Campus,closest} from '../src/geo.js';
import {building} from '../src/architecture.js';
import {Batch} from '../src/mesh.js';
import {CUT_STONE,GLASS,PAINTED_SASH,LETTERS,ENAMEL} from '../src/landmark-surfaces.js';

const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const b=world.buildings.find(v=>v[0]===38019748);
const X=-1017.2,Y=b[3],Z=-144.85,c=Math.cos(.006),s=Math.sin(.006);
function point(x,y,z){return new THREE.Vector3(X-x*c+z*s,Y+y,Z-x*s-z*c)}
const shell=[[-19.46,-21.74],[-19.46,21.75],[19.51,21.75],[19.51,-15.45],[14.4,-15.45],[14.4,-21.74]];
const budget=[11600,1500,480];
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
for(let lod=0;lod<3;lod++){
  const m=new Batch();
  building(m,b,world,lod);
  const model=m.mesh(material),ray=new THREE.Raycaster();
  assert(m.idx.length/3<=budget[lod],'Porter triangle budget at LOD '+lod);
  console.log({lod,triangles:m.idx.length/3,vertices:m.tile.length});
  for(let i=0;i<m.tile.length;i++){
    assert(Math.abs(Math.hypot(...m.ns.slice(i*3,i*3+3))-1)<.0001);
  }
  assert.equal(m.tile.includes(22),false,'oversize logo on the east wall');
  if(lod<2)assert(m.tile.includes(LETTERS),'missing name along Babcock Drive and lake');
  function hit(x,y,z,nx=0,nz=1){
    const p=point(x,y,z),o=point(x+.73*nx,y,z+.73*nz);
    ray.set(o,p.clone().sub(o).normalize());
    ray.far=13;
    const h=ray.intersectObject(model,false)[0];
    assert(h,'open facade at '+[x,y,z]);
    return {tile:m.tile[h.face.a],depth:h.distance-.73}
  }
  for(let i=0;i<shell.length;i++){
    const [a,b0]=shell[i],[u,v]=shell[(i+1)%shell.length];
    const len=Math.hypot(u-a,v-b0),nx=(b0-v)/len,nz=(u-a)/len;
    for(let f=.042;f<len;f+=1.331){
      const x=a+f*nz,z=b0-f*nx,p=point(x,0,z);
      const eye=point(x+.273*nx,0,z+.273*nz);
      assert(closest(b[6][0],p.x,p.z,true).dist<.06,'wall does not track the mapped footprint');
      for(const height of [1.62,1.71]){
        const y=world.floor(eye.x,eye.z)+height-Y;
        const {depth}=hit(x,y,z,nx,nz);
        const open=lod===0&&nz===1&&x>-10.95&&x< -7.85&&z>21;
        assert(depth>=-.15,'visible wall crosses the eye point');
        assert(depth<(open?11.35:1.925),'missing return at '+[x,y,z]);
      }
    }
  }
  for(let i=0;i<6;i++){
    const x=(i-2.5)*6.269;
    const {tile,depth}=hit(x,-1.15,21.75);
    if(i===1){
      if(!lod)assert(depth>7&&depth<11.3,'open bay blocked by a generic foundation');
      else assert(depth>.39&&depth<.51,'distant open bay lost');
    }else{
      assert.equal(tile,PAINTED_SASH,'shutter missing at bay '+i);
      assert(depth>.2&&depth<.25)
    }
    assert.equal(hit(x,3.456,21.75).tile,lod?PAINTED_SASH:GLASS);
    // A rising east shore meets the poured apron here. Recessing a
    // shutter without its own sill can expose strips of grass behind it.
    for(const offset of [-1.47,-.75,.06,.82,1.47]){
      const p=point(x+offset,-1.85,21.674);
      ray.set(p,new THREE.Vector3(0,-1,0));ray.far=1.7;
      const sill=ray.intersectObject(model,false)[0];
      assert(sill&&m.tile[sill.face.a]===CUT_STONE,'missing threshold in bay '+i);
      assert(sill.point.y>world.floor(p.x,p.z)+.01,'shore through bay door '+i)
    }
  }
  // The floor must hide all of the rising shoreline triangles at every
  // point inside the visible storage room.
  if(lod===0){
    for(let i=0;i<9;i++)for(let j=0;j<13;j++){
      const d=.109+j*.855,x=-9.4035+(i-4)*.604*(1-.043*d);
      const p=point(x,-2.661+d*.153+.025,21.285-d);
      ray.set(p,new THREE.Vector3(0,-1,0));ray.far=.08;
      const f=ray.intersectObject(model,false).find(r=>m.tile[r.face.a]===CUT_STONE);
      assert(f,'gap in slab underneath the storage racks');
      assert(f.point.y>world.altitude(p.x,p.z)+.022,'interior intersects terrain');
    }
    for(const [x,y] of [[-10.55,-1.011],[-8.284,-.952]]){
      const {tile,depth}=hit(x,y,21.75);
      assert.equal(tile,ENAMEL,'no rowing shell or rack inside bay');
      assert(depth>.52&&depth<2.91,'placement inside the open bay')
    }
  }
  // The north-facing eaves have four crests, staggered across the roof.
  for(const [x,z] of [[15.41,21.53],[-18.2,11.14],[18.5,.887],[-18.1,-10.4]]){
    ray.set(point(x,18,z),new THREE.Vector3(0,-1,0));ray.far=14;
    const h=ray.intersectObject(model,false)[0];
    assert(h&&h.point.y-Y>13.267&&h.point.y-Y<13.71,'incorrect roof elevation')
  }
  model.geometry.dispose();
}
material.dispose();
