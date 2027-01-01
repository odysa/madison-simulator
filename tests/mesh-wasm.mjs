// The whole GPU stream must match, including unused slots after reuse.
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {Campus} from '../src/geo.js';
import {blocksFor} from '../src/arrival-blocks.js';
import {blockBatch} from '../src/architecture.js';
import {registerGlazing} from '../src/building-glazing.js';
import {compactBlock} from '../src/district-packets.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';
import {packVertices} from '../src/native-mesh.js';

const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const data=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(data.buffer,data.byteOffset,data.length/2));
const {blocks}=blocksFor(world);
assert(await pavement().ready);
const wasm=nativeKernels('mesh'),bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
let count=0,vertices=0;
function verify(g,native=true){
  for(const cut of [false,true]){
    const js=packVertices(g,cut,null),out=packVertices(g,cut,wasm);
    assert.equal(out.buffer===wasm.memory.buffer,cut&&native==='cut'||native===true);
    const a=bytes(js),b=bytes(out);
    if(!a.equals(b)){
      const i=a.findIndex((v,k)=>v!==b[k]);
      assert.fail([g.name,cut,i,a[i],b[i]].join('/'))
    }
    assert(bytes(packVertices(g,cut,{})).equals(a))
  }
  vertices+=g.attributes.position.count;count++
}
const models=read('visitors');
for(const {geometry} of decodeVisitors(models.buffer.slice(models.byteOffset,models.byteOffset+models.byteLength)).values())verify(geometry);
const coords=[[0,0],[384,256],[640,384],[128,128],[-128,0],[-256,128],[-512,128],[128,384]];
const items=process.argv.includes('--full')?[...blocks.cells.values()]:coords.map(([x,z])=>blocks.get(x,z));
for(const lod of [0,1,2])for(const group of items){
  const b=blockBatch(group,world,lod,wasm);
  if(!b.idx.length)continue;
  const mesh=b.mesh(new T.MeshBasicMaterial());
  if(lod<2)registerGlazing(mesh);
  const native=mesh.geometry.attributes.position.count>=128;
  verify(mesh.geometry,native);
  compactBlock(mesh);
  verify(mesh.geometry,native)
}
const g=new T.PlaneGeometry(25,25,96,93),n=g.attributes.position.count;
const values=[0,-0,1,-1,65504,-65504,2**-25,2**-24,-(2**-15),2**-14,2**-13,1234.91];
g.setAttribute('hinge',new T.BufferAttribute(Float32Array.from({length:n*3},(_,i)=>values[i%values.length]),3));
g.setAttribute('tint',new T.BufferAttribute(Uint8Array.from({length:n*4},(_,i)=>i),4,true));
verify(g);
g.deleteAttribute('normal');g.deleteAttribute('hinge');g.deleteAttribute('uv');g.deleteAttribute('tint');
verify(g);
g.setAttribute('heightDelta',new T.BufferAttribute(Float32Array.from({length:n},(_,i)=>values[i%values.length]),1));
verify(g);
// Standard Three.js skin indices may use 16-bit IDs and float weights.
// Exercise both layouts, pages larger than 8192, and a nonstandard fallback.
g.setAttribute('skinIndex',new T.BufferAttribute(Uint16Array.from({length:n*4},(_,i)=>i%16),4));
g.setAttribute('skinWeight',new T.BufferAttribute(new Float32Array(n*4).fill(.25),4));
verify(g);
g.setAttribute('skinIndex',new T.BufferAttribute(Float32Array.from({length:n*4},(_,i)=>(i*47)%16),4));
g.setAttribute('skinWeight',new T.BufferAttribute(Float32Array.from({length:n*4},(_,i)=>((i*167)%256)/255),4));
verify(g);
g.setAttribute('skinIndex',new T.BufferAttribute(Uint16Array.from({length:n*4},(_,i)=>i%16),4,true));
verify(g,'cut');
verify(new T.BoxGeometry(),false);

// An instance stream may reserve more than a vertex page. Its capacity
// must never change the offsets of subsequent vertex attributes.
wasm.mesh_input(14870,14870*20);
const attribute=(size,Type,fn,normalized=false)=>
  new T.BufferAttribute(Type.from({length:n*size},(_,i)=>fn(i)),size,normalized);
const axisValues=[-351,-250,-149.5,-50,-37.5,-1,-0,0,.45,49.98,50,120.4,350];
for(const name of ['axis','axis2','spot','trail','spray','flow','enclosure']){
  const geo=new T.BufferGeometry().setAttribute('position',g.attributes.position);
  if(name==='axis')geo.setAttribute(name,attribute(1,Float32Array,i=>axisValues[i%axisValues.length]));
  else if(name==='axis2')geo.setAttribute('axis',attribute(2,Float32Array,i=>Math.sin(i)));
  else if(name==='enclosure'){
    geo.setAttribute('tile',attribute(1,Float32Array,i=>i-32));
    geo.setAttribute(name,attribute(1,Uint8Array,i=>i%256,true))
  }else{
    geo.setAttribute(name,attribute(4,Float32Array,i=>Math.cos(i)));
    if(name==='spray')geo.setAttribute('slot',attribute(1,Float32Array,i=>i%5))
  }
  verify(geo)
}
for(const detail of [true,false]){
  const {motorGeometry}=await import('../src/life-traffic-model.js');
  const {coachGeometry}=await import('../src/bus-coach.js');
  for(const kind of ['long','short'])verify(coachGeometry(kind,detail));
  for(let i=0;i<8;i++)verify(motorGeometry(i*7,detail))
}
const modelsForRooms=[(await import('../src/rathskeller-room.js')).roomModel,
  (await import('../src/redgym-room.js')).roomModel,(await import('../src/college-model.js')).collegeModel,
  (await import('../src/college-upper.js')).upperModel];
for(const make of process.argv.includes('--full')?modelsForRooms:modelsForRooms.slice(0,1)){
  for(const page of make().pages){
    const geo=new T.BufferGeometry();
    for(const [name,key,size,normalized] of [['position','xyz',3],['normal','norm',3,true],['uv','tex',2],
      ['coat','finish',4,true],['sampleAt','light',2]])geo.setAttribute(name,new T.BufferAttribute(page[key],size,normalized));
    verify(geo,page.xyz.length>=384&&page.xyz.length<=524288*3)
  }
}
console.log({count,vertices})
