// Audit the bytes sent by a forest district and the unique buffers sent
// to WebGL. The large case crosses both 16-bit index boundaries.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {stand,identity} from '../src/foliage.js';
import {districtPacket,drawDistrict} from '../src/district-packets.js';
import {Batch,release} from '../src/mesh.js';
import {hardwood} from '../src/botany.js';
import {conifer} from '../src/twig-conifer.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),plantDepth:new T.ShaderMaterial(),
  crowns:new T.ShaderMaterial(),u:{highQuality:{value:0}}};
const sum=items=>[...items].reduce((n,b)=>n+b.byteLength,0);
function inspect(group,lod){
  const storage=new Set();
  let vertices=0,triangles=0;
  group.traverse(({geometry:g,material,userData,layers})=>{
    if(!g)return;
    const arrays=new Set([g.index.array]);
    for(const a of Object.values(g.attributes))arrays.add(a.array);
    const n=g.attributes.position.count;
    vertices+=n;triangles+=g.index.count/3;
    for(const view of arrays){
      assert.equal(view.byteLength,view.buffer.byteLength,'A reserve leaked into the final geometry');
      storage.add(view.buffer)
    }
    assert.equal(sum(arrays),n*(lod===0?48:42)+g.index.array.byteLength);
    if(lod===1){
      assert.equal(new Set(g.index.array).size,n,'An unused middle-distance vertex was transferred');
      assert(g.attributes.normal.normalized);
      assert(g.attributes.normal.array instanceof Int16Array);
      if(material===light.plants)assert.equal(userData.depth,light.plantDepth)
    }
    assert.equal(layers.isEnabled(1),lod!==2);
    assert.equal(material===light.crowns,lod===2)
  });
  return {vertices,triangles,bytes:sum(storage)}
}

for(const n of [13,w.trees.length]){
  const cells=n===13?w.trees.slice(0,n):w.trees;
  const forest=stand(cells,w,light,2),info=inspect(forest,2);
  assert.deepEqual(info,{vertices:4*n,triangles:2*n,bytes:n*(n*4>=65536?192:180)});
  console.log({lod:2,trees:n,...info});
  release(forest)
}

for(const quality of [0,1,2]){
  const trees=Array.from({length:[7,21,63][quality]},(_,i)=>w.trees[(i*673+1251)%w.trees.length]);
  const job={kind:'t',items:trees,quality,lod:1},transfer=[];
  light.u.highQuality.value=quality;
  const packet=districtPacket(job,w,transfer),sent=sum(transfer);
  const received=structuredClone(packet,{transfer});
  assert.equal(sum(transfer),0,'Mesh buffers were copied instead of transferred');
  const group=drawDistrict(job,received,w,light);
  const actual=inspect(group,1);
  assert.equal(sent,actual.bytes);
  const immediate=stand(trees,w,light,1);
  assert.deepEqual(inspect(immediate,1),actual);
  for(const [i,{geometry:g}] of group.children.entries()){
    const direct=immediate.children[i].geometry;
    assert.deepEqual(g.index.array,direct.index.array);
    for(const [id,a] of Object.entries(g.attributes)){
      const original=direct.attributes[id];
      assert.equal(a.normalized,original.normalized);
      assert.deepEqual(a.array,original.array)
    }
  }
  release(group);release(immediate);
  // Generate an independent uncompressed mesh to count vertices and
  // triangles. Exactly two duplicate points disappear per folded spray.
  const stem=new Batch(),crown=new Batch();
  for(const t of trees){
    const y=w.altitude(t[0],t[1]);
    if(t[3])conifer(t,y,1,stem,crown,w,identity(t));
    else hardwood(t,y,1,stem,crown,identity(t),[],w,quality>0)
  }
  const n=stem.tile.length+crown.tile.length;
  const shoots=crown.tile.filter(v=>v>=61&&v<69.5&&v%1!==0).length/8;
  assert(Number.isInteger(shoots)&&shoots>0);
  assert.equal(actual.vertices,n-2*shoots);
  assert.equal(actual.triangles,(stem.idx.length+crown.idx.length)/3);
  assert(sent<n*48+actual.triangles*6);
  console.log({lod:1,quality,trees:trees.length,unpacked:n,shoots,transfer:sent,...actual})
}
