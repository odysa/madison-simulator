// CPU-only replay of far tree cells. Run with --bench to report timings.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {MeshCache,packVertices} from '../src/native-mesh.js';
import {WorldStream} from '../src/stream.js';
import {stand} from '../src/foliage.js';
import {release} from '../src/mesh.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),crowns:new T.ShaderMaterial()};
const scene=new T.Scene(),stream=new WorldStream(scene,w,light);
await pavement().ready;
assert(nativeKernels()?.forest_pack);

const cells=new Map();
for(const [id,trees] of stream.stands.cells){
  const [x,z]=trees[0],key=Math.floor(x/144)+Math.floor(z/144)*65536;
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push({id,x,z,trees})
}
globalThis.GPUBufferUsage={VERTEX:1,COPY_DST:2,INDEX:4};
const cache=new MeshCache({
  createBuffer:({size})=>({size,data:new Uint8Array(size),destroy(){}}),
  queue:{writeBuffer(b,off,v){
    b.data.set(new Uint8Array(v.buffer,v.byteOffset,v.byteLength),off);
    b.sent=v.byteLength
  }}
});
function check(f){
  const trees=Array.from(f.tiles.values()).flat();
  const ref=stand(trees,w,light,2),a=ref.children[0].geometry;
  assert(f.packed);
  const b=f.node.children[0].geometry;
  assert.equal(b.index.count,a.index.count);
  assert.deepEqual(b.index.array.subarray(0,b.index.count),a.index.array);
  for(const [key,attr] of Object.entries(a.attributes)){
    const next=b.attributes[key];
    assert.equal(next.count,attr.count);
    assert.equal(next.normalized,attr.normalized);
    assert.equal(next.itemSize,attr.itemSize);
    assert.deepEqual(next.array.subarray(0,attr.array.length),attr.array,key)
  }
  assert.deepEqual(b.boundingSphere,a.boundingSphere);
  const same=(buf,src)=>{
    const bytes=new Uint8Array(src.buffer,src.byteOffset,src.byteLength);
    assert.deepEqual(buf.data.subarray(0,bytes.length),bytes);
    assert(buf.sent<=buf.size)
  };
  cache.begin();
  const first=!cache.cache.has(b),{vertex,index}=cache.mesh(b);
  same(vertex,packVertices(a,false,null));same(index,a.index.array);
  if(first){
    assert.equal(vertex.sent,a.attributes.position.count*44);
    assert.equal(index.sent,a.index.array.byteLength)
  }
  cache.flush();
  release(ref)
}
const add=({id,x,z,trees})=>stream.queueCanopy(x,z,id,trees);
const drop=({id})=>stream.drop(id,stream.active.get(id));
for(const cell of cells.values())cell.forEach(add);
stream.flushCanopy();
assert.equal(stream.forests.size,cells.size);
for(const forest of stream.forests.values())check(forest);

const dense=Array.from(cells.entries()).filter(([,v])=>v.length>=3)
  .sort((a,b)=>size(b[1])-size(a[1])).slice(0,20);
function size(cell){return cell.reduce((n,t)=>n+t.trees.length,0)}
for(const [key,cell] of dense){
  const f=stream.forests.get(key),initial=f.node;
  drop(cell[1]);stream.flushCanopy();check(f);
  add(cell[1]);stream.flushCanopy();check(f);
  assert.equal(f.node,initial,'Within capacity the GPU buffers should survive');
  drop(cell[1]);drop(cell[0]);stream.flushCanopy();check(f);
  add(cell[0]);add(cell[1]);stream.flushCanopy();check(f)
}
console.log('Identical far canopy geometry, indices, bounds and attributes for',w.trees.length,'trees across',cells.size,'cells');
if(process.argv.includes('--bench')){
  const js=[],native=[];
  const baseline=new WorldStream(new T.Scene(),w,light);
  for(const [key] of dense)for(const [id,trees] of stream.forests.get(key).tiles){
    const [x,z]=trees[0];
    baseline.queueCanopy(x,z,id,trees)
  }
  baseline.flushCanopy();
  for(let i=0;i<24;i++){
    for(const rust of i%2?[true,false]:[false,true]){
      const t=performance.now();
      const runner=rust?stream:baseline;
      for(const [,cell] of dense){
        const {id,x,z,trees:items}=cell[(i>>1)%cell.length];
        if(i%2)runner.queueCanopy(x,z,id,items);
        else runner.drop(id,runner.active.get(id));
      }
      if(rust)stream.flushCanopy();
      else{
        for(const f of baseline.dirtyForests){
          release(f.node);
          const trees=[];
          for(const tile of f.tiles.values())trees.push(...tile);
          f.node=stand(trees,w,light,2);
          f.node.name='Tree line '+f.key;
          baseline.scene.add(f.node)
        }
        baseline.dirtyForests.clear()
      }
      const dt=performance.now()-t;
      if(i>=4)(rust?native:js).push(dt);
    }
  }
  baseline.clear();
  const median=a=>{a.sort((x,y)=>x-y);return (a[9]+a[10])/2};
  console.log('20 dense cells, 20 warmed rounds, median ms',JSON.stringify({js:median(js),native:median(native)}))
}
stream.clear();
cache.destroy();
assert.equal(stream.forests.size,0);
