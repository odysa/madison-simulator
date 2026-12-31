// CPU regression for the two ways a Red Gym district reaches the near pass.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Light} from '../src/light.js';
import {WorldStream} from '../src/stream.js';
import {arrivalBlocks} from '../src/arrival-blocks.js';
import {districtPacket,districtSeed,openDistrict} from '../src/district-packets.js';

const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const eye=new T.Vector3(121,5,110);
const block=arrivalBlocks(w,eye).find(j=>j.items.some(b=>b[0]===37804098));
assert.equal(block.lod,0);

const scene=new T.Scene();
const slices=[];
const previous={};
let target=previous;
const renderer={
  autoClear:true,
  getRenderTarget(){return target},
  setRenderTarget(next){target=next},
  clear(){assert(target===light.target&&target.scissorTest)},
  render(s,camera){
    assert(camera===light.shadowCamera);
    assert(target===light.target);
    const {x,y,z,w}=target.viewport;
    assert(z===512&&w===512&&target.scissor.equals(target.viewport));
    const slot=(x+2*y)/512;
    slices.push(slot);
    if(slot===3){
      assert(s===light.distant.scene);
      return
    }
    assert(s===scene);
    for(const [mesh,mask] of expected){
      if(mask)assert(camera.layers.test(mesh.layers));
      if(camera.layers.test(mesh.layers))assert(mesh.material===(mask?depth:light.depth))
    }
  }
};
const light=new Light(renderer,new T.DataArrayTexture(),1);
light.distant.rebuild=()=>{};
const stream=new WorldStream(scene,w,light);
const worker=openDistrict(structuredClone(districtSeed(w)));
const expected=new Map();
let depth;
function check(lod,packed){
  const job={...block,lod};
  if(packed){
    const transfer=[];
    job.packet=structuredClone(districtPacket(job,worker,transfer),{transfer})
  }
  stream.build(job);
  const {node}=stream.active.get(job.id);
  expected.clear();
  const layers=new Set();
  let cards=0,masked=0,stone=0,maskedLetters=0;
  node.traverse(m=>{
    if(!m.isMesh)return;
    assert(m.material===light.solid);
    const {attributes:{tile,uv,position},index}=m.geometry;
    // The Union's planters are west of the Armory. At the Armory
    // distinguish full-card ivy from half-width folded shrubs.
    let mask=false;
    for(let j=0;j<index.count;j+=3){
      const a=index.getX(j),b=index.getX(j+1),id=tile.getX(a);
      if(id===-12&&m.userData.depth)maskedLetters++;
      if([-33,-34,-41].includes(id))stone++;
      if(![33,34,41].includes(id)||position.getX(a)<96||Math.abs(uv.getX(a)-uv.getX(b))!==1)continue;
      layers.add(id);mask=true;cards++
    }
    expected.set(m,mask);
    assert.equal(!!m.userData.depth,mask,'wrong depth override on a shared block');
    if(mask){
      masked++;
      depth??=m.userData.depth;
      assert(m.userData.depth===depth,'duplicate shadow material')
    }
  });
  assert(stone>0);
  if(lod===0){
    assert.deepEqual(layers,new Set([33,34,41]));
    assert(maskedLetters>0);
    assert(masked>0&&masked<expected.size)
  }else assert.equal(masked,0);
  // A new light orientation invalidates all four atlas slices. Updating
  // a streamed block alone keeps the cached distant proxy in the last one.
  slices.length=0;
  light.updateShadow(scene,eye,true);
  assert.deepEqual(slices,lod===0?[0,1,2,3]:[0,1,2]);
  assert(target===previous&&renderer.autoClear&&!light.target.scissorTest);
  for(const m of expected.keys())assert(m.material===light.solid,'visible material not restored');
  return {lod,meshes:expected.size,masked,ivyTriangles:cards,maskedLetters}
}
const direct=[0,1,2].map(lod=>check(lod,false));
assert.deepEqual(Object.keys(depth.uniforms),['palette']);
const atlas=new T.DataArrayTexture();
light.install(atlas);
assert(depth.uniforms.palette.value===atlas,'palette installed after streaming');
light.setQuality(0);
light.orient(true);
assert.deepEqual([0,1,2].map(lod=>check(lod,true)),direct);
assert.equal(depth.side,T.DoubleSide);
assert.deepEqual([...depth.vertexShader.matchAll(/tile==(-?\d+)\./g)].map(m=>+m[1]),[-12,33,34,41]);
assert.match(light.solid.fragmentShader,/tile\.a<\.4\)discard/);
assert.match(depth.fragmentShader,/texture\(palette,vIvy\)\.a<\.4\)discard/);
assert.match(depth.fragmentShader,/blockerDepth\(0\.\)/);
stream.clear();
console.log('Near shadows, main thread and district packets',direct);
