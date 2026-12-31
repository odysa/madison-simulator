import {AmbientOcclusion} from './ao.js';
import {loadPalette} from '../light.js';
import {districtBatch} from './district.js';
import {groundBatches} from './ground-batches.js';
import {loadAtlas,forest,grove,prepareForest,forestCuller} from './forest.js';
import * as T from 'three/webgpu';
import {readCampus} from '../geo.js';
import {Lake} from '../lake.js';
import {Terrace} from '../terrace.js';
import {Player} from '../player.js';
import {materials,paving} from './materials.js';
import {createCullingBatch} from './culling.js';
import {terraceChairBatch} from './culling-chairs.js';
import {TemporalUpscaler} from './temporal.js';
import {ReflectionTracer} from './temporal-bvh.js';
import {site} from './site.js';
import {splatSlot} from './extensions.js';
import {presenter} from './present.js';

// Isolated browser lab. Keep the production Runtime out of this dependency
// graph until its custom passes have matching node materials.
export async function start({state,adapter,status,fallback}){
  const options=new URLSearchParams(location.search);
  const enhanced=options.get('look')!=='original';
  state.look=enhanced?'autumn':'original';
  const enabled=name=>options.has(name)?options.get(name)==='1':enhanced;
  const features=state.features={pbr:enabled('pbr'),ao:enabled('ao'),grade:enabled('grade'),ez:enabled('ez')};
  const canvas=document.querySelector('canvas');
  const requiredFeatures=['texture-compression-bc','texture-compression-etc2','texture-compression-astc','float32-filterable']
    .filter(f=>adapter.features.has(f));
  status.textContent="Requesting device";
  const device=await adapter.requestDevice({requiredFeatures});
  const renderer=new T.WebGPURenderer({canvas,device,alpha:false,antialias:false});
  let closing=false;
  renderer.onDeviceLost=info=>{if(!closing)fallback(info.message)};
  await renderer.init();
  if(!renderer.backend.isWebGPUBackend)throw Error('WebGPU backend unavailable');
  device.addEventListener('uncapturederror',e=>fallback(e.error.message));
  status.textContent="Reading campus and materials";
  // Fetch independent resources concurrently. Do not block on creating
  // the entire Terrace and marina before requesting the canopy assets.
  const [w,map,present,palette,atlas,ez]=await Promise.all([readCampus(),paving(renderer,features.pbr),presenter(device,features.grade),
    loadPalette(false,false,null,true),loadAtlas(),features.ez?import('./ez-grove.js'):null]);
  w.setPiers(true);w.texturedShore=true;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.065,11200);
  camera.coordinateSystem=T.WebGPUCoordinateSystem;
  const s={mode:'walk'},player=new Player(w,s,{step(){},ring(){}},()=>{});
  const reset=()=>player.relocate({x:41.15,z:30.75,yaw:341,pitch:-7});
  const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{}};
  status.textContent="Building Terrace";
  const terrace=new Terrace(scene,w,light);
  const seating=terraceChairBatch(w.terraceSeats);
  const chairs=createCullingBatch(device,{...seating,
    format:'rgba16float',depthFormat:'depth32float'});
  // Table geometry still comes from the game. The indirect pass owns seats.
  for(const set of w.terraceSeats)set.seats=[];
  terrace.update(41,30);
  const lake=new Lake(scene,w,light);
  reset();player.camera(camera,true);lake.update(12,camera);
  const sky=palette.userData.skies;
  const shaders=materials(map,sky,palette,features.pbr),opaque=[];
  const matrix=options.has('capture')&&options.has('matrix')&&Object.values(features).every(Boolean);
  const plain=matrix?materials(map,sky,palette,false):null,swaps=[];
  scene.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.geometry.attributes.tint||/contacts|shadows/i.test(o.name)){
      o.visible=false;
      return
    }
    // WebGPU vertex formats cannot bind a single packed half float.
    // PBR reads the garden tile tag that the original solid shader ignored.
    const tag=o.geometry.attributes.tile;
    if(features.pbr&&tag&&!(tag.array instanceof Float32Array)){
      const values=new Float32Array(tag.count);
      for(let i=0;i<values.length;i++)values[i]=tag.getX(i);
      o.geometry.setAttribute('tile',new T.BufferAttribute(values,1))
    }
    const florets=o.material.uniforms?.florets?.value;
    const base=matrix?(o.material===light.plants?plain.leaves:o.material===terrace.paint?plain.paint:
      o.name==='Granite seating steps and level promenades'?plain.stone:plain.solid):null;
    o.material=features.pbr&&florets?shaders.gardenFor(o.geometry,florets):
      o.material===light.plants?shaders.leaves:
      o.material===terrace.paint?shaders.paintFor(o.geometry):
      o.name==='Granite seating steps and level promenades'?shaders.stone:shaders.solidFor(o.geometry);
    if(matrix)swaps.push([o,base,o.material]);
    o.onBeforeRender=o.onAfterRender=()=>{};
    o.castShadow=o.receiveShadow=true;
    if(o.visible)opaque.push(o)
  });
  site(scene,w,shaders);
  const nearby=w.trees.filter(([x,z])=>(x-41)**2+(z-30)**2<42**2);
  const localTrees=features.ez?await ez.ezGrove(w,nearby,shaders):grove(w,nearby,shaders);
  scene.add(localTrees);
  state.ezTrees=localTrees.userData.ezTrees??0;
  const trees=await forest(w,atlas,nearby);
  prepareForest(trees);scene.add(trees);
  state.grove=nearby.length;state.treeCount=trees.userData.treeCount+nearby.length;
  state.compressed=!!map.isCompressedTexture;
  const district=districtBatch(device,w),patches=groundBatches(device,w);
  state.district=district.stats;
  const dome=new T.Mesh(new T.SphereGeometry(9500,48,24),shaders.dome);
  dome.renderOrder=100;
  scene.add(dome);
  const splats=splatSlot();
  const water=new T.Mesh(new T.PlaneGeometry(10000,5000).rotateX(-Math.PI/2),shaders.lake);
  water.position.z=-2488;scene.add(water);
  scene.background=new T.Color(0x8bc3f5);
  scene.fog=new T.FogExp2(0xb7d0e5,.00036);
  const sun=new T.DirectionalLight(0xffefd4,2.15);
  sun.target.position.set(33,0,11);
  sun.position.set(.654203,.601815,.458079).multiplyScalar(100).add(sun.target.position);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-48,right:48,bottom:-48,top:48,near:1,far:200});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.015;
  if(features.pbr){
    // A single cached instanced shadow draw. The camera still sees only
    // the GPU-selected armrest, cutout and detail variants.
    const caster=new T.InstancedMesh(seating.far,new T.MeshBasicMaterial(),seating.matrices.length/16);
    caster.instanceMatrix.array.set(seating.matrices);
    caster.castShadow=true;caster.layers.set(2);scene.add(caster);
    sun.shadow.camera.layers.enable(2);
    sun.shadow.normalBias=.048;sun.shadow.bias=-.00012
  }
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
  renderer.shadowMap.enabled=true;
  scene.add(sun,sun.target,new T.HemisphereLight(0xeaf4ff,0xe5c292,1.2));
  const ao=features.ao?new AmbientOcclusion(device):null;
  const tracer=new ReflectionTracer(device),temporal=new TemporalUpscaler(device);
  scene.updateMatrixWorld(true);
  tracer.setMeshes(opaque,camera.position);
  const rt=new T.RenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.FloatType)});
  const scale=Number(new URLSearchParams(location.search).get('scale'))||1;
  let width,height,cut=true;
  const resize=()=>{
    width=Math.max(1,Math.round(innerWidth*devicePixelRatio));
    height=Math.max(1,Math.round(innerHeight*devicePixelRatio));
    renderer.setSize(width,height,false);
    const ratio=Math.min(1,Math.max(.5,scale));
    rt.setSize(Math.ceil(width*ratio),Math.ceil(height*ratio));
    camera.aspect=width/height;camera.updateProjectionMatrix();cut=true
  };
  resize();
  const context=canvas.getContext('webgpu');
  context.configure({device,format:navigator.gpu.getPreferredCanvasFormat(),alphaMode:'opaque',
    usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
  renderer.setRenderTarget(rt);
  status.textContent="Compiling";
  await renderer.compileAsync(scene,camera);
  const vp=new T.Matrix4(),inv=new T.Matrix4(),previous=new T.Matrix4(),reproject=new T.Matrix4();
  // Capture the actual presented GPU texture in a deterministic smoke run.
  // Regular rendering never waits on a mapped buffer or reads pixels back.
  const capture=options.has('capture');
  const samples=capture?Math.min(300,Math.max(0,parseInt(options.get('samples'),10)||0)):0;
  let canopy,last,raf,readback,row;

  state.frames=0;
  let off='',ungraded;
  function draw(t,phase=state.frames,history=temporal){
    if(state.fallingBack)return;
    if(last!==undefined&&last!==t)player.tick(Math.min(.1,(t-last)/1000));
    last=t;player.camera(camera,true);
    dome.position.copy(camera.position);
    if(!capture)shaders.clock.value=t*.001;
    const jitter=[[0,0],[.125,-.375],[-.125,.375],[.375,.125],[-.375,-.125]][phase%5];
    camera.projectionMatrix.elements[8]+=2*jitter[0]/rt.width;
    camera.projectionMatrix.elements[9]+=2*jitter[1]/rt.height;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setRenderTarget(rt);
    canopy.update(camera);
    renderer.render(scene,camera);
    const color=renderer.backend.get(rt.texture).texture;
    const depth=renderer.backend.get(rt.depthTexture).texture;
    const encoder=device.createCommandEncoder();
    const view={camera,color,depth,settle:capture};
    district.encode(encoder,view);
    chairs.encode(encoder,view);
    for(const batch of patches)batch.encode(encoder,view);
    splats.encode(encoder,{camera,color,depth});
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    inv.copy(vp).invert();reproject.multiplyMatrices(previous,inv);previous.copy(vp);
    const reflections=tracer.encode(encoder,{depth,inverseViewProjection:inv,cameraPosition:camera.position,waterHeight:0});
    const shaded=ao&&off!=='ao'?ao.encode(encoder,view):color;
    const frame=history.encode(encoder,{color:shaded,depth,width,height,reprojection:reproject.elements,reset:cut,reflections});
    const output=context.getCurrentTexture();
    (off==='grade'?ungraded:present)(encoder,output,frame);
    if(capture&&state.frames===1){
      row=Math.ceil(width/64)*256;
      readback=device.createBuffer({size:row*height,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
      encoder.copyTextureToBuffer({texture:output},{buffer:readback,bytesPerRow:row},[width,height])
    }
    device.queue.submit([encoder.finish()]);
    cut=false;state.frames++;
    if(state.ready&&!capture)raf=requestAnimationFrame(loop)
  }
  function loop(t){try{draw(t)}catch(e){fallback(e)}}
  addEventListener('resize',resize);
  addEventListener('keydown',e=>{
    if(e.repeat)return;
    if(e.code==='KeyR'){reset();cut=true;return}
    if(e.code==='Space')player.jump();
    player.keys.add(e.code)
  });
  addEventListener('keyup',e=>player.keys.delete(e.code));
  addEventListener('blur',()=>player.stop());
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
    if(canvas.hasPointerCapture(e.pointerId))player.turnView(e.movementX*.17,-e.movementY*.17)
  };
  addEventListener('pagehide',e=>{
    if(e.persisted)return;
    closing=true;
    canopy?.dispose();district.dispose();
    for(const batch of patches)batch.dispose();
    cancelAnimationFrame(raf);chairs.dispose();temporal.dispose();tracer.dispose();ao?.dispose();
    splats.dispose();palette.dispose();sky.dispose();shaders.waves.dispose();
    rt.dispose();map.dispose();renderer.dispose();device.destroy()
  },{once:true});
  status.textContent="First frame";
  renderer.render(scene,camera);
  await device.queue.onSubmittedWorkDone();
  canopy=forestCuller(renderer,trees);
  status.textContent="Raster ready";
  draw(performance.now());
  await device.queue.onSubmittedWorkDone();
  status.textContent="Compute ready";
  if(capture){
    state.firstFrameMs=performance.now();
    const info=adapter.info;
    state.adapter=info&&[info.vendor,info.architecture,info.device,info.description].join(' ');
    state.timings=[];
    state.chairs=await chairs.stats();
    state.ground=await Promise.all(patches.map(async b=>({name:b.name,...await b.stats()})));
    draw(performance.now());
    await readback.mapAsync(GPUMapMode.READ);
    const pixels=new Uint8Array(readback.getMappedRange());
    const image=new ImageData(width,height);
    for(let y=0;y<height;y++)image.data.set(pixels.subarray(y*row,y*row+width*4),y*width*4);
    if(navigator.gpu.getPreferredCanvasFormat()==='bgra8unorm'){
      const a=image.data;
      for(let i=0;i<a.length;i+=4){const b=a[i];a[i]=a[i+2];a[i+2]=b}
    }
    readback.unmap();readback.destroy();
    const snapshot=document.createElement('canvas');
    snapshot.width=width;snapshot.height=height;
    snapshot.getContext('2d').putImageData(image,0,0);
    state.capture=snapshot.toDataURL();
    // Capture remains at the original pose. Replay a fixed 24-degree pan
    // after two unmeasured settling frames, waiting for each submission.
    if(matrix){
      const {measureMatrix}=await import('./matrix.js');
      // Hold cached shadows fixed. Time the steady-state shading change only.
      const ordinary=grove(w,nearby,shaders);
      scene.add(ordinary);
      ungraded=await presenter(device,false);
      const histories=new Map(),prior=new T.Matrix4();
      let pose;
      state.matrix=await measureMatrix(samples,async(i,mode)=>{
        if(i!==pose){pose=i;prior.copy(previous)}
        previous.copy(prior);
        if(!histories.has(mode))histories.set(mode,new TemporalUpscaler(device));
        cut=i===-2;
        off=mode;
        localTrees.visible=off!=='ez';ordinary.visible=!localTrees.visible;
        for(const [mesh,base,full] of swaps)mesh.material=off==='pbr'?base:full;
        s.yaw=341+24*Math.max(0,i)/Math.max(1,samples-1);
        const start=performance.now();
        draw(last,i+2,histories.get(mode));
        const submission=performance.now()-start;
        await device.queue.onSubmittedWorkDone();
        return {submission,latency:performance.now()-start}
      });
      for(const history of histories.values())history.dispose()
    }else for(let i=-2;samples&&i<samples;i++){
      s.yaw=341+24*Math.max(0,i)/Math.max(1,samples-1);
      const start=performance.now();
      draw(last);
      const submission=performance.now()-start;
      await device.queue.onSubmittedWorkDone();
      if(i>=0)state.timings.push({submission,latency:performance.now()-start})
    }
  }else raf=requestAnimationFrame(loop);
  state.ready=true;

  status.textContent='WASD to walk · Drag to look · Shift to run · R to reset';
  return {splats}
}
