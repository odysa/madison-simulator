// Outdoor transition backend. Keep GLSL materials on their original context.
// Upload the unpremultiplied display image (alpha is log depth), plus a
// compact normal/depth field only when there are lights to classify.
// The original canvas stays above the GPU surface for controls and cockpit.
import * as T from 'three';
import {createWebGPUClusters,maxEmitters} from './webgpu-clusters.js';
import {createWeather} from './webgpu-weather.js';
import {particleState} from './particles.js';
import {temporalWGSL} from './webgpu-temporal.js';

const fieldShader=`
uniform highp sampler2D zBuffer;
uniform vec2 clip,plane;
uniform mat4 eyeWorld;
varying vec2 st;
vec3 surface(ivec2 pos){
  ivec2 size=textureSize(zBuffer,0);
  pos=clamp(pos,ivec2(0),size-1);
  vec2 uv=(vec2(pos)+.5)/vec2(size);
  float z=clip.x/(1.-texelFetch(zBuffer,pos,0).r*(1.-clip.x/clip.y));
  return vec3((uv*2.-1.)*plane,-1.)*z;
}
vec3 slope(vec3 p,ivec2 i,ivec2 d){
  vec3 a=surface(i+d)-p,b=p-surface(i-d);
  return dot(a,a)<dot(b,b)?a:b;
}
void main(){
  ivec2 i=ivec2(st*vec2(textureSize(zBuffer,0)));
  vec3 p=surface(i);
  if(p.z< -122.){gl_FragColor=vec4(1.);return;}
  vec3 n=mat3(eyeWorld)*cross(slope(p,i,ivec2(1,0)),slope(p,i,ivec2(0,1)));
  n/=max(1.e-16,dot(abs(n),vec3(1.)));
  vec2 oct=n.z>=0.?n.xy:(1.-abs(n.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),n.xy));
  float z=floor(-p.z*(65535./128.)+.5);
  gl_FragColor=vec4(floor(z/256.)/255.,mod(z,256.)/255.,.5+.5*oct);
}`;
export async function connectGPU(optics){
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if(!adapter)throw Error('No WebGPU adapter');
  const d=await adapter.requestDevice();
  try{return await initialize(d,optics)}
  catch(error){d.destroy();throw error}
}

