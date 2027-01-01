import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,random} from '../src/geo.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {shoulderField} from '../src/trail.js';
import {colorGrass,grassBands} from '../src/grass-field.js';
import {meadow} from '../src/meadow.js';
import {pedestrianBatch} from '../src/traffic-kernel.js';
import {TrafficFlow,yieldGap} from '../src/life-traffic-flow.js';

assert(await pavement().ready);
const kernel=nativeKernels(),calls={};
const wasm={...kernel};
for(const k of ['lawn_field','lawn_tint','path_field','traffic_gap']){
  calls[k]=0;
  wasm[k]=(...args)=>{calls[k]++;return kernel[k](...args)}
}
const bands=grassBands(null);
assert.deepEqual(grassBands(wasm),bands);
assert.equal(calls.lawn_field,1);
assert.deepEqual(grassBands({lawn_field(){throw Error('trap')}}),bands);
const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const tiles=[];
for(let x=-2304;x<=0;x+=128)for(let z=-512;z<256;z+=128){
  const roads=world.roadsGrid.get(x,z);
  const a=shoulderField(roads,x,z),b=shoulderField(roads,x,z,wasm);
  assert.deepEqual(b?.image.data,a?.image.data);
  if(a)tiles.push([roads,x,z])
}
// Mixed slope, zero-length, reversed and clipped segments. Reusing a
// smaller span after a full-height stroke must never retain old pixels.
const rand=random(7109);
for(let j=0;j<64;j++){
  const x=-512,z=-256,p=[];
  for(let i=0;i<6;i++)p.push(x-15+rand()*154,z-15+rand()*154);
  p.push(...p.slice(-2));
  const roads=[[0,rand()*8+.1,4,'Howard Temin Lakeshore Path',p]];
  const a=shoulderField(roads,x,z),b=shoulderField(roads,x,z,wasm);
  assert.deepEqual(b?.image.data,a?.image.data);
  if(a){a.dispose();b.dispose()}
}
const interrupt={...kernel,path_field(...args){kernel.path_field(...args);throw Error('trap')}};
assert.deepEqual(shoulderField(...tiles[0],interrupt).image.data,shoulderField(...tiles[0]).image.data);
// Exercise the real cells. A threshold above 196 roots silently
// prevented the browser's opt-in path from running on any quality tier.
const material=new T.MeshBasicMaterial();
for(const q of [0,1,2]){
  const make=()=>meadow(world,material,-228,196,4,q,random(-228*6719+196*15373+1544));
  const a=make(),b=make(),before=calls.lawn_tint;
  assert(a.count>0&&a.count<=196);
  colorGrass(a);colorGrass(b,wasm);
  assert.equal(calls.lawn_tint,before+1);
  assert.deepEqual(a.instanceColor.array,b.instanceColor.array);
  assert.deepEqual(a.instanceMatrix.array,b.instanceMatrix.array);
  a.dispose();b.dispose()
}
const rng=random(684);
const n=16384,roots=new Float32Array(n*16),color=Float32Array.from({length:n*3},()=>rng());
const mesh={count:n,geometry:{attributes:{tint:{count:0}}},instanceMatrix:{array:roots},instanceColor:{array:color.slice()}};
for(let k=12;k<roots.length;k+=16){
  roots[k]=rng()*5000-3000;roots[k+1]=rng()*26;roots[k+2]=rng()*3000-1200
}
function tint(api){
  mesh.instanceColor.array.set(color);
  colorGrass(mesh,api);
  return mesh.instanceColor.array
}
const ref=tint(null).slice();
assert.deepEqual(tint(wasm),ref);
kernel.memory.grow(1);
assert.deepEqual(tint(wasm),ref);
assert.deepEqual(tint({}),ref);
const users=Array.from({length:96},()=>({x:rng()*200-100,z:rng()*200-100,vx:rng()*10-5,vz:rng()*10-5,radius:.2+rng()}));
const cars=Array.from({length:48},()=>{
  const a=rng()*6.28;
  return {x:rng()*160-80,z:rng()*160-80,speed:rng()*14,dx:Math.cos(a),dz:Math.sin(a),width:1,half:2.5}
});
const specials=[{...users[3],mine:true},{...users[7],car:{}}];
function traffic(api){
  const batch=pedestrianBatch(api,users,cars.length);
  let total=0;
  for(const v of cars){
    let d=Infinity;
    if(batch)d=batch.gap(v);
    else for(const p of users)d=Math.min(d,yieldGap(v,p));
    if(isFinite(d))total+=d
  }
  return total
}
for(let j=0;j<40;j++){
  users[j].vx=0;
  const batch=pedestrianBatch(wasm,users.concat(specials),cars.length);
  assert.deepEqual(batch.rest,specials);
  for(const v of cars)assert.equal(batch.gap(v),Math.min(...users.map(p=>yieldGap(v,p))))
}
assert.equal(traffic(null),traffic(wasm));
// Include lane changes and stopping distances in a paired simulation.
const jsFlow=new TrafficFlow(world),rustFlow=new TrafficFlow(world);
for(let i=0;i<120;i++){
  const t=12+(i+1)*.05;
  const crowd=users.concat([{...users[0],mine:true}]);
  jsFlow.step(t,.05,crowd,null);
  rustFlow.step(t,.05,crowd,wasm);
  const state=flow=>flow.units.map(v=>[v.x,v.z,v.speed,v.yields,v.emergency,v.blocked]);
  assert.deepEqual(state(jsFlow),state(rustFlow))
}
assert.equal(pedestrianBatch({},users,48),undefined);
assert(Object.values(calls).every(Boolean));
console.log({tiles:tiles.length,roots:n,calls});
if(process.argv.includes('--bench')){
  for(const [name,run,count] of [
    ['path',api=>{for(const [roads,x,z] of tiles)shoulderField(roads,x,z,api).dispose()},1],
    ['lawn',tint,5],['traffic',traffic,100]
  ]){
    const samples=[[],[]];
    for(let i=0;i<25;i++)for(const k of [i%2,1-i%2]){
      const start=performance.now();
      for(let r=0;r<count;r++)run(k?kernel:null);
      if(i>=4)samples[k].push((performance.now()-start)/count)
    }
    console.log(name,samples.map(s=>s.sort((a,b)=>a-b)[10]))
  }
}
