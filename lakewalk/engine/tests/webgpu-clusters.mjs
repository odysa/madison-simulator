// Native headless pass, no WebGL render or readback. Run with CHROME=/path/to/chromium.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Street} from '../src/street.js';
import {lampCenter} from '../src/lamp-proxies.js';
import {building} from '../src/architecture.js';
import {Batch} from '../src/mesh.js';
import {registerGlazing} from '../src/building-glazing.js';
import {ClusterLight} from '../src/cluster-light.js';
const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const street=new Street(new T.Scene(),world,{u:{}});
const width=192,height=128;
function capture(x,z,yaw){
 const camera=new T.PerspectiveCamera(70,width/height,.065,500);
 camera.position.set(x,world.floor(x,z)+1.7,z);
 camera.rotation.set(-.08,-yaw*Math.PI/180,0,'YXZ');camera.updateMatrixWorld();
 const batch=new Batch();
 for(const b of world.buildings)if(Math.hypot(b.x-x,b.z-z)<64+b.r)building(batch,b,world,0);
 const mesh=registerGlazing(batch.mesh(new T.MeshBasicMaterial()),true);
 const apertures=new Map([[0,mesh.userData.apertures]]);
 const lamps=[...street.tiles.near(x,z,108)].filter(o=>o.kind==='street_lamp'||o.kind==='mall-light').map(o=>({...lampCenter(o),weight:0}));
 const c=new ClusterLight();
 c.update({q:2,world,light:{u:{twilight:{value:1}}},lampProxies:{lamps},stream:{apertures}},camera,width,height);
 return {batch,c,camera}
}
const {batch,c,camera}=capture(177,230,110);
// Add the surveyed street grade for spill receivers underneath the real
// building meshes. The test isolates deferred lighting from material shaders.
const pt=(x,z)=>[x,world.floor(x,z),z];
for(let x=108;x<246;x+=2)for(let z=162;z<298;z+=2)
 batch.quad(pt(x,z),pt(x,z+2),pt(x+2,z+2),pt(x+2,z),0x898787);
const files={position:new Float32Array(batch.pos),normal:new Float32Array(batch.ns),
 color:new Float32Array(batch.col),index:new Uint32Array(batch.idx)};
