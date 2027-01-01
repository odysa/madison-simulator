// CHROME=/path/to/chromium node tests/native-lens.mjs
// Use two equally textured rectangles at different depths. The focused
// rectangle should retain its edges even when the other one is blurred.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';

const three=pathToFileURL(createRequire(import.meta.url).resolve('three'));
const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
try{
  const page=await browser.newPage();
  const files={
    '/sky.js':new URL('../src/native-sky.js',import.meta.url),
    '/history.js':new URL('../src/native-temporal.js',import.meta.url),
    '/three.module.js':new URL('three.module.js',three),
    '/three.core.js':new URL('three.core.js',three)
  };
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({contentType:'text/html',
      body:'<!doctype html><script type=importmap>{"imports":{"three":"/three.module.js"}}</script>'});
    return files[path]?r.fulfill({contentType:'text/javascript',body:readFileSync(files[path],'utf8')}):r.abort()
  });
  await page.goto('http://localhost/');
  const result=await page.evaluate(async()=>{
    const {NativeTemporal}=await import('/history.js');
    const {createPost}=await import('/sky.js');
    const {PerspectiveCamera}=await import('three');
    const adapter=(await navigator.gpu?.requestAdapter()||await navigator.gpu?.requestAdapter({forceFallbackAdapter:true}));
    if(!adapter)throw Error('No adapter');
    const d=await adapter.requestDevice();
    d.pushErrorScope('validation');
    const optics={u:{}},t=new NativeTemporal(optics.u),p=await createPost(d,'rgba8unorm');
    await p.prepare(t);
    const cam=new PerspectiveCamera(5,128/96,.08,160);cam.updateMatrixWorld();
    const tex=(format,usage)=>d.createTexture({size:[128,96],format,usage});
    const T=GPUTextureUsage;
    const depth=tex('depth24plus',T.RENDER_ATTACHMENT|T.TEXTURE_BINDING);
    const color=tex('rgba8unorm',T.TEXTURE_BINDING|T.COPY_DST);
    const out=tex('rgba8unorm',T.RENDER_ATTACHMENT|T.COPY_SRC);
    const z=depth.createView(),hdr=color.createView(),dest=out.createView();
    const game={time:10,q:2},r={game,optics,color,z},scene={};
    const mod=d.createShaderModule({code:`
    @vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
      return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
    }
    @fragment fn fs(@builtin(position) p:vec4f)->@builtin(frag_depth) f32{
      return select(.85,.993,p.y>48.);
    }`});
    const fill=await d.createRenderPipelineAsync({layout:'auto',vertex:{module:mod,entryPoint:'vs'},fragment:{module:mod,entryPoint:'fs',targets:[]},depthStencil:{format:'depth24plus',depthCompare:'always',depthWriteEnabled:true}});
    const pixels=new Uint8Array(128*96*4);
    const cpu=d.createBuffer({size:pixels.length,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    async function frame(y,v,save=false){
      optics.lens=y?{x:.5,y}:null;optics.capturing=save;
      t.configure(r,scene,cam);
      for(let i=0;i<t.exposures;i++){
        t.start(cam,i);
        const enc=d.createCommandEncoder();
        const pass=enc.beginRenderPass({depthStencilAttachment:{view:z,depthLoadOp:'clear',depthStoreOp:'store',depthClearValue:1},colorAttachments:[]});
        pass.setPipeline(fill);pass.draw(3);pass.end();
        const value=Array.isArray(v)?v[i]:v;
        for(let j=0;j<pixels.length;j++)pixels[j]=value??((j>>3)%2?250:45);
        d.queue.writeTexture({texture:color},pixels,{bytesPerRow:512},[128,96]);
        const show=i===t.exposures-1;
        t.restore(cam);
        p.draw(enc,hdr,show?dest:null,1,false,128,96,null,t,null);
        if(show)enc.copyTextureToBuffer({texture:out},{buffer:cpu,bytesPerRow:512},[128,96]);
        d.queue.submit([enc.finish()]);
      }
      await cpu.mapAsync(GPUMapMode.READ);
      const a=new Uint8Array(cpu.getMappedRange().slice(0));
      cpu.unmap();
      return a
    }
    function metric(a){
      const e=row=>{let delta=0;for(let x=5;x<124;x++){const p=512*row+4*x;delta+=Math.abs(a[p]-a[p-4])}return delta};
      return [e(25),e(75),a[512*24+256],a[512*72+256]]
    }
    const off=metric(await frame(0));t.reset();
    const upper=metric(await frame(.75));t.reset();
    const lower=metric(await frame(.25));t.reset();
    const black=metric(await frame(0,0));
    const mixed=metric(await frame(0,[255,0,0,0],true));
    const white=metric(await frame(0,255));
    // Require a measurable contribution from the previous frame and a
    // clean reset on a camera cut. Uniform colours isolate temporal weight.
    t.reset();game.interior={};game.q=1;
    const first=metric(await frame(0,60));
    const second=metric(await frame(0,68));
    cam.position.x+=8;cam.updateMatrixWorld();
    const cut=metric(await frame(0,68));
    const err=await d.popErrorScope();
    if(err)throw Error(err.message);
    p.destroy();d.destroy();
    return {off,upper,lower,black,mixed,white,first,second,cut}
  });
  console.log(result);
  const {off,upper,lower,black,mixed,white,first,second,cut}=result;
  assert(off[0]>1000&&off[1]>1000);
  assert(Math.abs(upper[0]-off[0])<20&&upper[1]<off[1]*.55);
  assert(Math.abs(lower[1]-off[1])<20&&lower[0]<off[0]*.55);
  assert(black[2]<3&&white[2]>230);
  assert(Math.abs(mixed[2]-white[2]*.5)<3,'Four exposures need a linear-light mean');
  assert(first[2]<second[2]&&second[2]<cut[2],'Indoor history or cut reset failed')
}finally{await browser.close()}
