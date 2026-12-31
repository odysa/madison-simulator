// Exercise actual Armory cards through the local ray worker's CPU packing.
import assert from 'node:assert/strict';
import {Batch} from '../src/mesh.js';
import {langdonIvy} from '../src/armory-vines.js';
import {buildField} from '../src/ray-bvh.js';

const b=new Batch();
langdonIvy(b,-.189,12.662);
const opaque=[-33,-34,-41,7,40,43,128];
for(const id of opaque)b.panel(-8,3,0,1,1,0xffffff,id);
const set={kind:'facade',position:b.pos,index:b.idx,uv:b.uv,tint:b.col,tile:b.tile};
const layers=[33,34,41];
const eye=[-8,3,2];
const {data,count,end}=buildField([set],eye);
const seen=new Set();
let leaves=0;
for(let i=0;i<count;i++){
  const k=end*4+i*16,id=data[k+15];
  seen.add(id);
  assert.equal(data[k+14],2,'surface kind changed');
  if(!layers.includes(id)){
    assert.equal(data[k+7],0,'masked unrelated facade layer '+id);
    continue
  }
  leaves++;
  assert.equal(data[k+7],id);
  // In the local ray kernel each UV pair is packed into two 12-bit
  // coordinates. Preserve both triangles of the original unit square.
  const [a,p,q]=data.slice(k+11,k+14);
  assert.equal(a,0);
  assert(p===0xfff000&&q===0xffffff||p===0xffffff&&q===0xfff);
}
for(const id of [...layers,...opaque])assert(seen.has(id),'missing layer '+id);
assert.equal(leaves,b.idx.filter((j,i)=>i%3===0&&layers.includes(b.tile[j])).length);
for(const alt of [{...set,uv:null},{...set,kind:'solid'}]){
  const field=buildField([alt],eye);
  assert.equal(field.count,count);
  for(let i=0;i<count;i++)assert.equal(field.data[field.end*4+16*i+7],0)
}
console.log('Ray coverage for',leaves,'Langdon ivy triangles, unchanged opaque and UV-less controls.');
