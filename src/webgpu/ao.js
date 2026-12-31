// One pass of screen-space ambient obscurance in linear color. Use current
// opaque depth, including the indirect passes. The temporal resolve runs next.
// Projection assumes the lab's perspective camera, forward Z and WebGPU NDC.
const shader=/* wgsl */`
struct View {
  // XY view-ray slope per pixel and slope at pixel (0,0), including jitter.
  ray:vec4f,
  // Depth reconstruction numerator, offset, focal length in pixels, radius (m).
  lens:vec4f
}
@group(0) @binding(0) var<uniform> view:View;
@group(0) @binding(1) var color:texture_2d<f32>;
@group(0) @binding(2) var depth:texture_depth_2d;
@group(0) @binding(3) var shaded:texture_storage_2d<rgba16float,write>;

fn metric(p:vec2i)->vec3f{
  let z=textureLoad(depth,p,0);
  let distance=view.lens.x/(z+view.lens.y);
  return vec3f(vec2f(p)*view.ray.xy+view.ray.zw,1.)*distance;
}

// Take the derivative on the less discontinuous side of a silhouette.
fn tangent(p:vec2i,axis:vec2i,pos:vec3f,end:vec2i)->vec3f{
  let hi=metric(min(p+axis,end))-pos;
  let lo=pos-metric(max(p-axis,vec2i(0)));
  let plus=any(p<axis)||(!any(p+axis>end)&&abs(hi.z)<abs(lo.z));
  return select(lo,hi,plus);
}

@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id:vec3u){
  let size=textureDimensions(depth);
  if(any(id.xy>=size)){return;}
  let p=vec2i(id.xy);
  let base=textureLoad(color,p,0);
  let pos=metric(p);
  let radius=view.lens.w;
  let pixels=min(44.,view.lens.z*radius/pos.z);
  if(pos.z>=55.||pixels<=1.||any(size<vec2u(2))){
    textureStore(shaded,p,base);
    return;
  }
  let end=vec2i(size)-1;
  let dx=tangent(p,vec2i(1,0),pos,end);
  let dy=tangent(p,vec2i(0,1),pos,end);
  let n=normalize(cross(dy,dx));
  // Rotate three four-tap rings through a quarter turn. Fixed screen-space
  // phase keeps a still camera stable. Near taps preserve thin chair legs.
  let phase=fract(52.982*fract(dot(vec2f(p),vec2f(.06711056,.00583715))))*1.570796;
  var dir=vec2f(cos(phase),sin(phase));
  var sum=0.;
  let rings=vec3f(.105,.33,.76);
  let radius2=radius*radius;
  for(var ring=0;ring<3;ring++){
    let stride=max(1.,rings[ring]*pixels);
    // Round once per ring. A quarter turn only swaps and negates
    // components, which commutes with round-to-nearest-even.
    var offset=vec2i(round(dir*stride));
    for(var i=0;i<4;i++){
      let q=p+offset;
      offset=vec2i(-offset.y,offset.x);
      // Negative pixel coordinates wrap above size in unsigned space.
      if(any(vec2u(q)>=size)){continue;}
      let delta=metric(q)-pos;
      // A sample in or behind the tangent plane always contributes zero.
      // Reject it before computing the distance, falloff and inverse root.
      let elevation=dot(n,delta);
      if(elevation<=0.){continue;}
      let d2=dot(delta,delta);
      let falloff=max(0.,1.-d2/radius2);
      if(falloff==0.){continue;}
      let horizon=max(0.,elevation*inverseSqrt(max(1e-7,d2))-.075);
      sum+=horizon*falloff*falloff;
    }
    dir=vec2f(dir.x-dir.y,dir.x+dir.y)*.70710678;
  }
  let fade=(1.-smoothstep(30.,55.,pos.z))*smoothstep(1.,4.,pixels);
  let visibility=1.-fade*min(.50,sum*(1.65/12.));
  textureStore(shaded,p,vec4f(base.rgb*visibility,base.a));
}`;

export class AmbientOcclusion{
  constructor(device){
    this.device=device;
    this.params=new Float32Array(8);
    this.view=device.createBuffer({label:'AO projection',size:this.params.byteLength,
      usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    const module=device.createShaderModule({label:'Terrace contact shading',code:shader});
    this.pipeline=device.createComputePipeline({label:'Ambient obscurance',layout:'auto',
      compute:{module,entryPoint:'main'}})
  }
  encode(encoder,{camera,color,depth}){
    const {device,pipeline,params}=this;
    const {width,height}=depth;
    if(width!==color.width||height!==color.height)throw RangeError('AO source sizes differ');
    const m=camera.projectionMatrix.elements;
    params[0]=2/(width*m[0]);params[1]=2/(height*m[5]);
    params[2]=(m[8]-1)/m[0]+params[0]*.5;
    params[3]=(-m[9]-1)/m[5]+params[1]*.5;
    params[4]=m[14];params[5]=m[10];params[6]=height*m[5]*.5;params[7]=.64;
    device.queue.writeBuffer(this.view,0,params);
    if(!this.output||this.output.width!==width||this.output.height!==height){
      this.output?.destroy();
      this.output=device.createTexture({label:'AO shaded scene',size:[width,height],format:'rgba16float',
        usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC})
    }
    if(color!==this.color||depth!==this.depth){
      this.group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
        {binding:0,resource:{buffer:this.view}},{binding:1,resource:color.createView()},
        {binding:2,resource:depth.createView()},{binding:3,resource:this.output.createView()}
      ]});
      this.color=color;this.depth=depth
    }
    const pass=encoder.beginComputePass({label:'Terrace ambient occlusion'});
    pass.setPipeline(pipeline);pass.setBindGroup(0,this.group);
    pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));pass.end();
    return this.output
  }
  dispose(){
    this.output?.destroy();this.view.destroy();
    this.group=this.color=this.depth=this.output=null
  }
}
