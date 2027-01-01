import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {arrivalBlocks} from '../src/arrival-blocks.js';
import {WorldStream} from '../src/stream.js';
import {shadowUniforms,shadowLayout,drawCascades} from '../src/cascades.js';
import {Light} from '../src/light.js';
import {architectureProxy,bindShadowProxies} from '../src/shadow-proxy.js';
import {LETTERS,PATINA} from '../src/landmark-surfaces.js';

// The uniforms exist before the adapter reports its texture limit.
const initial=shadowLayout(1);
assert.deepEqual(initial,shadowLayout(1,8192));
assert.equal(initial.width,2048);
assert.deepEqual(shadowUniforms().cascadeTile.value.map(t=>t.toArray()),initial.tiles);
assert.equal(shadowLayout(0).width,1024);
for(const quality of [1,2]){
  const limited=shadowLayout(quality,1537);
  assert.equal(limited.width,1536);
  for(const [x,y,size] of limited.tiles)
    assert(size>0&&x+size<=limited.width&&y+size<=limited.height)
}

const sample=new T.BufferGeometry();
// Keep tiny sculpture triangles, remove small trim and even broad masked lettering.
sample.setAttribute('position',new T.Float32BufferAttribute([
  0,0,0,.01,0,0,0,.01,0, 0,0,0,2,0,0,0,2,0, 0,0,0,.01,0,0,0,.01,0
],3));
sample.setAttribute('tile',new T.Float32BufferAttribute([
  PATINA,PATINA,PATINA, LETTERS,LETTERS,LETTERS, 0,0,0
],1));
sample.setIndex([0,1,2,3,4,5,...Array(300).fill([6,7,8]).flat()]);
assert.deepEqual([...architectureProxy(sample).index.array],[0,1,2]);
const sampleMesh=new T.Mesh(sample);
bindShadowProxies(sampleMesh);
assert.equal(sample.userData.casterCount,sample.index.count-3);
assert.deepEqual([...sample.index.array.slice(-3)],[3,4,5]);
sample.dispose();sampleMesh.material.dispose();
const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const eye=new T.Vector3(121,5,110);
const job=arrivalBlocks(w,eye).find(j=>j.items.some(b=>b[0]===37804098));
const scene=new T.Scene(),originals=new Map();
const draws=[],viewports=[];
const expected=[[0,0,768,768],[0,768,768,768],[768,0,1024,1024],[1792,0,1536,1536]];
let fails=false;
const r={autoClear:true,getRenderTarget(){return null},setRenderTarget(){},clear(){},
  render(s){
    const v=light.target.viewport;
    const slot=light.u.cascadeTile.value.findIndex(t=>v.x===t.x&&v.y===t.y);
    assert.deepEqual(v.toArray(),expected[slot]);
    assert(light.target.scissor.equals(v)&&light.target.scissorTest);
    viewports.push(v.toArray());
    if(slot===3)return;
    let n=0;
    for(const [o,g] of originals){
      const proxy=o.userData.shadowProxy;
      assert.equal(o.geometry,slot&&proxy?proxy:g);
      n+=o.geometry.index.count/3
    }
    draws.push(n);
    if(fails&&slot===1)throw Error('interrupted')
  }};
const light=new Light(r,new T.DataArrayTexture(),2);
Object.assign(light.u,shadowUniforms());
const {width,height,tiles}=shadowLayout(2);
light.target.setSize(width,height);
tiles.forEach((t,i)=>light.u.cascadeTile.value[i].set(...t));
light.distant.rebuild=()=>{};
const stream=new WorldStream(scene,w,light);
stream.build(job);
let live=0;
scene.traverse(o=>{
  if(!o.isMesh)return;
  originals.set(o,o.geometry);
  const p=o.userData.shadowProxy;
  if(!p)return;
  assert(!o.userData.depth);
  assert.equal(p.attributes.position,o.geometry.attributes.position);
  assert(p.index.count<o.geometry.index.count);
  live++;
  p.addEventListener('dispose',()=>live--)
});
assert(live>0);
drawCascades(light,scene,eye,true);
assert.deepEqual(viewports,expected);
assert.deepEqual(light.target.viewport.toArray(),[0,0,3328,1536]);
assert(!light.target.scissorTest);
assert(draws[0]>draws[1]&&draws[1]===draws[2]);
console.log('Red Gym district caster triangles before frustum culling',draws);
fails=true;
assert.throws(()=>drawCascades(light,scene,eye,true),/interrupted/);
for(const [o,g] of originals)assert.equal(o.geometry,g);
assert(r.autoClear);
stream.clear();
assert.equal(live,0);
