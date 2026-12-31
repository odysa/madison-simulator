// The title can handle input while an area loads. A synchronous build
// (tooling or a live season switch) must produce exactly the same survey,
// buffer bytes, obstacle heights, props and fleet as that incremental path.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {prepareScenery,finish} from '../src/scenery-build.js';
import {Terrace} from '../src/terrace.js';
import {Lake} from '../src/lake.js';
import {drive} from '../src/ramp.js';

function* sample(){
  yield;
  yield;
  return 12
}
assert.equal(finish(sample()),12);
const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const raw=read('campus'),elevation=read('height'),back=read('backdrop');
const light={solid:new T.ShaderMaterial(),u:{highQuality:{value:1}}};
const camera=new T.PerspectiveCamera();
const stats={surfaces:0,bytes:0,probes:0};
const sync=(Type,...args)=>new Type(...args);
async function build(construct,summer){
  const h=elevation.buffer.slice(elevation.byteOffset,elevation.byteOffset+elevation.byteLength);
  const w=await construct(Campus,JSON.parse(raw),new Int16Array(h),back);
  assert(w instanceof Campus);
  const scene=new T.Scene();
  w.texturedShore=true;
  if(summer)w.setPiers(true);
  const terrace=await construct(Terrace,scene,w,light);
  drive(scene,w,light);
  const lake=await construct(Lake,scene,w,light);
  assert(lake instanceof Lake&&terrace instanceof Terrace);
  w.moorings=lake.moored;
  camera.position.set(22,3.22,19);
  terrace.update(22,19);
  lake.update(111,camera);
  const objects=[];
  scene.traverse(o=>{if(o.geometry)objects.push(o)});
  return {w,objects,scene,terrace,lake}
}
function data(a,b){
  assert.equal(!!a,!!b);
  if(!a)return;
  const x=a.array,y=b.array;
  assert.deepEqual([a.itemSize,a.normalized,x.constructor,x.byteLength],
    [b.itemSize,b.normalized,y.constructor,y.byteLength]);
  const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
  assert.equal(Buffer.compare(bytes(x),bytes(y)),0);
  stats.bytes+=x.byteLength
}
for(const summer of [false,true]){
  const a=await build(sync,summer);
  // Even if all the meshes were free to build, an explicit checkpoint
  // must not lose entries between the first and last chunks.
  let ticks=0;
  const id=setInterval(()=>ticks++,0);
  let b;
  try{b=await build(prepareScenery,summer)}finally{clearInterval(id)}
  assert(ticks>0);
  assert.deepEqual(a.w.terraceSeats,b.w.terraceSeats);
  assert.deepEqual(a.w.moorings,b.w.moorings);
  assert.equal(a.w.buildings.length,b.w.buildings.length);
  assert.deepEqual(a.w.trees,b.w.trees);
  assert.equal(a.objects.length,b.objects.length);
  assert(a.objects.length>65);
  for(const [i,obj] of a.objects.entries()){
    const cmp=b.objects[i];
    assert.equal(obj.name,cmp.name);
    assert.equal(obj.visible,cmp.visible);
    const x=obj.geometry,y=cmp.geometry;
    data(x.index,y.index);
    assert.deepEqual(Object.keys(x.attributes),Object.keys(y.attributes));
    for(const key in x.attributes)data(x.attributes[key],y.attributes[key]);
    data(obj.instanceMatrix,cmp.instanceMatrix);
    data(obj.instanceColor,cmp.instanceColor);
    stats.surfaces++
  }
  for(let x=-160;x<166;x+=1.208)for(let z=-60;z<96;z+=1.178){
    assert.equal(a.w.floor(x,z),b.w.floor(x,z));
    assert.equal(a.w.collide(x,z,.219),b.w.collide(x,z,.219));
    stats.probes++
  }
  for(const result of [a,b])result.lake.dispose()
}
console.log(stats)
