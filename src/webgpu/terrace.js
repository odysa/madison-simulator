import {loadPalette} from '../light.js';
import {districtBatch} from './district.js';
import {groundBatches} from './ground-batches.js';
import {forest,grove,prepareForest,forestCuller} from './forest.js';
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
  const [w,map,present,palette]=await Promise.all([readCampus(),paving(renderer),presenter(device),
    loadPalette(false,false,null,true)]);
  w.setPiers(true);w.texturedShore=true;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.065,11200);
  camera.coordinateSystem=T.WebGPUCoordinateSystem;
  const s={mode:'walk'},player=new Player(w,s,{step(){},ring(){}},()=>{});
  const reset=()=>player.relocate({x:41.15,z:30.75,yaw:341,pitch:-7});
  const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{}};
  status.textContent="Building Terrace";
  const terrace=new Terrace(scene,w,light);
  const chairs=createCullingBatch(device,{...terraceChairBatch(w.terraceSeats),
    format:'rgba16float',depthFormat:'depth32float'});
  // Table geometry still comes from the game. The indirect pass owns seats.
  for(const set of w.terraceSeats)set.seats=[];
  terrace.update(41,30);
  const lake=new Lake(scene,w,light);
  reset();player.camera(camera,true);lake.update(12,camera);
  const sky=palette.userData.skies;
  const shaders=materials(map,sky,palette),opaque=[];
  scene.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.geometry.attributes.tint||/contacts|shadows/i.test(o.name)){
      o.visible=false;
      return
    }
    o.material=o.material===light.plants?shaders.leaves:o.material===terrace.paint?shaders.paint:
      o.name==='Granite seating steps and level promenades'?shaders.stone:shaders.solid;
    o.onBeforeRender=o.onAfterRender=()=>{};
    o.castShadow=o.receiveShadow=true;
    if(o.visible)opaque.push(o)
  });
  site(scene,w,shaders);
  const nearby=w.trees.filter(([x,z])=>(x-41)**2+(z-30)**2<42**2);
  scene.add(grove(w,nearby,shaders));
  const trees=await forest(w,null,nearby);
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
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
  renderer.shadowMap.enabled=true;
  scene.add(sun,sun.target,new T.HemisphereLight(0xeaf4ff,0xe5c292,1.2));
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
  const capture=new URLSearchParams(location.search).has('capture');
  let canopy,last,raf,readback,row;

  state.frames=0;
  function draw(t){
    if(state.fallingBack)return;
    if(last!==undefined)player.tick(Math.min(.1,(t-last)/1000));
    last=t;player.camera(camera,true);
    dome.position.copy(camera.position);
    if(!capture)shaders.clock.value=t*.001;
    const jitter=[[0,0],[.125,-.375],[-.125,.375],[.375,.125],[-.375,-.125]][state.frames%5];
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
    const frame=temporal.encode(encoder,{color,depth,width,height,reprojection:reproject.elements,reset:cut,reflections});
    const output=context.getCurrentTexture();
    present(encoder,output,frame);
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
    cancelAnimationFrame(raf);chairs.dispose();temporal.dispose();tracer.dispose();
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
    state.capture=snapshot.toDataURL()
  }else raf=requestAnimationFrame(loop);
  state.ready=true;

  status.textContent='WASD to walk · Drag to look · Shift to run · R to reset';
  return {splats}
}
