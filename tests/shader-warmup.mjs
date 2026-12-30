// Exercise the real Three program keys without a driver or KHR extension.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {WebGLLights} from 'three/src/renderers/webgl/WebGLLights.js';
import {WebGLPrograms} from 'three/src/renderers/webgl/WebGLPrograms.js';
import {Bicycle} from '../src/bicycle.js';
import {Recumbent} from '../src/recumbent.js';
import {Kayak} from '../src/kayak.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {Optics} from '../src/optics.js';
import {warmupShaders} from '../src/shader-warmup.js';

const bytes=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(Uint8Array.from(bytes).buffer);
const light={u:{},visitors,solid:new T.ShaderMaterial(),target:new T.WebGLRenderTarget()};
const bike=new Bicycle(light),recumbent=new Recumbent(light),kayak=new Kayak(light);
bike.wear(visitors.keys().next().value);
const prior=new T.WebGLRenderTarget();
let target=prior,lost=false;
const renderer={
  outputColorSpace:T.SRGBColorSpace,toneMapping:T.NoToneMapping,shadowMap:{enabled:false},
  state:{buffers:{depth:{getReversed:()=>false}}},
  getRenderTarget:()=>target,setRenderTarget:t=>{target=t},
  extensions:{has:name=>name==='KHR_parallel_shader_compile'},
  getContext:()=>({isContextLost:()=>lost,getExtension:()=>null})
};
const programs=WebGLPrograms(renderer,{get:()=>null},renderer.extensions,
  {precision:'highp'},null,{numPlanes:0,numIntersection:0});
const scene=new T.Scene(),lights=WebGLLights(renderer.extensions).state;
const key=m=>programs.getProgramCacheKey(programs.getParameters(m.material,lights,[],scene,m,[]));
const optics=new Optics(renderer,new T.Vector3(),false,false,light);
const game={light,bike,recumbent,kayak,renderer,optics,scene,rays:{enabled:false}};
const probes=[];
renderer.compileAsync=async group=>{
  for(const m of group.children)probes.push({mat:m.material,target,key:key(m)});
  await Promise.resolve();
  if(target!==prior)throw Error('Target must be restored before awaiting the driver')
};
for(const skip of [{software:true},{cancelled:true},{renderer:{extensions:{has:()=>false}}}]){
  await warmupShaders({...game,...skip});
  assert.equal(probes.length,0)
}
for(const enabled of [false,true])for(const compact of [false,true]){
  probes.length=0;
  const runtime={...game,rays:{enabled},compact};
  await warmupShaders(runtime);
  assert(runtime._warmupMaterials?.length);
  assert.equal(target,prior);
  for(const mat of [optics.rays.trace,optics.rays.filter])
    assert.equal(probes.some(p=>p.mat===mat&&p.target===light.target),enabled);
  for(const mat of [optics.localFinish,optics.localFilter])
    assert.equal(probes.some(p=>p.mat===mat&&p.target===light.target),!compact);
  assert.equal(probes.some(p=>p.mat.name.startsWith('Ray reflection')),enabled);
  target=null;
  for(const mesh of [bike.bars,recumbent.frame,kayak.hull,bike.arms.mesh]){
    const expected=key(mesh);
    assert(probes.some(p=>p.key===expected),'Missed the visible cockpit program');
    assert(!probes.some(p=>p.target&&(p.mat===mesh.material||p.mat.defines.COCKPIT_VISITOR)))
  }
  target=prior;
  const count=probes.length;
  await warmupShaders(runtime);
  assert.equal(probes.length,count)
}
for(const mode of ['cancel','loss','throw','reject']){
  lost=false;
  const runtime={...game,rays:{enabled:true}};
  let calls=0,released=0,total;
  renderer.compileAsync=()=>{
    calls++;
    const all=runtime._warmupMaterials;
    total=all.length;
    for(const m of all)m.addEventListener('dispose',()=>released++);
    if(mode==='throw')throw Error('sync failure');
    if(mode==='reject')return Promise.reject(Error('async failure'));
    if(mode==='loss')lost=true;
    else runtime.cancelled=true
  };
  await warmupShaders(runtime);
  assert.equal(calls,1);
  assert.equal(target,prior);
  assert(total>0&&released===total&&!runtime._warmupMaterials)
}
console.log('Shader warmup matched all four cockpit program keys and respected RT, compact and cancellation settings.');
