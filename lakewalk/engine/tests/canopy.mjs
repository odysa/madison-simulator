// Validate the trees around the public Temin start before loading a GPU.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus,closest} from '../src/geo.js';
import {stand,identity} from '../src/foliage.js';
import {updateCanopy} from '../src/near-canopy.js';
const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const wood=new T.ShaderMaterial(),leaves=new T.ShaderMaterial();
const light={solid:wood,plants:leaves,u:{highQuality:{value:2}}};
const x=-697,z=-100.7,g=world.altitude(x,z);
const trees=world.trees.filter(t=>!t[3]&&Math.hypot(t[0]-x,t[1]-z)<38);
function validate(tree,level){
  const o=stand([tree],world,light,level);
  const bark=o.children.find(a=>a.material===wood);
  const blades=o.children.find(a=>a.material===leaves);
  for(const m of [bark,blades]){
    const geo=m.geometry;
    for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite));
    for(let i=0;i<geo.index.count;i++){
      const k=geo.index.getX(i);
      assert.ok(k>=0&&k<geo.attributes.position.count)
    }
  }
  const p=blades.geometry.attributes.position;
  let low=0,ray=0,freestanding=0,details=0;
  const trails=[...world.street.near(tree[0],tree[1],16)].filter(r=>r[3]==='Howard Temin Lakeshore Path');
  for(let i=0;i<p.count;i++){
    const X=p.getX(i),Z=p.getZ(i),Y=p.getY(i),dy=Y-g;
    if(dy<6.5&&Math.hypot(X-x,Z-z)<24){
      low++;
      const flow=(x-X)*.9455+(z-Z)*.3256;
      const right=(X-x)*.3256+(z-Z)*.9455;
      if(flow>0&&Math.abs(right)<flow*.83&&dy<1.6+.60*flow)ray++;
    }
    if(i%2===1&&dy<3.5&&Math.hypot(X-x,Z-z)<24){
      for(const road of trails){
        const c=closest(road[4],X,Z);
        if(c.dist<1.22&&Y<world.altitude(c.x,c.z)+2.51)freestanding++
      }
    }
  }
  if(!level){
    const cam=new T.PerspectiveCamera(68,1.75,.064,1e4);
    cam.position.set(x,g+1.64,z);cam.lookAt(x-10,g+2.12,z-3.46);
    cam.updateMatrixWorld(true);
    const map=new Map([['one',{node:o,lod:0}]]);
    updateCanopy(map,x,z,2,cam);
    details=o.children.filter(c=>c.isInstancedMesh&&c.visible).reduce((n,c)=>n+c.geometry.index.count*c.count/3,0);
    updateCanopy(map,200,300,2,cam);
    assert.equal(o.children.filter(c=>c.isInstancedMesh).length,0)
  }
  return [bark.geometry.index.count/3,blades.geometry.index.count/3,low/8,ray/8,freestanding,details]
}
for(const lod of [1,0]){
  let total=[0,0,0,0,0,0];const now=performance.now();
  for(const t of trees){
    const numbers=validate(t,lod);
    if(Math.hypot(t[0]-x,t[1]-z)<17||numbers[4]>0)console.log('tree',t.id,identity(t).species,numbers.join(','));
    total=total.map((n,i)=>n+numbers[i]);
  }
  const [bark,foliage,lower,visible,inLane,individual]=total;
  assert(trees.length>10&&trees.length<=30);
  assert(bark<=(lod?9300:114000)&&foliage<=(lod?16400:39500),'Tree geometry grew beyond its budget');
  assert(lower>(lod?390:1370)&&visible>(lod?130:340),'Not enough lateral cover above the path');
  assert.equal(inLane,0,'Leaves hang below cycle clearance');
  if(!lod)assert(individual>78000&&individual<205000);
  console.log({lod,count:trees.length,total,ms:Math.round(performance.now()-now)})
}
