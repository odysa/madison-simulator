// CPU camera selection and CPU update ranges should reach the GPU once, even
// if the primary and reflected views submit the same unchanged patch.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage(),errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.webgpu.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const report=await page.evaluate(async()=>{
    const T=await import('three/webgpu');
    const {attribute,positionGeometry,vec3}=await import('three/tsl');
    const {prepareGeometry}=await import('/src/webgpu/game-materials.js');
    const {uploadInstances}=await import('/src/foliage-upload.js');
    const {Litter}=await import('/src/leaf-fall.js');
    const {GroundView,patchView}=await import('/src/ground-view.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const renderer=new T.WebGPURenderer({device});
    await renderer.init();
    const scene=new T.Scene(),target=new T.RenderTarget(96,64),camera=new T.PerspectiveCamera(72,1.5,.1,100);
    camera.coordinateSystem=T.WebGPUCoordinateSystem;
    camera.updateProjectionMatrix();
    camera.position.set(0,3,3);camera.lookAt(0,1,0);camera.updateMatrixWorld();
    renderer.setRenderTarget(target);
    const read=async buffer=>{
      const out=device.createBuffer({size:buffer.size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      const encoder=device.createCommandEncoder();
      encoder.copyBufferToBuffer(buffer,0,out,0,buffer.size);
      device.queue.submit([encoder.finish()]);await out.mapAsync(GPUMapMode.READ);
      const values=new Float32Array(out.getMappedRange().slice(0));
      out.unmap();out.destroy();return values
    };
    const gpu=a=>renderer.backend.get(a).buffer;
    const write=device.queue.writeBuffer.bind(device.queue);
    let calls=0,bytes=0;
    const watched=new Set();
    device.queue.writeBuffer=(buffer,offset,source,start=0,length)=>{
      if(watched.has(buffer)||buffer.label==='Leaf view'){
        calls++;bytes+=(length??(source.length-start))*(source.BYTES_PER_ELEMENT??1)
      }
      write(buffer,offset,source,start,length)
    };
    const shared=new T.BoxGeometry(.1,.1,.1),count=196;
    const leaf=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
    leaf.positionNode=positionGeometry.mul(.14).xzy.add(attribute('leafOrigin','vec4').xyz);
    leaf.colorNode=attribute('leafColor','vec4').rgb;
    const pool=new Litter();
    for(let i=0;i<1400;i++)pool.add({altitude:()=>1},-4+(i%40)*.2,-6+Math.floor(i/40)*.2,.3,.15,0xa45000);
    const pair=pool.draw({blade:leaf,shadow:leaf},-4,-6,8,2);
    pair.userData.detail(0,0);
    pair.userData.patch=patchView(pair,1,2);
    scene.add(pair);
    const m=new T.MeshBasicNodeMaterial(),shoot=new T.BoxGeometry(.1,.1,.1);
    shoot.setAttribute('hinge',shoot.attributes.position.clone());
    const attrs=[pair.children[0].geometry.attributes.leafOrigin.data];
    const meshes=[];
    for(const g of [shared,shared,shoot]){
      const o=new T.InstancedMesh(g,m,count);
      for(let i=0;i<count;i++)o.setColorAt(i,new T.Color(.4,.8,.6));
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if(g===shoot)o.userData.shootRange=0;
      else o.userData.patch=patchView(o,2,2);
      meshes.push(o);scene.add(o);attrs.push(o.instanceMatrix,o.instanceColor)
    }
    // Before and after use exactly the same Three renderer and cached buffers.
    const draw=()=>renderer.render(scene,camera);
    draw();
    for(const a of attrs){
      const buffer=gpu(a);
      if(!buffer)throw Error('Missing instance buffer');
      watched.add(buffer)
    }
    const measure=()=>{calls=bytes=0;draw();draw();return {calls,bytes}};
    const before=measure();
    for(const mesh of [...meshes,...pair.children])prepareGeometry(mesh.geometry,mesh);
    const after=measure();
    for(const a of attrs){
      const stride=a.stride||a.itemSize;
      a.array[5*stride]+=.01;
      uploadInstances(a,5,6)
    }
    const partial=measure();
    for(const a of attrs){
      const actual=await read(gpu(a));
      if(!a.array.every((v,i)=>v===actual[i]))throw Error('Stale instance after compaction')
    }
    const unchanged=measure();
    const unrelated=new T.InstancedMesh(shared,m,2);
    unrelated.instanceMatrix.setUsage(T.DynamicDrawUsage);
    prepareGeometry(shared,unrelated);
    if(unrelated.instanceMatrix.usage!==T.DynamicDrawUsage)throw Error('Unrelated animation changed');
    const {LeafView}=await import('/src/webgpu/game-landscape.js');
    // Record only movement uploads. Ignore the first camera's transfers
    // on both paths because storage is created lazily during setup.
    let checks=0,partialViews=0,extra=0;
    const transfers=[];
    let covered=0;
    for(const kind of [1,3]){
      const view=new LeafView(renderer.backend),cpu=new GroundView();
      const a=pool.draw({blade:leaf,shadow:leaf},-4,-6,8,2);
      const b=pool.draw({blade:leaf,shadow:leaf},-4,-6,8,2);
      const cellA=new Map([[0,a]]),cellB=new Map([[0,b]]);
      a.userData.patch=patchView(a,kind,2);
      b.userData.patch=patchView(b,kind,2);
      const ga=a.children[0].geometry,gb=b.children[0].geometry;
      const data=ga.attributes.leafOrigin.data;
      const actual=gb.attributes.leafOrigin.data;
      scene.clear();
      let cpuWrites=0,gpuWrites=0,first=true;
      prepareGeometry(gb,b.children[0]);
      scene.add(b);draw();scene.remove(b);watched.add(gpu(actual));
      for(const [x,y,z,angle,mirror] of [[0,3,14,0,false],[.9,3,1,.7,true],[.9,3,1,.7,true],
        [1,2,3,-1.03,false],[0,2,-20,0,true],[0,3,14,0,true],[0,5,2,1.4,false]]){
        camera.position.set(x,y,z);camera.rotation.set(-.2,angle,0,'YXZ');camera.updateMatrixWorld();
        a.userData.detail(x,z);b.userData.detail(x,z);
        cpu.render(cellB,camera,mirror);
        bytes=0;
        view.render(cellA,camera,mirror);
        watched.add(gpu(data));
        scene.add(a);draw();scene.remove(a);
        if(!first)gpuWrites+=bytes;
        const output=await read(gpu(data));
        const qty=gb.instanceCount;
        let rendered=ga.instanceCount;
        if(ga.indirect&&ga.instanceCount){
          const args=new Uint32Array((await read(gpu(ga.indirect))).buffer);
          rendered=args[1];
          for(const i of [1,6,11])if(args[i]!==rendered||rendered<qty)throw Error('Counts '+qty+' '+args);
          partialViews++
        }else if(ga.instanceCount!==qty)throw Error('Full or empty mismatch');
        // Every CPU-visible record must appear in order. An outward f32
        // guard may keep an extra offscreen leaf right on a padded plane.
        let next=0;
        for(let j=0;j<rendered;j++){
          const record=output.subarray(j*16,j*16+16);
          if(next<qty&&record.every((v,k)=>actual.array[next*16+k]===v)){next++;continue}
          const [x,y,z]=record;
          if(!cpu.sees(x,y,z,.67+.75+.0041,kind===1?Infinity:(9.56+.75+.0011)**2))throw Error('Unexpected survivor');
          extra++
        }
        if(next!==qty)throw Error('Order mismatch');
        checks+=qty;
        const img=await renderer.readRenderTargetPixelsAsync(target,0,0,96,64);
        bytes=0;
        scene.add(b);draw();scene.remove(b);
        if(!first)cpuWrites+=bytes;
        first=false;
        const ref=await renderer.readRenderTargetPixelsAsync(target,0,0,96,64);
        covered+=img.filter((v,i)=>v!==0&&i%4!==3).length;
        if(!img.every((v,i)=>v===ref[i]))throw Error('Image mismatch')
      }
      transfers.push({kind,cpuWrites,gpuWrites});
      ga.dispose();gb.dispose();await Promise.resolve();
    }
    const validation=await device.popErrorScope();
    return {before,after,partial,unchanged,checks,partialViews,extra,covered,transfers,validation:validation?.message}
  });
  console.log(report);
  assert.deepEqual(errors,[]);
  assert.equal(report.validation,undefined);
  assert.ok(report.checks>1000&&report.partialViews>=3&&report.covered>100);
  for(const b of report.transfers)assert.ok(b.cpuWrites>b.gpuWrites&&b.gpuWrites>0);
  assert.ok(report.before.bytes>0);
  assert.equal(report.after.bytes,0);
  assert.equal(report.partial.bytes,64+3*(64+12));
  assert.equal(report.unchanged.bytes,0)
}finally{await browser.close()}
