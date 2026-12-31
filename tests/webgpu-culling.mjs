// Run standalone. Chromium's SwiftShader can verify output and GPU counts,
// but timings from a software adapter cannot establish a hardware speedup.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createServer} from 'vite';

const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},cacheDir:'.vite/webgpu-culling',server:{host:'127.0.0.1',port:0},appType:'custom'});
let browser;
try{
  server.middlewares.use((req,res,next)=>{
    if(req.url!=='/test')return next();
    res.setHeader('Content-Type','text/html');
    res.end('<main></main>')
  });
  await server.listen();
  browser=await chromium.launch({
    executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:['--no-sandbox','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  const page=await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]+'test');
  const result=await page.evaluate(async()=>{
    const {createCullingBatch}=await import('/src/webgpu/culling.js');
    const {terraceChairBatch}=await import('/src/webgpu/culling-chairs.js');
    const T=await import('/node_modules/three/build/three.module.js');
    const adapter=await navigator.gpu?.requestAdapter();
    if(!adapter)throw Error('WebGPU adapter unavailable');
    const device=await adapter.requestDevice();
    const check=async()=>{
      const error=await device.popErrorScope();
      if(error)throw Error(error.message);
      device.pushErrorScope('validation')
    };
    device.pushErrorScope('validation');
    const camera=new T.PerspectiveCamera(60,257/193,.1,100);
    camera.coordinateSystem=T.WebGPUCoordinateSystem;
    camera.updateProjectionMatrix();
    camera.position.y=.5;
    camera.updateMatrixWorld();
    const models=terraceChairBatch([{y:0,seats:[
      [1,-3,0,0xffba06],[-6,-21,0,0x343533],[0,4,0,0xf4590b],[25,-2,0,0xf4590b]
    ]}]);
    const format='rgba16float',depthFormat='depth32float';
    const batch=createCullingBatch(device,{...models,format,depthFormat});
    await check();
    const U=GPUTextureUsage;
    const size=[257,193],bytesPerRow=2304;
    const color=device.createTexture({size,format,usage:U.RENDER_ATTACHMENT|U.COPY_SRC});
    const depth=device.createTexture({size,format:depthFormat,usage:U.RENDER_ATTACHMENT|U.TEXTURE_BINDING});
    const read=device.createBuffer({size:bytesPerRow*size[1],usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    // Draw a full screen opaque foreground triangle clipped to the left side.
    const occluder=device.createRenderPipeline({layout:'auto',vertex:{
      module:device.createShaderModule({code:`
        @vertex fn main(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
          let xy=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
          return vec4f(xy[i],.2,1.);
        }`}),entryPoint:'main'},
      depthStencil:{format:depthFormat,depthWriteEnabled:true,depthCompare:'always'}});
    async function frame(width,occlusion=true){
      const encoder=device.createCommandEncoder();
      const background=encoder.beginRenderPass({colorAttachments:[{view:color.createView(),
        loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}]});
      background.end();
      const pass=encoder.beginRenderPass({colorAttachments:[],depthStencilAttachment:{
        view:depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}});
      if(width){
        pass.setPipeline(occluder);
        pass.setScissorRect(0,0,width,size[1]);
        pass.draw(3)
      }
      pass.end();
      batch.encode(encoder,{camera,color,depth,occlusion});
      encoder.copyTextureToBuffer({texture:color},{buffer:read,bytesPerRow},size);
      device.queue.submit([encoder.finish()]);
      await check();
      await read.mapAsync(GPUMapMode.READ);
      const bits=new Uint16Array(read.getMappedRange());
      let left=0,right=0;
      for(let y=0;y<size[1];y++)for(let x=0;x<size[0];x++){
        if(bits[y*bytesPerRow/2+x*4+3]){if(x<128)left++;else right++}
      }
      read.unmap();
      return {counts:await batch.stats(),left,right}
    }
    const open=await frame(0),wall=await frame(128),hidden=await frame(257);
    const partial=await frame(184);
    const bypass=await frame(257,false),reopened=await frame(0);
    camera.position.set(1,.5,-2.95);
    camera.updateMatrixWorld();
    const crossing=await frame(257);
    await check();
    batch.dispose();color.destroy();depth.destroy();read.destroy();
    return {open,wall,hidden,bypass,reopened,partial,crossing,arms:[...models.arms]}
  });
  assert.deepEqual(result.open.counts,{total:4,near:1,far:1,culled:2});
  assert(result.open.left>0&&result.open.right>0);
  assert.deepEqual(result.wall,{counts:{total:4,near:1,far:0,culled:3},left:0,right:result.open.right});
  assert.deepEqual(result.hidden,{counts:{total:4,near:0,far:0,culled:4},left:0,right:0});
  assert.deepEqual(result.bypass,{counts:result.open.counts,left:0,right:0});
  assert.deepEqual(result.reopened,result.open);
  assert.deepEqual(result.partial.counts,result.wall.counts);
  assert(result.partial.right>0&&result.partial.right<result.open.right);
  assert.equal(result.crossing.counts.near,1);
  assert.deepEqual(result.arms,[1,0,0,0]);
  console.log('WebGPU chair culling passed',result)
}finally{
  await browser?.close();
  await server.close()
}
