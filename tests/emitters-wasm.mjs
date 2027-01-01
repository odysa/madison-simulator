// Check the uploaded bytes, sorted order, distance fades, edge coverage,
// shadowed street lamps, capacity ties and changes in active blocks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
import {arrivalBlocks} from '../src/arrival-blocks.js';
import {Street} from '../src/street.js';
import {campusHeads,NightLights} from '../src/night-lights.js';
import {ClusterLight} from '../src/cluster-light.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const api=nativeKernels(),scene=new T.Scene(),cam=new T.PerspectiveCamera(68,1.4,.1,1200);
const light={u:{time:{value:0},twilight:{value:1},lampCount:{value:3}},solid:new T.MeshBasicMaterial()};
let calls=0,uploads=0,traps=0,samples=0,largest=0,total=0;
const wasm={...api,light_sources(n){uploads++;return api.light_sources(n)},
  light_visible(n){calls++;return api.light_visible(n)}
};
const a=new ClusterLight(),b=new ClusterLight();
const street=new Street(scene,world,light),stream=new WorldStream(scene,world,light,2);
const nightLights={heads:campusHeads(street.tiles,world),life:{street}};
const game={q:2,stream,world,light,nightLights};
function verify(w=1920,h=1080,kernel=wasm){
  a.update(game,cam,w,h,true,null);b.update(game,cam,w,h,true,kernel);
  assert.equal(b.count,a.count,'pose '+samples);
  const bytes=c=>Buffer.from(c.values.buffer,0,c.count*48);
  assert(bytes(a).equals(bytes(b)),'light data mismatch at pose '+samples);
  largest=Math.max(largest,a.count);total+=a.count;samples++
}
const full=process.argv.includes('--full');
const places=[[53,63],[78,108],[640,260],[-240,203],[-731,-68],[-1277,541],[243,470]];
for(const [x,z] of places.slice(0,full?7:3)){
  stream.clear();
  for(const job of arrivalBlocks(world,{x,z}))if(job.lod===0)stream.build(job);
  NightLights.prototype.gather.call(nightLights,x,z);
  for(let i=0;i<(full?960:56);i++){
    cam.position.set(x+45*Math.sin(i*.17),world.altitude(x,z)+1.7+2*Math.cos(i*.11),z+45*Math.cos(i*.1));
    cam.rotation.set(Math.sin(i*.07)*.8,i*.219,0);
    cam.fov=24+i%80;cam.updateProjectionMatrix();cam.projectionMatrix.elements[8]=Math.sin(i)*.001;cam.updateMatrixWorld();
    light.u.twilight.value=[.098,.263,.57,.915,1][i%5];light.u.lampCount.value=i%9;
    verify(412+i%1024,278+i%991);
    if(i===2)api.memory.grow(1);
    if(i===13)NightLights.prototype.gather.call(nightLights,x+13,z)
  }
}
assert(calls===samples&&total>0);assert.equal(uploads,full?14:6);
stream.clear();
cam.position.set(0,0,0);cam.rotation.set(0,0,0);cam.updateMatrixWorld();
light.u.lampCount.value=0;light.u.twilight.value=1;
nightLights.still=Array.from({length:277},(_,i)=>[0,0,-18,0,null,.1+i/400]);
verify();assert.equal(largest,192);
verify(640,390,{...wasm,light_visible(){traps++;throw Error('failed')}});
assert.equal(traps,1);verify();
game.lampProxies={lamps:[{x:1,y:1,z:-7,weight:0,spot:true}]};
const before=calls;verify();assert.equal(calls,before);
light.u.twilight.value=0;verify();assert.equal(b.count,0);
console.log({samples,calls,uploads,total,largest,traps});
