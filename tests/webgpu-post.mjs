// Controlled, paired pixels for the actual WebGL and WebGPU Optics.
// Keep the camera, colors and depth discontinuities identical. Exercise
// history, cuts, receiver weights, lens, rooms, resize and 4x MSAA.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--enable-unsafe-webgpu',
    '--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']
});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,1200));console.log(errors.at(-1))}});
  await page.route('http://localhost/**',r=>{
    const p=new URL(r.request().url()).pathname;
    if(p==='/')return r.fulfill({contentType:'text/html',body:`<script type="importmap">{"imports":{
      "three":"/node_modules/three/build/three.module.js",
      "three/webgpu":"/node_modules/three/build/three.webgpu.js",
      "three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`});
    if(p==='/tests/webgpu-ray-fixture.mjs'||/^\/src\/[\w/-]+\.(js|json)$/.test(p)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(p)
      ||p==='/devtool/perf/enabled.js')return r.fulfill({path:'.'+p,contentType:p.endsWith('.json')?'application/json':'text/javascript'});
    console.log('unexpected module',p);
    return r.abort()
  });
  await page.goto('http://localhost/');
  const results=await page.evaluate(async()=>{
    const gl=await import('three'),gpu=await import('three/webgpu');
    const {Optics:WebGL}=await import('/src/optics.js'),{Optics:WebGPU}=await import('/src/webgpu/game-optics.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.addEventListener('uncapturederror',e=>console.error(e.error.message));
    const starts={};
    for(const key of ['createComputePipelineAsync','createRenderPipelineAsync']){
      const create=device[key].bind(device);
      device[key]=descriptor=>{
        const name=descriptor.label;
        starts[name]=(starts[name]??0)+1;
        return create(descriptor)
      }
    }
    const {rayFixture}=await import('/tests/webgpu-ray-fixture.mjs');
    const {buildField}=await import('/src/ray-bvh.js');
    const w=128,h=80;
    async function setup(T,native){
      const canvas=document.createElement('canvas');
      const renderer=native?new gpu.WebGPURenderer({canvas,device,alpha:false}):new gl.WebGLRenderer({canvas,alpha:false,preserveDrawingBuffer:true});
      if(native){await renderer.init();renderer.outputColorSpace=gpu.LinearSRGBColorSpace}
      renderer.setSize(w,h);
      const camera=new T.PerspectiveCamera(64,w/h,.065,11200);
      if(native)camera.coordinateSystem=T.WebGPUCoordinateSystem;
      camera.updateProjectionMatrix();
      const scene=new T.Scene(),near=new T.Scene();
      const box=(x,y,z,dx,dy,dz,r,g,b,a)=>{
        const shape=new T.BoxGeometry(dx,dy,dz);
        const paint=new T.MeshBasicMaterial({color:new T.Color(r,g,b),opacity:a,transparent:true,
          blending:T.NoBlending});
        const m=new T.Mesh(shape,paint);
        m.position.set(x,y,z);
        scene.add(m)
      };
      box(0,0,-6,25,15,.1,.79,.86,.97,1);
      box(.8,-1.9,-3,7,2,3,.24,.434,.16,.208);
      box(-.65,-.59,-2,1.21,1.2,.06,.34,.293,.25,1);
      box(.42,.22,-2.7,.69,1.7,.14,.95,.807,.572,1);
      box(.84,-.58,-2.18,.8,.56,.13,.212,.294,.41,.111);
      const depth=new T.DepthTexture(64,64,T.UnsignedIntType);
      depth.compareFunction=T.LessEqualCompare;
      depth.magFilter=depth.minFilter=T.LinearFilter;
      const target=new T.RenderTarget(64,64,{depthTexture:depth});
      const sun=new T.Vector3(-.435,.7,-.87).normalize();
      const matrix=new T.Matrix4().makeScale(.1,.1,.1);
      if(native)matrix.elements[14]=.5,matrix.elements[10]=.05;
      const u={sun,sunVP:matrix,shadows:depth,palette:null,keyLight:new T.Vector4(0,0,.22,0),
        climate:new T.Vector4(),rayViewport:new T.Vector4(),rayReflection:null,rayHeader:new T.Vector4(),rayAtlas:null,rayMoving:new T.Vector2()};
      const light={sun,afternoon:false,u:Object.fromEntries(Object.entries(u).map(([k,value])=>[k,{value}]))};
      const optics=new (native?WebGPU:WebGL)(renderer,sun,true,false,light);
      optics.u.exposure.value=1.173;
      const palette=light.u.palette.value=new T.DataArrayTexture(new Uint8Array(76*4).fill(161),1,1,76);
      palette.needsUpdate=true;
      const atlas=rayFixture(T,light.u,buildField);
      const end=light.u.rayHeader.value.x;
      light.u.rayHeader.value.x=0;
      renderer.setRenderTarget(target);
      renderer.render(near,camera);
      renderer.setRenderTarget(null);
      return async({q,x=0,inRoom=false,late=false,photo=false,lens=false,msaa=false,resize=false,rays=false,generation=1})=>{
        light.u.rayHeader.value.x=rays?end:0;
        atlas.userData.generation=generation;
        const width=resize?96:w,height=resize?64:h;
        if(canvas.width!==width)renderer.setSize(width,height);
        camera.aspect=width/height;
        camera.position.x=x;
        camera.updateProjectionMatrix();camera.updateMatrixWorld();
        const projection=camera.projectionMatrix.clone();
        light.afternoon=late;
        optics.software=!msaa;
        optics.lens=lens?{x:.27,y:.53}:null;
        optics.capturing=photo;
        if(native){
          optics.targets(width,height,photo?2:q,inRoom);
          const run=()=>Promise.all([optics.post.warmup(optics.samples,lens),
            ...(rays?[optics.rays.warmup(),optics.reflections.warmup()]:[])]);
          await Promise.all([run(),run()]);
          if(rays&&(!optics.rays.filter||!optics.rays.trace||!optics.reflections.pipeline))
            throw Error('Missing async ray pipelines');
          if(!optics.post.passes.has(optics.post.resolveKey))throw Error('Missing async post pipeline')
        }
        if(inRoom)optics.renderInterior(scene,camera,q);
        else if(photo)optics.photograph(scene,camera,12);
        else optics.render(scene,camera,12,q);
        if(!camera.projectionMatrix.equals(projection))throw Error('projection jitter leaked');
        if(native)await device.queue.onSubmittedWorkDone();
        const paint=document.createElement('canvas');
        paint.width=width;paint.height=height;
        const ctx=paint.getContext('2d',{willReadFrequently:true,alpha:false});
        ctx.drawImage(canvas,0,0);
        const data=ctx.getImageData(0,0,width,height).data;
        let lightData;
        if(rays){
          const smooth=optics.rays.targets[2];
          const width=smooth.width,height=smooth.height,bytes=width*height*4;
          lightData=new Uint8Array(bytes);
          if(native){
            const stride=Math.ceil(width/64)*256;
            const buffer=device.createBuffer({size:stride*height,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
            const encoder=device.createCommandEncoder();
            encoder.copyTextureToBuffer({texture:smooth},{buffer,bytesPerRow:stride},[width,height]);
            device.queue.submit([encoder.finish()]);
            await buffer.mapAsync(GPUMapMode.READ);
            const source=new Uint8Array(buffer.getMappedRange());
            for(let row=0;row<height;row++)lightData.set(source.subarray(row*stride,row*stride+width*4),row*width*4);
            buffer.unmap();buffer.destroy()
          }else renderer.readRenderTargetPixels(smooth,0,0,width,height,lightData)
        }
        return {data,lightData,age:optics.rays.frames,allocated:!!optics.rays.targets,samples:optics.samples,mix:optics.u.historyMix.value}
      }
    }
    const a=await setup(gl,false),b=await setup(gpu,true),rows=[];
    for(const control of [{q:0},{q:0,x:.02},{q:1},{q:1,x:.02},{q:1,x:.09},{q:2,late:true},
      {q:2,late:true,lens:true},{q:2,late:true,photo:true,lens:true},{q:1,resize:true},
      {q:1,inRoom:true,resize:true,x:3},{q:1,inRoom:true,x:3},{q:1,inRoom:true,x:3.02},
      {q:2,msaa:true},{q:2,msaa:true,x:.02},{q:0},
      {q:0,rays:true},{q:0,rays:true,x:.033},{q:1,rays:true,x:.04},{q:1,rays:true,generation:2},
      {q:2,rays:true,photo:true,late:true},{q:2,rays:true,msaa:true,resize:true},{q:1}]){
      const ref=await a(control),test=await b(control);
      let total=0,signal=0,rms=0,count=0;
      for(let i=0;i<ref.data.length;i++)if(i%4!==3){
        const d=test.data[i]-ref.data[i];
        total+=Math.abs(d);
        signal+=test.data[i];
        rms+=d*d;count++
      }
      let rayError=0,energy=0;
      if(test.allocated!==ref.allocated||test.age!==ref.age)throw Error('Ray target lifetime or history mismatch');
      if(control.rays){
        if(ref.lightData.length!==test.lightData.length)throw Error('Ray budget mismatch');
        for(let i=0;i<ref.lightData.length;i++)if(i%4!==3){
          rayError+=Math.abs(test.lightData[i]-ref.lightData[i]);
          energy+=Math.abs(test.lightData[i]-128)
        }
        energy/=test.lightData.length*.75;
        rayError/=test.lightData.length*.75
      }
      rows.push({control,energy,rayError,mae:total/count,rms:Math.sqrt(rms/count),mean:signal/count,
        history:[ref.mix,test.mix],samples:[ref.samples,test.samples]})
    }
    for(const name of ['Trace short secondary rays','Filter indirect light','Trace campus reflections',
      'Resolve camera depth','Lens','Sharpen'])if(starts[name]!==1)throw Error('Unexpected compile '+name+' '+starts[name]);
    return rows
  });
  console.table(results.map(({control,mae,rms,mean,history,samples,rayError,energy})=>({case:JSON.stringify(control),rayError:rayError.toFixed(3),energy:energy.toFixed(3),mae:mae.toFixed(3),rms:rms.toFixed(3),mean:mean.toFixed(3),mix:history.join('/'),samples:samples.join('/')})));
  assert.deepEqual(errors,[]);
  for(const row of results){
    assert.deepEqual(row.history[0],row.history[1]);
    if(row.control.rays)assert(row.energy>.5&&row.rayError<2,JSON.stringify(row));
    assert(row.mean>12&&row.mean<250);
    assert(row.mae<1.5,JSON.stringify(row));
    assert(row.rms<6,JSON.stringify(row))
  }
}finally{await browser.close()}
