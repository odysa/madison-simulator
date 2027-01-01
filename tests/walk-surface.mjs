import {createPainter,pavement,nativeKernels} from '../src/walk-bridge.js';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {WalkField,writeWalk} from '../src/walk-surface.js';
import {Campus,closest} from '../src/geo.js';
import {PLACES} from '../src/places.js';

const accelerated=pavement();
assert.equal(await accelerated.ready,true);
const view=new WalkField();
const map=view.data;
const path=[-27,-24,-9,-7,6,15,28,19];
const road=[0,2.22,1,'Sloping walk',path];
writeWalk(map,[road],-32,-32);
let worst=0,samples=0;
for(let j=0;j<512;j+=2)for(let i=0;i<512;i++){
  const x=(i+.5)/8-32,z=(j+.5)/8-32;
  const dist=1.11-closest(path,x,z).dist;
  const index=4*(j*512+i);
  if(Math.abs(dist)>.48)continue;
  const deviation=Math.abs((map[index]/255-.5)-dist);
  worst=Math.max(worst,deviation);samples++;
  const angle=Math.hypot(map[index+1]/127.5-1,map[index+2]/127.5-1);
  assert(Math.abs(angle-1)<.007);
  assert.equal(map[index+3],255)
}
assert(samples>3200&&worst<.00197);
console.log('Checked signed distances at',samples,'points, error below',Math.ceil(1000*worst),'mm');
for(const [kind,material] of [[5,1],[6,1],[7,1],[4,2],[1,2],[8,4],[0,3]]){
  writeWalk(map,[[kind,2,material,'',path]],-32,-32);
  assert(!map.some(v=>v))
}
const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const height=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(height.buffer,height.byteOffset,height.byteLength/2));
for(const id of ['avenue','bascom','redgym','library','stadium','union','garden']){
  const {x,z}=PLACES.find(p=>p.id===id);
  const t=performance.now();
  assert(view.update(world,x,z,accelerated));
  const dt=performance.now()-t;
  const [X,Z]=view.origin.toArray();
  assert(!view.update(world,X+33,Z+34,accelerated));
  const first=view.data.slice();
  assert(view.update(world,X+44,Z+32,accelerated));
  // Resampling after an 8 m tile shift does not rephase any cut.
  const skip=Math.round((view.origin.x-X)*8);
  let blades=0,changed=0;
  for(let j=4;j<508;j++)for(let i=skip+4;i<508;i++){
    const k=(j*512+i)*4;
    if(first[k]>128)blades++;
    for(let q=0;q<4;q++)if(first[k+q]!==map[k+q-4*skip])changed++
  }
  console.log(id,Math.round(dt*10)/10,'ms to refresh',blades,'pixels,',changed,'changed');
  assert(blades>600);assert.equal(changed,0)
}
const check=new WalkField(),motion=[],fresh=[];
for(let i=0;i<76;i++){
  const x=-196+Math.sin(1.17+i*.21)*112,z=242+Math.cos(.481+i*.28)*79;
  let t=performance.now();
  if(!view.update(world,x,z,accelerated))continue;
  motion.push(performance.now()-t);
  check.origin.set(Infinity,Infinity);
  t=performance.now();
  check.update(world,x,z);
  fresh.push(performance.now()-t);
  assert.equal(view.origin.x,check.origin.x);
  assert.equal(view.origin.y,check.origin.y);
  // A full render after a teleport must agree with incremental travel.
  if(Buffer.compare(view.data,check.data)!==0)throw new Error('walking shifted the pavement at step '+i)
}
const avg=a=>a.reduce((p,q)=>p+q)/a.length;
console.log('Uniform snapshots through',motion.length,'diagonal moves, average milliseconds',avg(motion),'full refresh',avg(fresh))

assert.equal(accelerated.active(),true);
// No work may be lost during startup, when CSP blocks WASM, or on a trap.
const blocked=createPainter(async()=>{throw Error('blocked')});
const reference=new WalkField(),fallback=new WalkField();
const compare=(paint,x,z)=>{
  reference.update(world,x,z);
  fallback.update(world,x,z,paint);
  assert.equal(Buffer.compare(reference.data,fallback.data),0);
};
compare(blocked,-124,224);
assert.equal(await blocked.ready,false);
compare(blocked,-112,240);
// Missing browser decompression support cannot leave a half-ready module.
const decompress=globalThis.DecompressionStream;
try{
  globalThis.DecompressionStream=undefined;
  const cold=await import('../src/walk-bridge.js?noInflate');
  const paint=cold.pavement();
  compare(paint,-104,248);
  assert.equal(await paint.ready,false);
  assert.equal(cold.nativeKernels(),undefined);
  compare(paint,-100,252)
}finally{globalThis.DecompressionStream=decompress}
let calls=0;
const trapped=createPainter(async()=>()=>{calls++;throw Error('trap')});
await trapped.ready;
compare(trapped,-96,256);
compare(trapped,-80,264);
assert.equal(calls,1);
assert.equal(trapped.active(),false);
globalThis.location={search:'?wasm=off'};
const off=await import('../src/walk-bridge.js?allOff');
assert.equal(off.pavement(),writeWalk);
const optIn=['lawn','beds'],standard=['bus','riding','ground','textures','sprays','woodland','path','turf'];
for(const part of [...optIn,...standard])assert.equal(off.nativeKernels(part),undefined);
for(const part of optIn)assert.equal(nativeKernels(part),undefined);
for(const part of standard)assert.equal(nativeKernels(part),nativeKernels());
globalThis.location.search='?wasm=all';
const all=await import('../src/walk-bridge.js?allOn');
assert(await all.pavement().ready);
for(const part of [...optIn,...standard])assert.equal(all.nativeKernels(part),all.nativeKernels());
globalThis.location.search='?groundWasm=off&sprayWasm=off&textureWasm=off&busWasm=off&ridingWasm=off&woodlandWasm=off&pathWasm=off&turfWasm=off&lawnWasm=on';
const selective=await import('../src/walk-bridge.js?selective');
assert(await selective.pavement().ready);
for(const part of standard)assert.equal(selective.nativeKernels(part),undefined);
assert.equal(selective.nativeKernels('beds'),undefined);
assert.equal(selective.nativeKernels('lawn'),selective.nativeKernels());
globalThis.location.search='?turfWasm=on';
const beds=await import('../src/walk-bridge.js?beds');
assert(await beds.pavement().ready);
for(const part of ['turf','beds'])assert.equal(beds.nativeKernels(part),beds.nativeKernels());
assert.equal(beds.nativeKernels('lawn'),undefined);
globalThis.location.search='?walkWasm=off';
assert.equal((await import('../src/walk-bridge.js?walkOff')).pavement(),writeWalk);
delete globalThis.location;
