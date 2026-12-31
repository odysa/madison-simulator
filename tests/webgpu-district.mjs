// Opt in with node tests/webgpu-district.mjs. Serve the real campus locally.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,700))});
  await page.route('http://localhost/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(/^\/src\/[\w-]+\.json$/.test(path))return route.fulfill({path:'.'+path,contentType:'application/json'});
    if(path==='/')return route.fulfill({body:`<script type="importmap">
      {"imports":{"three":"/node_modules/three/build/three.module.js"}}
      </script>`,contentType:'text/html'});
    if(/^\/(src|node_modules\/three\/build)\/[\w./-]+\.js$/.test(path))
      return route.fulfill({path:'.'+path,contentType:'text/javascript'});
    if(/^\/world\/(campus|height|backdrop)\.gz$/.test(path))
      return route.fulfill({path:'public'+path,contentType:'application/octet-stream'});
    return route.abort()
  });
  await page.goto('http://localhost/');
  const result=await page.evaluate(async()=>{
    const T=await import('three');
    const {districtBatch}=await import('/src/webgpu/district.js');
    const {readCampus}=await import('/src/geo.js');
    const adapter=await navigator.gpu.requestAdapter(),d=await adapter.requestDevice();
    d.pushErrorScope('validation');
    const world=await readCampus(),batch=districtBatch(d,world);
    const camera=new T.PerspectiveCamera(65,2,.1,500);
    camera.coordinateSystem=T.WebGPUCoordinateSystem;
    camera.updateProjectionMatrix();
    const target=format=>d.createTexture({size:[128,64],format,
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
    const color=target('rgba16float'),depth=target('depth32float');
    const staging=d.createBuffer({size:65536+4096,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    async function draw(toward,read){
      camera.position.set(41,45,-110);
      camera.lookAt(41,5,toward?80:-300);
      camera.updateMatrixWorld();
      const e=d.createCommandEncoder();
      e.beginRenderPass({colorAttachments:[{view:color.createView(),loadOp:'clear',storeOp:'store'}],
        depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'store'}}).end();
      batch.encode(e,{camera,color,depth});
      if(read){
        e.copyTextureToBuffer({texture:color},{buffer:staging,bytesPerRow:1024},[128,64]);
        e.copyBufferToBuffer(batch.commands,0,staging,65536,batch.stats.chunks*20)
      }
      d.queue.submit([e.finish()]);
      if(!read)return;
      await staging.mapAsync(GPUMapMode.READ);
      const data=staging.getMappedRange(),commands=new Uint32Array(data,65536,batch.stats.chunks*5);
      const pixels=new Uint16Array(data,0,32768).filter((v,i)=>i%4===3&&v).length;
      const visible=commands.filter((v,i)=>i%5===1&&v).length;
      staging.unmap();
      return {visible,pixels}
    }
    await draw(false,false);
    const initial=batch.stats.chunks;
    for(let i=0;i<100&&!batch.stats.done;i++)await draw(false,false);
    const on=await draw(true,true),off=await draw(false,true);
    const error=await d.popErrorScope();
    if(error)throw Error(error.message);
    batch.dispose();d.destroy();
    return {initial,stats:batch.stats,on,off}
  });
  console.log(result);
  assert(result.stats.done&&result.initial>0&&result.initial<result.stats.chunks);
  assert(result.stats.buildings>5&&result.stats.streets>0);
  assert(result.on.visible>0&&result.on.pixels>20);
  assert.deepEqual(result.off,{visible:0,pixels:0})
}finally{await browser.close()}