const view=Array.from(new Float32Array(camera.matrixWorld.elements));
const lens=Array.from(new Float32Array([0,5,8,9].map(i=>camera.projectionMatrix.elements[i])));
const lights=Array.from(c.values.slice(0,c.count*12));
assert(c.count>0);

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try{
const page=await browser.newPage();
page.on('console',m=>console.log(m.text()));
await page.route('http://127.0.0.1/**',r=>{
 const key=r.request().url().split('/').pop();
 if(files[key])return r.fulfill({body:Buffer.from(files[key].buffer)});
 return key.endsWith('.js')?
 r.fulfill({body:readFileSync(new URL('../src/webgpu-clusters.js',import.meta.url),'utf8'),contentType:'text/javascript'}):
 r.fulfill({body:'<!doctype html>',contentType:'text/html'})});
await page.goto('http://127.0.0.1/');
const result=await page.evaluate(async ({width,height,lights,view,lens})=>{
 const {createWebGPUClusters}=await import('/src/webgpu-clusters.js');
 const a=await navigator.gpu?.requestAdapter();
 if(!a)throw Error('WebGPU adapter unavailable');
 const device=await a.requestDevice();

 device.pushErrorScope('validation');
 const bind=await createWebGPUClusters(device);
 const buf=(size,usage)=>device.createBuffer({size,usage});
 const upload=(data,usage)=>{
   const b=buf(data.byteLength,usage|GPUBufferUsage.COPY_DST);
   device.queue.writeBuffer(b,0,data);return b
 };
 const matrix=new Float32Array(24);
 matrix.set(view);matrix.set(lens,16);
 const dimensions=new Uint32Array(matrix.buffer,80);
 dimensions.set([width,height,lights.length/12]);
 const frame=upload(matrix,GPUBufferUsage.UNIFORM);
 const emitters=buf(192*48,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST);
 device.queue.writeBuffer(emitters,0,new Float32Array(lights));
 const spill=buf(width*height*16,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC);
 const texture=format=>device.createTexture({size:[width,height],format,
   usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC});
 const surfaces=texture('rgba32float'),reflectance=texture('rgba8unorm'),depth=texture('depth24plus');
 const pass=bind({frame,lights:emitters,spill,surfaces,reflectance});
 const module=device.createShaderModule({code:`
 struct Frame {eye:mat4x4f,lens:vec4f,size:vec4u}
 @group(0) @binding(0) var<uniform> f:Frame;
 struct V {@builtin(position) clip:vec4f,@location(0) n:vec3f,@location(1) base:vec3f}
 @vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) c:vec3f)->V{
   let v=(p-f.eye[3].xyz)*mat3x3f(f.eye[0].xyz,f.eye[1].xyz,f.eye[2].xyz);
   return V(vec4f(v.xy*f.lens.xy+v.z*f.lens.zw,-v.z-.065,-v.z),n,c);
 }
 struct G {@location(0) nd:vec4f,@location(1) color:vec4f}
 @fragment fn fs(v:V)->G{return G(vec4f(normalize(v.n),1./v.clip.w),vec4f(v.base,1.));}`});
 const attrs=[0,1,2].map(shaderLocation=>({arrayStride:12,attributes:[{shaderLocation,offset:0,format:'float32x3'}]}));
 const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs',buffers:attrs},
   fragment:{module,entryPoint:'fs',targets:[{format:surfaces.format},{format:reflectance.format}]},
   depthStencil:{format:depth.format,depthCompare:'less',depthWriteEnabled:true}});
 const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:frame}}]});
 const data=await Promise.all(['position','normal','color','index'].map(async (k,i)=>
   upload(await (await fetch('/'+k)).arrayBuffer(),i===3?GPUBufferUsage.INDEX:GPUBufferUsage.VERTEX)));
 const commands=device.createCommandEncoder();
 const draw=commands.beginRenderPass({colorAttachments:[surfaces,reflectance].map(t=>({
   view:t.createView(),loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'})),
   depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}});
 draw.setPipeline(pipeline);draw.setBindGroup(0,group);
 for(let i=0;i<3;i++)draw.setVertexBuffer(i,data[i]);
 draw.setIndexBuffer(data[3],'uint32');draw.drawIndexed(data[3].size/4);draw.end();
 pass.encode(commands);
 // Only the test reads back the G-buffer, masks and finished spill.
 const staging=size=>buf(size,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);
 const copies=[surfaces,reflectance,spill,pass.bins].map((source,i)=>{
   const bytes=i?4:16;
   const dst=staging(i<2?width*height*bytes:source.size);
   if(i<2)commands.copyTextureToBuffer({texture:source},{buffer:dst,bytesPerRow:width*bytes},[width,height]);
   else commands.copyBufferToBuffer(source,0,dst,0,dst.size);
   return dst
 });
 device.queue.submit([commands.finish()]);
 const error=await device.popErrorScope();
 if(error)throw Error(error.message);
 const pixels=await Promise.all(copies.map(async(b,i)=>{
   await b.mapAsync(GPUMapMode.READ);
   const Type=[Float32Array,Uint8Array,Float32Array,Uint32Array][i];
   const values=Array.from(new Type(b.getMappedRange()));
   b.unmap();return values
 }));
 // Reuse both pipelines and bind groups. Put the same lights into the
 // highest mask bits, then switch to daylight without clearing any buffers.
 device.pushErrorScope('validation');
 const high=new Float32Array(192*12);
 high.set(lights,high.length-lights.length);
 device.queue.writeBuffer(emitters,0,high);
 for(const count of [192,0]){
   dimensions[2]=count;
   device.queue.writeBuffer(frame,0,matrix);
   const next=device.createCommandEncoder();
   pass.encode(next);
   next.copyBufferToBuffer(spill,0,copies[2],0,spill.size);
   next.copyBufferToBuffer(pass.bins,0,copies[3],0,pass.bins.size);
   device.queue.submit([next.finish()]);
   for(const i of [2,3]){
     const dst=copies[i];
     await dst.mapAsync(GPUMapMode.READ);
     if(count&&i===2&&new Float32Array(dst.getMappedRange()).some((v,k)=>v!==pixels[i][k]))
       throw Error('Light lost at high mask index');
     if(!count&&new Uint32Array(dst.getMappedRange()).some(Boolean))throw Error('Stale daytime data');
     dst.unmap()
   }
 }
 const reuseError=await device.popErrorScope();
 if(reuseError)throw Error(reuseError.message);
 pass.destroy();device.destroy();
 return {pixels,fallback:a.info.isFallbackAdapter}
},{width,height,view,lens,lights});
const [nd,color,spill,masks]=result.pixels;

