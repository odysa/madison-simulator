// Native WebGPU temporal reconstruction. Coordinates use top-left UVs,
// WebGPU clip depth [0,1] and column-major, jitter-inclusive matrices.
// One resolve per submitted frame. No readback, frame copies or CPU history.
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);

function shader(depthTexture,reflect,objects){
  return /* wgsl */`
struct Frame {
  previousFromCurrent:mat4x4f,
  weight:f32,
  threshold:f32,
  movementFalloff:f32,
}
@group(0) @binding(0) var<uniform> frame:Frame;
@group(0) @binding(1) var scene:texture_2d<f32>;
@group(0) @binding(2) var depth:${depthTexture?'texture_depth_2d':'texture_2d<f32>'};
@group(0) @binding(3) var history:texture_2d<f32>;
@group(0) @binding(4) var oldDepth:texture_2d<f32>;
@group(0) @binding(5) var outputColor:texture_storage_2d<rgba16float,write>;
@group(0) @binding(6) var outputDepth:texture_storage_2d<r32float,write>;
@group(0) @binding(7) var motion:texture_storage_2d<rgba16float,write>;
${reflect?`
@group(0) @binding(8) var reflection:texture_2d<f32>;
@group(0) @binding(9) var oldReflection:texture_2d<f32>;
@group(0) @binding(10) var outputReflection:texture_storage_2d<rgba16float,write>;
`:''}
${objects?'@group(0) @binding(11) var objectMotion:texture_2d<f32>;':''}
fn zAt(p:vec2i)->f32{return textureLoad(depth,p,0)${depthTexture?'':'.x'};}
fn tent(offset:vec2f)->f32{
  let t=max(vec2f(0),1.-abs(offset));
  return t.x*t.y;
}

@compute @workgroup_size(8,8)
fn resolve(@builtin(global_invocation_id) gid:vec3u){
  let outSize=textureDimensions(outputColor);
  if(any(gid.xy>=outSize)){return;}
  let pixel=vec2i(gid.xy);
  let uv=(vec2f(gid.xy)+.5)/vec2f(outSize);
  let size=textureDimensions(depth);
  let src=uv*vec2f(size)-.5;
  let center=clamp(vec2i(floor(src+.5)),vec2i(0),vec2i(size)-1);
  let z=zAt(center);
  let prev=frame.previousFromCurrent*vec4f(uv*vec2f(2,-2)+vec2f(-1,1),z,1);
  let ndc=prev.xyz/max(prev.w,1e-7);
  var prior=ndc.xy*vec2f(.5,-.5)+.5;
  var expected=ndc.z;
  var valid=prev.w>0.;
  ${objects?`
  // Dynamic geometry supplies UV displacement, previous depth and coverage.
  let dynamic=textureLoad(objectMotion,center,0);
  if(dynamic.w>0.){prior=uv+dynamic.xy;expected=dynamic.z;valid=true;}
  `:''}
  valid=valid&&all(prior>=vec2f(0))&&all(prior<vec2f(1))&&expected>=0.&&expected<=1.;
  let delta=select(vec2f(0),prior-uv,valid);

  // Gather across a 3x3 neighborhood for color bounds. Reconstruct only
  // from the same surface, so a distant background cannot bleed over a rim.
  var low=vec4f(65504);var high=-low;
  var sum=vec4f(0);var total=0.;
  ${reflect?'var rLow=low;var rHigh=high;var rSum=sum;':''}
  for(var j=-1;j<=1;j++){
    for(var i=-1;i<=1;i++){
      let t=center+vec2i(i,j);
      let p=clamp(t,vec2i(0),vec2i(size)-1);
      if(abs(zAt(p)-z)>frame.threshold){continue;}
      let w=tent(vec2f(t)-src);
      let c=textureLoad(scene,p,0);
      low=min(low,c);high=max(high,c);
      sum+=w*c;total+=w;
      ${reflect?`
      let r=textureLoad(reflection,p,0);
      rLow=min(rLow,r);rHigh=max(rHigh,r);rSum+=w*r;
      `:''}
    }
  }
  let current=sum/max(total,1e-6);
  var old=vec4f(0);var accepted=0.;
  ${reflect?'var rOld=vec4f(0);':''}
  // Reject every tap independently before bilinear history reconstruction.
  if(valid&&frame.weight>0.){
    let h=prior*vec2f(outSize)-.5;
    for(var j=0;j<2;j++){
      for(var i=0;i<2;i++){
        let t=vec2i(floor(h))+vec2i(i,j);
        let p=clamp(t,vec2i(0),vec2i(outSize)-1);
        if(abs(textureLoad(oldDepth,p,0).x-expected)>frame.threshold){continue;}
        let w=tent(vec2f(t)-h);
        old+=w*textureLoad(history,p,0);accepted+=w;
        ${reflect?'rOld+=w*textureLoad(oldReflection,p,0);':''}
      }
    }
  }
  let inv=1./max(accepted,1e-6);
  // Match the reduced history contribution during camera turns in temporal.js.
  let moving=smoothstep(1.,11.,length(delta*vec2f(outSize)));
  let weight=frame.weight*accepted*(1.-frame.movementFalloff*moving);
  textureStore(outputColor,pixel,mix(current,clamp(old*inv,low,high),weight));
  textureStore(outputDepth,pixel,vec4f(z));
  textureStore(motion,pixel,vec4f(delta,expected,accepted));
  ${reflect?`
  let fresh=rSum/max(total,1e-6);
  let priorRay=clamp(rOld*inv,rLow,rHigh);
  // A newly missed ray must not carry a stale reflection across the sky.
  let trust=weight*min(fresh.a,priorRay.a);
  textureStore(outputReflection,pixel,mix(fresh,priorRay,clamp(trust,0.,1.)));
  `:''}
}`
}

