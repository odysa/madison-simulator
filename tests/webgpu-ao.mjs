// Opt-in software GPU readback. Use a depth step to distinguish a real
// contact at 12 cm from an unrelated surface two metres behind a silhouette.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PerspectiveCamera,WebGPUCoordinateSystem} from 'three';

const camera=new PerspectiveCamera(65,1,.065,11200);
camera.coordinateSystem=WebGPUCoordinateSystem;
camera.updateProjectionMatrix();
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',r=>r.request().url().endsWith('/ao.js')?
    r.fulfill({path:'src/webgpu/ao.js',contentType:'text/javascript'}):
    r.fulfill({body:'<main></main>',contentType:'text/html'}));
  await page.goto('http://localhost/');
  const results=await page.evaluate(async elements=>{
    const {AmbientOcclusion}=await import('/ao.js');
    const adapter=await navigator.gpu.requestAdapter();
    if(!adapter)throw Error('Missing WebGPU adapter');
    const d=await adapter.requestDevice();
    d.pushErrorScope('validation');
    const ao=new AmbientOcclusion(d);
    const camera={projectionMatrix:{elements}};
    // Draw a nearer left half into the cleared background.
    const module=d.createShaderModule({code:`
      @vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
        return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,.5,1.);
      }
      @fragment fn fragment()->@builtin(frag_depth) f32 {return ${elements[14]/2-elements[10]};}
    `});
    const step=d.createRenderPipeline({layout:'auto',vertex:{module,entryPoint:'vertex'},
      fragment:{module,entryPoint:'fragment',targets:[]},
      depthStencil:{format:'depth32float',depthWriteEnabled:true,depthCompare:'always'}});
    const usage=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;
    let previous;
    async function sample(distance,size=97){
      const depth=d.createTexture({format:'depth32float',size:[size,size],usage});
      const color=d.createTexture({format:'rgba16float',size:[size,size],usage});
      const encoder=d.createCommandEncoder();
      encoder.beginRenderPass({colorAttachments:[{view:color.createView(),loadOp:'clear',
        clearValue:[1,.5,.25,.75],storeOp:'store'}]}).end();
      const pass=encoder.beginRenderPass({colorAttachments:[],depthStencilAttachment:{
        view:depth.createView(),depthLoadOp:'clear',depthStoreOp:'store',
        depthClearValue:distance===Infinity?1:elements[14]/distance-elements[10]
      }});
      pass.setScissorRect(0,0,Math.floor(size/2),size);
      pass.setPipeline(step);pass.draw(3);pass.end();
      const output=ao.encode(encoder,{camera,color,depth});
      if(previous&&((output===previous)!==(previous.width===size)))throw Error('AO resize or reuse failure');
      previous=output;
      const dst=d.createBuffer({size:256,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      encoder.copyTextureToBuffer({texture:output,origin:[Math.floor(size/2),Math.floor(size/2)]},
        {buffer:dst,bytesPerRow:256},[1,1]);
      d.queue.submit([encoder.finish()]);
      const err=await d.popErrorScope();
      if(err)throw Error(err.message);
      d.pushErrorScope('validation');
      await dst.mapAsync(GPUMapMode.READ);
      const view=new DataView(dst.getMappedRange());
      const values=[0,2,4,6].map(i=>view.getFloat16(i,true));
      dst.unmap();dst.destroy();depth.destroy();color.destroy();
      return values
    }
    const values={flat:await sample(2),contact:await sample(2.12),gap:await sample(4),
      sky:await sample(Infinity),oddResize:await sample(2.12,71),tiny:await sample(2.12,1)};
    ao.dispose();
    const err=await d.popErrorScope();
    if(err)throw Error(err.message);
    d.destroy();return values
  },camera.projectionMatrix.elements);
  for(const name of ['flat','sky','gap','tiny'])assert.deepEqual(results[name],[1,.5,.25,.75]);
  for(const name of ['contact','oddResize']){
    const [r,g,b,a]=results[name];
    assert(r>=.5&&r<.95);
    assert.equal(r,2*g);assert.equal(r,4*b);assert.equal(a,.75)
  }
  console.log(results)
}finally{await browser.close()}
