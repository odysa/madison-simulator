// Compile the lake materials and compare water, sky and reflections to
// the game's WebGL shaders without presentation or temporal filters.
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
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.webgpu.js');
    const {positionGeometry,cameraProjectionMatrix,cameraViewMatrix,vec3,vec4,positionWorld,output}=await import('three/tsl');
    const {sky,water,horizon,marineMaterial,marineLight}=await import('/src/webgpu/game-lake.js');
    const adapter=await navigator.gpu.requestAdapter();
    const device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const renderer=new T.WebGPURenderer({device});
    await renderer.init();
    const target=new T.RenderTarget(16,16);
    renderer.setRenderTarget(target);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
    camera.position.set(0,2,0);
    camera.up.set(0,0,-1);
    camera.lookAt(0,0,0);
    function tex(r=20,g=30,b=40){
      const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);
      t.magFilter=t.minFilter=T.LinearFilter;
      t.needsUpdate=true;
      return t
    }
    const inputs={
      lampMap:null,lampRect:new T.Vector4(),boatPose:new T.Vector4(0,0,1,0),boatState:new T.Vector2(),
      bladeWaves:Array.from({length:4},()=>new T.Vector4(0,0,0,0)),sailShadeU:new T.Vector4(0,0,0,0),sailShadeV:new T.Vector4(),
      skyDome:tex(),time:1,climate:new T.Vector4(),keyLight:new T.Vector4(),dusk:new T.Vector4(),
      skyTurn:new T.Vector2(0,1),sun:new T.Vector3(1,0,0),shore:tex(),seating:tex(),
      soundings:tex(),slopes:tex(128,128),focusField:tex(),lakeBed:tex(20,220,40),
      reflection:tex(255,0,0),mirrorVP:new T.Matrix4(),hasMirror:0,
      shoreUV:new T.Vector4(1,1,.5,.5),soundingsUV:new T.Vector4(1,1,.5,.5)
    };
    const u=Object.fromEntries(Object.entries(inputs).map(([key,value])=>[key,{value}]));
    async function pixel(){
      renderer.render(scene,camera);
      return Array.from(await renderer.readRenderTargetPixelsAsync(target,8,8,1,1)).slice(0,3)
    }
    const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicNodeMaterial());
    mesh.rotation.x=-Math.PI/2;
    scene.add(mesh);
    mesh.material.colorNode=sky(u,positionWorld.normalize());
    const day=await pixel();
    inputs.climate.y=1;
    const night=await pixel();
    inputs.climate.y=0;
    mesh.material=new T.MeshBasicNodeMaterial();
    mesh.material.colorNode=water(u,mesh.material);
    const clear=await pixel();
    const receiver=(await renderer.readRenderTargetPixelsAsync(target,8,8,1,1))[3];
    u.hasMirror.value=.91;
    const mirror=await pixel();
    u.hasMirror.value=0;
    inputs.boatState.set(1,.75);
    const kayak=await pixel();
    inputs.boatState.set(1,2.75);
    const sail=await pixel();
    inputs.boatState.set(0,0);
    inputs.climate.y=1;
    const awaitingLamps=await pixel();
    u.lampMap.value=tex(0,0,0);
    const dark=await pixel();
    u.lampMap.value=tex(0,255,0);
    const lit=await pixel();
    u.lampMap.value=null;
    const unlit=await pixel();
    inputs.climate.y=0;
    // Occlude the sample from the sun without blocking the overhead camera.
    const sun=new T.DirectionalLight();
    sun.position.set(3,3,0);sun.castShadow=true;
    sun.shadow.mapSize.set(128,128);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    mesh.receiveShadow=true;
    scene.add(sun,sun.target);
    inputs.sun.copy(sun.position).normalize();
    const openWater=await pixel();
    const blocker=new T.Mesh(new T.BoxGeometry(.7,.7,.7),new T.MeshBasicNodeMaterial());
    blocker.position.set(.8,.8,0);blocker.castShadow=true;
    scene.add(blocker);
    const shadedWater=await pixel();
    // Force the near cascade out of range and use a real comparison
    // texture for the distant map. Swapping maps must work without
    // translating the water material again.
    scene.remove(blocker);
    sun.shadow.camera.left=3;sun.shadow.camera.right=4;
    sun.shadow.camera.updateProjectionMatrix();
    function depthTarget(size){
      const depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
      depthTexture.magFilter=depthTexture.minFilter=T.LinearFilter;
      depthTexture.compareFunction=T.LessEqualCompare;
      return new T.RenderTarget(size,size,{depthTexture})
    }
    const far=depthTarget(128),farHigh=depthTarget(256);
    const farScene=new T.Scene();
    const view=new T.OrthographicCamera(-1,1,1,-1,.1,10);
    view.position.copy(sun.position);view.lookAt(0,0,0);
    const vp=new T.Matrix4();
    function renderFar(rt){
      renderer.setRenderTarget(rt);
      renderer.render(farScene,view);
      vp.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
      renderer.setRenderTarget(target)
    }
    renderFar(far);
    Object.assign(u,{outsideMap:{value:far.depthTexture},outsideVP:{value:vp},highQuality:{value:0},farPixel:{value:1/128}});
    mesh.material=new T.MeshBasicNodeMaterial();
    mesh.material.colorNode=water(u,mesh.material);
    const distantClear=await pixel();
    farScene.add(blocker);
    renderFar(far);
    const distantShadow=await pixel();
    u.highQuality.value=1;u.farPixel.value=1/256;u.outsideMap.value=farHigh.depthTexture;
    renderFar(farHigh);
    const highShadow=await pixel();
    farScene.remove(blocker);
    renderFar(farHigh);
    const highClear=await pixel();
    far.dispose();farHigh.dispose();
    scene.remove(sun,sun.target);
    const palette=new T.DataArrayTexture(new Uint8Array(38*4).fill(255),1,1,38);
    palette.minFilter=palette.magFilter=T.LinearFilter;
    palette.needsUpdate=true;
    Object.assign(u,{palette:{value:palette},woods:{value:tex(255,255,255)},
      bounds:{value:new T.Vector4(32,32,48,48)},highQuality:{value:0},foliageYear:{value:new T.Vector4()}});
    for(const name of ['tint','blockN','tile']){
      const count=name==='tile'?1:3;
      mesh.geometry.setAttribute(name,new T.Float32BufferAttribute(new Float32Array(4*count).fill(count===1?1:.5),count))
    }
    mesh.material=horizon(u,{side:T.DoubleSide});
    mesh.position.y=.4;
    const shore=await pixel();
    // Compare real water rings and the photographed sky against main's
    // GLSL at the same eye, time and lens before either presentation pass.
    const GL=await import('three');
    const {Weather}=await import('/src/weather.js');
    const {conditions,DEFAULT_CLIMATE}=await import('/src/climate.js');
    const {Light}=await import('/src/light.js');
    const {Lake}=await import('/src/lake.js');
    const {Wildlife}=await import('/src/wildlife.js');
    const {Woodland}=await import('/src/woodland.js');
    const {wildlifeMaterial}=await import('/src/webgpu/game-wildlife.js');
    const image=new Image();image.src='/daylight.webp';await image.decode();
    const width=192,height=96;
    async function lake(gpu){
      const r=gpu?renderer:new GL.WebGLRenderer({antialias:false});
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(64,width/height,.065,11200);
      cam.position.set(147.8,2.4,-36.8);
      cam.rotation.x=-.24;
      if(gpu){cam.coordinateSystem=T.WebGPUCoordinateSystem;cam.updateProjectionMatrix()}
      cam.updateMatrixWorld(true);
      const palette=new T.DataArrayTexture(new Uint8Array(Array.from({length:76},()=>[144,123,113,255]).flat()),1,1,76);
      palette.minFilter=palette.magFilter=T.LinearFilter;palette.needsUpdate=true;
      palette.userData.skies=new T.Texture(image);
      palette.userData.skies.wrapS=T.RepeatWrapping;palette.userData.skies.needsUpdate=true;
      const light=new Light(r,palette,1);
      const w=new Weather(scene,{bounds:[-1024,-1024,1024,1024],water:[]},light);
      const field=w.waterUniforms;
      field.shadeOn.value=0;
      r.setRenderTarget(light.target);r.clear();
      r.setRenderTarget(null);field.outsideMap.value=light.target.depthTexture;
      if(gpu){
        w.water.material=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
        w.water.material.colorNode=water(field,w.water.material);
        w.sky.material=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false});
        const clip=cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(positionGeometry,0)).xyz,1));
        w.sky.material.vertexNode=vec4(clip.xy,clip.w,clip.w);
        w.sky.material.colorNode=sky(field,positionGeometry.normalize());
      }
      const rt=gpu?new T.RenderTarget(width,height,{type:T.HalfFloatType}):new GL.WebGLRenderTarget(width,height);
      async function sample(t,quality){
        field.time.value=t;
        w.reflect(r,scene,cam,t,quality,true);
        r.setRenderTarget(rt);
        r.render(scene,cam);
        const pixels=gpu?await r.readRenderTargetPixelsAsync(rt,0,0,width,height):new Uint8Array(width*height*4);
        if(!gpu)r.readRenderTargetPixels(rt,0,0,width,height,pixels);
        const luma=new Float32Array(width*height);
        for(let y=0;y<height;y++)for(let x=0;x<width;x++){
          const idx=(x+(gpu?y:height-y-1)*width)*4;
          const at=i=>gpu?255*Math.max(0,T.DataUtils.fromHalfFloat(pixels[idx+i]))**(1/2.2):pixels[idx+i];
          luma[x+y*width]=.213*at(0)+.715*at(1)+.072*at(2)
        }
        r.setRenderTarget(null);
        return luma
      }
      const still=await sample(12,0),moved=await sample(12.41,0);
      const climates={};
      // Keep the same live material through moving, offset lenses and
      // under all weather controls. Freeze time at one real Madison date.
      const now=new Date('2026-10-15T12:00:00Z');
      cam.setViewOffset(width,height,.31,-.43,width,height);
      for(const [name,season,weather,time] of [
        ['dusk','fall','clear','sunset'],['moon','fall','clear','night'],
        ['lit','fall','clear','night'],['rain','spring','rain','morning'],
        ['fog','summer','fog','noon'],['snow','winter','snow','night']
      ]){
        light.setScene(conditions({season,weather,time},now));
        if(name==='lit'){
          field.lampMap.value=tex(128,235,128);
          field.lampRect.value.set(120,-100,.02,.01)
        }else field.lampMap.value=null;
        cam.rotation.set(-.137,.24,.023);cam.updateMatrixWorld(true);
        climates[name]=await sample(12.73,0)
      }
      light.setScene(conditions(DEFAULT_CLIMATE,now));
      field.lampRect.value.set(0,0,0,0);
      cam.clearViewOffset();cam.rotation.set(-.24,0,0);cam.updateMatrixWorld(true);
      const landmark=new T.Mesh(new T.BoxGeometry(11,13,4),new T.MeshBasicMaterial({color:0xff0000}));
      landmark.position.copy(cam.position).add(new T.Vector3(0,3,-15));
      scene.add(landmark);
      const plain=await sample(12,0),reflected=await sample(12,2);
      const enabled=field.hasMirror.value;
      // Exercise the game's display-space mirror as well as the lab's
      // linear mirror. Only the attachment's encoding should change.
      let displayed=reflected;
      if(gpu){
        w.sky.material.outputNode=vec4(output.rgb.max(0).pow(1/2.2),output.a);
        w.sky.material.needsUpdate=true;
        w.water.material=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
        w.water.material.colorNode=water(field,w.water.material,true);
        displayed=await sample(12,2)
      }
      // A single chart exercises every negative tile shader, label, sail,
      // flag, leaf alpha and trail, sharing the real material instances.
      const docks=new Lake(new T.Scene(),{water:[],piers:[],backdrop:true},light);
      const chart=new T.Scene();
      const lens=new T.OrthographicCamera(-3,3,2,-2,.1,10);
      lens.position.set(0,3,0);lens.up.set(0,0,-1);lens.lookAt(0,0,0);
      const boat=docks.fleet[0].boat;
      const wake=docks.group.getObjectByName('Wake ripples');
      const leaves=w.leaves.mesh;
      const translate=source=>gpu?marineMaterial(source,source.material):source.material;
      const finish=translate(boat);
      const cards=[0,-1,-2,-3,-4,-5,-6,-7,-8,-9,-10,-11,-12,-13,-14,-15,-16,-17,-18,-19,10,21,7,31];
      for(const [index,tile] of cards.entries()){
        const g=new T.PlaneGeometry(1,1);
        const mat=index===22?translate(leaves):index===23?translate(wake):finish;
        if(!mat)throw new Error('untranslated marine material');
        const panel=new T.Mesh(g,mat);
        panel.rotation.x=-Math.PI/2;
        panel.position.set(index%6-2.5,.18,Math.floor(index/6)-1.5);
        const tint=[.64,.41,.29];
        g.setAttribute('tint',new T.Float32BufferAttribute([...tint,...tint,...tint,...tint],3));
        g.setAttribute('tile',new T.Float32BufferAttribute(new Float32Array(4).fill(tile),1));
        g.setAttribute('trail',new T.Float32BufferAttribute([-.5,.22,2,1,.5,.22,2,1,-.5,-.22,2,1,.5,-.22,2,1],4));
        if(tile===-16)for(let i=0;i<4;i++)g.attributes.uv.setY(i,g.attributes.uv.getY(i)+3.4);
        // Wake vertices are emitted directly in world coordinates.
        if(index===23){
          panel.updateMatrix();g.applyMatrix4(panel.matrix);
          panel.position.set(0,0,0);panel.rotation.set(0,0,0)
        }
        chart.add(panel)
      }
      chart.add(new T.DirectionalLight());
      r.setRenderTarget(rt);r.setClearColor(0,0);
      r.render(chart,lens);
      const pixels=gpu?await r.readRenderTargetPixelsAsync(rt,0,0,width,height):new Uint8Array(width*height*4);
      if(!gpu)r.readRenderTargetPixels(rt,0,0,width,height,pixels);
      const sums=cards.map(()=>0),counts=cards.map(()=>0);
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const idx=(x+(gpu?y:height-y-1)*width)*4;
        const card=Math.floor(y*4/height)*6+Math.floor(x*6/width);
        const at=i=>gpu?255*Math.max(0,T.DataUtils.fromHalfFloat(pixels[idx+i]))**(1/2.2):pixels[idx+i];
        sums[card]+=card===23?(gpu?255*T.DataUtils.fromHalfFloat(pixels[idx+3]):pixels[idx+3]):
          .213*at(0)+.715*at(1)+.072*at(2);
        counts[card]++
      }
      const marine=sums.map((v,i)=>v/counts[i]);
      r.setRenderTarget(null);
      // Pose real, instanced mallards and gulls above all eight woodland
      // classes. An atlas layer with zero coverage must stay transparent.
      const shoreScene=new T.Scene(),wild=new Wildlife(shoreScene,{},light);
      const nature=new T.DataArrayTexture(new Uint8Array(Array.from({length:16},(_,i)=>
        i%2?[178,111,133,197]:[153,139,117,i===12?0:255]).flat()),1,1,16);
      nature.minFilter=nature.magFilter=T.LinearFilter;nature.needsUpdate=true;
      const wood=new Woodland(shoreScene,{},light,{texture:nature});
      const stone=source=>{
        const g=new T.PlaneGeometry(.36,.38);
        g.setAttribute('source',new T.Float32BufferAttribute(new Float32Array(4).fill(source),1));
        const obj=new T.InstancedMesh(g,wood.surface,1);
        obj.name=source<3?'Shore stone':'Woodland understorey';
        obj.setMatrixAt(0,new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(-1.4+source*.4,.09,.56));
        obj.setColorAt(0,new T.Color(.79,.68,1));
        shoreScene.add(obj)
      };
      for(let i=0;i<8;i++)stone(i);
      const sunlight=new T.DirectionalLight();
      shoreScene.add(sunlight,sunlight.target);
      const birdLens=new T.OrthographicCamera(-1.6,1.6,.8,-.8,.05,10);
      birdLens.position.copy(lens.position);birdLens.up.copy(lens.up);birdLens.lookAt(0,0,0);
      const {obj,birds,wakes}=wild;
      function positionBirds(t){
        for(const b of birds)b.mesh.count=0;
        for(const [k,x] of [[3,-1.28],[4,-.85],[5,.17],[3,1.02]]){
          obj.position.set(x,.1,-.23);
          obj.rotation.set(0,k===5?.18:-.47,0);
          birds[k].put(obj,.17+t*.41,.3-t*.83,t,k===4?.72:1)
        }
        for(const b of birds)b.flush();
        wakes.count=0;
        wakes.draw({at:d=>({x:1.14,z:d-.17,dx:0,dz:1})},0,0,t,1);
        wakes.flush()
      }
      if(gpu)shoreScene.traverse(o=>{
        if(o.isMesh){
          o.material=wildlifeMaterial(o,o.material);
          if(!o.material)throw new Error('untranslated bird or woodland material')
        }
      });
      async function birdsAt(t){
        positionBirds(t);
        field.time.value=12+t;
        r.setRenderTarget(rt);r.setClearColor(0,0);
        r.render(shoreScene,birdLens);
        const pixels=gpu?await r.readRenderTargetPixelsAsync(rt,0,0,width,height):new Uint8Array(width*height*4);
        if(!gpu)r.readRenderTargetPixels(rt,0,0,width,height,pixels);
        const mask=new Float32Array(width*height);
        let foam=0;
        for(let y=0;y<height;y++)for(let x=0;x<width;x++){
          const idx=(x+(gpu?y:height-y-1)*width)*4;
          const alpha=gpu?255*T.DataUtils.fromHalfFloat(pixels[idx+3]):pixels[idx+3];
          if(alpha>0&&alpha<250)foam+=alpha;
          const at=i=>gpu?255*Math.max(0,T.DataUtils.fromHalfFloat(pixels[idx+i]))**(1/2.2):pixels[idx+i];
          mask[x+y*width]=alpha<250?alpha:.213*at(0)+.715*at(1)+.072*at(2)
        }
        return {mask,foam}
      }
      const first=await birdsAt(0),second=await birdsAt(1);
      r.setRenderTarget(null);
      let coverage;
      if(gpu){
        // Remove the casters from the eye's layer, not the shadow camera.
        // Compare the receiver below an opaque rock with the empty atlas layer.
        shoreScene.traverse(o=>{
          if(!o.isMesh)return;
          o.layers.set(1);
          o.castShadow=o.name==='Shore stone'||o.name==='Woodland understorey'
        });
        sunlight.position.set(0,4,0);sunlight.castShadow=true;
        sunlight.shadow.camera.layers.set(1);
        sunlight.shadow.mapSize.set(256,256);
        const ground=new T.Mesh(new T.PlaneGeometry(4,2),new T.MeshBasicNodeMaterial());
        ground.rotation.x=-Math.PI/2;
        ground.position.y=-.25;ground.receiveShadow=true;
        marineLight(ground.material,{...light.u,outsideMap:null},vec3(0,1,0),v=>vec3(v));
        shoreScene.add(ground);
        r.setRenderTarget(rt);
        r.render(shoreScene,birdLens);
        const read=await r.readRenderTargetPixelsAsync(rt,0,0,width,height);
        const beneath=k=>T.DataUtils.fromHalfFloat(read[(82*width+k*24+12)*4]);
        coverage=[beneath(2),beneath(6)];
        r.setRenderTarget(null)
      }
      docks.dispose();
      rt.dispose();
      w.rt.dispose();
      light.target.dispose();
      if(!gpu)r.dispose();
      return {still,moved,climates,plain,reflected,displayed,enabled,marine,first,second,coverage}
    }
    const gl=await lake(false),native=await lake(true);
    function rms(a,b,start,end){
      let sum=0;
      for(let i=start*width;i<end*width;i++)sum+=(a[i]-b[i])**2;
      return Math.sqrt(sum/((end-start)*width))
    }
    function contrast(a){
      let sum=0,count=0;
      for(let y=42;y<height;y++)for(let x=1;x<width;x++){
        const i=y*width+x;
        sum+=(a[i]-a[i-1])**2;count++
      }
      return Math.sqrt(sum/count)
    }
    const compare={
      skyRms:rms(gl.still,native.still,0,23),waterRms:rms(gl.still,native.still,42,height),
      climates:Object.fromEntries(Object.keys(gl.climates).map(k=>[k,rms(gl.climates[k],native.climates[k],0,height)])),
      lampChanges:[gl,native].map(a=>rms(a.climates.moon,a.climates.lit,50,height)),
      waveDetail:[contrast(gl.still),contrast(native.still)],
      movement:[gl,native].map(a=>rms(a.still,a.moved,42,height)),
      mirrorRms:rms(gl.reflected,native.reflected,49,height),
      displayRms:rms(gl.reflected,native.displayed,49,height),
      mirror:[gl,native].map(a=>rms(a.plain,a.reflected,49,height)),
      enabled:[gl.enabled,native.enabled],
      marineWorstDelta:Math.max(...gl.marine.map((v,i)=>Math.abs(v-native.marine[i]))),
      wakeAlpha:[gl.marine.at(-1),native.marine.at(-1)],
      wildlife:[gl,native].map(a=>rms(a.first.mask,a.second.mask,0,62)),
      poseRms:rms(gl.first.mask,native.first.mask,0,62),
      flightRms:rms(gl.second.mask,native.second.mask,0,62),
      woodlandRms:rms(gl.second.mask,native.second.mask,71,height),
      foam:[gl.first.foam,native.first.foam],coverage:native.coverage
    };
    const error=(await device.popErrorScope())?.message;
    target.dispose();
    renderer.dispose();
    return {error,compare,receiver,day,night,clear,mirror,kayak,sail,awaitingLamps,dark,lit,unlit,shore,openWater,shadedWater,distantClear,distantShadow,highShadow,highClear}
  });
  console.dir(values,{depth:4});
  assert.deepEqual(errors,[]);
  assert.equal(values.error,undefined);
  // One 8-bit luma level for the panorama and two for fast-moving facets.
  // Check the motion/texture response too: a flat lake can have similar mean luma.
  const {compare}=values;
  assert.ok(compare.skyRms<1&&compare.waterRms<2&&compare.mirrorRms<2&&compare.displayRms<2);
  for(const [name,delta] of Object.entries(compare.climates))assert.ok(delta<2,name+' RMS');
  assert.ok(compare.lampChanges[0]>5&&Math.abs(compare.lampChanges[1]/compare.lampChanges[0]-1)<.05);
  assert.deepEqual(compare.enabled,[.91,.91]);
  assert.ok(compare.marineWorstDelta<2);
  assert.ok(compare.wakeAlpha.every(v=>v>30));
  assert.ok(compare.poseRms<5&&compare.flightRms<5&&compare.woodlandRms<2);
  assert.ok(compare.wildlife[0]>15&&Math.abs(compare.wildlife[1]/compare.wildlife[0]-1)<.08);
  assert.ok(compare.foam[0]>1e4&&Math.abs(compare.foam[1]/compare.foam[0]-1)<.05);
  assert.ok(compare.coverage[0]<.2&&compare.coverage[1]>.8);
  for(const [gl,gpu] of [compare.waveDetail,compare.movement,compare.mirror]){
    assert.ok(gl>4&&Math.abs(gpu/gl-1)<.1)
  }
  assert.equal(values.receiver,Math.round(.111*255));
  assert.ok(values.openWater[1]>values.shadedWater[1]);
  assert.ok(values.distantClear[1]>values.distantShadow[1]);
  assert.ok(values.highClear[1]>values.highShadow[1]);
  assert.ok(values.shore[1]>0);
  assert.notDeepEqual(values.day,values.night);
  assert.ok(values.mirror[0]>values.clear[0]);
  assert.notDeepEqual(values.clear,values.kayak);
  assert.notDeepEqual(values.clear,values.sail);
  assert.deepEqual(values.awaitingLamps,values.dark);
  assert.deepEqual(values.unlit,values.dark);
  assert.ok(values.lit[1]>values.dark[1]);
  assert.ok(values.mirror[2]<=values.clear[2])
}finally{await browser.close()}