// motion.xy = previous UV minus current UV, z = predicted previous depth,
// w = accepted history coverage. An optional objectMotion input uses that
// same packing, with w>0 selecting object vectors over camera reprojection.
export class TemporalUpscaler{
  constructor(device){
    this.device=device;
    this.pipelines=new Map();
    this.params=new Float32Array(20);
    this.uniform=device.createBuffer({label:'Temporal parameters',size:80,
      usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    this.reset()
  }
  reset(){this.valid=false}
  release(){
    for(const set of this.frames??[])for(const t of Object.values(set))t.destroy();
    this.motion?.destroy();this.motion=null;
    this.frames=null;this.groups=[];
    this.reset()
  }
  dispose(){
    this.release();
    this.uniform.destroy();
    this.pipelines.clear()
  }
  pipeline(depth,reflect,objects){
    const key=Number(depth)+2*reflect+4*objects;
    if(!this.pipelines.has(key)){
      const module=this.device.createShaderModule({label:'Temporal reconstruction',
        code:shader(depth,reflect,objects)});
      this.pipelines.set(key,this.device.createComputePipeline({
        label:'Temporal reconstruction',layout:'auto',compute:{module,entryPoint:'resolve'}
      }))
    }
    return this.pipelines.get(key)
  }
  encode(encoder,{color,depth,width=color.width,height=color.height,reprojection=identity,
    reflections=null,objectMotion=null,historyWeight=.9,movementFalloff=0,depthThreshold=.002,reset=false}){
    const device=this.device;
    const reflect=!!reflections;
    for(const t of [depth,reflections,objectMotion]){
      if(t&&(t.width!==color.width||t.height!==color.height))throw RangeError('Temporal source sizes differ')
    }
    const resized=!this.frames||width!==this.width||height!==this.height||reflect!==this.reflect;
    if(resized){
      this.release();
      this.width=width;this.height=height;this.reflect=reflect;
      const texture=(label,format='rgba16float')=>device.createTexture({label,size:[width,height],format,
        usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC});
      this.frames=[0,1].map(()=>({
        color:texture('Resolved color'),depth:texture('Previous depth','r32float'),
        ...(reflect?{reflections:texture('Resolved reflections')}:{})
      }));
      this.motion=texture('Motion vectors');
      this.index=0
    }
    const changed=this.sourceWidth!==color.width||this.sourceHeight!==color.height;
    this.sourceWidth=color.width;this.sourceHeight=color.height;
    const prev=this.frames[this.index],next=this.frames[this.index^1];
    this.params.set(reprojection.elements??reprojection);
    this.params[16]=reset||!this.valid||changed?0:Math.min(.98,Math.max(0,historyWeight));
    this.params[17]=Math.max(0,depthThreshold);
    this.params[18]=Math.min(1,Math.max(0,movementFalloff));
    device.queue.writeBuffer(this.uniform,0,this.params);
    const pipeline=this.pipeline(depth.format.startsWith('depth'),reflect,!!objectMotion);
    // Cache one binding set for each direction of the history swap.
    // External passes can replace same-sized textures without a resize.
    let group=this.groups[this.index];
    if(!group||group.color!==color||group.depth!==depth||group.reflections!==reflections||
       group.objectMotion!==objectMotion){
      const textures=[null,color,depth,prev.color,prev.depth,next.color,next.depth,
        this.motion,reflections,prev.reflections,next.reflections,objectMotion];
      const entries=[{binding:0,resource:{buffer:this.uniform}}];
      textures.forEach((t,binding)=>{if(t)entries.push({binding,resource:t.createView()})});
      const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries});
      group=this.groups[this.index]={color,depth,reflections,objectMotion,bind}
    }
    const pass=encoder.beginComputePass({label:'Resolve motion and temporal history'});
    pass.setPipeline(pipeline);pass.setBindGroup(0,group.bind);
    pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));pass.end();
    this.valid=true;this.index^=1;
    return {color:next.color,depth:next.depth,motion:this.motion,reflections:next.reflections}
  }
}
