// Exercise the opt-in adapter with actual Terrace partitions and a
// transparent foreground. Compare every channel, including the AO mask.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage(),errors=[];
  page.on('console',m=>{
    if(m.type()==='log')console.log(m.text());
    if(m.type()==='error')errors.push(m.text().slice(0,900))
  });
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'});
    if(/^\/world\/(campus|height|backdrop|light|afternoon)\.gz$/.test(path))return r.fulfill({path:'public'+path});
    if(/^\/art\/compact\/[a-z-]+\.webp$/.test(path))return r.fulfill({path:'public'+path,contentType:'image/webp'});
    if(path==='/devtool/perf/enabled.js'||/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const samples=Number(process.env.BUNDLE_SAMPLES||0);
  assert.ok(Number.isSafeInteger(samples)&&samples>=0);
  const values=await page.evaluate(async samples=>{
    const T=await import('three/webgpu');
    const {loadPalette,getImage,Light}=await import('/src/light.js');
    const {loadCrowns}=await import('/src/treeline.js');
    const {openCampus}=await import('/src/webgpu/game-renderer.js');
    const {installBundles}=await import('/src/webgpu/game-bundles.js');
    const {Campus,unpack}=await import('/src/geo.js');
    const {Terrace}=await import('/src/terrace.js');
    const {buildGround}=await import('/src/ground.js');
    const {followSun}=await import('/src/light-grid.js');
    const {renderer:r}=await openCampus(document.createElement('canvas'));
    const device=r.backend.device,status={};
    device.pushErrorScope('validation');
    const original=r._renderObjects;
    if(installBundles(r,status)||original!==r._renderObjects)throw Error('installed without opt-in');
    history.replaceState({},'','/?bundles=1');
    if(!installBundles(r,status)||!status.bundles.active)throw Error('adapter not installed');
    const [data,heights,backdrop,bounce]=await Promise.all(['campus','height','backdrop','light'].map(x=>unpack(x)));
    const world=new Campus(JSON.parse(new TextDecoder().decode(data)),new Int16Array(heights),new Uint8Array(backdrop));
    const palette=await loadPalette(true,false,null,true),light=new Light(r,palette,1,world,bounce);
    light.crowns=loadCrowns(light,await getImage('treeline',true));
    const width=128,height=72,scene=new T.Scene(),camera=new T.PerspectiveCamera(64,width/height,.065,11200);
    const terrace=new Terrace(scene,world,light);
    terrace.update(30,33);
    scene.add(buildGround(world,light,0,0,1));
    const sun=new T.DirectionalLight(0xffefd4,2.15);
    sun.position.copy(light.sun);
    scene.add(sun,sun.target,new T.HemisphereLight(0xeaf4ff,0xe5c292,1.2));
    scene.background=new T.Color(0x9dd0fe);
    r.setRenderTarget(light.target);r.clear();r.setRenderTarget(null);
    light.u.outsideMap.value=light.target.depthTexture;
    const target=new T.RenderTarget(width,height),mirror=target.clone();
    for(const t of [target,mirror])t.texture.userData.campusColor=true;
    const shade=new T.Mesh(new T.PlaneGeometry(4,3),new T.MeshBasicMaterial({
      color:0x52bde0,transparent:true,depthWrite:false,opacity:.33}));
    scene.add(shade);
    camera.position.set(29,8,50);camera.lookAt(28,2,23);
    const eye=camera.clone();eye.position.set(20,10,13);eye.lookAt(22,2,31);
    const seats=Array.from(terrace.groups.values(),cell=>cell.cache[cell.lod]);
    const parents=seats.map(o=>o.parent),report=[];
    const stats=status.bundles;
    function render(cam,t){
      r.setRenderTarget(t);r.render(scene,cam);r.setRenderTarget(null)
    }
    async function pair(name,frame=target){
      shade.position.set(0,0,-4).applyQuaternion(camera.quaternion).add(camera.position);
      shade.quaternion.copy(camera.quaternion);
      const before=stats.frames;
      frame.texture.userData.campusExterior=true;
      render(camera,frame);
      const candidate=await r.readRenderTargetPixelsAsync(frame,0,0,width,height);
      frame.texture.userData.campusExterior=false;
      render(camera,frame);
      const reference=await r.readRenderTargetPixelsAsync(frame,0,0,width,height);
      if(stats.frames!==before+1)throw Error(name+' pass count '+stats.frames+'/'+before);
      let errors=0,max=0,signal=0;
      for(let i=0;i<reference.length;i++){
        const d=Math.abs(candidate[i]-reference[i]);
        if(d>0)errors++;
        max=Math.max(max,d);
        if(frame.texture.type===T.HalfFloatType?candidate[i]>0:(candidate[i]>12&&candidate[i]<235))signal++
      }
      if(parents.some((p,i)=>p!==seats[i].parent))throw Error('scene tree was changed');
      console.log([name,errors,max,signal,stats.eligible,stats.recordings,stats.replays].join(' '));
      report.push({name,errors,max,signal});
    }
    function updateShadows(){
      const eye=light.shadowCamera;
      eye.coordinateSystem=T.WebGPUCoordinateSystem;
      eye.updateProjectionMatrix();
      eye.userData.campusSun=true;
      followSun(eye,light.target,light.sun,30,2,27,140);
      light.u.sunVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
      const n=stats.frames;
      render(eye,light.target);
      if(n!==stats.frames)throw Error('bundles entered shadow pass')
    }
    // Optional CPU-only microbenchmark. Same camera, scene and attachments,
    // alternating order. Keep queue wait *outside* the submission timer.
    const timing={};
    async function measure(label,moving){
      const position=camera.position.clone(),rotation=camera.quaternion.clone();
      const direct=[],bundled=[];
      let replays,recorded;
      for(let n=-5;n<samples;n++){
        if(n===0){replays=stats.replayedDraws;recorded=stats.recordedDraws}
        const p=Math.max(0,n)/samples;
        if(moving){
          camera.position.x=position.x+1.3*p;
          camera.lookAt(28+5*p,2,23)
        }
        for(let j=0;j<2;j++){
          const useBundle=(n+j)%2===0;
          target.texture.userData.campusExterior=useBundle;
          r.setRenderTarget(target);
          const start=performance.now();
          r.render(scene,camera);
          const ms=performance.now()-start;
          r.setRenderTarget(null);
          if(n>=0)(useBundle?bundled:direct).push(ms);
          await device.queue.onSubmittedWorkDone()
        }
      }
      camera.position.copy(position);camera.quaternion.copy(rotation);
      timing[label]={direct,bundled,replayed:stats.replayedDraws-replays,recorded:stats.recordedDraws-recorded}
    }
    updateShadows();
    await pair('cold');await pair('stable');await pair('record');await pair('replay');
    if(!stats.replays)throw Error('no stable draws '+JSON.stringify(stats));
    if(samples){
      await measure('held',false);
      await measure('moving',true);
      console.log(JSON.stringify(timing))
    }
    camera.position.x+=.025;
    light.u.time.value=3.2;light.u.climate.value.set(.46,.49,0,.61);
    await pair('moving');
    await pair('held');
    render(eye,mirror);
    await pair('afterMirror');
    // Delete/rebuild buffers before a bundle can observe their absence.
    for(const o of seats)o.geometry.dispose();
    render(eye,mirror);
    await pair('afterSharedDisposal');await pair('reallocated');
    // An object callback must still run once per direct pass. It cannot
    // be hidden by the previous frame's bundle.
    let callbacks=0;
    for(const o of seats)o.onBeforeRender=()=>callbacks++;
    await pair('liveCallbacks');
    if(!callbacks||callbacks%2)throw Error('draw callbacks');
    for(const o of seats)o.onBeforeRender=T.Object3D.prototype.onBeforeRender;
    await pair('callbacksRemoved');await pair('callbacksStable');await pair('recordAgain');
    await light.setAfternoon(true);
    sun.position.copy(light.sun);
    updateShadows();
    await pair('afternoon');await pair('sunStable');await pair('sunRecord');await pair('sunReplay');
    const near=seats.filter(o=>o.visible);
    for(let i=0;i<near.length;i+=3)near[i].visible=false;
    await pair('hide');
    for(const o of near)o.visible=true;
    await pair('show');await pair('stableRestore');await pair('restore');await pair('restoredReplay');
    for(let i=0;i<near.length;i+=2)near[i].geometry.setDrawRange(0,0);
    await pair('range');
    for(const o of near)o.geometry.setDrawRange(0,Infinity);
    await pair('reset');
    await pair('stableRange');await pair('beforeGeometry');
    for(let i=0;i<near.length;i+=2){
      const mesh=near[i],old=mesh.geometry;
      mesh.geometry=old.clone().translate(0,.33,0);
      old.dispose()
    }
    await pair('geometry');await pair('stableGeometry');await pair('newGeometry');await pair('geometryReplay');
    // Dynamic uniforms and matrix changes update the replay UBOs; the
    // original order still comes from this frame's freshly projected list.
    for(const o of near)o.position.y+=.12;
    await pair('transforms');
    for(const o of near)o.position.y-=.12;
    const swap=near[0].material;
    for(const o of near)o.material=light.solid;
    await pair('newMaterial');
    for(const o of near)o.material=swap;
    await pair('restoreMaterial');
    camera.lookAt(56,3,41);
    await pair('pan');await pair('panStable');await pair('panRecord');await pair('panReplay');
    const high=new T.RenderTarget(width,height,{samples:4,type:T.HalfFloatType});
    high.texture.userData.campusColor=true;
    await pair('high',high);await pair('highStable',high);await pair('highRecord',high);await pair('highReplay',high);
    high.dispose();
    await device.queue.onSubmittedWorkDone();
    return {report,stats,error:(await device.popErrorScope())?.message}
  },samples);
  assert.deepEqual(errors,[]);
  assert.equal(values.error,undefined);
  console.log(values.stats);
  for(const frame of values.report){
    assert.ok(frame.signal>1000,frame.name+' blank frame');
    assert.equal(frame.errors,0,frame.name+' max channel delta '+frame.max)
  }
}finally{await browser.close()}
