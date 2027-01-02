// The non-RT lighting path runs even when RayWorld is disabled. Reconstruct
// metres from the same (jittered) projection as the depth attachment.
import {frameWGSL,cameraBytes} from './native-shader.js';
import {ranges} from './cascades.js';

export const contactWGSL=frameWGSL+`
@group(0) @binding(1) var sceneZ:texture_depth_2d;
@group(0) @binding(2) var sceneRGB:texture_2d<f32>;
@group(0) @binding(3) var atlas:texture_depth_2d;
@group(0) @binding(4) var compareDepth:sampler_comparison;
@group(0) @binding(5) var fields:texture_2d<f32>;
@group(0) @binding(6) var bounceMap:texture_2d<f32>;
struct ContactView { scale:vec4f, centerRay:vec4f }
@group(0) @binding(7) var<uniform> view:ContactView;

fn pixel(p:vec2f)->vec2i{return vec2i(clamp(p,vec2f(0.),frame.counts.xy-1.));}
fn locationAt(p:vec2i)->vec4f{
  let clip=vec4f(((vec2f(p)+.5)/frame.counts.xy-.5)*vec2f(2.,-2.),2.*textureLoad(sceneZ,p,0)-1.,1.);
  // Reconstruct relative to the eye. Subtracting adjacent world positions
  // after unprojection loses millimetres on the far side of campus.
  let ray=view.centerRay.xyz+frame.inv[0].xyz*clip.x+frame.inv[1].xyz*clip.y;
  return vec4f(ray,1.)/max(.000001,frame.inv[2].w*clip.z+frame.inv[3].w);
}
fn tangent(p:vec2f,axis:vec2f,point:vec3f)->vec3f{
  let a=locationAt(pixel(p+axis)).xyz-point;
  let b=point-locationAt(pixel(p-axis)).xyz;
  return select(b,a,dot(a,a)<dot(b,b));
}
fn offsetSeed(p:vec2f)->f32{return fract(52.982*fract(dot(p,vec2f(.06711056,.00583715))));}
fn transmit(p:vec3f)->f32{
  let origin=select(frame.eyeTime.xyz,vec3f(frame.maps[0][0].w,frame.maps[0][1].w,frame.maps[0][2].w),frame.wind.w>.5);
  let d=distance(p,origin);
  let k=select(select(2u,1u,d<${ranges[1]}),0u,d<${ranges[0]});
  let tile=frame.tiles[k];
  let clip=(frame.maps[k]*vec4f(p,1.)).xyz*vec3f(.5,-.5,.5)+.5;
  let xy=tile.xy+clamp(clip.xy*tile.z,vec2f(.5),vec2f(tile.z-.5));
  return textureSampleCompareLevel(atlas,compareDepth,xy/vec2f(textureDimensions(atlas)),clip.z-.00017);
}
fn shaft(ray:vec3f,seed:f32)->f32{
  let dist=length(ray);let reach=min(42.,dist);
  let direction=ray/max(.001,dist);
  let cosine=dot(direction,frame.dir.xyz);
  if(frame.lawnInfo.w<.5||frame.sun.w<=0.||cosine<.22||reach<1.25){return 0.;}
  let n=select(8,13,frame.lawnInfo.w>1.5);
  var lit=0.;
  for(var i=0;i<n;i++){
    let f=(f32(i)+seed)/f32(n);
    lit+=transmit(frame.eyeTime.xyz+direction*reach*f)*(1.-.33*f);
  }
  let phase=.171*smoothstep(.22,.76,cosine)+.39*pow(cosine,6.)+.53*pow(cosine,25.);
  return phase*lit*reach*frame.sun.w/f32(n);
}
fn contactSun(p:vec4f,n:vec3f,seed:f32,foot:f32)->f32{
  if(p.w>31.||frame.sun.w<.01||dot(n,frame.dir.xyz)<.061){return 0.;}
  let bias=clamp(foot*1.67,.0019,.036);
  let reach=clamp(.213+.031*p.w,.216,.617);
  let start=frame.eyeTime.xyz+p.xyz+n*bias;
  let exposed=transmit(start+frame.dir.xyz*.079);
  if(exposed<.044){return 0.;}
  let steps=select(6,10,frame.lawnInfo.w>1.5);
  var amount=0.;
  for(var i=0;i<steps;i++){
    let t=(f32(i)+.517+.38*seed)/f32(steps);
    let r=.009+reach*t*(.22+.78*t);
    let clip=frame.vp*vec4f(start+frame.dir.xyz*r,1.);
    let uv=clip.xy/clip.w*vec2f(.5,-.5)+.5;
    if(clip.w<=0.||any(uv<vec2f(0.))||any(uv>=vec2f(1.))){break;}
    let hit=locationAt(pixel(uv*frame.counts.xy));
    let dz=clip.w-hit.w;
    if(dz<=bias*.18){continue;}
    let thick=.024+3.1*foot+.123*r;
    let valid=1.-smoothstep(.23*thick,thick,dz);
    let above=smoothstep(.51*bias,1.59*bias,dot(hit.xyz-p.xyz,n));
    amount=max(amount,valid*above*(1.-smoothstep(.24,1.,t)));
    if(amount>.944){break;}
  }
  return amount*exposed*smoothstep(.061,.277,dot(n,frame.dir.xyz))*(1.-smoothstep(13.,31.,p.w));
}
struct Lighting{@location(0) field:vec4f,@location(1) bounce:vec4f}
@fragment fn gather(@builtin(position) pos:vec4f)->Lighting{
  let at=pixel(pos.xy*view.scale.xy);
  let p=locationAt(at);
  let seed=offsetSeed(pos.xy);
  var out=Lighting(vec4f(0.,shaft(p.xyz,seed),0.,min(64000.,p.w)),vec4f(0.));
  if(p.w>185.||textureLoad(sceneZ,at,0)>=1.){return out;}
  let xy=vec2f(at)+.5;
  let a=tangent(xy,vec2f(1.,0.),p.xyz);
  let b=tangent(xy,vec2f(0.,-1.),p.xyz);
  let v=cross(a,b);
  let n=v*inverseSqrt(max(1e-18,dot(v,v)));
  let R=clamp(.36+.062*p.w,.36,2.73);
  let foot=max(.00001,2.*length(frame.inv[1].xyz)*p.w/frame.counts.y);
  let radius=min(frame.counts.xy*.096,vec2f(R/foot));
  let count=select(select(12,18,frame.lawnInfo.w>1.5),7,frame.lawnInfo.w<.5);
  var dir=vec2f(cos(6.2831853*seed),sin(6.2831853*seed));
  var occlusion=0.;var bounced=vec3f(0.);
  for(var i=0;i<count;i++){
    let f=(f32(i)+.54+.38*seed)/f32(count);
    let uv=pixel(xy+dir*max(vec2f(1.51),radius*f*f));
    let diff=locationAt(uv).xyz-p.xyz;
    let r2=max(.00001,dot(diff,diff));
    let strength=max(0.,dot(diff,n)*inverseSqrt(r2)-.064)*(1.-smoothstep(.13,1.,r2/(R*R)));
    occlusion+=strength;
    if(view.scale.z>0.&&p.w<43.&&strength>.002){
      let c=min(textureLoad(sceneRGB,uv,0).rgb,vec3f(.89));
      let cosine=dot(diff,normalize(p.xyz));
      bounced+=c*strength*(.247+.753*saturate(1.-cosine*cosine/r2));
    }
    dir=mat2x2f(-.737369,.67549,-.67549,-.737369)*dir;
  }
  if(view.scale.z>0.){
    out.bounce=vec4f(bounced*(1.182*(1.-smoothstep(21.,43.,p.w))/f32(count)),0.);
    out.field.z=contactSun(p,n,seed,foot);
  }
  out.field.x=min(.57,2.71*occlusion/f32(count))*(1.-smoothstep(83.,168.,p.w));
  return out;
}
fn forwardScatter(uv:vec2f,seed:f32)->vec3f{
  let source=frame.vp*vec4f(frame.dir.xyz,0.);
  if(source.w<.04||frame.sun.w<.01){return vec3f(0.);}
  let delta=source.xy/source.w*vec2f(.5,-.5)+.5-uv;
  let d=length(delta*vec2f(length(frame.inv[0].xyz),length(frame.inv[1].xyz)));
  if(d>1.04){return vec3f(0.);}
  var visible=0.;
  for(var i=0;i<12;i++){
    let s=uv+delta*((f32(i)+seed)*.071);
    if(all(s>vec2f(0.))&&all(s<vec2f(1.))){
      visible+=smoothstep(19.,65.,locationAt(pixel(s*frame.counts.xy)).w);
    }
  }
  let amount=(1.-smoothstep(.75,1.03,d))*(.012*exp(-d*3.42)+.016*exp(-d*11.7))*min(1.,source.w*3.)*frame.sun.w;
  return mix(vec3f(1.,.799,.465),vec3f(.62,.70,.88),frame.weather.w)*(1.-.6*frame.weather.w)*amount*visible/12.;
}
@fragment fn combine(@builtin(position) pos:vec4f)->@location(0) vec4f{
  let at=vec2i(pos.xy);let src=textureLoad(sceneRGB,at,0);
  let depth=locationAt(at).w;
  let center=pos.xy/view.scale.xy-.5;
  let base=vec2i(floor(center));
  let t=fract(center);
  let limit=vec2i(textureDimensions(fields))-1;
  // Filter across a continuous 4x4 low-res neighborhood so the per-texel
  // interleaved gradient noise from gather() cancels without upsampling moire.
  let ux=vec4f(-1.-t.x,-t.x,1.-t.x,2.-t.x)*.5;
  let uy=vec4f(-1.-t.y,-t.y,1.-t.y,2.-t.y)*.5;
  let wx=1.-ux*ux;
  let wy=1.-uy*uy;
  let invDepth=32./max(1.,depth);
  let useBounce=view.scale.z>0.;
  var total=0.;var local=vec3f(0.);var bounce=vec3f(0.);
  for(var y=0;y<4;y++){
    let ky=wy[y];
    for(var x=0;x<4;x++){
      let id=clamp(base+vec2i(x-1,y-1),vec2i(0),limit);
      let v=textureLoad(fields,id,0);
      let w=wx[x]*ky/(1.+abs(depth-v.w)*invDepth);
      total+=w;local+=v.xyz*w;
      if(useBounce){bounce+=textureLoad(bounceMap,id,0).xyz*w;}
    }
  }
  total=max(total,.000001);
  local/=total;bounce/=total;
  let mask=clamp(src.a,0.,1.);
  var color=sqrt(max(src.rgb,vec3f(0.)))*(1.-clamp(local.x,0.,.54)*mask*vec3f(1.03,.981,.92));
  let warm=1.-frame.light.b;
  let remove=mix(vec3f(.316,.298,.247),vec3f(.378,.312,.212),warm);
  color*=1.-remove*local.z*mix(.413,1.,mask);
  color*=sqrt(1.+1.193*bounce/(.205+src.rgb));
  color+=local.y*mix(vec3f(.0073,.0076,.0079),vec3f(.0217,.0173,.0114),warm);
  color+=forwardScatter(pos.xy/frame.counts.xy,offsetSeed(pos.xy));
  return vec4f(color*color,src.a);
}
`;