// Compare every cluster against CPU sphere/plane tests, independently
// of the lists used for lighting. Slice zero also covers the near plane.
const points=[];
for(let i=0;i<lights.length;i+=12){
  const [x,y,z,gain,nx,nz,w,h,top,kind]=lights.slice(i,i+10);
  const eye=k=>view[k]*(x-view[12])+view[k+1]*(y-view[13])+view[k+2]*(z-view[14]);
  points.push({x,y,z,gain,nx,nz,w,h,top,kind,u:eye(0),v:eye(4),depth:-eye(8)})
}
let occupied=0,pairs=0;
for(let z=0;z<12;z++)for(let y=0;y<12;y++)for(let x=0;x<16;x++){
  const row=((z*12+y)*16+x)*6,words=new Uint32Array(6);
  points.forEach(({u,v,depth,kind},i)=>{
    const r=kind?12:6;
    if((z&&depth+r<3*2**(z/2))||depth-r>Math.min(122,3*2**((z+1)/2)))return;
    const inside=(q,t,n,k)=>{
      const slope=j=>(2*j/n-1+lens[k+2])/lens[k];
      const distance=j=>(q-depth*slope(j))/Math.hypot(1,slope(j));
      return distance(t)>=-r&&distance(t+1)<=r
    };
    if(!inside(u,x,16,0)||!inside(v,y,12,1))return;
    words[i>>5]|=1<<(i&31);pairs++
  });
  if(words.some(Boolean))occupied++;
  for(let i=0;i<6;i++)assert.equal(masks[row+i],words[i],'cluster '+[x,y,z,i])
}
assert(occupied>0);
// Brute force every selected emitter. Do not use the computed clusters or
// GPU-reconstructed world positions in this reference.
const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b);
let lit=0,maxError=0;
const hits=[0,0,0],rgb=[.85,.44,.16];
for(let p=0;p<width*height;p++){
  const i=4*p,z=nd[i+3];
  let power=0;
  if(z>0&&z<=122){
    const u=z*((p%width+.5)*2/width-1+lens[2])/lens[0];
    const v=z*(1-(Math.floor(p/width)+.5)*2/height+lens[3])/lens[1];
    const world=k=>view[k]*u+view[k+4]*v-view[k+8]*z+view[k+12];
    const X=world(0),Y=world(1),Z=world(2);
    const dot=(a,b,c)=>Math.max(0,a*nd[i]+b*nd[i+1]+c*nd[i+2]);
    for(const l of points){
      const a=X-l.x,b=Y-l.y,c=Z-l.z,d=a*a+b*b+c*c;
      if(d>=(l.kind?144:36))continue;
      let gain=l.gain;
      if(l.kind){
        const D=Math.sqrt(Math.max(.001,d));
        gain*=dot(-a,-b,-c)/D*(1-d/144)**2*(1-smooth(nd[i+1],.18,.8))*Math.min(1,32/(d+6));
        if(l.kind===2)gain*=smooth(-b/D,.37,.6)
      }else{
        const along=a*l.nx+c*l.nz;
        if(along<=.04)continue;
        const t=1.6/(1.6+along);
        const marginX=l.w/2-Math.abs((l.nz*a-l.nx*c)*t);
        const marginY=l.h/2-Math.abs(l.top*(1-t)+Y*t-l.y+.5*l.h);
        const px=.043+(1-t)*Math.min(.94,.31*l.w),py=.043+.19*(1-t);
        const dx=-a-1.6*l.nx,dy=l.top-Y,dz=-c-1.6*l.nz,D=Math.hypot(dx,dy,dz);
        gain*=smooth(marginX,-px,px)*smooth(marginY,-py,py)*dot(dx,dy,dz)/D*(1-d/36)**2*Math.min(1,17/D**2)
      }
      if(gain>1e-5)hits[l.kind]++;
      power+=gain
    }
  }
  if(power>1e-5)lit++;
  for(let j=0;j<3;j++){
    const expected=rgb[j]*color[i+j]/255*Math.min(power,1.45);
    maxError=Math.max(maxError,Math.abs(spill[i+j]-expected))
  }
}
console.log({fallback:result.fallback,emitters:points.length,occupied,pairs,lit,hits,maxError});
assert(lit>50&&hits.every(n=>n>0));
assert(maxError<.00025)
}finally{await browser.close()}
