// CHROME=/path/to/chromium node tests/native-ray-kernel.mjs
// Trace through the same static and refitted records the game uploads.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {Matrix4,Vector2} from 'three';
import {buildField} from '../src/ray-bvh.js';
import {refitPeople,rigidModel} from '../src/ray-people.js';
import {rayKernel} from '../src/native-ray-kernel.js';

function panel(x,z,kind='solid',tile=0,u=.5,v=.5){
  return {kind,index:[0,1,2],position:[x-.5,-.5,z,x+1.5,-.5,z,x-.5,1.5,z],
    tint:[1,1,1],tile:[tile],uv:[u,v,u,v,u,v]}
}
const sets=[
  panel(0,3),panel(2,1),panel(4,1,'leaves',33),panel(4,3),
  panel(6,1,'leaves',34),panel(8,1,'chairs',30),panel(8,2),
  panel(10,1,'chairs',31,.6,.5),panel(12,1,'facade',7),
  panel(14,1,'facade',128),panel(16,1,'leaves',33)
];
const tree=buildField(sets,[0,0,0],100,32,1);
assert(tree.leaves>1);
const moving=new Vector2();
const model=rigidModel(panel(0,0).position,[0,1,0],[0,1,2]);
refitPeople({image:tree,userData:{}},moving,(tree.rows-1)*tree.width,[],0,
  [0,2].map(x=>({model,matrix:new Matrix4().makeTranslation(x,0,2)})));
const code=`
struct Params {header:vec4f,moving:vec4f}
@group(0) @binding(0) var<uniform> params:Params;
@group(0) @binding(1) var<storage,read> rayAtlas:array<vec4f>;
@group(0) @binding(2) var palette:texture_2d_array<f32>;
@group(0) @binding(3) var repeating:sampler;
@group(0) @binding(4) var<storage,read_write> result:array<vec4f>;
${rayKernel}
@compute @workgroup_size(1) fn test(@builtin(global_invocation_id) id:vec3u){
  let i=id.x;
  let back=i==9u;
  let x=select(2.*f32(i),0.,i>=9u);
  let p=vec3f(x,0.,select(0.,5.,back));
  let dir=vec3f(0.,0.,select(1.,-1.,back));
  let hit=rayTrace(p,dir,select(.01,2.5,i==10u),select(8.,1.5,i==11u),i==8u);
  result[2u*i]=vec4f(hit.diffuse,hit.range);
  result[2u*i+1u]=vec4f(hit.normal,hit.layer);
}`;
const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<title>Local rays</title>'}));
  await page.goto('http://localhost/');
  const rows=await page.evaluate(async({code,data,params})=>{
    const d=await((await navigator.gpu?.requestAdapter()||await navigator.gpu?.requestAdapter({forceFallbackAdapter:true}))).requestDevice();
    d.pushErrorScope('validation');
    const module=d.createShaderModule({code});
    const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
    if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'));
    const pipeline=await d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'test'}});
    const upload=(values,usage)=>{
      const bytes=new Float32Array(values);
      const buffer=d.createBuffer({size:bytes.byteLength,usage:usage|GPUBufferUsage.COPY_DST});
      d.queue.writeBuffer(buffer,0,bytes);
      return {buffer}
    };
    const size=12*8*4;
    const gpu=d.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    const cpu=d.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    const texture=d.createTexture({format:'rgba8unorm',size:[1,1,48],
      usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
    const palette=new Uint8Array(48*4);
    palette.set([255,255,255,255],7*4);
    palette.set([255,0,0,255],16*4);
    palette.set([32,64,128,128],34*4);
    d.queue.writeTexture({texture},palette,{bytesPerRow:4,rowsPerImage:1},[1,1,48]);
    const bindings=[upload(params,GPUBufferUsage.UNIFORM),upload(data,GPUBufferUsage.STORAGE),
      texture.createView({dimension:'2d-array'}),d.createSampler(),{buffer:gpu}];
    const group=d.createBindGroup({layout:pipeline.getBindGroupLayout(0),
      entries:bindings.map((resource,binding)=>({binding,resource}))});
    const cmd=d.createCommandEncoder();
    const pass=cmd.beginComputePass();
    pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(12);pass.end();
    cmd.copyBufferToBuffer(gpu,0,cpu,0,size);
    d.queue.submit([cmd.finish()]);
    await cpu.mapAsync(GPUMapMode.READ);
    const out=new Float32Array(cpu.getMappedRange());
    const rows=Array.from({length:12},(_,i)=>Array.from(out.slice(i*8,i*8+8)));
    cpu.unmap();
    const error=await d.popErrorScope();
    d.destroy();
    if(error)throw Error(error.message);
    return rows
  },{code,data:Array.from(tree.data),params:[tree.end,0,0,0,moving.x,moving.y,0,0]});
  // A moving triangle is nearer on ray 0, further away on ray 1.
  // Rays 2 and 4 pass through leaf and metal holes. Ray 8 misses the
  // transparent leaf on a shadow query. The last three exercise limits.
  assert.deepEqual(rows.map(r=>r[3]),[2,1,3,1,2,1,1,1,8,2,3,1.5]);
  assert.deepEqual(rows.map(r=>r[7]),[0,0,0,34,0,-31,0,0,0,0,0,0]);
  assert.equal(rows[0][6],-1);
  assert.equal(rows[9][6],1);
  function color(i,rgb){
    rgb.forEach((c,k)=>assert(Math.abs(rows[i][k]-c)<.001,JSON.stringify(rows[i])))
  }
  color(0,[0,1,0]);
  color(1,[1,1,1]);
  color(3,[.25,.5,1]);
  color(6,[.971,.86,.82]);
  color(7,[1,0,0]);
  console.log('WebGPU ray kernel passed 12 static, moving, masked and bounded rays')
}finally{await browser.close()}
