// Compare transferred architecture data with the uncompressed source, once
// per shared buffer rather than once per visible partition.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {arrivalBlocks} from '../src/arrival-blocks.js';
import {building} from '../src/architecture.js';
import {Batch,release} from '../src/mesh.js';
import {registerGlazing} from '../src/building-glazing.js';
import {compactBlock,districtPacket,drawDistrict} from '../src/district-packets.js';
import {buildField,packColor} from '../src/ray-bvh.js';

const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={solid:new T.MeshBasicMaterial()},half=typeof Float16Array!=='undefined';
const start=arrivalBlocks(w,{x:121,z:110});
const gym=start.find(j=>j.items.some(b=>b[0]===37804098));
let before=0,after=0,vertices=0,bright=0,fractional=0;
for(const job of [gym,start.find(j=>j.id==='b1_0'),{...gym,lod:1},{...gym,lod:2}]){
  const batch=new Batch();
  for(const b of job.items)building(batch,b,w,job.lod);
  const source=batch.mesh(light.solid);
  if(job.lod<2)registerGlazing(source,!job.lod);
  const raw=source.geometry.attributes,n=raw.position.count;
  const transfer=[],packet=districtPacket(job,w,transfer);
  const sent=transfer.reduce((total,b)=>total+b.byteLength,0);
  const received=structuredClone(packet,{transfer});
  assert(transfer.every(b=>!b.byteLength));
  const node=drawDistrict(job,received,w,light);
  const parts=node.isMesh?[node]:node.children;
  const attrs=parts[0].geometry.attributes;
  for(const part of parts)for(const [key,a] of Object.entries(attrs))
    assert.equal(part.geometry.attributes[key],a,'partition copied '+key);
  assert.deepEqual(parts[0].userData.apertures,source.userData.apertures);
  const idx=parts.reduce((sum,p)=>sum+p.geometry.index.array.byteLength,0);
  const size=a=>Object.values(a).reduce((sum,v)=>sum+v.array.byteLength,idx);
  assert.equal(sent,size(attrs));
  const expected=6+(half?6:0)+(attrs.tile.array.BYTES_PER_ELEMENT===2?2:0);
  assert.equal(size(raw)-sent,n*expected);
  if(half)assert.equal(expected,14);
  assert(attrs.normal.normalized&&attrs.normal.array instanceof Int16Array);
  for(const [key,a] of Object.entries(raw)){
    const dst=attrs[key].array;
    if(key==='normal'||key==='tint'||key==='tile'){
      const limit=key==='normal'?.5/32767:key==='tint'?1/2048:0;
      let max=0;
      for(let i=0;i<a.array.length;i++){
        const src=a.array[i];
        if(key==='tint'&&src>1.2)bright++;
        if(key==='tile'&&src%1)fractional++;
        max=Math.max(max,Math.abs(src-(key==='normal'?dst[i]/32767:dst[i])))
      }
      assert(max<=limit,key+' drift '+max)
    }else assert.deepEqual(dst,a.array,key)
  }
  vertices+=n;before+=size(raw);after+=sent;
  release(source);release(node)
}
assert(bright&&fractional);
console.log({vertices,before,after,saved:before-after,bright,fractional});

// Raw worker reads must see color values rather than encoded integers.
for(const legacy of [false,true]){
  const native=globalThis.Float16Array;
  const batch=new Batch();
  batch.tri([-1,0,3],[1,0,3],[0,1,3],[1.25,.75,.5],-33);
  const mesh=batch.mesh(light.solid);
  try{
    if(legacy)globalThis.Float16Array=undefined;
    compactBlock(mesh)
  }finally{if(native)globalThis.Float16Array=native}
  const g=mesh.geometry,{position,tint,tile}=g.attributes;
  if(legacy)assert(tint.array instanceof Float32Array);
  const field=buildField([{kind:'facade',position:position.array,index:g.index.array,
    tile:tile.array,tint:tint.array}],[0,0,0]);
  assert.equal(field.data[field.end*4+3],packColor(.704*1.25,.430*.75,.333*.5));
  // Non-representable material flags must never round into a different ID.
  const original=new T.Float32BufferAttribute([100.23,100.23,100.23],1);
  g.setAttribute('tile',original);compactBlock(mesh);
  assert.equal(g.attributes.tile,original);
  release(mesh)
}