// Remove eye translation in double precision before uploading. For a
// perspective camera the remaining last column is the center ray, including
// this sample's projection jitter. The depth column has no relative xyz.
export function writeContactRay(dims,inv,eye){
  dims[4]=inv[12]-eye.x*inv[15];
  dims[5]=inv[13]-eye.y*inv[15];
  dims[6]=inv[14]-eye.z*inv[15]
}

export async function createContact(d){
  const F=GPUShaderStage.FRAGMENT;
  const module=d.createShaderModule({label:'Contact and atmosphere',code:contactWGSL});
  const common=[
    {binding:0,visibility:F,buffer:{hasDynamicOffset:true,minBindingSize:cameraBytes}},
    {binding:1,visibility:F,texture:{sampleType:'depth'}},
    {binding:2,visibility:F,texture:{}},
    {binding:7,visibility:F,buffer:{minBindingSize:32}}
  ];
  const gatherLayout=d.createBindGroupLayout({entries:[...common,
    {binding:3,visibility:F,texture:{sampleType:'depth'}},
    {binding:4,visibility:F,sampler:{type:'comparison'}}
  ]});
  const combineLayout=d.createBindGroupLayout({entries:[...common,
    {binding:5,visibility:F,texture:{}},
    {binding:6,visibility:F,texture:{}}
  ]});
  const pipeline=(entryPoint,count,bindLayout)=>d.createRenderPipelineAsync({
    label:entryPoint,layout:d.createPipelineLayout({bindGroupLayouts:[bindLayout]}),
    vertex:{module,entryPoint:'triangle'},
    fragment:{module,entryPoint,targets:Array.from({length:count},()=>({format:'rgba16float'}))}
  });
  const [gather,combine]=await Promise.all([
    pipeline('gather',2,gatherLayout),pipeline('combine',1,combineLayout)
  ]);
  const sampler=d.createSampler({compare:'less-equal',magFilter:'linear',minFilter:'linear'});
  const dimensions=d.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const dims=new Float32Array(8);
  let low,bounce,result,fields,near,output,gatherGroup,combineGroup,bound;
  function release(){
    low?.destroy();bounce?.destroy();result?.destroy();
    low=bounce=result=fields=near=output=gatherGroup=combineGroup=bound=null
  }
  function render(r,view){
    const {game:g,color:{width:w,height:h},encoder}=r;
    const fraction=g.software?.42:g.q===0?.45:g.q===2?.75:.57;
    const x=Math.max(1,Math.floor(w*fraction)),y=Math.max(1,Math.floor(h*fraction));
    if(low?.width!==x||low.height!==y||result?.width!==w||result.height!==h){
      release();
      const make=(size,usage)=>d.createTexture({size,format:'rgba16float',usage:GPUTextureUsage.RENDER_ATTACHMENT|usage});
      low=make([x,y],GPUTextureUsage.TEXTURE_BINDING);fields=low.createView();
      bounce=make([x,y],GPUTextureUsage.TEXTURE_BINDING);near=bounce.createView();
      result=make([w,h],GPUTextureUsage.COPY_SRC);output=result.createView()
    }
    dims[0]=w/x;dims[1]=h/y;dims[2]=+(!g.compact&&g.q>0);dims[3]=0;
    writeContactRay(dims,r.inverse.elements,g.camera.position);
    d.queue.writeBuffer(dimensions,0,dims);
    if(!bound||bound.cameras!==r.cameras||bound.z!==r.z||bound.hdr!==r.hdr||bound.maps!==r.maps||
       bound.fields!==fields||bound.near!==near){
      const cam={buffer:r.cameras,size:cameraBytes},dim={buffer:dimensions};
      gatherGroup=d.createBindGroup({layout:gatherLayout,entries:[
        {binding:0,resource:cam},{binding:1,resource:r.z},{binding:2,resource:r.hdr},
        {binding:3,resource:r.maps},{binding:4,resource:sampler},{binding:7,resource:dim}
      ]});
      combineGroup=d.createBindGroup({layout:combineLayout,entries:[
        {binding:0,resource:cam},{binding:1,resource:r.z},{binding:2,resource:r.hdr},
        {binding:5,resource:fields},{binding:6,resource:near},{binding:7,resource:dim}
      ]});
      bound={cameras:r.cameras,z:r.z,hdr:r.hdr,maps:r.maps,fields,near}
    }
    const draw=(pipeline,group,views,label)=>{
      const pass=encoder.beginRenderPass({label,colorAttachments:views.map(v=>({view:v,loadOp:'clear',storeOp:'store'}))});
      pass.setPipeline(pipeline);pass.setBindGroup(0,group,[view]);pass.draw(3);pass.end()
    };
    draw(gather,gatherGroup,[fields,near],'Contact, bounce and shafts');
    draw(combine,combineGroup,[output],'Depth-aware reconstruction');
    encoder.copyTextureToTexture({texture:result},{texture:r.color},[w,h])
  }
  return {render,release,destroy(){release();dimensions.destroy()}}
}
