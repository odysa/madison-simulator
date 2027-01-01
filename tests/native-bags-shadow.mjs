// Compare otherwise identical throw views with two known campus depths.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-webgpu','--enable-unsafe-swiftshader',
    '--enable-gpu','--enable-features=Vulkan,WebGPUService','--use-vulkan=swiftshader',
    '--disable-vulkan-surface','--ignore-gpu-blocklist','--use-angle=swiftshader',
    '--disable-dev-shm-usage','--disable-background-networking']
});
try{
  const page=await browser.newPage({viewport:{width:480,height:320}});
  const three=dirname(fileURLToPath(import.meta.resolve('three')));
  await page.route('**/*',r=>{
    const {origin,pathname}=new URL(r.request().url());
    if(origin!=='http://localhost:5793')return r.abort();
    if(pathname==='/')return r.fulfill({contentType:'text/html',body:`
      <!doctype html><meta charset=utf-8>
      <script type=importmap>{"imports":{"three":"/three/three.module.js"}}</script>`});
    if(!/^\/(src|three)\/[\w.-]+\.js$/.test(pathname))return r.abort();
    const path=pathname.startsWith('/three/')?join(three,pathname.slice(7)):'.'+pathname;
    return r.fulfill({contentType:'text/javascript',path})
  });
  await page.goto('http://localhost:5793/');
  const result=await page.evaluate(async()=>{
    const T=await import('three');
    const {BagsView}=await import('/src/bags-view.js');
    const {BagGame,COURT}=await import('/src/bags-sim.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    const errors=[];
    device.addEventListener('uncapturederror',e=>errors.push(e.error.message));
    const format=navigator.gpu.getPreferredCanvasFormat();
    const canvas=document.body.appendChild(document.createElement('canvas'));
    const context=canvas.getContext('webgpu');
    context.configure({device,format,alphaMode:'opaque'});
    const atlas=device.createTexture({size:[64,64],format:'depth24plus',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
    const native={device,format,domElement:canvas,maps:atlas.createView(),
      setSize(w,h){canvas.width=w;canvas.height=h},
      begin(){this.encoder=device.createCommandEncoder()},
      world(){this.encoder.beginRenderPass({colorAttachments:[{
        view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',
        clearValue:[.25,.5,.75,1]}]}).end()},
      finish(){device.queue.submit([this.encoder.finish()])}};
    const vp=new T.Matrix4().makeScale(.02,.02,.02).multiply(new T.Matrix4().makeTranslation(-COURT.x,-COURT.y,-COURT.z));
    const light={sun:new T.Vector3(.6,.75,.28).normalize(),
      u:{cascadeVP:{value:[vp]},cascadeTile:{value:[new T.Vector3(0,0,64)]}}};
    const reset=()=>{};
    const game={native,renderer:native,canvas,light,optics:{temporal:{reset},rays:{reset}},camera:{far:300}};
    const view=new BagsView(game),sim=new BagGame('solo',38);
    view.resize({getBoundingClientRect:()=>({bottom:14})},{getBoundingClientRect:()=>({top:294})});
    // Canvas2D can see a transparent frame when copying an unpresented
    // WebGPU overlay. Read the submitted texture before presentation.
    const ctx=view.renderer.context;
    ctx.configure({device,format,alphaMode:'premultiplied',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
    async function draw(depthClearValue){
      const encoder=device.createCommandEncoder();
      encoder.beginRenderPass({colorAttachments:[],depthStencilAttachment:{
        view:native.maps,depthLoadOp:'clear',depthClearValue,depthStoreOp:'store'}}).end();
      device.queue.submit([encoder.finish()]);
      view.render(sim,0,false);
      const texture=ctx.getCurrentTexture(),{width,height}=texture;
      const bytesPerRow=Math.ceil(width*4/256)*256;
      const buffer=device.createBuffer({size:bytesPerRow*height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      try{
        const copy=device.createCommandEncoder();
        copy.copyTextureToBuffer({texture},{buffer,bytesPerRow},[width,height]);
        device.queue.submit([copy.finish()]);
        await buffer.mapAsync(GPUMapMode.READ);
        const bytes=new Uint8Array(buffer.getMappedRange()),red=new Uint8Array(width*height);
        const channel=format==='bgra8unorm'?2:0;
        for(let y=0;y<height;y++)for(let x=0;x<width;x++)red[y*width+x]=bytes[y*bytesPerRow+x*4+channel];
        return red
      }finally{buffer.destroy()}
    }
    const day=await draw(1),shade=await draw(0);
    let changed=0;
    for(let i=0;i<day.length;i++)if(day[i]-shade[i]>10)changed++;
    await device.queue.onSubmittedWorkDone();
    await new Promise(resolve=>requestAnimationFrame(resolve));
    view.dispose();atlas.destroy();context.unconfigure();device.destroy();
    return {changed,errors}
  });
  console.log(result);assert.deepEqual(result.errors,[]);
  assert(result.changed>80,'Campus depth did not darken the board')
}finally{await browser.close()}
