// Exercise actual MeshCache allocation, promotion, revision and retirement.
// The mocked device counts bytes written. No browser or timing assumptions.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {arrivalBlocks} from '../src/arrival-blocks.js';
import {WorldStream} from '../src/stream.js';
import {MeshCache} from '../src/native-mesh.js';
import {bindShadowProxies} from '../src/shadow-proxy.js';

globalThis.GPUBufferUsage={VERTEX:1,COPY_DST:2,INDEX:4};
let vertexBytes=0;
const live=new Set();
const device={
  createBuffer({size,usage}){
    const buffer={size,usage,destroy(){assert(live.delete(this),'duplicate GPU buffer destruction')}};
    live.add(buffer);return buffer
  },
  queue:{writeBuffer(buffer,offset,data){
    assert(live.has(buffer)&&offset+data.byteLength<=buffer.size);
    if(buffer.usage&GPUBufferUsage.VERTEX)vertexBytes+=data.byteLength;
    buffer.bits=new Uint16Array(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))
  }}
};
function fakeDistrict(){
  const group=new T.Group();
  const source=new T.PlaneGeometry(1,1);
  source.setAttribute('tile',new T.Float32BufferAttribute([0,0,0,0],1));
  for(let i=0;i<3;i++){
    const g=new T.BufferGeometry();
    g.attributes={...source.attributes};
    g.setIndex(i===1?[2,1,3]:[0,1,2]);
    group.add(new T.Mesh(g))
  }
  bindShadowProxies(group);
  return group.children.map(o=>o.geometry)
}
{
  const cache=new MeshCache(device),base=cache.bytes;
  const [a,b,c]=fakeDistrict();
  const m=cache.mesh(a,true),n=cache.mesh(b,true);
  assert.equal(m.depth,n.depth);
  assert.notEqual(m.index,n.index);
  const full=cache.mesh(c,true,true).vertex;
  assert(full&&live.has(m.depth));
  cache.flush();
  assert(!live.has(m.depth));
  assert.equal(cache.mesh(b).vertex,full);
  a.dispose();
  assert(live.has(full));
  b.attributes.tile.array[0]=13;b.attributes.tile.needsUpdate=true;
  cache.begin();
  assert.equal(T.DataUtils.fromHalfFloat(cache.mesh(c).vertex.bits[17]),13);
  // Isolate a changed layer, then add a new attribute to that private copy.
  b.setAttribute('tile',new T.Float32BufferAttribute([7,7,7,7],1));cache.begin();
  const privateBuffer=cache.mesh(b).vertex;
  assert.notEqual(privateBuffer,full);
  assert.equal(T.DataUtils.fromHalfFloat(privateBuffer.bits[17]),7);
  b.setAttribute('hinge',new T.Float32BufferAttribute(new Float32Array(12).fill(2),3));cache.begin();
  assert.equal(T.DataUtils.fromHalfFloat(cache.mesh(b).vertex.bits[18]),2);
  assert.equal(T.DataUtils.fromHalfFloat(cache.mesh(c).vertex.bits[18]),0);
  b.dispose();assert(live.has(full)&&!live.has(privateBuffer));
  c.dispose();assert.equal(cache.bytes,base);
  const [d,e,f]=fakeDistrict();
  const reused=cache.mesh(d).vertex;
  cache.mesh(e);
  for(let frame=0;frame<211;frame++){cache.begin();cache.mesh(e)}
  assert(!cache.cache.has(d)&&live.has(reused));
  cache.mesh(f);cache.destroy();assert.equal(live.size,0);
  d.dispose();e.dispose();f.dispose()
}
{
  const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
  const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
  const light={solid:new T.ShaderMaterial(),u:{palette:{},highQuality:{value:2}}};
  const eye=new T.Vector3(121,5,110);
  const job=arrivalBlocks(w,eye).find(j=>j.items.some(b=>b[0]===37804098));
  const stream=new WorldStream(new T.Scene(),w,light,2);
  stream.build(job);
  const root=stream.active.get(job.id).node;
  const cache=new MeshCache(device),base=cache.bytes;
  let unsharedBytes=0,proxies=0;
  vertexBytes=0;
  const vertices=new Set(),indices=new Set();
  for(const o of root.children){
    const original=cache.mesh(o.geometry);
    vertices.add(original.vertex);indices.add(original.index);
    unsharedBytes+=original.vertex.size;
    const proxy=o.userData.shadowProxy;
    if(!proxy)continue;
    const depth=cache.mesh(proxy,true);
    assert.equal(original.vertex,depth.vertex);
    assert.notEqual(original.index,depth.index);
    indices.add(depth.index);
    unsharedBytes+=proxy.attributes.position.array.byteLength;
    proxies++
  }
  assert(proxies>0&&vertices.size===1);
  assert.equal(indices.size,root.children.length+proxies);
  assert.equal(vertexBytes,root.children[0].geometry.attributes.position.count*44);
  console.log({partitions:root.children.length,proxies,unsharedBytes,vertexBytes});
  stream.clear();assert.equal(cache.bytes,base);
  cache.destroy();assert.equal(live.size,0)
}
