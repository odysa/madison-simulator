// CHROME=/path/to/chromium node tests/native-needles.mjs
// Draw solid conifer blades against a deliberately transparent card atlas.
// Each row records visible coverage, shadow coverage and green intensity.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {surfaceWGSL} from '../src/native-surface.js';
import {cameraBytes,frameWGSL,sceneWGSL} from '../src/native-shader.js';
import {detailsWGSL} from '../src/native-details.js';

const code='diagnostic(off, derivative_uniformity);\n'+frameWGSL+sceneWGSL+surfaceWGSL+detailsWGSL+`
@fragment fn needle(@builtin(position) p:vec4f)->@location(0) vec4f{
  var i:Vary;
  i.pos=p;
  i.tile=select(35.25,35.,p.y>3.);
  i.world=vec3f(0.,0.,14.+11.*floor(p.y));
  i.uv=vec2f(.5,p.x/64.);
  let color=foliageColor(i,3,35);
  return vec4f(color.a,select(0.,1.,castsShadow(i.uv,i.tile)),color.g,1.);
}`;
const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',r=>r.fulfill(r.request().url().endsWith('.js')?
    {contentType:'text/javascript',body:readFileSync(new URL('../src/native-surface-textures.js',import.meta.url))}:
    {contentType:'text/html',body:'<title>Conifer blades</title>'}));
  await page.goto('http://localhost/');
  const rows=await page.evaluate(async({cameraBytes,code})=>{
    const {createSurface}=await import('/textures.js');
    const d=await((await navigator.gpu?.requestAdapter()||await navigator.gpu?.requestAdapter({forceFallbackAdapter:true}))).requestDevice();
    d.pushErrorScope('validation');
    const array=depth=>({value:{image:{data:new Uint8Array(depth*4),width:1,height:1,depth}}});
    const surface=await createSurface(d,{light:{u:{palette:array(76),closeTex:array(8)}}});
    const a=d.createBindGroupLayout({entries:[0,1].map(binding=>({
      binding,visibility:GPUShaderStage.FRAGMENT,buffer:{type:'uniform'}
    }))});
    const module=d.createShaderModule({code});
    const pipeline=await d.createRenderPipelineAsync({
      layout:d.createPipelineLayout({bindGroupLayouts:[a,surface.layout]}),
      vertex:{module,entryPoint:'triangle'},
      fragment:{module,entryPoint:'needle',targets:[{format:'rgba8unorm'}]}
    });
    const entries=[cameraBytes,192].map((size,binding)=>({binding,resource:{
      buffer:d.createBuffer({size,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    }}));
    d.queue.writeBuffer(entries[1].resource.buffer,80,new Float32Array([3]));
    const matrices=d.createBindGroup({layout:a,entries});
    const color=d.createTexture({size:[64,4],format:'rgba8unorm',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
    const output=d.createBuffer({size:1024,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    const cmd=d.createCommandEncoder();
    const pass=cmd.beginRenderPass({colorAttachments:[{view:color.createView(),loadOp:'clear',storeOp:'store'}]});
    pass.setPipeline(pipeline);pass.setBindGroup(0,matrices);pass.setBindGroup(1,surface.group);pass.draw(3);pass.end();
    cmd.copyTextureToBuffer({texture:color},{buffer:output,bytesPerRow:256},[64,4]);
    d.queue.submit([cmd.finish()]);await output.mapAsync(GPUMapMode.READ);
    const bytes=new Uint8Array(output.getMappedRange());
    const result=[0,1,2,3].map(j=>{
      const row=bytes.slice(j*256,j*256+256);
      const count=k=>row.filter((v,i)=>i%4===k&&v===255).length;
      return [count(0),count(1),row[2],row[254]]
    });
    output.unmap();
    const error=await d.popErrorScope();
    surface.destroy();d.destroy();
    if(error)throw Error(error.message);
    return result
  },{cameraBytes,code});
  const [near,middle,far,card]=rows;
  assert.deepEqual(near.slice(0,2),[64,64]);
  assert(near[3]>near[2]);
  assert(middle[0]>0&&middle[0]<64&&middle[1]===64);
  assert.deepEqual(far.slice(0,2),[0,64]);
  assert.deepEqual(card.slice(0,2),[0,0]);
  console.log('Near, fading and far 3D needles and masked bough cards passed',rows)
}finally{await browser.close()}
