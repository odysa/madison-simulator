// CHROME=/path/to/chromium node tests/hagenah-raster.mjs
// Compile both facade paths and compare the same fountain on two 160 x 96
// surfaces. No game boot, world data, clock services or network required.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const server=await createServer({root,server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error',
  plugins:[{name:'fountain-test',
    resolveId:id=>id==='/fixture.js'?id:null,
    load:id=>id==='/fixture.js'?"export * from 'three'":null
  }]
});
await server.listen();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME,args:[
    '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
    '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
    '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
  ]});
  const p=await browser.newPage({viewport:{width:160,height:96}});
  p.on('console',m=>{if(m.type()==='error')console.error(m.text())});
  await p.route('**/fixture.html',r=>r.fulfill({contentType:'text/html',body:'<canvas/>'}));
  await p.goto(server.resolvedUrls.local[0]+'fixture.html');
  const r=await p.evaluate(async()=>{
    const T=await import('/fixture.js');
    const {Light}=await import('/src/light.js');
    const {createSpray}=await import('/src/hagenah-water.js');
    const native=await import('/src/native-spray.js');
    const {sceneWGSL,frameWGSL}=await import('/src/native-shader.js');
    const {surfaceWGSL}=await import('/src/native-surface.js');
    const {detailsWGSL}=await import('/src/native-details.js');
    const {hagenah:h}=await import('/src/hagenah-site.js');
    const {facadeMaterial}=await import('/src/landmark-surfaces.js');
    const {distantFacade}=await import('/src/landmark-distance.js');
    const {Batch}=await import('/src/mesh.js');
    const {fountain}=await import('/src/landmark-mall.js');
    const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas')});
    const w=160,H=96;renderer.setSize(w,H,false);
    const gl=renderer.getContext();
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,w/H,.07,140);
    const light=new Light(renderer,null,0,null,null,{});
    light.plants={uniforms:{trees:{value:null}}};
    const spray=createSpray(scene,light);
    const world={trees:[],buildings:[]},close=facadeMaterial(light,world),far=distantFacade(light,true,null);
    const errors=[];
    renderer.debug.onShaderError=(ctx,program,vs,fs)=>errors.push([ctx.getProgramInfoLog(program),ctx.getShaderInfoLog(fs)]);
    const props=close.uniforms.fountainTime===light.u.fountainTime&&far.uniforms.fountainTime===light.u.fountainTime;
    const city=new T.Scene();
    for(const [i,m] of [close,far].entries()){
      const b=new Batch();fountain(b,i);city.add(b.mesh(m,true))
    }
    camera.position.set(h.x,h.y+1.6,h.z+6.5);camera.lookAt(h.x,h.y+1.5,h.z);camera.updateMatrixWorld();
    await renderer.compileAsync(city,camera);
    const programs=renderer.info.programs.map(p=>gl.getProgramParameter(p.program,gl.LINK_STATUS));
    const d=await(await navigator.gpu.requestAdapter()).requestDevice();
    d.addEventListener('uncapturederror',e=>errors.push(e.error.message));
    const code='diagnostic(off, derivative_uniformity);\n'+frameWGSL+sceneWGSL+surfaceWGSL+detailsWGSL;
    const info=await d.createShaderModule({code}).getCompilationInfo();
    for(const m of info.messages)if(m.type==='error')errors.push([m.lineNum,m.message]);
    const pass=await native.createSpray(d);
    const color=d.createTexture({size:[w,H],format:'rgba16float',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
    const depth=d.createTexture({size:[w,H],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT});
    const buf=d.createBuffer({size:w*H*8,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    async function draw(time,reduce=false){
      spray.update(camera,time,H,reduce);
      renderer.render(scene,camera);
      const pixels=new Uint8Array(w*H*4);
      gl.readPixels(0,0,w,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const cmd=d.createCommandEncoder(),r=cmd.beginRenderPass({
        colorAttachments:[{view:color.createView(),loadOp:'clear',storeOp:'store'}],
        depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}
      });
      pass.draw(r,{scene,spray,camera,canvas:renderer.domElement});r.end();
      cmd.copyTextureToBuffer({texture:color},{buffer:buf,bytesPerRow:w*8},[w,H]);
      d.queue.submit([cmd.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const bytes=new Uint16Array(buf.getMappedRange()).slice();buf.unmap();
      return [pixels,bytes]
    }
    const a=await draw(0),b=await draw(.17),c=await draw(2,true),e=await draw(9,true);
    const metrics=a.map((arr,i)=>({
      lit:arr.filter((n,j)=>!(j%4)&&n>0).length,
      changed:arr.filter((n,j)=>!(j%4)&&n!==b[i][j]).length,
      frozen:c[i].every((v,j)=>v===e[i][j])
    }));
    pass.destroy();d.destroy();
    return {programs,props,errors,metrics,gl:gl.getError()}
  });
  console.log(JSON.stringify(r));
  assert(r.props&&r.programs.length>=2&&r.programs.every(Boolean)&&!r.errors.length&&r.gl===0);
  for(const m of r.metrics)assert(m.lit>40&&m.changed>40&&m.frozen)
}finally{await browser?.close();await server.close()}
