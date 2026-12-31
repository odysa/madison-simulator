// Paired Camp Randall views with the live geometry, scoreboard, leather
// and field textures. Compare display pixels, including ball and post shadows.
// OUT=results/current node tests/webgpu-minigame-field.mjs
// git show <revision>:src/webgpu/minigames.js > previous-minigames.js
// FIELD_SHADER=previous-minigames.js OUT=results/before node tests/webgpu-minigame-field.mjs --report-only
// Only that local adapter changes. Assets, clocks and geometry stay fixed.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import {chromium} from 'playwright';

const adapter=process.env.FIELD_SHADER||'src/webgpu/minigames.js',out=process.env.OUT;
const shader=readFileSync(adapter,'utf8');
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage({viewport:{width:409,height:253}});
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`,
      contentType:'text/html'});
    if(path==='/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js')return r.fulfill({path:'.'+path,contentType:'text/javascript'});
    if(path==='/src/webgpu/minigames.js')return r.fulfill({body:shader,contentType:'text/javascript'});
    if(path==='/daylight.webp')return r.fulfill({path:'public/art/compact'+path,contentType:'image/webp'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async save=>{
    const T=await import('/node_modules/three/build/three.webgpu.js');
    const GL=await import('three');
    const {FieldGoalView}=await import('/src/field-goal-view.js');
    const {drills,initial,kick}=await import('/src/field-goal-sim.js');
    const {minigameMaterial}=await import('/src/webgpu/minigames.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const width=384,height=216;
    const gpu=new T.WebGPURenderer({device}),gl=new GL.WebGLRenderer();
    await gpu.init();
    gl.setSize(width,height,false);gpu.setSize(width,height,false);
    gpu.outputColorSpace=T.LinearSRGBColorSpace;
    const dome=await new T.TextureLoader().loadAsync('/daylight.webp');
    dome.wrapS=T.RepeatWrapping;
    const sun=new T.Vector3(.6542,.6018,.4581).normalize();
    const game={renderer:gl,light:{sun,u:{skyDome:{value:dome}}}};
    const view=new FieldGoalView(game),scene=view.scene,camera=view.camera;
    camera.aspect=width/height;
    view.viewport.set(0,0,width,height);
    const cache=new Map();
    const target=new T.RenderTarget(width,height);
    const ref=new Uint8Array(width*height*4);
    const report=[],images={};
    // Encode the actual RGBA8 readback. Flip GL's bottom-up rows once,
    // with no screenshot scaling or browser compositing over the game.
    function capture(name,bytes,flip){
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const context=canvas.getContext('2d'),image=context.createImageData(width,height);
      const stride=width*4;
      for(let row=0;row<height;row++){
        const k=(flip?height-1-row:row)*stride;
        image.data.set(bytes.subarray(k,k+stride),row*stride)
      }
      context.putImageData(image,0,0);
      images[name+'.png']=canvas.toDataURL('image/png').split(',')[1]
    }
    async function compare(name,sim){
      // Drive the WebGL view with the exact session camera and poses. Then
      // reuse the same scene for WebGPU before advancing the live state.
      camera.coordinateSystem=GL.WebGLCoordinateSystem;
      view.render(sim,false);
      const gl2=gl.getContext();
      gl2.readPixels(0,0,width,height,gl2.RGBA,gl2.UNSIGNED_BYTE,ref);
      scene.traverse(mesh=>{
        if(!mesh.isMesh||!mesh.visible)return;
        if(!cache.has(mesh)){
          const source=mesh.material,material=minigameMaterial(mesh,source);
          if(!material)throw Error('Unmatched '+mesh.name);
          cache.set(mesh,{source,material})
        }
        mesh.material=cache.get(mesh).material
      });
      gpu.setRenderTarget(target);
      gpu.render(scene,camera);
      const pixels=await gpu.readRenderTargetPixelsAsync(target,0,0,width,height);
      for(const [mesh,{source}] of cache)mesh.material=source;
      if(save){
        capture('webgl-'+name,ref,true);
        capture('webgpu-'+name,pixels,false)
      }
      let count=0,sum=0,squared=0,large=0,brightness=0,weighted=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        for(let i=0;i<3;i++){
          const a=ref[((height-1-y)*width+x)*4+i],b=pixels[(y*width+x)*4+i];
          const d=Math.abs(a-b);
          count++;sum+=d;squared+=d*d;
          brightness+=b;weighted+=b*(x%17);
          if(d>20)large++
        }
      }
      report.push({name,mean:sum/count,rms:Math.sqrt(squared/count),large:large/count,brightness:brightness/count,weighted})
    }
    const sim={round:drills[0],shot:initial(),turn:0,players:1,index:0,score:0,time:0,phase:'ready'};
    await compare('tee',sim);
    sim.path=kick(sim.round,sim.shot);sim.phase='flight';sim.airing=true;sim.time=.49;
    await compare('flight',sim);
    sim.replay=true;sim.time=sim.path.result.at;
    await compare('replay',sim);
    sim.round=drills[1];sim.index++;sim.score=3;sim.time=0;
    sim.path=null;sim.phase='ready';sim.airing=sim.replay=false;
    view.paint.u.dusk.value=1;sun.set(-.92,.275,.42).normalize();
    scene.children[0].material.uniforms.late.value=1;
    await compare('dusk',sim);
    // Use the actual canvas, not a render target. In r188 only the canvas
    // respects renderer.setViewport(). The space below the field is much
    // larger than the margin above it, with a one-pixel rounding trap.
    const field=document.createElement('div');
    field.style.cssText='position:absolute;left:14.5px;top:5px;width:348.75px;height:184.75px';
    document.body.appendChild(field);
    const draw=gpu.renderObject.bind(gpu);
    gpu.renderObject=(object,scene,camera,geometry,source,...rest)=>{
      draw(object,scene,camera,geometry,cache.get(object).material,...rest)
    };
    async function playCanvas(renderer){
      view.renderer=renderer;camera.coordinateSystem=renderer.coordinateSystem;
      view.resize(field);view.render(sim,false);
      const W=renderer.domElement.width,H=renderer.domElement.height;
      const stride=renderer===gpu?Math.ceil(W*4/256)*256:W*4;
      const data=new Uint8Array(stride*H);
      if(renderer===gl){
        const context=gl.getContext();
        context.readPixels(0,0,W,H,context.RGBA,context.UNSIGNED_BYTE,data)
      }else{
        const source=gpu.getContext().getCurrentTexture();
        const buffer=device.createBuffer({size:data.length,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
        const encoder=device.createCommandEncoder();
        encoder.copyTextureToBuffer({texture:source},{buffer,bytesPerRow:stride},[W,H]);
        device.queue.submit([encoder.finish()]);
        await buffer.mapAsync(GPUMapMode.READ);
        data.set(new Uint8Array(buffer.getMappedRange()));buffer.unmap();buffer.destroy()
      }
      let left=W,top=H,right=-1,bottom=-1;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const k=(renderer===gl?H-1-y:y)*stride+x*4;
        if(!(data[k]||data[k+1]||data[k+2]))continue;
        left=Math.min(x,left);right=Math.max(x,right);top=Math.min(top,y);bottom=Math.max(bottom,y)
      }
      return {W,H,left,top,width:right-left+1,height:bottom-top+1}
    }
    const viewport=[];
    for(const software of [true,false]){
      game.software=software;
      viewport.push({software,gl:await playCanvas(gl),gpu:await playCanvas(gpu)})
    }
    view.renderer=gl;
    const validation=(await device.popErrorScope())?.message;
    view.dispose();target.dispose();dome.dispose();gl.dispose();gpu.dispose();
    return {width,height,report,viewport,validation,images}
  },!!out);
  if(out){
    mkdirSync(out,{recursive:true});
    const {images,...summary}=values;
    for(const [name,data] of Object.entries(images))writeFileSync(join(out,name),Buffer.from(data,'base64'));
    writeFileSync(join(out,'field.json'),JSON.stringify({...summary,adapter:basename(adapter),browser:browser.version(),
      errors,images:Object.keys(images),units:'RGB8 channel differences, large = share above 20'},null,2)+'\n')
  }
  console.table(values.report);
  assert.deepEqual(errors,[]);
  assert.equal(values.validation,undefined);
  for(const {software,gl,gpu} of values.viewport){
    assert.deepEqual(gpu,gl,'asymmetric canvas viewport');
    assert.equal(gl.top,software?5:8);
    assert.equal(gl.height,software?211:318)
  }
  for(const f of values.report){
    assert.ok(f.brightness>30&&f.brightness<220,f.name+' non-empty');
    if(!process.argv.includes('--report-only'))assert.ok(f.mean<2&&f.rms<9&&f.large<.015,f.name+' parity')
  }
  assert.equal(new Set(values.report.map(f=>f.weighted)).size,4)
}finally{await browser.close()}
