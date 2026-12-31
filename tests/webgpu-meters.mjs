// Render bundles must count their draws on every replay, including a bundle
// recorded before a route began. A recorder draw is not a GPU draw itself.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {installMeters} from './webgpu-telemetry.mjs';
import assert from 'node:assert/strict';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--enable-unsafe-webgpu',
    '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']
});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(installMeters);
  await page.route('http://127.0.0.1/**',r=>r.fulfill({body:'<body></body>',contentType:'text/html'}));
  await page.goto('http://127.0.0.1/');
  const result=await page.evaluate(async()=>{
    const a=await navigator.gpu.requestAdapter();
    const device=await a.requestDevice({requiredFeatures:a.features.has('timestamp-query')?['timestamp-query']:[]});
    device.addEventListener('uncapturederror',e=>console.error(e.error.message));
    const t=device.createTexture({format:'rgba8unorm',usage:GPUTextureUsage.RENDER_ATTACHMENT,size:[128,128]});
    const module=device.createShaderModule({code:`
      @vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
        return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.);
      }
      @fragment fn fs()->@location(0) vec4f{return vec4f(1.,1.,1.,1.);}
    `});
    const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module},
      fragment:{module,targets:[{format:t.format}]}});
    function record(){
      const b=device.createRenderBundleEncoder({colorFormats:[t.format]});
      b.setPipeline(pipeline);b.draw(3);b.draw(3);
      return b.finish()
    }
    const cached=record();
    const frames=[],timings=[];
    for(let k=0;k<2;k++){
      const meter=routeMeter(device,2);
      for(let i=0;i<2;i++){
        meter.begin(i);
        const encoder=device.createCommandEncoder();
        const pass=encoder.beginRenderPass({colorAttachments:[{loadOp:'clear',storeOp:'store',view:t.createView()}]});
        pass.setPipeline(pipeline);pass.draw(3);
        if(i)pass.executeBundles([cached,record()]);
        else pass.executeBundles([cached]);
        pass.end();
        device.queue.submit([encoder.finish()]);
        frames.push(meter.end())
      }
      timings.push(await meter.finish())
    }
    await device.queue.onSubmittedWorkDone();
    return {frames,compiles:routeCompiles(),query:device.features.has('timestamp-query'),timings}
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.frames.map(s=>[s.draws,s.bundles,s.bundled]),[[3,1,2],[5,2,4],[3,1,2],[5,2,4]]);
  assert.equal(result.compiles.renderAsync,1);
  assert.equal(result.compiles.render,0);
  if(result.query)for(const timing of result.timings)assert.equal(timing.elapsed.length,2);
  console.log(result.frames,result.compiles,'Timestamps:',result.query)
}finally{await browser.close()}
