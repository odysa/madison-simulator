// Regression for opaque tree cards and dropped per-vehicle shadow rays.
// Exercise both GPU vertex layouts, including depth -> eye promotion.
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,DataUtils} from 'three';
import {MeshCache} from '../src/native-mesh.js';
import {depthKind,classify} from '../src/native-surface.js';

const light={armoryDepth:{colorWrite:false}};
const tree={colorWrite:false,uniforms:{trees:{},shoots:{}}};
const geo=new BufferGeometry();
geo.setAttribute('position',new Float32BufferAttribute([1,2,3,3,2,1,0,0,0],3));
geo.setAttribute('uv',new Float32BufferAttribute([0,.5,.5,1,0,1],2));
geo.setAttribute('tile',new Float32BufferAttribute([61.125,61.125,61.125],1));
assert.equal(classify(tree,geo,{}).skip,true);
for(const [m,k] of [
  [tree,3],[{colorWrite:false,map:{},alphaTest:.316},4],
  [{uniforms:{nature:{}}},20],[{uniforms:{florets:{}}},21],
  [light.armoryDepth,22],[{userData:{terraceEnamel:true}},24],[{colorWrite:false},0]
])assert.equal(depthKind(m,light),k);

globalThis.GPUBufferUsage={VERTEX:1,COPY_DST:2,INDEX:4};
const cache=new MeshCache({
  createBuffer({size}){return {size,destroy(){this.retired=true}}},
  queue:{writeBuffer(buf,off,data){
    assert.equal(off,0);
    assert.ok(buf.size>=data.byteLength);
    buf.bits=new Uint16Array(data.buffer.slice(0));
  }}
});
const decode=(buf,k)=>DataUtils.fromHalfFloat(buf.bits[k]);
const depth=cache.mesh(geo,true,true).depth;
assert.equal(depth.size,3*20);
assert.equal(decode(depth,7),.5);
assert.equal(decode(depth,8),61.125);
const full=cache.mesh(geo).vertex;
assert.equal(full.size,3*44);
assert.equal(decode(full,17),61.125);
assert.equal(cache.mesh(geo,true,true).vertex,full);
assert.ok(!depth.retired);
cache.flush();
assert.ok(depth.retired);
geo.dispose();
cache.begin();

const fern=geo.clone();
fern.deleteAttribute('tile');
fern.setAttribute('source',new Float32BufferAttribute([5,5,5],1));
assert.equal(decode(cache.mesh(fern,true,true).depth,8),5);
fern.attributes.source.setX(0,4);
fern.attributes.source.needsUpdate=true;
cache.begin();
assert.equal(decode(cache.mesh(fern,true,true).depth,8),4);
assert.equal(decode(cache.mesh(fern).vertex,17),4);
fern.dispose();

const car=geo.clone();
car.deleteAttribute('tile');
car.setAttribute('footprint',new Float32BufferAttribute([-1.5,.5,1.5,.75,-1.5,.5,1.5,.75,-1.5,.5,1.5,.75],4));
const packed=cache.mesh(car).vertex;
assert.deepEqual([14,15,16,17].map(k=>decode(packed,k)),[-1.5,.5,1.5,.75]);
car.dispose();
const actor=geo.clone();
actor.setAttribute('joint',new Float32BufferAttribute([16,7,0],1));
assert.equal(decode(cache.mesh(actor).vertex,18),16);
actor.dispose();
cache.flush();
assert.equal(cache.bytes,cache.identity.size);
cache.destroy();
console.log('Native cutouts, depth promotion, woodland layers, road shadows and actor joints passed.');
