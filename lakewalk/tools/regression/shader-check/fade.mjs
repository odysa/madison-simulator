// Compile the production entry point with gradient uniformity checking on.
// A varying LOD mask must never return before implicit-derivative sampling.
import {create,globals} from 'webgpu';
import fs from 'node:fs';
import assert from 'node:assert/strict';
Object.assign(globalThis,globals);
const gpu=create(['backend=vulkan','enable-dawn-features=allow_unsafe_apis']);
const a=await gpu.requestAdapter({forceFallbackAdapter:true})||await gpu.requestAdapter();
const d=await a.requestDevice();
const read=p=>fs.readFileSync(p,'utf8');
const entries=['test-v22','lighting-lab'].map(page=>read('../stage/dist/'+read('../stage/dist/'+page+'.html').match(/assets\/(?:index|lab)-[a-zA-Z0-9_-]+\.js/)[0]));
const prelude=`
struct Vary { @builtin(position) pos:vec4f }
struct Obj { fade:vec4f }
@group(0) @binding(0) var<uniform> obj:Obj;
@group(0) @binding(1) var leaf:texture_2d<f32>;
@group(0) @binding(2) var filt:sampler;
var<private> labSampled:bool;
var<private> labValue:vec3f;
fn labMode()->i32 {return 0;}
fn surface(i:Vary,front:bool)->vec4f {
  return textureSample(leaf,filt,i.pos.xy/128.);
}
`;
try{
 for(const [label,path] of [['old',read('../original/src/native-shader.js')],['source',read('../candidate/src/native-shader.js')],['player',entries[0]],['lab',entries[1]]]){
  const entry=path.match(/@fragment fn fragment\(i:Vary,@builtin\(front_facing\) front:bool\)->@location\(0\) vec4f\{[\s\S]*?\n\}/)?.[0];
  assert(entry?.includes('obj.fade.x'),label);
  d.pushErrorScope('validation');
  const code=d.createShaderModule({label,code:prelude+entry});
  const info=await code.getCompilationInfo();
  const fail=await d.popErrorScope();
  const diagnostics=info.messages.filter(m=>m.type==='error').map(m=>m.message);
  if(label==='old'){
   assert(diagnostics.some(s=>s.includes('uniform control flow')),JSON.stringify(diagnostics));
   console.log(label,diagnostics[0]);continue;
  }
  assert.equal(fail,null,fail?.message);
  assert.deepEqual(diagnostics,[]);
  assert(entry.indexOf('surface(i,front)')<entry.indexOf('if(obj.fade.x'));
  assert.equal(entry.match(/surface\(i,front\)/g)?.length,1);
  console.log(label,'uniform texture sampling OK');
 }
}finally{d.destroy()}
