// Run with node tests/entrance-returns.mjs. Checks the rendered campus meshes.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';

function load(name){
  return gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz', import.meta.url)))
}
const heights=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));

// Use the transformed coordinates. Where a reveal and a return were
// coincident, the two sides shared a plane but had opposite normals.
class Survey extends Batch{
  planes=new Map();
  quad(...args){
    const first=this.tile.length;
    super.quad(...args);
    const [x,y,z]=this.ns.slice(first*3,first*3+3);
    if(Math.abs(y)>.00001||Math.hypot(x,z)<.99)return this;
    const sign=Math.sign(Math.abs(x)>.001?x:z);
    const nx=x*sign,nz=z*sign;
    let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
    for(let i=first;i<first+4;i++){
      const X=this.pos[i*3],Y=this.pos[i*3+1],Z=this.pos[i*3+2];
      const s=nz*X-nx*Z;
      left=Math.min(left,s);right=Math.max(right,s);
      low=Math.min(low,Y);high=Math.max(high,Y)
    }
    // Limit this test to wall-size vertical quads, excluding hardware.
    if(right-left<.05||high-low<.5)return this;
    const d=nx*this.pos[first*3]+nz*this.pos[first*3+2];
    const plane=[nx,nz,d].map(v=>Math.round(1e5*v)).join(',');
    const faces=this.planes.get(plane)??[];
    for(const f of faces){
      if(sign===f.sign)continue;
      const w=Math.min(right,f.right)-Math.max(left,f.left);
      const h=Math.min(high,f.high)-Math.max(low,f.low);
      assert(w<.01||h<.1,'Opposing faces overlap at '+this.pos.slice(first*3,first*3+3)+' by '+w+' × '+h+' m')
    }
    faces.push({left,right,low,high,sign});
    this.planes.set(plane,faces);
    return this
  }
}

for(const id of [39201164,153640713,153060489,-2075103]){
  const b=world.buildings.find(b=>b[0]===id);
  for(let lod=0;lod<3;lod++){
    const m=new Survey();
    building(m,b,world,lod);
    if(id!==39201164)continue;
    const atHeight=h=>m.tile.filter((_,i)=>Math.abs(m.pos[i*3+1]-b[3]-h)<1e-5&&
      m.pos[i*3]>-86&&m.pos[i*3+2]>=351.5&&m.pos[i*3+2]<=356.7);
    assert.equal(atHeight(32.853).length,0,'Tower roof must stop at vestibule');
    assert(atHeight(3.691).length>=2,'Keep the vestibule roof');
    if(!lod)for(const z of [351.6,356.6]){
      const inner=m.tile.some((tile,i)=>tile===-31&&Math.abs(m.ns[i*3+2])>.999&&
        Math.abs(m.pos[i*3+2]-z)>.1&&Math.abs(m.pos[i*3+2]-z)<.4&&
        Math.abs(m.pos[i*3]+83.095)<.001);
      assert(inner,'Missing inner brick jamb beside '+z)
    }
  }
  console.log(b[1],'LOD 0/1/2 passed')
}
