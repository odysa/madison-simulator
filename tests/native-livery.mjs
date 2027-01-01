// CHROME=/path/to/chromium node tests/native-livery.mjs
// Asks the WebGPU shaders for the paint of each motorcycle at known places, and
// for the place of a figure's vertex far from the middle of the map. No drawing.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {DataUtils,Matrix4} from 'three';
import {racer} from '../src/motorcycle-decals.js';
import {seam} from '../src/motorcycle-racer-fairing.js';
import {models,liveryWGSL} from '../src/native-livery.js';
import {classify,surfaceWGSL} from '../src/native-surface.js';
import {cameraBytes,frameWGSL,sceneWGSL} from '../src/native-shader.js';
import {detailsWGSL} from '../src/native-details.js';

// The outline for the shader is the one that the shapes give.
assert.equal(racer.seam.length,seam.length);
racer.seam.forEach((p,i)=>p.forEach((v,k)=>assert(Math.abs(v-seam[i][k])<1e-4)));

// The second floor of College Library is told from the first by its lettering.
// The library has a shader of its own, so the floor no longer shares a number
// with the hour. A second number carries it.
const room=letters=>classify({name:'College Library · interior finishes',
  uniforms:{illumination:{},late:{value:1},strips:{value:null},...letters&&{letters:{}}}},{attributes:{coat:{}}},{name:''});
assert.deepEqual([room(false),room(true)].map(r=>[r.kind,...r.extra.slice(0,2)]),[[90,1,0],[90,1,1]]);

// Model, tint of the enamel, place on the machine, and the paint expected there.
const white=[.93,.94,.95],red=[.5,.02,.04],hot=[.83,.196,.156],blue=[.176,.43,.77],deep=[.062,.108,.352];
const places=[
  ['racer',white,[.22,.668,.3],hot],['racer',white,[-.22,.668,.3],blue],
  ['racer',white,[.22,.69,.5],deep],['racer',white,[.22,.72,-.2],white],
  ['racer',[.1,.1,.1],[.22,.668,.3],[.1,.1,.1]],
  ['tourer',red,[.4,.665,-.786],[.56,.545,.535]],['tourer',red,[.4,.5,-.95],red],
  ['tourer',red,[.4,.55,-.73],[.052,.052,.055]],
  ['sport',[.43,.82,.29],[.1,.8,-.05],[.055,.053,.058]],['sport',[.43,.82,.29],[.1,.95,.05],[.43,.82,.29]],
  ['vfour',red,[.03,.98,.226],[.93,.935,.94]],['vfour',red,[.03,.98,.28],red],
  ['cruiser',red,[.1,.679,-.7],[.596,.124,.104]],['cruiser',red,[.1,.72,-.7],red]
];
const f=v=>v.toFixed(6),vec=a=>`vec3f(${a.map(f).join(',')})`;
const paintCode=liveryWGSL+`
@group(0) @binding(0) var<storage,read_write> result:array<vec4f>;
@compute @workgroup_size(1) fn test(){
  let dx=vec3f(.0002,0.,0.);
  let dy=vec3f(0.,.0002,.0002);
  ${places.map(([model,tint,p],i)=>`result[${i}]=vec4f(livery(${models.indexOf(model)},${vec(tint)},${vec(p)},dx,dy),1.);`).join('\n  ')}
}`;
// Two joints share this vertex. Stored in half precision, the two weights no longer
// add up to one.
const half=v=>DataUtils.fromHalfFloat(DataUtils.toHalfFloat(v)),weights=[191/255,64/255].map(half);
assert(weights[0]+weights[1]<1);
const spot=[-780,0,410],point=[.2,.9,.05];
const figureCode='diagnostic(off,derivative_uniformity);\n'+frameWGSL+sceneWGSL+surfaceWGSL+detailsWGSL+`
@group(3) @binding(0) var<storage,read_write> result:array<vec4f>;
@compute @workgroup_size(1) fn test(){
  let none=vec4f(0.);
  let v=Vertex(${vec(point)},vec2f(0.),vec4f(0.,1.,0.,0.),vec4f(${weights.map(w=>w.toFixed(10)).join(',')},0.,0.),
    vec4f(${3+16*4}.,0.,0.,0.),none,none,none,none,none);
  result[0]=vec4f(visitorVertex(v,obj.model).world,1.);
}`;
const object=new Float32Array(64);new Matrix4().makeTranslation(...spot).toArray(object);object[24]=16;object[29]=1;
const poses=new Float32Array(20*16);for(let i=0;i<15;i++)new Matrix4().toArray(poses,16*i);

const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<title>Motorcycle paint</title>'}));
  await page.goto('http://localhost/');
  const run=(code,count,inputs=[])=>page.evaluate(async({code,count,inputs})=>{
    const adapter=await navigator.gpu?.requestAdapter()||await navigator.gpu?.requestAdapter({forceFallbackAdapter:true});
    const d=await adapter.requestDevice();
    d.pushErrorScope('validation');
    const module=d.createShaderModule({code});
    const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
    if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'));
    const pipeline=await d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'test'}});
    const size=16*count,gpu=d.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    const cpu=d.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    const cmd=d.createCommandEncoder(),pass=cmd.beginComputePass();
    pass.setPipeline(pipeline);
    if(inputs.length)pass.setBindGroup(0,d.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:inputs.map(([values,usage],binding)=>{
      const bytes=new Float32Array(values),buffer=d.createBuffer({size:bytes.byteLength,usage:GPUBufferUsage[usage]|GPUBufferUsage.COPY_DST});
      d.queue.writeBuffer(buffer,0,bytes);
      return {binding,resource:{buffer}}
    })}));
    const last=inputs.length?3:0;
    pass.setBindGroup(last,d.createBindGroup({layout:pipeline.getBindGroupLayout(last),entries:[{binding:0,resource:{buffer:gpu}}]}));
    pass.dispatchWorkgroups(1);pass.end();
    cmd.copyBufferToBuffer(gpu,0,cpu,0,size);
    d.queue.submit([cmd.finish()]);
    await cpu.mapAsync(GPUMapMode.READ);
    const out=Array.from(new Float32Array(cpu.getMappedRange()));
    const error=await d.popErrorScope();
    d.destroy();
    if(error)throw Error(error.message);
    return Array.from({length:count},(_,i)=>out.slice(4*i,4*i+3))
  },{code,count,inputs});

  const painted=await run(paintCode,places.length);
  places.forEach(([model,,p,want],i)=>want.forEach((v,k)=>
    assert(Math.abs(painted[i][k]-v)<.02,`${model} at ${p}: ${painted[i]} instead of ${want}`)));

  const [world]=await run(figureCode,1,[[Array(cameraBytes/4).fill(0),'UNIFORM'],[Array.from(object),'UNIFORM'],[Array.from(poses),'STORAGE']]);
  world.forEach((v,k)=>assert(Math.abs(v-spot[k]-point[k])<.005,`the vertex is at ${world}`));
  console.log(`WebGPU paints ${places.length} places on five motorcycles and keeps a figure together`)
}finally{await browser.close()}
