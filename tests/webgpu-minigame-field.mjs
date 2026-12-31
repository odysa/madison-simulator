// Paired Camp Randall views with the live geometry, leader board, leather
// and field textures. Compare display pixels, including ball and post shadows.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`,
      contentType:'text/html'});
    if(path==='/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js')return r.fulfill({path:'.'+path,contentType:'text/javascript'});
    if(/^\/art\/compact\/[a-z-]+\.webp$/.test(path))return r.fulfill({path:'public'+path,contentType:'image/webp'});
    if(/^\/(treeline|treeline-late|woods|daylight)\.webp$/.test(path))return r.fulfill({path:'public/art/compact'+path,contentType:'image/webp'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async()=>{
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
    const report=[];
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
    const validation=(await device.popErrorScope())?.message;
    view.dispose();target.dispose();dome.dispose();gl.dispose();gpu.dispose();
    return {report,validation}
  });
  console.table(values.report);
  assert.deepEqual(errors,[]);
  assert.equal(values.validation,undefined);
  for(const f of values.report){
    assert.ok(f.brightness>30&&f.brightness<220,f.name+' non-empty');
    assert.ok(f.mean<2&&f.rms<9&&f.large<.015,f.name+' parity')
  }
  assert.equal(new Set(values.report.map(f=>f.weighted)).size,4)
}finally{await browser.close()}
