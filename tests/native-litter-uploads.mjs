// Replay high-detail campus turns through the real selector. Count bytes
// at writeBuffer, not FPS or driver bandwidth. No GPU required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Landscape} from '../src/landscape.js';
import {GroundView} from '../src/ground-view.js';
import {LawnGround} from '../src/lawn-ground.js';
import {fallMaterial} from '../src/leaf-fall.js';
import {PLACES} from '../src/places.js';
import {uploadInstances} from '../src/foliage-upload.js';
import {createDetails,uploadDetailInstances} from '../src/native-details.js';

let bytes=0,baseline=0;
const queue={writeBuffer(dst,offset,src,start,count){
  bytes+=count*4;
  dst.set(src.subarray(start,start+count),offset/4)
}};
const entries=new WeakMap();
function submit(data,n){
  let e=entries.get(data);
  if(!e){
    e={version:-1,buffer:new Float32Array(data.array.length)};
    entries.set(data,e)
  }
  const end=n*data.stride;
  // Previous policy rewrote the visible prefix for every new revision.
  if(e.rev!==data.version){e.rev=data.version;e.size=0}
  if(end>e.size){baseline+=(end-e.size)*4;e.size=end}
  uploadDetailInstances(queue,e,data,n);
  const before=bytes;
  uploadDetailInstances(queue,e,data,n); // same buffer for contact pass
  assert.equal(bytes,before);
  assert.deepEqual(e.buffer.subarray(0,end),data.array.subarray(0,end))
}
const data=new T.InstancedInterleavedBuffer(new Float32Array(16*12),16);
submit(data,12);
function change(a,b,value){
  data.array.fill(value,a*16,b*16);
  uploadInstances(data,a,b);
  data.clearUpdateRanges() // WebGL can consume its own ranges independently
}
change(5,6,1);submit(data,12);
assert.equal(bytes,13*64);
change(3,9,2);submit(data,4);submit(data,12);
change(10,12,3);submit(data,4);submit(data,12);
change(2,6,4);change(10,12,5);submit(data,9);submit(data,12);
data.array.fill(6);data.needsUpdate=true;submit(data,12);

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={u:{},plants:new T.MeshBasicMaterial()};
const grade=new LawnGround(),view=new GroundView();
const landscape=Object.assign(Object.create(Landscape.prototype),{scene,w,light,grade,view,
  turf:new T.MeshBasicMaterial(),cells:new Map(),fall:fallMaterial(light,grade)
});
const cam=new T.PerspectiveCamera(65,16/9,.1,1200);
for(const id of ['terrace','lakeshore','bascom']){
  const {x,z}=PLACES.find(p=>p.id===id);
  landscape.update(x,z,2,true);
  cam.position.set(x,w.floor(x,z)+1.65,z);
  bytes=baseline=0;
  for(let i=0;i<=60;i++){
    cam.rotation.set(-.28,i*Math.PI/30,0,'YXZ');
    cam.updateMatrixWorld();
    view.render(landscape.cells,cam,cam.position.y<15&&z<135);
    for(const m of landscape.cells.values())if(m?.name==='Fallen leaves'){
      const g=m.children[0].geometry;
      if(g.instanceCount)submit(g.attributes.leafOrigin.data,g.instanceCount)
    }
  }
  console.log(id,{baseline,bytes});
  assert(bytes<baseline)
}

// A stationary eye with glows and no leaf movement shares one uniform.
// Wake, haze and focal changes still trigger a write before drawing.
globalThis.GPUShaderStage={VERTEX:1};
globalThis.GPUBufferUsage={COPY_DST:1,UNIFORM:2};
globalThis.GPUTextureUsage={COPY_DST:1,TEXTURE_BINDING:2};
const noop=()=>{},writes=[];
const device={
  createBindGroupLayout:noop,createPipelineLayout:noop,createRenderPipelineAsync:noop,
  createTexture:()=>({createView:noop,destroy:noop}),createBuffer:()=>({destroy:noop}),
  createBindGroup:noop,queue:{writeBuffer:(_,offset,data)=>writes.push(data.slice())}
};
const pass={setBindGroup:noop,setPipeline:noop};
const u={leafVel:{value:new T.Vector2()},leafWake:{value:Array.from({length:6},()=>new T.Vector4())},
  haze:{value:.125}};
const game={camera:cam,light:{u},renderer:{page:()=>({})}};
const details=await createDetails(device,game,{});
const draw=()=>details.draw(pass,game,[],[{geometry:{instanceCount:0}}],0);
for(let i=0;i<60;i++)draw();
assert.equal(writes.length,1);
u.leafWake.value[5].w=7;draw();
assert.equal(writes[1][31],7);
u.haze.value=.25;draw();
assert.equal(writes[2][2],.25);
cam.fov=45;cam.updateProjectionMatrix();draw();
assert.equal(writes[3][5],Math.fround(cam.projectionMatrix.elements[5]));
assert.equal(writes.length,4);
details.destroy();
