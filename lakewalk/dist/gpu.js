import {createWebGPUClusters} from './webgpu-clusters.js';
const $=s=>document.querySelector(s),canvas=$('canvas'),run=$('#run'),toggle=$('#spill'),report=$('#stats'),status=$('#status');
let stopped=false;
function fail(reason){
  console.warn(reason);stopped=true;
  report.textContent='Test unavailable';
  status.textContent=reason;
  run.disabled=toggle.disabled=true
}

async function start(){
  const adapter=await navigator.gpu?.requestAdapter();
  if(!adapter)return fail('WebGPU unavailable here. The game supports WebGL 2.');
  const d=await adapter.requestDevice(),ctx=canvas.getContext('webgpu');
  d.lost.then(()=>{if(!stopped)fail('Graphics device lost. Reload to retry.')});
  d.addEventListener('uncapturederror',e=>fail(e.error.message));
  const format=navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({device:d,format,alphaMode:'opaque'});
  const res=await fetch('./state-gpu.gz');
  if(!res.ok)throw Error('Unable to load State Street');
  let bytes=await res.arrayBuffer();
  if(new Uint8Array(bytes)[0]===31)bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [x,y,z,count,n]=new Float32Array(bytes,0,5);
  const upload=(offset,size,usage)=>{
    const b=d.createBuffer({size,usage:usage|GPUBufferUsage.COPY_DST});
    d.queue.writeBuffer(b,0,bytes,offset,size);return b
  };
  const frame=d.createBuffer({size:96,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const lights=upload(20,count*48,GPUBufferUsage.STORAGE);
  const v=20+count*48,k=v+n*20;
  const vertices=upload(v,n*20,GPUBufferUsage.VERTEX),index=upload(k,bytes.byteLength-k,GPUBufferUsage.INDEX);
  bytes=null;
  const module=d.createShaderModule({code:`
    struct Frame {eye:mat4x4f,lens:vec4f,size:vec4u}
    @group(0) @binding(0) var<uniform> f:Frame;
    struct V {@builtin(position) clip:vec4f,@location(0) n:vec3f,@location(1) base:vec4f}
    @vertex fn vertex(@location(0) p:vec3f,@location(1) normal:vec4f,@location(2) c:vec4f)->V{
      let q=(p-f.eye[3].xyz)*mat3x3f(f.eye[0].xyz,f.eye[1].xyz,f.eye[2].xyz);
      return V(vec4f(q.xy*f.lens.xy,-q.z-.065,-q.z),normal.xyz,c);
    }
    struct G {@location(0) nd:vec4f,@location(1) color:vec4f}
    @fragment fn surface(v:V)->G{
      return G(vec4f(normalize(v.n),1./v.clip.w),vec4f(v.base.rgb*v.base.rgb,v.base.a));
    }
    @vertex fn screen(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
      return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
    }
    @group(0) @binding(1) var normalDepth:texture_2d<f32>;
    @group(0) @binding(2) var color:texture_2d<f32>;
    @group(0) @binding(3) var<storage,read> indirect:array<vec4f>;
    @fragment fn composite(@builtin(position) pos:vec4f)->@location(0) vec4f{
      let xy=vec2u(pos.xy);
      let nd=textureLoad(normalDepth,xy,0);
      let albedo=textureLoad(color,xy,0);
      let sky=mix(vec3f(.045,.094,.186),vec3f(.54,.616,.70),smoothstep(.0,.67,pos.y/f32(f.size.y)));
      if(nd.w==0.){return vec4f(sky,1.);}
      var c=albedo.rgb*vec3f(.088,.132,.219)*(.74+.47*nd.y);
      if(f.size.z>0u){
        c+=indirect[xy.y*f.size.x+xy.x].rgb;
        if(albedo.w>.5){c+=vec3f(1.,.628,.293)*select(.46,2.,albedo.w>.85);}
      }
      return vec4f(mix(sqrt(c/(1.+c)),sky,.42*smoothstep(14.,124.,nd.w)),1.);
    }`});
  const attrs=['float32x3','snorm8x4','unorm8x4'].map((format,shaderLocation)=>({format,shaderLocation,offset:[0,12,16][shaderLocation]}));
  const [raster,finish,bind]=await Promise.all([
    d.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex',buffers:[{arrayStride:20,attributes:attrs}]},
      fragment:{module,entryPoint:'surface',targets:[{format:'rgba16float'},{format:'rgba8unorm'}]},
      depthStencil:{format:'depth24plus',depthCompare:'less',depthWriteEnabled:true}}),
    d.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'screen'},fragment:{module,entryPoint:'composite',targets:[{format}]}}),
    createWebGPUClusters(d)
  ]);
  const group=(pipeline,...items)=>d.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:items.map((resource,binding)=>({resource,binding}))});
  const camera=group(raster,{buffer:frame});
  const matrix=new Float32Array(24),size=new Uint32Array(matrix.buffer,80);
  let targets,pass,present,w,h,angle=1.92,on=true,elapsed=0,prev=0,last=0,frames=0,samples=null;
  function resize(){
    const W=Math.max(1,Math.round(canvas.clientWidth*devicePixelRatio)),H=Math.max(1,Math.round(canvas.clientHeight*devicePixelRatio));
    const scale=Math.min(1,d.limits.maxTextureDimension2D/Math.max(W,H),Math.sqrt(Math.min(4200000,d.limits.maxStorageBufferBindingSize/16)/(W*H)));
    if(w===Math.floor(W*scale)&&h===Math.floor(H*scale))return;
    targets?.forEach(t=>t.destroy());pass?.destroy();
    w=canvas.width=Math.floor(W*scale);h=canvas.height=Math.floor(H*scale);
    const texture=format=>d.createTexture({size:[w,h],format,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
    const surfaces=texture('rgba16float'),reflectance=texture('rgba8unorm'),depth=texture('depth24plus');
    const spill=d.createBuffer({size:w*h*16,usage:GPUBufferUsage.STORAGE});
    pass=bind({surfaces,reflectance,lights,frame,spill});
    targets=[surfaces,reflectance,depth,spill];
    present=group(finish,{buffer:frame},surfaces.createView(),reflectance.createView(),{buffer:spill});
    if(samples)cancel('Resized. Run again.');
    report.textContent=label()
  }
  const label=()=>w+' × '+h+'  ·  '+(on?count:0)+' lights'+(adapter.info?.isFallbackAdapter?'  ·  Software':'');
  const attachment=(t,storeOp='store')=>({view:t.createView(),loadOp:'clear',clearValue:[0,0,0,0],storeOp});
  function draw(now){
    if(stopped)return;
    resize();
    const dt=prev?now-prev:0;prev=now;
    if(samples&&dt>0){
      elapsed+=dt;samples.push(dt);
      status.textContent='Camera sweep   '+Math.min(15,elapsed/1000).toFixed(1)+' / 15 s';
      if(elapsed>=15000){
        samples.sort((a,b)=>a-b);
        cancel((samples.length*1000/elapsed).toFixed(1)+' FPS  ·  P95 '+samples[Math.ceil(samples.length*.95)-1].toFixed(1)+' ms')
      }
    }
    const yaw=samples?1.92+.57*Math.sin(elapsed*Math.PI/7500):angle;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    matrix.set([c,0,s,0,0,1,0,0,-s,0,c,0,x,y,z,1,1.45*h/w,1.45,0,0]);
    size.set([w,h,on?count:0]);
    d.queue.writeBuffer(frame,0,matrix);
    const cmd=d.createCommandEncoder(),[a,b,depth]=targets;
    const g=cmd.beginRenderPass({colorAttachments:[attachment(a),attachment(b)],
      depthStencilAttachment:{view:depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});
    g.setPipeline(raster);g.setBindGroup(0,camera);g.setVertexBuffer(0,vertices);
    g.setIndexBuffer(index,'uint32');g.drawIndexed(index.size/4);g.end();
    if(on)pass.encode(cmd);
    const p=cmd.beginRenderPass({colorAttachments:[attachment(ctx.getCurrentTexture())]});
    p.setPipeline(finish);p.setBindGroup(0,present);p.draw(3);p.end();
    d.queue.submit([cmd.finish()]);
    if(!samples)return;
    if(!last)last=now;
    if(samples&&now-last>900){
      report.textContent=w+' × '+h+'  ·  '+(on?count:0)+' lights  ·  '+(frames*1000/(now-last)).toFixed(1)+' FPS'+(adapter.info?.isFallbackAdapter?'  ·  Software':'');
      frames=0;last=now
    }
    frames++;
    requestAnimationFrame(draw)
  }
  function cancel(text){
    if(w)report.textContent=label();
    status.textContent=text;samples=null;run.disabled=toggle.disabled=false;prev=last=frames=0
  }
  cancel('Ready to measure');
  run.onclick=()=>{
    if(samples)return;
    status.textContent='Preparing camera sweep…';
    samples=[];elapsed=prev=last=frames=0;
    run.disabled=toggle.disabled=true;requestAnimationFrame(draw)
  };
  toggle.onclick=()=>{
    on=!on;toggle.textContent=on?'Lights on':'Lights off';cancel('Ready to measure');draw(performance.now())
  };
  let anchor=0;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);anchor=e.clientX};
  canvas.onpointermove=e=>{
    if(!samples&&canvas.hasPointerCapture(e.pointerId)){
      angle+=(anchor-e.clientX)*.005;anchor=e.clientX;draw(performance.now())
    }
  };
  document.onvisibilitychange=()=>{if(document.hidden&&samples)cancel('Test interrupted. Run again.')};
  window.onresize=()=>{if(!samples)draw(performance.now())};
  draw(performance.now())
}
start().catch(e=>fail(e.message))
