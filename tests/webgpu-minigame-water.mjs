// Compare raw display attachments for real angling and regatta scenes.
// Optional OUT writes paired PNGs. WATER_SHADER lets one local adapter be
// substituted for the WebGPU comparison, leaving the GLSL control fixed.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright';

const out=process.env.OUT,shader=process.env.WATER_SHADER&&readFileSync(process.env.WATER_SHADER,'utf8');
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage(),errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`,contentType:'text/html'});
    if(shader&&path==='/src/webgpu/minigame-water.js')return r.fulfill({body:shader,contentType:'text/javascript'});
    if(/^\/(daylight|plants)\.webp$/.test(path))return r.fulfill({path:'public/art/compact'+path,contentType:'image/webp'});
    if(/^\/art-source\/visitors\/f09(-surface)?\.webp$/.test(path))return r.fulfill({path:'.'+path,contentType:'image/webp'});
    if(path==='/world/visitors.gz')return r.fulfill({path:'public'+path});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path)
      ||path==='/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js')
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const result=await page.evaluate(async ({save,shots})=>{
    const GL=await import('three'),T=await import('three/webgpu');
    const {gameMaterials}=await import('/src/webgpu/game-materials.js');
    const {Light}=await import('/src/light.js');
    const {packSheets}=await import('/src/atlas-pixels.js');
    const {decodeVisitors}=await import('/src/visitor-library.js');
    const {FishingView}=await import('/src/fishing-view.js');
    const {FishingLine}=await import('/src/fishing-sim.js');
    const {fish}=await import('/src/fishing-catch.js');
    const {RegattaMarks}=await import('/src/regatta-marks.js');
    const {SailingBoat}=await import('/src/sailing-boat.js');
    const {conditions}=await import('/src/climate.js');
    const device=await (await navigator.gpu.requestAdapter()).requestDevice();
    device.pushErrorScope('validation');
    const validation=[],compile=device.createShaderModule.bind(device);
    device.createShaderModule=d=>{
      const shader=compile(d);
      validation.push(shader.getCompilationInfo().then(info=>info.messages.filter(m=>m.type==='error')
        .map(m=>m.message+' '+d.code.split('\n')[m.lineNum-1])));
      return shader
    };
    const width=384,height=216;
    const image=async src=>{const p=new Image();p.src=src;await p.decode();return p};
    const map=async src=>{const t=new T.Texture(await image(src));t.needsUpdate=true;return t};
    // The reel, gloves, vinyl and sail materials use layer 31 from plants.
    const sheet=await image('/plants.webp'),size=sheet.width/4;
    const packed=packSheets(size,document.createElement('canvas'),'colors');
    packed.copy(sheet,2);
    const archive=await fetch('/world/visitors.gz');
    const visitors=decodeVisitors(await new Response(archive.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const person=visitors.get('f09');
    person.map=await map('/art-source/visitors/f09.webp');
    person.detail=await map('/art-source/visitors/f09-surface.webp');
    const palette=new T.DataArrayTexture(packed.data.pixels.slice(0,32*size*size*4),size,size,32);
    palette.wrapS=palette.wrapT=T.RepeatWrapping;palette.generateMipmaps=true;
    palette.minFilter=T.LinearMipmapLinearFilter;palette.magFilter=T.LinearFilter;palette.needsUpdate=true;
    palette.userData.skies=await map('/daylight.webp');
    palette.userData.skies.wrapS=T.RepeatWrapping;
    palette.userData.compact=true;

    const reference=new GL.WebGLRenderer(),native=new T.WebGPURenderer({device});
    await native.init();native.outputColorSpace=T.LinearSRGBColorSpace;
    const light=new Light(reference,palette,0);
    light.u.shadeOn.value=0;light.visitors=visitors;
    const left=new GL.WebGLRenderTarget(width,height),right=new T.RenderTarget(width,height);
    const oldDepth=new GL.DepthTexture(32,32,GL.UnsignedIntType),newDepth=new T.DepthTexture(32,32,T.UnsignedIntType);
    for(const depth of [oldDepth,newDepth])depth.compareFunction=T.LessEqualCompare;
    const oldShadow=new GL.WebGLRenderTarget(32,32,{depthTexture:oldDepth});
    const newShadow=new T.RenderTarget(32,32,{depthTexture:newDepth});
    for(const [r,target] of [[reference,oldShadow],[native,newShadow]]){
      r.setRenderTarget(target);r.setClearColor(0,0);r.clear();r.setRenderTarget(null)
    }
    const unmatched=new Set();
    const convert=gameMaterials(o=>unmatched.add(o.name||o.parent?.name||'unnamed'));
    const pixels=new Uint8Array(width*height*4),report=[],images={};
    const camera=new T.PerspectiveCamera(64,width/height,.065,11200);
    camera.position.set(0,1.7,0);camera.lookAt(0,.6,-6);camera.updateMatrixWorld(true);
    const setup=(camera,gpu)=>{
      camera.coordinateSystem=gpu?T.WebGPUCoordinateSystem:T.WebGLCoordinateSystem;
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
      const target=gpu?newShadow:oldShadow;
      light.u.shadows.value=light.u.outsideMap.value=target.depthTexture;
      light.u.blockers.value=target.texture
    };
    function capture(name,data,flip){
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d'),frame=ctx.createImageData(width,height);
      const stride=width*4;
      for(let y=0;y<height;y++){
        const k=(flip?height-y-1:y)*stride;
        frame.data.set(data.subarray(k,k+stride),y*stride)
      }
      ctx.putImageData(frame,0,0);
      images[name+'.png']=canvas.toDataURL('image/png').split(',')[1]
    }
    async function compare(name,scene,lens,world=true){
      if(shots&&!shots.includes(name))return;
      setup(lens,false);
      reference.setRenderTarget(left);reference.render(scene,lens);
      reference.readRenderTargetPixels(left,0,0,width,height,pixels);
      setup(lens,true);
      const meshes=[];
      scene.traverseVisible(o=>{
        if(!o.isMesh||!o.material.isShaderMaterial)return;
        meshes.push([o,o.material]);o.material=convert(o,o.material,world)
      });
      native.setRenderTarget(right);
      native.render(scene,lens);
      const data=await native.readRenderTargetPixelsAsync(right,0,0,width,height);
      for(const [o,m] of meshes)o.material=m;
      if(save){capture('gl-'+name,pixels,true);capture('gpu-'+name,data,false)}
      let sum=0,square=0,n=0,large=0,gl=0,gpu=0,unshared=0,edges=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const a=4*(x+(height-y-1)*width),b=4*(x+y*width);
        if(!pixels[a+3]&&!data[b+3])continue;
        if(!pixels[a+3]||!data[b+3])unshared++;
        if(pixels[a+3])gl++;if(data[b+3])gpu++;
        let edge=false;
        for(let k=0;k<4;k++){
          const d=Math.abs(pixels[a+k]-data[b+k]);
          n++;sum+=d;square+=d*d;
          if(d>20){large++;edge=true}
        }
        if(edge)edges++
      }
      report.push({name,gl,gpu,unshared,edges,rms:Math.sqrt(square/n),mean:sum/n,large:large/n})
    }
    const game={scene:new T.Scene(),camera,light};
    const view=new FishingView(game),rig=view.rod;
    view.camera.aspect=width/height;
    const f=new FishingLine({});
    f.lane={x:0,z:0,u:0,v:-1,yaw:0,start:1,length:25};
    const pose=(phase,time,age)=>{
      f.phase=phase;f.clock=light.u.time.value=time;f.age=age;
      rig.update(f,camera,false,800,1);view.line.update(f,width,height,false)
    };
    pose('ready',1,0);
    await compare('rod',view.scene,view.camera,false);
    Object.assign(f,{spool:2.14,distance:4.2,depth:.19,side:-.43,tension:.7,pull:.26});
    pose('fight',1.91,.4);
    await compare('reel',view.scene,view.camera,false);
    rig.wear('f09');
    pose('fight',2.1,.5);
    await compare('sleeves',view.scene,view.camera,false);
    rig.arms.mesh.visible=false;rig.paint.uniforms.dressed.value=0;
    for(const [i,species] of fish.entries()){
      f.fish={species,mm:Math.round((species.min+species.max)/2)};
      f.beat=i*.414;
      pose('landed',2.8+i*.11,2);
      view.catch.update(f,false);
      await compare('net-'+species.id,view.scene,view.camera,false)
    }
    pose('release',3.78,.36);
    view.catch.update(f,false);
    await compare('release',view.scene,view.camera,false);
    f.crest=.29;f.depth=-.18;f.distance=2.3;
    pose('fight',4,.7);
    view.catch.update(f,false);view.group.visible=true;
    camera.lookAt(0,0,-2.3);
    await compare('breach',game.scene,camera);
    view.catch.model.visible=false;
    const wake=view.wake;
    wake.mesh.visible=true;
    wake.mark(-.37,-2.1,3.82,.84);wake.mark(.64,-2.2,3.95,-.31);
    wake.axis.set(.39,.1,.16,.8);wake.center.set(.038,.21,-2.4,1);
    wake.u.pxScale.value=1/height;wake.u.clock.value=4;
    await compare('splash',game.scene,camera);
    wake.u.clock.value=light.u.time.value=4.32;
    await compare('rings',game.scene,camera);
    view.group.visible=false;

    const gates=[-3.5,1.62].map(x=>({left:{x,z:-5},right:{x:x+1.9,z:-5},yaw:0}));
    const run={course:{gates},index:0,finished:false};
    const marks=new RegattaMarks(game,run);
    camera.lookAt(0,1.55,-5);
    marks.update(1.15);
    await compare('pennant',game.scene,camera);
    run.index=1;marks.update(2.36);
    await compare('finish',game.scene,camera);
    marks.mesh.visible=false;camera.lookAt(0,0,-5);
    await compare('waterline',game.scene,camera);
    marks.dispose();

    const boat=new SailingBoat(game.scene,light,{remote:true,number:27});
    const trim={boom:.68,heel:.18,rudder:-.23,load:.76,crew:.85,board:1};
    const state={yaw:9,x:0,z:-4,speed:3.9};
    boat.sync(state,trim,4.35);
    camera.position.set(5,2.6,-1.6);camera.lookAt(0,2.4,-4);
    await compare('sail',game.scene,camera);
    camera.position.set(-4.2,2.85,-1.6);camera.lookAt(0,2.2,-4);
    boat.paint.u.sailNo.value.set(8,1);
    await compare('reverse',game.scene,camera);
    Object.assign(trim,{boom:-.82,heel:-.153,crew:-.88,rudder:.31});
    boat.sync(state,trim,5.61);
    camera.position.set(.64,1.64,-2.84);camera.lookAt(-.14,.48,-4.37);
    await compare('tack',game.scene,camera);
    light.setScene(conditions({season:'fall',time:'sunset',weather:'clear'},new Date('2026-10-15T12:00:00Z')));
    await compare('sunset',game.scene,camera);
    boat.sync(state,trim,5.61,{distance:38});
    // Hold the far material branch, resolving the hull at more than a few pixels.
    camera.position.set(-36,6.5,9);camera.lookAt(0,2,-4);
    await compare('distant-wide',game.scene,camera);
    camera.fov=12;
    await compare('distant',game.scene,camera);
    camera.fov=64;
    for(const o of boat.root.children)o.visible=o===boat.wash;
    camera.position.set(1,5,2);camera.lookAt(0,0,-1);
    await compare('wake',game.scene,camera);
    boat.dispose();

    const local=new SailingBoat(game.scene,light);
    camera.position.set(-.6,1.07,-3.06);camera.lookAt(.2,.46,-4.5);
    local.sync(state,trim,5.88,{helm:true});
    await compare('helm',game.scene,camera);
    light.setScene(conditions({season:'summer',time:'noon',weather:'rain'},new Date('2026-06-15T12:00:00Z')));
    camera.position.set(3.3,1.15,-6.6);camera.lookAt(0,.8,-3.8);
    local.sync(state,trim,6.42);
    await compare('crew',game.scene,camera);
    local.dispose();
    const errors=(await Promise.all(validation)).flat();
    return {errors,error:(await device.popErrorScope())?.message,report,unmatched:[...unmatched],images}
  },{save:!!out,shots:process.env.WATER_SHOTS?.split(',')});
  if(out){
    mkdirSync(out,{recursive:true});
    for(const [file,image] of Object.entries(result.images))writeFileSync(join(out,file),Buffer.from(image,'base64'))
  }
  console.table(result.report);
  if(errors.length||result.errors.length||result.error)console.dir({errors,modules:result.errors,error:result.error});
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.error,undefined);
  if(!process.argv.includes('--report-only')){
    assert.ok(result.report.length>0);
    assert.deepEqual(result.unmatched,[]);
    for(const {name,gl,gpu,unshared,edges,mean,rms,large} of result.report){
      assert.ok(gl>100&&gpu>100,name+' must be visible');
      if(name==='distant-wide'){
        // At 38 m / 64 degrees the entire boat covers ~118 pixels. Allow
        // one unmatched coverage pixel (alpha 1/255 in the wake) and
        // three shared pixels where a dark trim strip grazes the hull.
        // Keep full image tolerances for the same boat at 12 degrees.
        assert.ok(unshared<=1&&edges<=3&&mean<2,name+' coverage and trim');
        continue
      }
      assert.ok(Math.abs(gl/gpu-1)<.025,name+' coverage');
      assert.ok(mean<2&&rms<8&&large<.01,name+' RGB and alpha')
    }
  }
}finally{await browser.close()}
