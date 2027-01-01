// Check native raster output directly against roof and visible depth, without
// loading the campus. One drop and one flake are centred 4 m from the eye.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {precipitationWGSL} from '../src/webgpu-precipitation.js';

const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
try{
  const page=await browser.newPage();
  await page.route('http://127.0.0.1/**',r=>r.fulfill({body:'<!doctype html>'}));
  await page.goto('http://127.0.0.1/');
  const result=await page.evaluate(async code=>{
    const adapter=(await navigator.gpu?.requestAdapter()||await navigator.gpu?.requestAdapter({forceFallbackAdapter:true})),d=await adapter.requestDevice();
    const module=d.createShaderModule({code});
    const V=GPUShaderStage.VERTEX,F=GPUShaderStage.FRAGMENT;
    const group=d.createBindGroupLayout({entries:[
      {binding:0,visibility:V|F,buffer:{type:'uniform',minBindingSize:160}},
      {binding:1,visibility:V,texture:{sampleType:'unfilterable-float'}},
      {binding:2,visibility:F,texture:{sampleType:'depth'}},
      ...[3,4,5].map(binding=>({binding,visibility:V,buffer:{type:'read-only-storage'}}))
    ]});
    const layout=d.createPipelineLayout({bindGroupLayouts:[group]});
    const blend={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
      alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}};
    const pipelines=await Promise.all(['rainVS','snowVS'].map(entryPoint=>d.createRenderPipelineAsync({
      layout,vertex:{module,entryPoint},primitive:{topology:'triangle-strip'},
      fragment:{module,entryPoint:'weatherFS',targets:[{format:'rgba8unorm',blend}]}
    })));
    const buffer=(values,usage=GPUBufferUsage.STORAGE)=>{
      const data=new Float32Array(values);
      const b=d.createBuffer({size:data.byteLength,usage:usage|GPUBufferUsage.COPY_DST});
      d.queue.writeBuffer(b,0,data);return b
    };
    const frame=buffer([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1,
      1,1,128,128,-16,-16,1/32,0,0,0,0,1,0,0,1,1,0,0,12,22,1,64,1,-1],GPUBufferUsage.UNIFORM);
    const tex=(format,size=1)=>d.createTexture({format,size:[size,size],
      usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
    const roof=tex('r32float'),depth=tex('depth24plus',128),output=tex('rgba8unorm',128);
    const read=d.createBuffer({size:128*128*4,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    const rain=buffer([.5,.51,.25,.31]),pos=buffer([0,0,-4]),style=buffer([0,.1,1]);
    const resources=[{buffer:frame},roof.createView(),depth.createView(),{buffer:rain},{buffer:pos},{buffer:style}];
    const bg=d.createBindGroup({layout:group,entries:resources.map((resource,binding)=>({binding,resource}))});
    const sample=async (p,top=-1024,z=100,n=1)=>{
      d.queue.writeTexture({texture:roof},new Float32Array([top]),{bytesPerRow:4},[1,1,1]);
      const e=d.createCommandEncoder();
      // The test projection uses 1/z = 1 - depth.
      e.beginRenderPass({colorAttachments:[],depthStencilAttachment:{
        view:depth.createView(),depthClearValue:1-1/z,depthLoadOp:'clear',depthStoreOp:'store'
      }}).end();
      const pass=e.beginRenderPass({colorAttachments:[{view:output.createView(),loadOp:'clear',storeOp:'store'}]});
      pass.setPipeline(pipelines[p]);pass.setBindGroup(0,bg);pass.draw(4,n);pass.end();
      e.copyTextureToBuffer({texture:output},{buffer:read,bytesPerRow:512},[128,128]);
      d.queue.submit([e.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      const bytes=new Uint8Array(read.getMappedRange());let weight=0;
      for(let i=3;i<bytes.length;i+=4)weight+=bytes[i];
      read.unmap();return weight
    };
    const weather=[];
    for(const p of [0,1])weather.push({open:await sample(p),covered:await sample(p,20),blocked:await sample(p,-1024,1)});
    d.queue.writeBuffer(style,0,new Float32Array([3,.1,1]));
    return {weather,burst:await sample(1,20),layered:await sample(1,20,100,22)}
  },precipitationWGSL);
  for(const {open,covered,blocked} of result.weather)assert(open>0&&covered===0&&blocked===0);
  assert(result.burst>0&&result.burst===result.layered);
  console.log(result)
}finally{await browser.close()}
