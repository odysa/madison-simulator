// Opt-in WebGPU conformance smoke. Uses real GPU commands and texture readback.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chair} from '../src/terrace-seats.js';
import {Batch} from '../src/mesh.js';
const seat=new Batch();
chair(seat,0xffba06,0,true);
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--no-sandbox','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',route=>{
    const path=new URL(route.request().url()).pathname;
    return ['/src/webgpu/temporal.js','/src/webgpu/temporal-bvh.js','/src/ray-bvh.js',
      '/node_modules/three/build/three.core.js','/node_modules/three/build/three.module.js'].includes(path)?
      route.fulfill({path:'.'+path,contentType:'text/javascript'}):
      route.fulfill({body:'<main></main>',contentType:'text/html'})
  });
  await page.goto('http://localhost/');
  const results=await page.evaluate(async geometry=>{
    const {TemporalUpscaler}=await import('/src/webgpu/temporal.js');
    const adapter=await navigator.gpu?.requestAdapter();
    if(!adapter)throw Error('WebGPU adapter unavailable');
    const d=await adapter.requestDevice();
    d.pushErrorScope('validation');
    const checks=[];
    function near(actual,expected,label,epsilon=.005){
      if(!Number.isFinite(actual)||Math.abs(actual-expected)>epsilon)
        throw Error(label+' expected '+expected+' got '+actual);
      checks.push(label)
    }
    function tex(w,h,format='rgba8unorm'){
      return d.createTexture({size:[w,h],format,usage:GPUTextureUsage.TEXTURE_BINDING|
        (format.startsWith('depth')?GPUTextureUsage.RENDER_ATTACHMENT:GPUTextureUsage.COPY_DST)})
    }
    function flat(t,z){
      if(t.format.startsWith('depth')){
        const encoder=d.createCommandEncoder();
        encoder.beginRenderPass({colorAttachments:[],depthStencilAttachment:{
          view:t.createView(),depthLoadOp:'clear',depthClearValue:z,depthStoreOp:'store'
        }}).end();
        d.queue.submit([encoder.finish()])
      }else d.queue.writeTexture({texture:t},new Float32Array(t.width*t.height).fill(z),
        {bytesPerRow:t.width*4},[t.width,t.height])
    }
    function fill(t,fn){
      const bytes=new Uint8Array(t.width*t.height*4);
      for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++){
        const r=fn(x,y);bytes.set([r,r,r,255],4*(y*t.width+x))
      }
      d.queue.writeTexture({texture:t},bytes,{bytesPerRow:t.width*4},[t.width,t.height])
    }
    async function pixel(t,x,y){
      const b=d.createBuffer({size:256,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
      const encoder=d.createCommandEncoder();
      encoder.copyTextureToBuffer({texture:t,origin:[x,y]},{buffer:b,bytesPerRow:256},[1,1]);
      d.queue.submit([encoder.finish()]);
      await b.mapAsync(GPUMapMode.READ);
      const error=await d.popErrorScope();
      if(error)throw Error(error.message);
      d.pushErrorScope('validation');
      const v=new DataView(b.getMappedRange());
      const values=[0,2,4,6].map(i=>v.getFloat16(i,true));
      b.unmap();b.destroy();return values
    }
    const temporal=new TemporalUpscaler(d);
    const color=tex(5,3),depth=tex(5,3,'depth32float'),reflections=tex(5,3);
    const frame=(options={})=>{
      const encoder=d.createCommandEncoder();
      const out=temporal.encode(encoder,{color,depth,reflections,historyWeight:.75,...options});
      d.queue.submit([encoder.finish()]);return out
    };
    flat(depth,.5);
    fill(color,()=>204);fill(reflections,()=>255);
    const a=frame();
    near((await pixel(a.color,2,1))[0],.8,'initial color');
    near((await pixel(a.motion,2,1))[3],0,'cold start');
    fill(color,x=>x===2?51:255);fill(reflections,x=>x===2?51:102);
    const b=frame();
    near((await pixel(b.color,2,1))[0],.65,'valid history');
    near((await pixel(b.reflections,2,1))[0],.35,'reflection clip');
    flat(depth,.81);
    const c=frame();
    near((await pixel(c.color,2,1))[0],.2,'depth rejection');
    near((await pixel(c.reflections,2,1))[0],.2,'reflection rejection');
    if(a.color!==c.color||a.color===b.color)throw Error('Expected two alternating history buffers');
    const reprojection=[1,0,0,0,0,1,0,0,0,0,1,0,.4,0,0,1];
    const moved=frame({reprojection});
    near((await pixel(moved.motion,2,1))[0],.2,'motion in UV');
    near((await pixel(moved.color,2,1))[0],.8,'camera reprojection');
    near((await pixel(moved.motion,4,1))[3],0,'viewport rejection');
    const big=frame({width:11,height:7});
    near((await pixel(big.color,5,3))[0],.2,'odd-sized upscale');
    near((await pixel(big.motion,5,3))[3],0,'resize reset');
    near((await pixel(big.color,4,3))[0],.2+.8*5/11,'subpixel reconstruction');
    near((await pixel(big.color,10,6))[0],1,'last pixel');
    temporal.reset();
    const clear=frame({width:11,height:7});
    near((await pixel(clear.motion,5,3))[3],0,'explicit camera cut');
    const raw=tex(5,3,'r32float'),objectMotion=tex(5,3,'rgba32float');
    flat(raw,.4);
    const vectors=new Float32Array(5*3*4);
    vectors.set([-.2,0,.4,1],4*7);
    d.queue.writeTexture({texture:objectMotion},vectors,{bytesPerRow:80},[5,3]);
    const obj=frame({depth:raw,reflections:null,objectMotion});
    near((await pixel(obj.motion,2,1))[0],-.2,'object motion');
    const {ReflectionTracer}=await import('/src/webgpu/temporal-bvh.js');
    const T=await import('/node_modules/three/build/three.module.js');
    const tracer=new ReflectionTracer(d);
    const far=new T.Mesh(new T.BoxGeometry(.8,.8,.5),new T.MeshBasicMaterial({color:0xff0000}));
    const nearBox=new T.Mesh(new T.BoxGeometry(.4,.4,.3),new T.MeshBasicMaterial({color:0x00ff00}));
    far.position.z=-2;nearBox.position.z=-1;
    // The camera sees a flat mirror at z=.5. Both boxes are behind it.
    const cameraPosition=new T.Vector3(0,0,0);
    const inverseViewProjection=new T.Matrix4();
    const count=tracer.setMeshes([far,nearBox],cameraPosition);
    near(count,24,'indexed triangle upload');
    flat(depth,.5);
    const trace=(options={})=>{
      const encoder=d.createCommandEncoder();
      const rays=tracer.encode(encoder,{depth,cameraPosition,inverseViewProjection,...options});
      d.queue.submit([encoder.finish()]);return rays
    };
    const rays=trace();
    near((await pixel(rays,2,1))[1],1,'nearest reflected hit');
    near((await pixel(rays,0,1))[3],0,'miss');
    near((await pixel(trace({maxDistance:.1}),2,1))[3],0,'distance cap');
    const normals=tex(5,3,'rgba32float');
    const normalData=new Float32Array(5*3*4);
    normalData.set([0,0,1,1],4*7);
    d.queue.writeTexture({texture:normals},normalData,{bytesPerRow:80},[5,3]);
    near((await pixel(trace({normal:normals}),2,1))[1],1,'provided surface normal');
    near((await pixel(trace({waterHeight:4}),2,1))[3],0,'water plane exclusion');
    flat(raw,.5);
    near((await pixel(trace({depth:raw}),2,1))[1],1,'float depth tracing');
    const combined=frame({reflections:trace()});
    near((await pixel(combined.reflections,2,1))[1],1,'BVH to temporal resolve');
    // Reflect a real Memorial Union Terrace chair, looking down on its seat.
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(geometry.pos,3));
    g.setAttribute('tint',new T.Float32BufferAttribute(geometry.col,3));
    g.setIndex(geometry.idx);
    const chairMesh=new T.Mesh(g);
    chairMesh.rotation.x=-Math.PI/2;
    chairMesh.position.set(.02,.02,-1);
    const triangles=tracer.setMeshes([chairMesh],cameraPosition);
    if(triangles<500)throw Error('Missing Terrace geometry');
    const yellow=await pixel(trace(),2,1);
    near(yellow[3],1,'Terrace chair hit');
    near(yellow[0],1,'Terrace seat red',.1);
    near(yellow[2],6/255,'Terrace seat blue');
    tracer.setMeshes([],cameraPosition);
    near((await pixel(trace(),2,1))[3],0,'empty BVH clears hits');
    tracer.dispose();
    temporal.dispose();
    const error=await d.popErrorScope();
    if(error)throw Error(error.message);
    d.destroy();return checks
  },{pos:seat.pos,col:seat.col,idx:seat.idx});
  assert(results.length>=27);
  console.log('WebGPU temporal checks passed',results)
}finally{await browser.close()}
