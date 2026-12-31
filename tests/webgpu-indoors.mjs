// Paired interior walks in the actual room loaders, including the second
// floor, baked charts, glass, direction-dependent probes and animated lamps.
// Run with ROOM=library (or union / armory / fugu), COMPACT=1, or EMPTY=1
// to isolate a particular branch or remove the animated patrons.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {visitorPack} from '../scripts/visitor-packs.mjs';

// OUT=/tmp/paired writes side-by-side GLSL and WGSL frames. Aligned widths
// keep each WebGPU readback row on a 256-byte boundary.
const out=process.env.OUT,width=Number(process.env.WIDTH||384);
assert.ok(Number.isInteger(width)&&width>0&&width%64===0);
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  if(out)await page.exposeFunction('recordIndoorPair',(name,source)=>{
    assert.match(name,/^[A-Za-z0-9]+$/);
    writeFileSync(join(out,name+'.png'),Buffer.from(source.split(',')[1],'base64'))
  });
  const errors=[];
  page.on('console',m=>{
    if(m.type()==='log')console.log(m.text());
    if(m.type()==='error')errors.push(m.text().slice(0,900))
  });
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'});
    if(/^\/art\/(compact\/)?visitors\.bin$/.test(path))
      return r.fulfill({body:visitorPack(path.includes('compact')),contentType:'application/octet-stream'});
    if(/^\/world\/(campus|height|backdrop|visitors|light|afternoon)\.gz$/.test(path))return r.fulfill({path:'public'+path});
    if(/^\/inside\/[\w-]+\.webp$/.test(path))return r.fulfill({path:'public'+path,contentType:'image/webp'});
    if(/^\/art\/compact\/[a-z-]+\.webp$/.test(path))return r.fulfill({path:'public'+path,contentType:'image/webp'});
    if(path==='/devtool/perf/enabled.js'||/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async({only,compact,empty,width})=>{
    const T=await import('three/webgpu'),GL=await import('three');
    const {loadPalette,getImage,Light}=await import('/src/light.js');
    const {loadCrowns}=await import('/src/treeline.js');
    const {openCampus}=await import('/src/webgpu/game-renderer.js');
    const {Optics:ScreenGL}=await import('/src/optics.js');
    const {Optics:ScreenGPU}=await import('/src/webgpu/game-optics.js');
    const {Campus,unpack}=await import('/src/geo.js');
    const {Terrace}=await import('/src/terrace.js');
    const {loadVisitors}=await import('/src/visitor-library.js');
    const {People}=await import('/src/people.js');
    const {validateInterior,findSite,approach}=await import('/src/indoor-sites.js');
    const {IndoorPeople}=await import('/src/indoor-people.js');
    const {createFugu}=await import('/src/fugu.js');
    const fugu=await import('/src/fugu-plan.js');
    const {createRathskeller}=await import('/src/rathskeller.js');
    const {createRedGym}=await import('/src/redgym.js');
    const {createCollege}=await import('/src/college-visit.js');
    const pub=await import('/src/rathskeller-plan.js');
    const armory=await import('/src/redgym-plan.js');
    const library=await import('/src/college-plan.js');
    const {upper}=await import('/src/college-upper-plan.js');
    const w=width,h=width*9/16;
    const {renderer:gpu}=await openCampus(document.createElement('canvas'));
    const device=gpu.backend.device;
    device.pushErrorScope('validation');
    const gl=new GL.WebGLRenderer({antialias:false,alpha:false});
    gl.setSize(w,h);
    gpu.setSize(w,h);
    const [data,heights,backdrop,bounce]=await Promise.all(['campus','height','backdrop','light'].map(x=>unpack(x)));
    const world=new Campus(JSON.parse(new TextDecoder().decode(data)),new Int16Array(heights),new Uint8Array(backdrop));
    const palette=await loadPalette(true,false,null,true),light=new Light(gpu,palette,1,world,bounce);
    light.crowns=loadCrowns(light,await getImage('treeline',true));
    new Terrace(new T.Scene(),world,light);
    if(!empty)light.visitors=await loadVisitors(true);
    const wardrobe=empty?null:new People(new T.Scene(),world,light);
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(64,w/h,.065,11200);
    const ref=new GL.WebGLRenderTarget(w,h),test=new T.RenderTarget(w,h);
    test.texture.userData.campusColor=true;
    const screenGL=new ScreenGL(gl,light.sun,false,compact,light);
    const screenGPU=new ScreenGPU(gpu,light.sun,false,compact,light);
    async function readScreen(){
      // Copy the real swapchain before yielding to the compositor.
      const stride=w*4;
      const buffer=device.createBuffer({size:stride*h,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
      const encoder=device.createCommandEncoder();
      const texture=screenGPU.screen.getCurrentTexture();
      encoder.copyTextureToBuffer({texture},{buffer,bytesPerRow:stride},[w,h]);
      device.queue.submit([encoder.finish()]);
      await buffer.mapAsync(GPUMapMode.READ);
      const bytes=new Uint8Array(buffer.getMappedRange()).slice();
      buffer.unmap();buffer.destroy();
      if(texture.format==='bgra8unorm')for(let i=0;i<bytes.length;i+=4){
        const tmp=bytes[i];bytes[i]=bytes[i+2];bytes[i+2]=tmp
      }
      return bytes
    }
    const compare={},materials=new Set();
    let crowd,maxHands=0,maxCups=0,maxVisitors=0;
    const draw=gpu.renderObject.bind(gpu);
    gpu.renderObject=(mesh,scene,camera,geometry,src,group,lights,clip,id)=>{
      draw(mesh,scene,camera,geometry,src,group,lights,clip,id);
      if(src.uniforms?.handCount){
        maxHands=Math.max(maxHands,src.uniforms.handCount.value);
        maxCups=Math.max(maxCups,src.uniforms.cupCount.value)
      }
      if(src.name||mesh.name)materials.add(src.name||mesh.name);
    };
    async function view(room,at,name,index,quality){
      const {x,y,z,yaw,pitch}=at;
      cam.position.set(x,y+1.65,z);
      cam.rotation.set(pitch*Math.PI/180,-yaw*Math.PI/180,0,'YXZ');
      await light.setAfternoon(!!(index%2));
      const time=3.7+index*.283;
      light.u.time.value=time;
      const a=new Uint8Array(w*h*4);
      for(const r of [gl,gpu]){
        cam.coordinateSystem=r===gl?T.WebGLCoordinateSystem:T.WebGPUCoordinateSystem;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld(true);
        room.tick(time,.016,cam);
        // Advance the simulation once, then render that exact pose in both APIs.
        if(crowd&&r===gl){
          crowd.tick(time,.016,cam,quality??1);
          maxVisitors=Math.max(maxVisitors,crowd.cast.filter(x=>x.actor?.mesh.visible).length)
        }
        r.setClearColor(0,1);
        if(quality===undefined){
          r.setRenderTarget(r===gl?ref:test);
          r.render(scene,cam);
          if(r===gl)r.readRenderTargetPixels(ref,0,0,w,h,a)
        }else{
          r.setRenderTarget(null);
          const optics=r===gl?screenGL:screenGPU;
          optics.renderInterior(scene,cam,quality);
          if(r===gl){
            const ctx=gl.getContext();
            ctx.readPixels(0,0,w,h,ctx.RGBA,ctx.UNSIGNED_BYTE,a)
          }
        }
      }
      const b=quality===undefined?await gpu.readRenderTargetPixelsAsync(test,0,0,w,h):await readScreen();
      let diff=0,absolute=0,ma=0,mb=0,large=0,signal=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(x+(h-y-1)*w)*4,j=(x+y*w)*4;
        for(let k=0;k<3;k++){
          const delta=a[i+k]-b[j+k];
          diff+=delta**2;absolute+=Math.abs(delta);
          ma+=a[i+k];mb+=b[j+k];
          if(a[i+k]>25&&b[j+k]>25)signal++;
          if(Math.abs(delta)>10)large++
        }
      }
      if(window.recordIndoorPair){
        // Left is the GLSL reference, right uses the same buffers via WGSL.
        const canvas=document.createElement('canvas');
        canvas.width=w*2;canvas.height=h;
        const context=canvas.getContext('2d',{alpha:false}),row=w*4;
        const pair=context.createImageData(w*2,h);
        for(let y=0;y<h;y++){
          const j=2*y*row;
          pair.data.set(a.subarray((h-1-y)*row,(h-y)*row),j);
          pair.data.set(b.subarray(y*row,(y+1)*row),j+row)
        }
        for(let i=3;i<pair.data.length;i+=4)pair.data[i]=255;
        context.putImageData(pair,0,0);
        await window.recordIndoorPair(name,canvas.toDataURL())
      }
      const count=w*h*3;
      compare[name]={rms:Math.sqrt(diff/count),mae:absolute/count,rgb:[ma/count,mb/count],large:large/count,signal:signal/count};
      console.log(name+' '+JSON.stringify(compare[name]))
    }
    const routes={
      fugu:[createFugu,fugu,[['fuguEntry',fugu.spawn],['lanterns',fugu.pose(0,7.1,176,-4)],
        ['kitchen',fugu.pose(-.13,8,80,5)],
        // WebGL's Performance preset goes straight to the screen. Standard
        // surfaces in Fugu differ from the display-referred custom rooms.
        ['fuguDirect',fugu.spawn,null,0],['fuguHistory',fugu.spawn,null,1],
        ['fuguReturn',fugu.spawn,null,0]]],
      union:[createRathskeller,pub,[
        ['unionEntry',pub.spawn],['hearth',pub.pose(0,7.31,180,8)],
        ['pool',pub.pose(-13.1,4.98,29)],['unionLake',pub.pose(0,-4,0,-4)],
        ['unionDirect',null,null,0],['unionHistory',null,null,1]]],
      armory:[createRedGym,armory,[
        ['armoryEntry',armory.spawn],['gallery',armory.pose(-1.714,-12.12,180,-6)],
        ['iron',armory.pose(6.601,-5.686,253,-36,armory.half)],['lounge',armory.pose(1.248,-25.745,29,7)]]],
      library:[createCollege,library,[
        ['libraryEntry',library.spawn],['bookshop',library.counters[0]],
        ['libraryLake',library.pose(-.54,4.651,353,-6)],['directory',library.pose(-20.5,12.5,171)],
        ['stacks',library.pose(-31.371,25.586,270)],
        ['upper',library.pose(-25.1,17.9,321,-3),upper],['quiet',library.pose(-40.6,12.4,318,-4),upper],
        ['libraryReturn',null,null,0]]]
    };
    for(const [key,[create,site,shots]] of Object.entries(routes)){
      if(only&&key!==only)continue;
      const model=await create({scene,world,light,compact,renderer:gpu,afternoon:light.afternoon});
      const slug={armory:'redgym',library:'college'}[key]??key;
      const room=validateInterior({...findSite(slug),...model,scene});
      crowd=wardrobe?new IndoorPeople(room,wardrobe):null;
      for(const [i,[name,at,storey,quality]] of shots.entries()){
        const spot=at??approach(room,0);
        const y=storey??spot.y??site.floor;
        await room.prepare?.(y);
        await view(room,{...spot,y},name,i,quality)
      }
      crowd?.dispose();
      room.dispose()
    }
    return {compare,maxHands,maxCups,maxVisitors,materials:[...materials],error:(await device.popErrorScope())?.message}
  },{only:process.env.ROOM,compact:process.env.COMPACT==='1',empty:process.env.EMPTY==='1',width});
  const {maxVisitors,maxCups,maxHands}=values;
  console.log({maxVisitors,maxCups,maxHands});
  assert.deepEqual(errors,[]);
  assert.equal(values.error,undefined);
  assert.ok(Object.keys(values.compare).length,'No matching room');
  if(!process.env.ROOM||process.env.ROOM==='fugu'){
    const {fuguDirect,fuguHistory,fuguReturn}=values.compare;
    for(const i of [0,1]){
      assert.ok(fuguDirect.rgb[i]>1.5*fuguHistory.rgb[i],'missing direct sRGB transfer');
      assert.ok(Math.abs(fuguDirect.rgb[i]-fuguReturn.rgb[i])<2,'quality switch lost restaurant lighting')
    }
  }
  if(!process.env.ROOM){
    const expected=['Union interior','Union glass','Lamp glow','Hearths','Maples through glass',
      'Terrace through windows','Mendota through glass','Armory finishes','Armory glass',
      'Armory outlook','Opal light','College Library · glazing','College Library · directory',
      'College Library · interior finishes','College Library · chair backs','Window foliage',
      'View along Park Street','Lake Mendota keelboats'];
    if(process.env.COMPACT!=='1')expected.push('Reflected sails');
    for(const name of expected)assert.ok(values.materials.includes(name),'missing draw '+name)
  }
  if(process.env.EMPTY!=='1'&&!process.env.ROOM){
    assert.ok(maxVisitors>0,'no visible guests');
    assert.ok(maxHands>0&&maxCups>0,'library contacts not updated');
  }
  for(const [name,{rms,mae,rgb,signal,large}] of Object.entries(values.compare)){
    // Fugu has dimmer warm lamps than the daylit rooms. Require actual
    // shared lit details, not just a similar average or black frame.
    assert.ok(signal>.02&&rgb[0]>8&&rgb[1]>8,'empty room '+name);
    assert.ok(Math.abs(rgb[1]-rgb[0])<1,'mean brightness '+name);
    assert.ok(large<.02,'large channel differences '+name);
    assert.ok(mae<1.5,name+' MAE');
    assert.ok(rms<6,name+' RMS')
  }
}finally{await browser.close()}
