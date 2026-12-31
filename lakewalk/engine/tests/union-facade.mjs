// node tests/union-facade.mjs — check the built geometry at both eye
// heights and levels of detail. No rendering context or network required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {Campus,closest} from '../src/geo.js';
import {building} from '../src/architecture.js';
import {Batch} from '../src/mesh.js';
import {unionBase} from '../src/landmark-floor.js';
import {GLASS,PAINTED_SASH,IRON_SASH} from '../src/landmark-surfaces.js';

const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const b=world.buildings.find(v=>v[0]===-19355831);
const {x:X,y:Y,z:Z,a}=unionBase,c=Math.cos(a),s=Math.sin(a);
function point(x,y,z){
  return new THREE.Vector3(X-x*c+z*s,Y+y,Z-x*s-z*c)
}
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
const budget=[55000,5600,740];
for(let lod=0;lod<=2;lod++){
  const batch=new Batch();
  building(batch,b,world,lod);
  const triangles=batch.idx.length/3;
  assert(triangles<=budget[lod],'Union triangle budget at LOD '+lod);
  if(lod===0)assert(batch.tile.length<=97000);
  console.log({lod,triangles,vertices:batch.tile.length});
  if(lod===2)continue;
  const model=batch.mesh(material),ray=new THREE.Raycaster();
  // Ignore vine leaves, which can partly cover the corners of the glass.
  function hit(x,y,z,nx=0,nz=1){
    const p=point(x,y,z),o=point(x+1.31*nx,y,z+1.31*nz);
    ray.set(o,p.clone().sub(o).normalize());
    ray.far=1.7;
    const h=ray.intersectObject(model,false).find(h=>batch.tile[h.face.a]<40);
    assert(h,'open facade at '+[x,y,z]);
    return {tile:batch.tile[h.face.a],depth:h.distance-1.31}
  }
  for(let i=-4;i<=4;i++){
    const t=i*2/9,u=Math.sin(t),v=Math.cos(t);
    const x=.41+7.8*u,z=35.615+7.8*v,p=point(x,0,z);
    const distance=closest(b[6][0],p.x,p.z,true).dist;
    assert(distance<.15,'Rathskeller extends beyond its collision ring');
    for(const y of [.38,.48]){
      const pane=hit(x,y,z,u,v);
      assert.equal(pane.tile,IRON_SASH,'Rathskeller window '+i);
      if(!lod)assert(pane.depth>.12,'missing inset');
    }
  }
  for(let i=-2;i<=2;i++){
    const t=i*Math.PI/5,u=Math.sin(t),v=Math.cos(t);
    for(const y of [6.26,7.61]){
      assert.equal(hit(.24+5.173*u,y,34.17+5.173*v,u,v).tile,IRON_SASH,'rotunda light '+i)
    }
    for(const y of [5.71,8.28,11.25]){
      const x=-36.852+(y>10?2.014:3.402)*i;
      assert.equal(hit(x,y,48.46).tile,PAINTED_SASH,'Commons bay '+i)
    }
  }
  // Approach each glazing row along its actual surveyed bearing. On foot
  // the camera stops 21.9 cm away from the polygon. The glass and every
  // opening center must remain behind that position.
  const checks=[[[-54.442,5.292],[-54.586,58.801],14],
    [[-54.586,58.801],[-13.78,58.848],11],[[-13.78,58.848],[-13.911,38.147],6]];
  for(const [[x,z],[a,b],n] of checks){
    const dx=a-x,dz=b-z,d=Math.hypot(dx,dz);
    for(let j=0;j<n;j++){
      const f=(j+.387)/n,glass=hit(x+dx*f,.467,z+dz*f,-dz/d,dx/d);
      assert.equal(glass.tile,lod?IRON_SASH:GLASS,'blocked gallery light '+j);
      assert(glass.depth>-.173&&glass.depth<.02,'misaligned glass')
    }
  }
  model.geometry.dispose()
}
material.dispose();
