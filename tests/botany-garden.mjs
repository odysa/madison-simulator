import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {GARDEN_POND} from '../src/landmark-surfaces.js';
import {Campus,contains,closest} from '../src/geo.js';
import {gazeboId,gazeboPosts,basin,bridgePoint,surface,plank,halfSpan} from '../src/botany-site.js';
import {blockBatch} from '../src/architecture.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';

const unpack=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=unpack('height');
const w=new Campus(JSON.parse(unpack('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));

const b=w.buildings.find(b=>b[0]===gazeboId);
assert.equal(gazeboPosts(b).length,6);
for(const [x,z] of gazeboPosts(b))assert.equal(w.collide(x,z,.02),'post');
for(let z=b.z-3;z<=b.z+3;z+=.1)assert(!w.collide(b.x+(b.z-z)*.37,z),'gazebo aisle');
assert.equal(w.floor(b.x,b.z),b[3]+.16);
assert.equal(w.collide(-345.65,366.2),'rail');
assert(w.trees.some(t=>t[0]===-341.5&&t[1]===358.4&&t[3]));
for(const v of [-.44,0,.44]){
  let prev;
  for(let u=-3.6;u<=3.6;u+=.08){
    const [x,z]=bridgePoint(u,v),y=w.floor(x,z);
    assert(!w.collide(x,z,.28),'bridge passage '+[u,v]);
    if(prev)assert(Math.abs(y-prev)<.08,'abrupt step at '+u);
    if(Math.abs(u)<halfSpan)assert(Math.abs(y-plank(u))<1e-5);
    prev=y
  }
}
for(const v of [-1.09,1.09])assert.equal(w.collide(...bridgePoint(0,v)),'wall');
for(let z=363;z<381;z+=.2)for(let x=-339;x<-330;x+=.2){
  if(!contains(basin,x,z)||closest(basin,x,z,true).dist<.48)continue;
  assert(w.altitude(x,z)<surface,'dry pool at '+[x,z])
}
const worker=openDistrict(structuredClone(districtSeed(w)));
for(const lod of [0,1,2]){
  const mesh=blockBatch([b],w,lod);
  assert.deepEqual(mesh.pos,blockBatch([b],worker,lod).pos);
  assert(mesh.pos.every(Number.isFinite));
  assert(mesh.tile.includes(GARDEN_POND));
  for(const [i,tile] of mesh.tile.entries())if(tile===GARDEN_POND)assert.equal(mesh.pos[i*3+1],surface);
  let lo=Infinity,hi=-Infinity,roots=0;
  for(let i=0;i<mesh.tile.length;i++){
    if(![41,42,43,72,75].includes(mesh.tile[i])||mesh.uv[i*2]!==.5||mesh.uv[i*2+1]!==0)continue;
    const [x,y,z]=mesh.pos.slice(i*3,i*3+3);
    if(w.roadway(x,z))throw Error('root on path '+[x,z]);
    assert(Math.abs(w.altitude(x,z)-.09-y)<.001);
    lo=Math.min(lo,y);hi=Math.max(hi,y);roots++
  }
  console.log({lod,triangles:mesh.idx.length/3,roots,lo,hi});
  if(lod<2)assert(roots>300&&hi-lo>2,'beds should climb the slope');
  else assert.equal(roots,0);
}
