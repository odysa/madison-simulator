// Run standalone. Chromium's SwiftShader can verify output and GPU counts,
// but timings from a software adapter cannot establish a hardware speedup.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createServer} from 'vite';

const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},cacheDir:'.vite/webgpu-ground',server:{host:'127.0.0.1',port:0},appType:'custom'});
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
    const {groundBatches}=await import('/src/webgpu/ground-batches.js');
    const {readCampus}=await import('/src/geo.js');
    const T=await import('/node_modules/three/build/three.module.js');
    const adapter=await navigator.gpu?.requestAdapter();
    if(!adapter)throw Error('WebGPU adapter unavailable');
    const d=await adapter.requestDevice();
    d.pushErrorScope('validation');
    const w=await readCampus();
    w.setPiers(true);w.texturedShore=true;
    const batches=groundBatches(d,w);
    const camera=new T.OrthographicCamera(-6,6,6,-6,.1,100);
    camera.coordinateSystem=T.WebGPUCoordinateSystem;
    camera.updateProjectionMatrix();
    const usage=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;
    const size=[384,384];
    const color=d.createTexture({size,format:'rgba16float',usage:usage|GPUTextureUsage.COPY_SRC});
    const depth=d.createTexture({size,format:'depth32float',usage});
    const read=d.createBuffer({size:size[0]*8*size[1],usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    const results=[];
    for(const batch of batches){
      const [x,z]=batch.name==='grass'?[74,22]:[40,26];
      camera.position.set(x,20,z);
      camera.up.set(0,0,-1);
      camera.lookAt(x,0,z);
      camera.updateMatrixWorld();
      const encoder=d.createCommandEncoder();
      encoder.beginRenderPass({colorAttachments:[{view:color.createView(),
        loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}],
        depthStencilAttachment:{view:depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}}).end();
      batch.encode(encoder,{camera,color,depth});
      encoder.copyTextureToBuffer({texture:color},{buffer:read,bytesPerRow:size[0]*8},size);
      d.queue.submit([encoder.finish()]);
      const err=await d.popErrorScope();
      if(err)throw Error(err.message);
      d.pushErrorScope('validation');
      await read.mapAsync(GPUMapMode.READ);
      const pixels=new Uint16Array(read.getMappedRange());
      let covered=0;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i])covered++;
      read.unmap();
      results.push({name:batch.name,covered,...await batch.stats()});
    }
    // Both batches must accept a shared camera, encoder and opaque depth.
    const together=d.createCommandEncoder();
    for(const batch of batches)batch.encode(together,{camera,color,depth});
    d.queue.submit([together.finish()]);
    const validation=await d.popErrorScope();
    if(validation)throw Error(validation.message);
    await d.queue.onSubmittedWorkDone();
    for(const batch of batches)batch.dispose();
    read.destroy();color.destroy();depth.destroy();
    return results
  });
  console.log('WebGPU ground batches',result);
  assert.deepEqual(result.map(b=>b.name),['grass','litter']);
  for(const b of result){
    assert(b.covered>0);
    assert(b.near+b.far>0);
    assert.equal(b.near+b.far+b.culled,b.total);
  }
}finally{
  await browser?.close();
  await server.close()
}
