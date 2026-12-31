// Trace an off-screen wall, ceiling and moving rigid object through the same
// geometry, light and acceleration structure as the WebGL reflection pass.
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
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'});
    if(path==='/daylight.webp')return r.fulfill({path:'public/art/daylight.webp',contentType:'image/webp'});
    if(path==='/tests/webgpu-ray-fixture.mjs')return r.fulfill({path:'.'+path,contentType:'text/javascript'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async()=>{
    const GL=await import('three'),T=await import('three/webgpu');
    const {Light}=await import('/src/light.js');
    const {Kayak}=await import('/src/kayak.js');
    const {kayakMaterial}=await import('/src/webgpu/game-kayak.js');
    const {Weather}=await import('/src/weather.js');
    const {rayFixture}=await import('/tests/webgpu-ray-fixture.mjs');
    const {buildField}=await import('/src/ray-bvh.js');
    const {rigidModel,refitPeople}=await import('/src/ray-people.js');
    const {trafficFinish}=await import('/src/life-traffic-surface.js');
    const {RayBudget}=await import('/src/ray-budget.js');
    const {RayReflections:WebGL}=await import('/src/ray-reflections.js');
    const {RayField}=await import('/src/webgpu/game-rays.js');
    const {RayReflections}=await import('/src/webgpu/game-reflections.js');
    const {gameMaterials}=await import('/src/webgpu/game-materials.js');
    const image=new Image();image.src='/daylight.webp';await image.decode();
    const adapter=await navigator.gpu.requestAdapter();
    const device=await adapter.requestDevice();
    const modules=[];
    const compile=device.createShaderModule.bind(device);
    device.createShaderModule=d=>{
      const shader=compile(d);
      modules.push(shader.getCompilationInfo().then(info=>info.messages.filter(m=>m.type==='error')
        .map(m=>m.message+' '+d.code.split('\n')[m.lineNum-1])));
      return shader
    };
    const width=128,height=64;
    async function run(gpu){
      const renderer=gpu?new T.WebGPURenderer({device}):new GL.WebGLRenderer();
      if(gpu)await renderer.init();
      const palette=new T.DataArrayTexture(new Uint8Array(Array.from({length:76},()=>[144,123,113,255]).flat()),1,1,76);
      palette.minFilter=palette.magFilter=T.LinearFilter;palette.needsUpdate=true;
      palette.userData.skies=new T.Texture(image);
      palette.userData.skies.wrapS=T.RepeatWrapping;palette.userData.skies.needsUpdate=true;
      const light=new Light(renderer,palette,1),u=light.u;
      u.shadeOn.value=0;
      renderer.setRenderTarget(light.target);renderer.clear();renderer.setRenderTarget(null);
      u.outsideMap.value=light.target.depthTexture;
      const atlas=rayFixture(T,u,buildField);
      const field=gpu?new RayField(renderer,u):null;
      const optics={renderer,field,light,software:true,compact:false,rayBudget:new RayBudget(),image:{width,height}};
      const reflections=gpu?new RayReflections(optics):new WebGL(optics);
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(64,width/height,.065,11200);
      cam.position.set(0,2,0);
      if(gpu){cam.coordinateSystem=T.WebGPUCoordinateSystem;cam.updateProjectionMatrix()}
      cam.updateMatrixWorld(true);
      const frames={},translate=gameMaterials();
      const screen=gpu?new T.RenderTarget(width,height):new GL.WebGLRenderTarget(width,height);
      async function primary(tag,subject,camera,gear=false){
        const changed=[];
        if(gpu)subject.traverseVisible(o=>{
          if(!o.isMesh)return;
          changed.push([o,o.material]);
          o.material=gear?kayakMaterial(o,o.material):translate(o,o.material,true)
        });
        renderer.setRenderTarget(screen);renderer.setClearColor(0,0);
        renderer.render(subject,camera);
        for(const [mesh,m] of changed)mesh.material=m;
        if(gpu)frames[tag]=await renderer.readRenderTargetPixelsAsync(screen,0,0,width,height);
        else{
          const pixels=new Uint8Array(width*height*4),data=new Uint8Array(pixels.length);
          renderer.readRenderTargetPixels(screen,0,0,width,height,pixels);
          for(let y=0;y<height;y++)data.set(pixels.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);
          frames[tag]=data
        }
        renderer.setRenderTarget(null)
      }
      async function shot(tag){
        if(gpu)field.update();
        reflections.render(scene,cam,1,-1);
        const {z:w,w:h}=u.rayViewport.value;
        let data=new Uint8Array(w*h*4);
        if(gpu){
          const texture=renderer.backend.get(u.rayReflection.value).texture;
          const bytesPerRow=Math.ceil(w/64)*256;
          const buffer=device.createBuffer({size:bytesPerRow*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
          const encoder=device.createCommandEncoder();
          encoder.copyTextureToBuffer({texture},{buffer,bytesPerRow},[w,h]);
          device.queue.submit([encoder.finish()]);
          await buffer.mapAsync(GPUMapMode.READ);
          const mapped=buffer.getMappedRange();
          for(let i=0;i<h;i++)data.set(new Uint8Array(mapped,i*bytesPerRow,w*4),i*w*4);
          buffer.unmap();
          buffer.destroy()
        }else{
          const pixels=new Uint8Array(data.length);
          renderer.readRenderTargetPixels(reflections.target,0,0,w,h,pixels);
          for(let y=0;y<h;y++)data.set(pixels.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4)
        }
        frames[tag]=data
      }
      function surface(kind,tile,depth=-3){
        const g=new T.PlaneGeometry(5,3);
        for(const [name,size,value] of [['tile',1,tile],['axis',1,0],['tint',3,.6]]){
          g.setAttribute(name,new T.Float32BufferAttribute(new Float32Array(size*4).fill(value),size))
        }
        const m=kind==='traffic'?trafficFinish({...u,shape:{value:new T.Vector4(0,1,1,0)},ride:{value:new T.Vector4(0,0,1,0)}})[0]:
          new T.ShaderMaterial({uniforms:u});
        m.userData.raySurface=kind;
        const mesh=new T.Mesh(g,m);
        mesh.position.set(0,2,depth);scene.add(mesh);
        return mesh
      }
      surface('glass',-1);
      await shot('glass');
      // TAA offsets and view rotation must be included in the reconstructed
      // ray origins, including a view in which the witness wall is offscreen.
      cam.setViewOffset(width,height,1.4,-.25,width,height);
      cam.position.set(.34,2.1,-.17);cam.rotation.set(-.046,.155,.026);
      cam.updateMatrixWorld(true);
      await shot('turned');
      cam.clearViewOffset();cam.position.set(0,2,0);cam.rotation.set(0,0,0);cam.updateMatrixWorld(true);
      const model=rigidModel(new Float32Array([-2,0,1,2,0,1,2,4,1,-2,4,1]),
        new Float32Array(Array(4).fill([.1,.1,.91]).flat()),new Uint16Array([0,1,2,2,3,0]));
      const matrix=new T.Matrix4();
      for(const x of [0,3]){
        matrix.makeTranslation(x,0,0);
        refitPeople(atlas,u.rayMoving.value,1024,[],0,[{model,matrix}]);
        await shot(x?'moved':'moving')
      }
      u.rayMoving.value.set(0,0);
      const block=surface('glass',5,-1.5);block.position.x=-2.5;
      await shot('hidden');
      block.visible=false;
      u.climate.value.set(.32,.82,.4,.58);
      u.keyLight.value.set(.7,.5,.36,.0012);
      await shot('night');
      const fieldMap=new T.DataTexture(new Uint8Array([128,204,0,0]),1,1);
      fieldMap.needsUpdate=true;
      u.lampMap.value=fieldMap;u.lampRect.value.set(-6,-6,.083,.083);
      u.beamAt.value[0].set(0,2,0,.9);u.dusk.value.set(.8,.6,.57,0);
      await shot('lit');
      u.beamAt.value[0].w=0;u.dusk.value.set(0,1,0,0);
      u.lampMap.value=null;u.lampRect.value.set(0,0,0,0);
      u.climate.value.set(0,0,0,0);u.keyLight.value.set(0,0,0,0);
      // Mark both witness quads as leaf cards. Reuse the same uploaded
      // geometry and palette through the fall-to-spring pigment transition.
      const faces=u.rayHeader.value.x*4;
      for(let i=0;i<4;i++)atlas.image.data[faces+16*i+7]=48;
      atlas.userData.generation++;atlas.needsUpdate=true;
      await shot('fall');
      u.foliageYear.value.set(0,1,.86,1);
      await shot('spring');
      u.foliageYear.value.set(0,0,0,0);
      for(let i=0;i<4;i++)atlas.image.data[faces+16*i+7]=0;
      atlas.userData.generation++;atlas.needsUpdate=true;
      scene.clear();surface('enamel',30);
      await shot('enamel');
      scene.clear();surface('traffic',-2);
      await shot('traffic');
      scene.clear();
      const weather=new Weather(scene,{bounds:[-1024,-1024,1024,1024],water:[]},light);
      const lake=weather.water;
      if(!lake?.isMesh)throw Error('Missing water mesh');
      weather.waterUniforms.nearSails.value[0].set(0,-10,2,1);
      weather.waterUniforms.time.value=3.7;
      cam.position.z=-8;cam.rotation.x=-.84;cam.updateMatrixWorld(true);
      weather.reflect(renderer,scene,cam,3.7,0,true);
      weather.sky.visible=false;
      await shot('water');
      await primary('lake',scene,cam);
      const boatMat=new T.ShaderMaterial({uniforms:{...u,rider:{value:new T.Vector3(0,2,0)},direction:{value:new T.Vector2(1,0)}}});
      const boatCam=new T.PerspectiveCamera(58,2,.03,5);
      const boatScene=new T.Scene(),gear=surface('gear',3);
      gear.material=boatMat;gear.position.set(0,-.4,-.91);gear.scale.setScalar(.18);
      boatScene.add(gear);
      reflections.boat={afloat:true,mat:boatMat,scene:boatScene,cam:boatCam};
      await shot('gear');
      // Keep the planar witness parallel to the synthetic lens. WebGL
      // compares interpolated vTile IDs with exact equality in the gear
      // pass, leaving rasterizer-dependent stripes on large tilted planes.
      // Compare the real tilted kayak and paddle in motion below.
      boatCam.setViewOffset(width,height,4.75,-1.5,width,height);
      await shot('paddleOffset');
      reflections.boat=null;
      optics.rayBudget.reflection=()=>width*height*.25;
      await shot('scaled');
      await primary('lakeScaled',scene,cam);
      cam.position.y=.86;
      await shot('nearWater');
      const boat=reflections.boat=new Kayak(light);
      for(const mesh of [boat.hull,boat.paddle]){
        const {attributes:{tile},index}=mesh.geometry;
        for(let k=0;k<index.count;k+=3){
          const id=tile.getX(index.getX(k));
          if(!Number.isInteger(id)||id!==tile.getX(index.getX(k+1))||id!==tile.getX(index.getX(k+2)))
            throw Error('Mixed kayak material IDs in a triangle')
        }
      }
      boat.raising=1;
      const player={state:{mode:'kayak',yaw:22,pitch:-9},forward:4.8,speed:4.8,turn:.03,waveTime:0};
      boat.preparePose(cam,player,.12,false,false);
      await shot('paddle');
      await primary('kayak',boat.scene,boat.cam,true);
      player.state.pitch=-20;player.state.yaw=47;
      boat.preparePose(cam,player,.4,false,false);
      await shot('paddleTurn');
      await primary('kayakTurn',boat.scene,boat.cam,true);
      reflections.boat=null;
      cam.position.y=2;
      optics.rayBudget.level=1;
      await shot('resized');
      await primary('lakeResized',scene,cam);
      const uploaded=u.rayHeader.value.x;
      u.rayHeader.value.x=0;
      if(gpu)field.update();
      reflections.render(scene,cam,1,-1);
      await primary('noTracing',scene,cam);
      if(u.rayViewport.value.x||reflections.target||field?.atlas)throw Error('Ray resources retained after disabling');
      u.rayHeader.value.x=uploaded;
      await shot('reactivated');
      await primary('restored',scene,cam);
      return frames
    }
    device.pushErrorScope('validation');
    const gl=await run(false),gpu=await run(true);
    const compare={};
    for(const key in gl){
      let diff=0,ref=0,candidate=0,total=[0,0,0],measured=[0,0,0];
      const a=gl[key],b=gpu[key];
      let edge=0;
      for(let i=0;i<a.length;i++){
        diff+=(a[i]-b[i])**2;
        if(i%4===3){
          if(a[i])ref++;if(b[i])candidate++;
          if(Math.abs(a[i]-b[i])>8)edge++
        }
        else{total[i%4]+=a[i];measured[i%4]+=b[i]}
      }
      compare[key]={rms:Math.sqrt(diff/a.length),coverage:[ref,candidate],color:[total,measured],edge}
    }
    return {compare,error:(await device.popErrorScope())?.message,shaders:(await Promise.all(modules)).flat()}
  });
  console.dir({values,errors},{depth:5});
  assert.deepEqual(errors,[]);
  assert.deepEqual(values.shaders,[]);
  assert.equal(values.error,undefined);
  const {glass,moving,moved,hidden,noTracing,restored,lakeScaled,lakeResized}=values.compare;
  const {night,lit,fall,spring,turned,paddleOffset,gear}=values.compare;
  assert.ok(lit.color[1][0]>night.color[1][0]*1.5,'night lamp and beam must light reflected surfaces');
  assert.ok(spring.color[1][1]>fall.color[1][1]*1.2,'reflected foliage turns green');
  assert.notEqual(turned.coverage[1],glass.coverage[1]);
  assert.notDeepEqual(paddleOffset.color[1],gear.color[1]);
  assert.ok(hidden.coverage[0]<glass.coverage[0]*.6,'solid occluder rejects hidden glass');
  assert.ok(moving.color[1][2]>glass.color[1][2]*2,'rigid blue geometry must be closer than static wall');
  assert.notEqual(moving.color[1][2],moved.color[1][2],'refitted motion data reaches the GPU');
  assert.ok(noTracing.color[1][0]>restored.color[1][0]*1.1,'green reflection replaces the sky');
  assert.deepEqual(lakeScaled.color,lakeResized.color,'same active viewport after target resize');
  assert.deepEqual(lakeScaled.color,restored.color,'reactivation restores the same reflection');
  for(const [name,{rms,coverage}] of Object.entries(values.compare)){
    assert.ok(coverage[0]>10,name+' coverage');
    assert.ok(Math.abs(coverage[1]/coverage[0]-1)<.01,name+' changes coverage');
    assert.ok(rms<5,name+' RMS')
  }
}finally{await browser.close()}
