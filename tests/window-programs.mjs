// Generate the surveyed rooms and tenants through the same building and
// worker entry points. These are vertex counts, not visible window counts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {registerGlazing} from '../src/building-glazing.js';
import {roomStride} from '../src/window-programs.js';
import {classify} from '../src/native-surface.js';
import {counterMaps,visitWindows} from '../src/shop-windows.js';
import {ClusterLight} from '../src/cluster-light.js';
import {districtPacket,drawDistrict} from '../src/district-packets.js';

const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const buildings=new Map(world.buildings.map(b=>[b[0],b]));
const ids=[-19355831,37804098,37804099,101606146,37749300,153060483,39201164,153640713,
  37751913,39201168,-17672451,153660065,245018515,102291497,101606148,875584142,
  102744378,102737839,886357869,425416196,102376949];
const material=new T.MeshBasicMaterial();
for(const lod of [0,1]){
  let styled=0,tagged=0,overlap=0,lit=0,stores=0;
  const programs=new Set(),tags=new Set();
  for(const id of ids){
    const b=buildings.get(id),batch=new Batch();
    building(batch,b,world,lod);
    const mesh=registerGlazing(batch.mesh(material),!lod);
    const {tile,uv,opening}=mesh.geometry.attributes;
    for(let i=0;i<tile.count;i++){
      const t=tile.getX(i),part=Math.round(t);
      if(![-1,-13,-14,-26].includes(part))continue;
      const tag=16*(t-part),style=Math.max(0,-Math.floor((uv.getX(i)+.01)/roomStride));
      if(style){programs.add(style);styled++}
      if(tag){tags.add(tag);tagged++}
      if(style&&tag)overlap++;
      if(style||tag)assert(opening?.getW(i)>0,'Missing registered pane in '+id)
    }
    if(lod)assert.equal(mesh.userData.apertures,undefined);
    else for(const s of mesh.userData.apertures){
      const dy=s.y-world.altitude(s.x,s.z);
      if(dy<.2||dy>5.5)continue;
      assert(Math.abs(s.nx*s.nx+s.nz*s.nz-1)<1e-5);
      assert(s.width>0&&s.h>0&&s.top>s.y);
      lit++;stores+=Number(s.store)
    }
    mesh.geometry.dispose()
  }
  console.log('LOD',lod,{styled,tagged,overlap,lit,stores});
  if(!lod){
    assert.deepEqual([...programs].sort((a,b)=>a-b),Array.from({length:14},(_,i)=>i+1));
    assert.deepEqual([...tags].sort((a,b)=>a-b),[-3,-2,-1,1,2,3,4,5,6]);
    assert(styled>=8128&&tagged>=240&&overlap>=16);
    assert(lit>0&&stores>0);
  }else assert(styled>=6048&&!tagged)
}

// A split worker mesh is one block of lights. Use the first partition's
// original list once, without counting each mesh as a new light source.
const job={kind:'b',items:[buildings.get(102291497)],lod:0};
const packet=districtPacket(job,world,[]);
const node=drawDistrict(job,structuredClone(packet),world,{solid:material});
const lamps=(node.isMesh?node:node.children[0]).userData.apertures;
assert.deepEqual(lamps,packet.apertures);
const source=lamps.find(s=>s.store);
assert(source);
const camera=new T.PerspectiveCamera(55,16/9,.1,100);
camera.position.set(source.x+8*source.nx,source.y,source.z+8*source.nz);
camera.lookAt(source.x,source.y,source.z);
camera.updateMatrixWorld();
const twilight={value:0},game={q:2,light:{u:{twilight}},world,stream:{apertures:new Map([['b',lamps]])}};
const c=new ClusterLight();
c.update(game,camera,1920,1080,true);
assert.equal(c.count,0);
twilight.value=1;
c.update(game,camera,1920,1080,true);
const count=c.count;
assert(count>0&&count<=lamps.length);
const values=c.values.slice(0,count*12);
c.update(game,camera,1920,1080);
assert.equal(c.count,count);
assert.deepEqual(c.values.slice(0,count*12),values);
assert(c.max>0);
console.log('Worker / clustered emitters',lamps.length,count);

// Loading the new V22 atlas cannot take over either of the two main plate
// slots. Decodes out of order must switch the slots only on a new visit.
const loaded=[];
globalThis.Image=class{
  async decode(){this.width=1600;loaded.push(this.src)}
};
const light={renderer:{isNativeGPU:true}},maps=counterMaps(light);
const extra=()=>classify({uniforms:{...maps,letterMask:{}}},{attributes:{}},{}).extra;
visitWindows(light,575,230);
assert.deepEqual(extra().slice(1,3),[0,0]);
await Promise.all([maps.frontagesMap,maps.sideMap,maps.bayMap].map(t=>t.value.userData.loading));
assert.deepEqual(extra().slice(1,3),[2,4]);
assert.equal(maps.frontagesReady.value,1);
visitWindows(light,-104.4,39.5);
assert.equal(extra()[2],0);
await maps.bayMap.value.userData.loading;
assert.equal(extra()[2],3);
visitWindows(light,50,50);
assert.equal(extra()[2],0);
assert.equal(loaded.filter(name=>name.endsWith('/frontages.webp')).length,1);
