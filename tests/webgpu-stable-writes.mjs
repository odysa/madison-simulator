// Track the real, versioned sign and garden buffers submitted on two
// successive views. Compare the CPU data after an LOD or district change.
import {launch,actorPage} from './webgpu-actor-driver.mjs';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  const {page,errors}=await actorPage(browser);
  const values=await page.evaluate(async()=>{
    const T=await import('three/webgpu');
    const {Wayfinding}=await import('/src/wayfinding.js');
    const {Planting}=await import('/src/terrace-botany.js');
    const {prepareGeometry}=await import('/src/webgpu/game-materials.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const r=new T.WebGPURenderer({device});
    await r.init();
    const target=new T.RenderTarget(96,64),scene=new T.Scene();
    const cam=new T.PerspectiveCamera(65,1.5,.1,90);
    cam.position.set(41,5,36);cam.lookAt(41,1,30);
    const signs=new Wayfinding(scene,{altitude:()=>0,circle(){}},{u:{}});
    signs.update(41,31);
    const plot=new Planting(),garden=new T.Group();
    plot.boughs.box(0,0,0,1,1,1,0x614837);
    for(let i=0;i<9;i++){
      plot.flower(41+i*3,1,30,.31,.5,.1,0xffb640,()=>.6);
      plot.grass(40+i,1,30,.2,.4,.6)
    }
    const steps=plot.grow(garden,{u:{},software:false});
    let result=steps.next();
    while(!result.done)result=steps.next();
    const plant=result.value;
    scene.add(garden);
    const objects=[signs.mesh,...garden.children.filter(m=>m.isInstancedMesh&&m.layers.test(cam.layers))];
    const originals=objects.map(o=>o.material);
    const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
    const buffers=new Map();
    const watched=[signs.mesh.geometry.index,...objects.slice(1).map(o=>o.instanceMatrix)];
    for(const o of objects){
      o.material=material;
      o.frustumCulled=false
    }
    garden.children[0].visible=false;
    r.setRenderTarget(target);
    const draw=()=>r.render(scene,cam);
    draw();
    for(const [i,a] of watched.entries()){
      const buffer=r.backend.get(a).buffer;
      if(!buffer)throw Error('No GPU buffer for '+objects[i].name);
      buffers.set(buffer,i)
    }
    const write=device.queue.writeBuffer.bind(device.queue);
    let calls=0,bytes=0;
    device.queue.writeBuffer=(buffer,offset,data,start=0,size)=>{
      if(buffers.has(buffer)){
        calls++;
        bytes+=(size??data.length-start)*(data.BYTES_PER_ELEMENT??1)
      }
      write(buffer,offset,data,start,size)
    };
    const measure=()=>{calls=bytes=0;draw();draw();return {calls,bytes}};
    const before=measure();
    for(const [i,mesh] of objects.entries()){
      mesh.material=originals[i];
      prepareGeometry(mesh.geometry,mesh);
      mesh.material=material
    }
    const after=measure();
    const prior=watched.map(a=>a.version);
    signs.update(318,243);
    plant(64,30);
    const changed=measure();
    const stable=measure();
    let updates=0;
    for(const [buffer,i] of buffers){
      const a=watched[i];
      if(a.version===prior[i]||!objects[i].visible)continue;
      const read=device.createBuffer({size:buffer.size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      const encoder=device.createCommandEncoder();
      encoder.copyBufferToBuffer(buffer,0,read,0,buffer.size);
      device.queue.submit([encoder.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      const gpu=new a.array.constructor(read.getMappedRange());
      if(!a.array.every((v,i)=>v===gpu[i]))throw Error('GPU data stale for '+objects[i].name);
      read.unmap();read.destroy();updates++
    }
    const validation=await device.popErrorScope();
    return {before,after,changed,stable,updates,error:validation?.message}
  });
  console.log(values);
  assert.deepEqual(errors,[]);
  assert.equal(values.error,undefined);
  assert(values.before.bytes>0&&values.updates>1&&values.changed.calls===values.updates);
  for(const v of [values.after,values.stable])assert.deepEqual(v,{calls:0,bytes:0})
}finally{await browser.close()}
