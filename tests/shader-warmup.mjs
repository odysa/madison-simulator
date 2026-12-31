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
import {railMaterial} from '../src/railroad.js';
import {coachFinish,CoachShadows} from '../src/bus-paint.js';
import {stopSignMaterial} from '../src/bus-stops.js';
import {RoadShadows} from '../src/life-traffic-shadow.js';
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
  const meshGeo=new T.BufferGeometry();
  meshGeo.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));
  meshGeo.setAttribute('normal',new T.Float32BufferAttribute([0,1,0],3));
  meshGeo.setAttribute('uv',new T.Float32BufferAttribute([0,0],2));
  const [coachBody,coachGlass]=coachFinish({...light.u,signs:{value:null},bodyColor:{value:[1,1,1]},
    wisconsin:{value:null},ride:{value:new T.Vector4()},shape:{value:new T.Vector4()},
    coach:{value:new T.Vector4()},bend:{value:new T.Vector4()}});
  const roadShadows=new RoadShadows(new T.Group(),light);
  const coachShadows=new CoachShadows(new T.Group(),light);
  const expectedOffscreen=[
    ['railroad',new T.Mesh(meshGeo,railMaterial(light))],
    ['coach body',new T.Mesh(meshGeo,coachBody)],
    ['coach glass',new T.Mesh(meshGeo,coachGlass)],
    ['bus stop sign',new T.Mesh(meshGeo,stopSignMaterial(light))],
    ['road shadows',roadShadows.mesh],
    ['coach shadows',coachShadows.mesh]
  ];
  for(const [label,mesh] of expectedOffscreen){
    const expected=key(mesh);
    assert(probes.some(p=>p.target===light.target&&p.key===expected),'Missed warmup program: '+label)
  }
  assert.equal(probes.some(p=>p.mat.name==='Ray reflection depth · traffic'&&p.target===light.target),enabled);
  meshGeo.dispose();roadShadows.geometry.dispose();coachShadows.geometry.dispose();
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
// Shader compilation can finish on the title screen. Only the next
// outdoor draw knows which unused maps are near the camera.
{
  const frames=[],idle=[],uploads=[];
  globalThis.requestAnimationFrame=fn=>frames.push(fn);
  globalThis.requestIdleCallback=fn=>idle.push(fn);
  renderer.properties=new WeakMap();
  renderer.initTexture=tex=>uploads.push(tex);
  const step=remaining=>{
    assert.equal(frames.length,1);
    assert.equal(idle.length,0);
    frames.shift()();
    idle.shift()({timeRemaining:()=>remaining})
  };
  const asset={map:new T.Texture({}),detail:new T.Texture({})};
  const actor={visitor:{asset}},active=new Map([[0,actor],[1,actor]]);
  const runtime={...game,frame:0,life:{people:{active}}};
  await warmupShaders(runtime);
  assert.equal(frames.length,0);
  runtime.frame++;
  runtime.warmVisitors();
  assert(!runtime.warmVisitors);
  step(10);
  assert.deepEqual(uploads,[asset.map]);
  renderer.properties.set(asset.detail,{}); // A regular draw got there first.
  step(10);
  assert.equal(uploads.length,1);
  assert.equal(frames.length,0);
  for(const cancelled of [false,true]){
    const other={...game,life:runtime.life};
    await warmupShaders(other);
    other.warmVisitors();
    other.cancelled=cancelled;
    step(cancelled?10:1);
    assert.equal(frames.length,0);
    assert.equal(uploads.length,1)
  }
  delete globalThis.requestAnimationFrame;
  delete globalThis.requestIdleCallback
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
