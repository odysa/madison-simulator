// Verify both index widths, material tags, the opening attribute for glazed
// windows, and the landmark shader selection at all three detail levels.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {blocksFor} from '../src/arrival-blocks.js';
import {blockBatch,building} from '../src/architecture.js';
import {Batch} from '../src/mesh.js';
import {facadeDetail} from '../src/landmark-surfaces.js';
import {registerGlazing} from '../src/building-glazing.js';
import {facadeBatch} from '../src/panel-batch.js';
import {districtPacket} from '../src/district-packets.js';
import {districtKernels,terrainPacketBuilder} from '../src/terrain-kernel.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';

const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const {blocks}=blocksFor(world);
const full=process.argv.includes('--full');
const sample=[[0,0],[384,256],[640,384],[128,128],[-128,0],[-256,128],[-512,128],[128,384]];
const cells=full?[...blocks.cells.values()]:sample.map(([x,z])=>blocks.get(x,z)).filter(b=>b.length);
assert(await pavement().ready);
const client=nativeKernels('panels'),worker=districtKernels();
const types=new Set();
function compare(a,b,lod,api){
  assert.deepEqual(facadeDetail(a,lod),facadeDetail(b,lod));
  const x=a.geometry(),y=b.geometry();
  if(lod<2){
    const left={geometry:x,userData:{}},right={geometry:y,userData:{}};
    registerGlazing(left,true);
    registerGlazing(right,true,api);
    assert.deepEqual(right.userData.apertures,left.userData.apertures)
  }
  assert.deepEqual(y.boundingSphere,x.boundingSphere);
  assert.deepEqual(Object.keys(y.attributes),Object.keys(x.attributes));
  const attributes=g=>[g.index,...Object.values(g.attributes)];
  for(const [i,src] of attributes(x).entries()){
    const dst=attributes(y)[i];
    assert.equal(dst.itemSize,src.itemSize);
    assert.equal(dst.normalized,src.normalized);
    assert.equal(dst.array.constructor,src.array.constructor);
    assert.notEqual(dst.array.buffer,api.memory.buffer);
    const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
    assert.equal(bytes(src.array).compare(bytes(dst.array)),0,'attribute '+i)
  }
  types.add(y.index.array.BYTES_PER_ELEMENT);
  x.dispose();y.dispose();
  return y.attributes.position.count
}
const totals=[];
for(const lod of [0,1,2]){
  let native=0,vertices=0,expanded=0,edits=0;
  for(const [i,items] of cells.entries()){
    const api=(i+lod)%2?client:worker;
    let calls=0;
    const probe={...api,panel_expand(n){calls++;return api.panel_expand(n)}};
    const a=new Batch();
    for(const b of items)building(a,b,world,lod);
    const b=blockBatch(items,world,lod,probe);
    const n=compare(a,b,lod,api);
    if(calls){native++;expanded+=n}
    else if(n)edits++;
    vertices+=n
  }
  assert(native>cells.length/2);
  if(lod===0)assert(edits>0);
  totals.push({lod,blocks:cells.length,native,edits,vertices,expanded})
}
assert.equal(types.size,2);

// A model can edit per-vertex data mid-build and append more primitives.
// Fail after a complete page, when a partial result would be easy to miss.
function model(m,edit){
  m.at(4,3,1,.43);
  for(let i=0;i<1050;i++)m.panel(i,.5,-.1,1,.2,0x6b3e1a,-13);
  m.tile[13]=9;
  m.tri([0,0,0],[0,1,0],[0,0,1],0x228822,8);
  if(edit){
    m.col[13]*=.75;
    m.pos[2]-=.15;
    m.ns[1]=.5;
    m.uv[0]=.1
  }
  m.box(4,5,6,1,2,3,0x22ff55,3)
}
for(const edit of [false,true]){
  let calls=0;
  const broken={...worker,panel_expand(n){
    if(++calls===2){worker.memory.grow(1);throw Error('trap')}
    return worker.panel_expand(n)
  }};
  const a=new Batch();model(a,edit);
  const make=()=>facadeBatch([edit],world,0,broken,model);
  compare(a,make(),0,worker);
  compare(a,make(),0,worker);
  assert.equal(calls,edit?0:2)
}

// The district worker shares a height field with the panel and partition
// kernels and freely transfers every completed block to the main thread.
const terrain=terrainPacketBuilder(world,worker);
const tile=terrain(256,256,0);
let pages=0;
const growing={...worker,panel_input(){
  pages++;worker.memory.grow(1);return worker.panel_input()
}};
const job={items:blocks.get(0,0),kind:'b',lod:0};
const transfer=[];
const ref=districtPacket(job,world,[]);
const packet=districtPacket(job,world,transfer,growing);
terrain.refresh();
assert.equal(pages,1);
assert.deepEqual(structuredClone(packet,{transfer}),ref);
assert.deepEqual(terrain(256,256,0),tile);
assert.deepEqual(districtPacket(job,world,[],growing,false),ref);
assert.equal(pages,1);
console.table(totals);
