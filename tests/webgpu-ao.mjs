// Opt-in software GPU readback. Use a depth step to distinguish a real
// contact at 12 cm from an unrelated surface two metres behind a silhouette.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PerspectiveCamera,WebGPUCoordinateSystem} from 'three';

// Optional exact comparison against a prior standalone AO implementation.
// git show feb118f:src/webgpu/ao.js > /tmp/ao-reference.js
// Add AO_BENCH=1 for paired timings.
// AO_REFERENCE=/tmp/ao-reference.js node tests/webgpu-ao.mjs
const reference=process.env.AO_REFERENCE;
const camera=new PerspectiveCamera(65,1,.065,11200);
camera.coordinateSystem=WebGPUCoordinateSystem;
camera.updateProjectionMatrix();
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',r=>r.request().url().endsWith('/ref.js')?
    r.fulfill({path:reference,contentType:'text/javascript'}):r.request().url().endsWith('/ao.js')?
    r.fulfill({path:'src/webgpu/ao.js',contentType:'text/javascript'}):
    r.fulfill({body:'<main></main>',contentType:'text/html'}));
  await page.goto('http://localhost/');
  const results=await page.evaluate(async ({elements,compare,benchmark})=>{
    const {AmbientOcclusion}=await import('/ao.js');
    const adapter=await navigator.gpu.requestAdapter();
    if(!adapter)throw Error('Missing WebGPU adapter');
    const d=await adapter.requestDevice();
    d.pushErrorScope('validation');
    const Ref=compare?(await import('/ref.js')).AmbientOcclusion:null;
    const ao=new AmbientOcclusion(d),ref=Ref&&new Ref(d);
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
    const runs=[];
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
      const old=ref?.encode(encoder,{camera,color,depth});
      const pitch=Math.ceil(size*8/256)*256;
      const bytes=size*pitch;
      const dst=d.createBuffer({size:bytes*(compare?2:1),usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      encoder.copyTextureToBuffer({texture:output},{buffer:dst,bytesPerRow:pitch},[size,size]);
      if(compare)encoder.copyTextureToBuffer({texture:old},{buffer:dst,bytesPerRow:pitch,offset:bytes},[size,size]);
      d.queue.submit([encoder.finish()]);
      const err=await d.popErrorScope();
      if(err)throw Error(err.message);
      d.pushErrorScope('validation');
      await dst.mapAsync(GPUMapMode.READ);
      const view=new DataView(dst.getMappedRange());
      if(compare){
        for(let y=0;y<size;y++)for(let x=0;x<size*8;x+=2){
          const i=y*pitch+x;
          if(view.getUint16(i,true)!==view.getUint16(i+bytes,true)){
            throw Error('AO mismatch at '+[size,distance,Math.floor(x/8),y,(x%8)/2])
          }
        }
      }
      const values=[0,2,4,6].map(i=>view.getFloat16(Math.floor(size/2)*(pitch+8)+i,true));
      if(benchmark&&size===513){
        // ABBA order. Three encodes per sample, including submission and
        // queue completion. These timings are not hardware GPU timestamps.
        for(let i=0;i<24;i++){
          const which=(i%4===0||i%4===3)?ref:ao;
          const start=performance.now();
          const cmd=d.createCommandEncoder();
          for(let j=0;j<3;j++)which.encode(cmd,{camera,color,depth});
          d.queue.submit([cmd.finish()]);
          await d.queue.onSubmittedWorkDone();
          runs.push([which===ref?'ref':'ao',(performance.now()-start)/3]);
        }
      }
      dst.unmap();dst.destroy();depth.destroy();color.destroy();
      return values
    }
    const values={flat:await sample(2),contact:await sample(2.12),gap:await sample(4),
      sky:await sample(Infinity),oddResize:await sample(2.12,71),tiny:await sample(2.12,1)};
    if(compare){
      // A larger image also exercises the 44-pixel radius cap.
      await sample(2.12,513);
      if(benchmark)values.runs=runs
    }
    ao.dispose();ref?.dispose();
    const err=await d.popErrorScope();
    if(err)throw Error(err.message);
    d.destroy();return values
  },{elements:camera.projectionMatrix.elements,compare:!!reference,benchmark:process.env.AO_BENCH==='1'});
  for(const name of ['flat','sky','gap','tiny'])assert.deepEqual(results[name],[1,.5,.25,.75]);
  for(const name of ['contact','oddResize']){
    const [r,g,b,a]=results[name];
    assert(r>=.5&&r<.95);
    assert.equal(r,2*g);assert.equal(r,4*b);assert.equal(a,.75)
  }
  console.log(results)
}finally{await browser.close()}