async function initialize(d,o){
  const r=o.renderer,source=r.domElement;
  const canvas=document.createElement('canvas'),context=canvas.getContext('webgpu');
  canvas.id='gpu-world';canvas.hidden=true;
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  canvas.setAttribute('aria-hidden','true');
  const format=navigator.gpu.getPreferredCanvasFormat();
  const module=d.createShaderModule({label:'Campus temporal reconstruction',code:temporalWGSL});
  const pipeline=(entryPoint,format)=>d.createRenderPipelineAsync({layout:'auto',
    vertex:{module,entryPoint:'screen'},fragment:{module,entryPoint,targets:[{format}]}});
  const [resolve,present,bind,weather]=await Promise.all([pipeline('resolve','rgba8unorm'),pipeline('present',format),createWebGPUClusters(d,true),createWeather(d,format)]);
  const buffer=(size,usage=GPUBufferUsage.UNIFORM)=>d.createBuffer({size,usage:usage|GPUBufferUsage.COPY_DST});
  const group=(pass,...resources)=>d.createBindGroup({layout:pass.getBindGroupLayout(0),
    entries:resources.map((resource,binding)=>({resource,binding}))});
  const temporal=buffer(80),frame=buffer(96),lights=buffer(48*maxEmitters,GPUBufferUsage.STORAGE);
  const sampler=d.createSampler({minFilter:'linear',magFilter:'linear'});
  const uniforms=new Float32Array(20),camera=new Float32Array(24),size=new Uint32Array(camera.buffer,80);
  const field=new T.ShaderMaterial({uniforms:o.u,vertexShader:o.filter.vertexShader,fragmentShader:fieldShader,
    depthWrite:false,depthTest:false});
  let targets;
  function resize(w,h,night){
    if(targets?.w===w&&targets.h===h&&(!night||targets.lit))return;
    targets?.destroy();targets=null;
    if(Math.max(w,h)>d.limits.maxTextureDimension2D)throw Error('Display exceeds WebGPU texture limit');
    canvas.width=w;canvas.height=h;
    context.configure({device:d,format,alphaMode:'opaque'});
    const image=(x=w,y=h)=>d.createTexture({size:[x,y],format:'rgba8unorm',
      usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
    const current=image(),history=[image(),image()];
    const scale=night?Math.min(.4,680/Math.max(w,h)):0;
    const a=Math.max(1,Math.round(w*scale)),b=Math.max(1,Math.round(h*scale));
    const surfaces=image(a,b),spill=d.createTexture({size:[a,b],format:'rgba16float',
      usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING});
    const bins=bind({frame,lights,surfaces,reflectance:current,spill});
    const passes=history.map((t,i)=>({
      view:t.createView(),final:group(present,t.createView()),
      reconstruct:group(resolve,current.createView(),history[1-i].createView(),sampler,
        {buffer:temporal},spill.createView())
    }));
    targets={w,h,current,surfaces,spill,bins,passes,lit:night,valid:false,
      destroy(){bins.destroy();for(const t of [current,surfaces,spill,...history])t.destroy()}}
  }
  function drawPass(encoder,pipeline,binding,view,history,cam){
    const pass=encoder.beginRenderPass({colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]});
    pass.setPipeline(pipeline);pass.setBindGroup(0,binding);pass.draw(3);
    if(history)api.particleInstances=weather.draw(pass,history,cam,canvas.width,canvas.height,particleState(o.game));
    pass.end()
  }
  function copy(texture){
    d.queue.copyExternalImageToTexture({source},{texture,premultipliedAlpha:false},[texture.width,texture.height])
  }
  function draw(cam,mix){
    const {count,values}=o.clusters;
    resize(source.width,source.height,count>0);
    const {current,surfaces,bins,passes,valid}=targets;
    const cmd=d.createCommandEncoder();
    copy(current);
    if(count){
      const w=surfaces.width,h=surfaces.height;
      o.layer.material=field;
      r.setViewport(0,source.height-h,w,h);
      try{r.render(o.pass,o.flat);copy(surfaces)}
      finally{r.setViewport(0,0,source.width,source.height)}
      const p=cam.projectionMatrix.elements;
      camera.set(cam.matrixWorld.elements);camera.set([p[0],p[5],p[8],p[9]],16);
      size.set([w,h,count,0]);
      d.queue.writeBuffer(frame,0,camera);
      d.queue.writeBuffer(lights,0,values,0,count*12);
      bins.encode(cmd);api.lightFrames++
    }
    uniforms.set(o.u.reprojection.value.elements);
    uniforms.set([cam.near,cam.far,valid?mix:0,count?1:0],16);
    d.queue.writeBuffer(temporal,0,uniforms);
    const {view,final,reconstruct}=passes[0];
    drawPass(cmd,resolve,reconstruct,view);
    drawPass(cmd,present,final,context.getCurrentTexture().createView(),view,cam);
    d.queue.submit([cmd.finish()]);
    passes.reverse();targets.valid=true;
    const alpha=r.getClearAlpha();
    r.setClearAlpha(0);r.clear();r.setClearAlpha(alpha);
    canvas.hidden=false;api.frames++
  }
  function hide(){
    if(canvas.hidden)return;
    canvas.hidden=true;
    if(targets)targets.valid=false;
    o.temporal.reset()
  }
  function fail(error){
    if(!api.active)return;
    api.active=false;hide();canvas.remove();
    o.temporal.reset();o.game.force=true;
    field.dispose();weather.destroy();targets?.destroy();context.unconfigure();d.destroy();
    console.warn('WebGPU stopped, using WebGL 2',error)
  }
  const api={active:true,draw,hide,fail,particleInstances:0,frames:0,lightFrames:0,get presenting(){return !canvas.hidden&&api.active}};
  d.lost.then(e=>fail(e.message));d.addEventListener('uncapturederror',e=>fail(e.error.message));
  source.before(canvas);
  return api
}
