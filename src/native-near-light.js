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
@group(0) @binding(8) var linearClamp:sampler;

fn pixel(p:vec2f)->vec2i{return vec2i(clamp(p,vec2f(0.),frame.counts.xy-1.));}
fn eyeDepthRaw(rawZ:f32)->f32{
  return 1./max(.000001,frame.inv[2].w*(2.*rawZ-1.)+frame.inv[3].w);
}
fn eyeDepthAt(p:vec2i)->f32{return eyeDepthRaw(textureLoad(sceneZ,p,0));}
fn locationAtRaw(p:vec2i,rawZ:f32)->vec4f{
  let clip=vec4f(((vec2f(p)+.5)/frame.counts.xy-.5)*vec2f(2.,-2.),2.*rawZ-1.,1.);
  // Reconstruct relative to the eye. Subtracting adjacent world positions
  // after unprojection loses millimetres on the far side of campus.
  let ray=view.centerRay.xyz+frame.inv[0].xyz*clip.x+frame.inv[1].xyz*clip.y;
  return vec4f(ray,1.)/max(.000001,frame.inv[2].w*clip.z+frame.inv[3].w);
}
fn locationAt(p:vec2i)->vec4f{return locationAtRaw(p,textureLoad(sceneZ,p,0));}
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
  if(frame.lawnInfo.w<.5||frame.sun.w<=0.){return 0.;}
  let dist=length(ray);let reach=min(42.,dist);
  if(reach<1.25){return 0.;}
  let direction=ray/max(.001,dist);
  let cosine=dot(direction,frame.dir.xyz);
  if(cosine<.22){return 0.;}
  let n=select(8,13,frame.lawnInfo.w>1.5);
  let invN=1./f32(n);
  let span=direction*reach;
  var lit=0.;
  for(var i=0;i<n;i++){
    let f=(f32(i)+seed)*invN;
    lit+=transmit(frame.eyeTime.xyz+span*f)*(1.-.33*f);
  }
  let phase=.171*smoothstep(.22,.76,cosine)+.39*pow(cosine,6.)+.53*pow(cosine,25.);
  return phase*lit*reach*frame.sun.w*invN;
}
fn contactSun(p:vec4f,n:vec3f,seed:f32,foot:f32)->f32{
  if(p.w>31.||frame.sun.w<.01||dot(n,frame.dir.xyz)<.061){return 0.;}
  let bias=clamp(foot*1.67,.0019,.036);
  let reach=clamp(.213+.031*p.w,.216,.617);
  let start=frame.eyeTime.xyz+p.xyz+n*bias;
  let exposed=transmit(start+frame.dir.xyz*.079);
  if(exposed<.044){return 0.;}
  let steps=select(6,10,frame.lawnInfo.w>1.5);
  let invSteps=1./f32(steps);
  var amount=0.;
  for(var i=0;i<steps;i++){
    let t=(f32(i)+.517+.38*seed)*invSteps;
    let r=.009+reach*t*(.22+.78*t);
    let clip=frame.vp*vec4f(start+frame.dir.xyz*r,1.);
    let uv=clip.xy/clip.w*vec2f(.5,-.5)+.5;
    if(clip.w<=0.||any(uv<vec2f(0.))||any(uv>=vec2f(1.))){break;}
    let hitPx=pixel(uv*frame.counts.xy);
    let hitRawZ=textureLoad(sceneZ,hitPx,0);
    let hitW=eyeDepthRaw(hitRawZ);
    let dz=clip.w-hitW;
    if(dz<=bias*.18){continue;}
    let hit=locationAtRaw(hitPx,hitRawZ);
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
  let rawZ=textureLoad(sceneZ,at,0);
  if(rawZ>=1.&&(frame.lawnInfo.w<.5||frame.sun.w<=0.)){
    return Lighting(vec4f(0.,0.,0.,64000.),vec4f(0.));
  }
  let p=locationAtRaw(at,rawZ);
  let seed=offsetSeed(pos.xy);
  var out=Lighting(vec4f(0.,shaft(p.xyz,seed),0.,min(64000.,p.w)),vec4f(0.));
  if(p.w>185.||rawZ>=1.){return out;}
  let xy=vec2f(at)+.5;
  let a=tangent(xy,vec2f(1.,0.),p.xyz);
  let b=tangent(xy,vec2f(0.,-1.),p.xyz);
  let v=cross(a,b);
  let n=v*inverseSqrt(max(1e-18,dot(v,v)));
  let R=clamp(.36+.062*p.w,.36,2.73);
  let invR2=1./(R*R);
  let foot=max(.00001,2.*length(frame.inv[1].xyz)*p.w/frame.counts.y);
  let radius=min(frame.counts.xy*.096,vec2f(R/foot));
  let count=select(select(12,18,frame.lawnInfo.w>1.5),7,frame.lawnInfo.w<.5);
  let invCount=1./f32(count);
  let doBounce=view.scale.z>0.&&p.w<43.;
  let eyeDir=select(vec3f(0.),normalize(p.xyz),doBounce);
  var dir=vec2f(cos(6.2831853*seed),sin(6.2831853*seed));
  var occlusion=0.;var bounced=vec3f(0.);
  for(var i=0;i<count;i++){
    let f=(f32(i)+.54+.38*seed)*invCount;
    let uv=pixel(xy+dir*max(vec2f(1.51),radius*f*f));
    let diff=locationAt(uv).xyz-p.xyz;
    let r2=max(.00001,dot(diff,diff));
    let strength=max(0.,dot(diff,n)*inverseSqrt(r2)-.064)*(1.-smoothstep(.13,1.,r2*invR2));
    occlusion+=strength;
    if(doBounce&&strength>.002){
      let c=min(textureLoad(sceneRGB,uv,0).rgb,vec3f(.89));
      let cosine=dot(diff,eyeDir);
      bounced+=c*strength*(.247+.753*saturate(1.-cosine*cosine/r2));
    }
    dir=mat2x2f(-.737369,.67549,-.67549,-.737369)*dir;
  }
  if(view.scale.z>0.){
    // Encode bounce in rgba8unorm with 0.5 scale (peak <= 0.53) to halve bandwidth.
    out.bounce=vec4f(bounced*(.591*(1.-smoothstep(21.,43.,p.w))*invCount),0.);
    out.field.z=contactSun(p,n,seed,foot);
  }
  out.field.x=min(.57,2.71*occlusion*invCount)*(1.-smoothstep(83.,168.,p.w));
  return out;
}
fn forwardScatter(uv:vec2f,seed:f32)->vec3f{
  if(frame.sun.w<.01){return vec3f(0.);}
  let source=frame.vp*vec4f(frame.dir.xyz,0.);
  if(source.w<.04){return vec3f(0.);}
  let delta=source.xy/source.w*vec2f(.5,-.5)+.5-uv;
  let d=length(delta*vec2f(length(frame.inv[0].xyz),length(frame.inv[1].xyz)));
  if(d>1.04){return vec3f(0.);}
  var visible=0.;
  for(var i=0;i<12;i++){
    let s=uv+delta*((f32(i)+seed)*.071);
    if(all(s>vec2f(0.))&&all(s<vec2f(1.))){
      visible+=smoothstep(19.,65.,eyeDepthAt(pixel(s*frame.counts.xy)));
    }
  }
  let amount=(1.-smoothstep(.75,1.03,d))*(.012*exp(-d*3.42)+.016*exp(-d*11.7))*min(1.,source.w*3.)*frame.sun.w;
  return mix(vec3f(1.,.799,.465),vec3f(.62,.70,.88),frame.weather.w)*(1.-.6*frame.weather.w)*amount*visible/12.;
}
@fragment fn combine(@builtin(position) pos:vec4f)->@location(0) vec4f{
  let at=vec2i(pos.xy);let src=textureLoad(sceneRGB,at,0);
  let rawZ=textureLoad(sceneZ,at,0);
  if(rawZ>=1.){
    if(frame.sun.w<.01){return src;}
    let uv=pos.xy/frame.counts.xy;
    let skyShaft=textureSampleLevel(fields,linearClamp,uv,0.).y;
    let scatter=forwardScatter(uv,offsetSeed(pos.xy));
    if(skyShaft<=0.&&dot(scatter,scatter)<=0.){return src;}
    let warm=1.-frame.light.b;
    var color=sqrt(max(src.rgb,vec3f(0.)));
    color+=skyShaft*mix(vec3f(.0073,.0076,.0079),vec3f(.0217,.0173,.0114),warm)+scatter;
    return vec4f(color*color,src.a);
  }
  let depth=eyeDepthRaw(rawZ);
  let center=pos.xy/view.scale.xy-.5;
  let nearest=vec2i(round(center));
  let df=center-vec2f(nearest);
  let limit=vec2i(textureDimensions(fields))-1;
  // Filter across a continuous 3x3 low-res neighborhood (matching WebGL 2's
  // 9-tap bilateral footprint) so gather()'s IGN noise cancels smoothly.
  let ux=vec3f(-1.-df.x,-df.x,1.-df.x)*(2./3.);
  let uy=vec3f(-1.-df.y,-df.y,1.-df.y)*(2./3.);
  let wx=max(vec3f(0.),1.-ux*ux);
  let wy=max(vec3f(0.),1.-uy*uy);
  let invDepth=32./max(1.,depth);
  let useBounce=view.scale.z>0.&&depth<44.;
  var total=0.;var local=vec3f(0.);var bounce=vec3f(0.);
  for(var y=0;y<3;y++){
    let ky=wy[y];
    let iy=clamp(nearest.y+y-1,0,limit.y);
    for(var x=0;x<3;x++){
      let id=vec2i(clamp(nearest.x+x-1,0,limit.x),iy);
      let v=textureLoad(fields,id,0);
      let w=wx[x]*ky/(1.+abs(depth-v.w)*invDepth);
      total+=w;local+=v.xyz*w;
      if(useBounce){bounce+=textureLoad(bounceMap,id,0).xyz*w;}
    }
  }
  total=max(total,.000001);
  local/=total;bounce*=2./total;
  let mask=clamp(src.a,0.,1.);
  var color=sqrt(max(src.rgb,vec3f(0.)))*(1.-clamp(local.x,0.,.54)*mask*vec3f(1.03,.981,.92));
  let warm=1.-frame.light.b;
  let remove=mix(vec3f(.316,.298,.247),vec3f(.378,.312,.212),warm);
  color*=1.-remove*local.z*mix(.413,1.,mask);
  if(useBounce){color*=sqrt(1.+1.193*bounce/(.205+src.rgb));}
  color+=local.y*mix(vec3f(.0073,.0076,.0079),vec3f(.0217,.0173,.0114),warm);
  if(frame.sun.w>=.01){color+=forwardScatter(pos.xy/frame.counts.xy,offsetSeed(pos.xy));}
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
    {binding:6,visibility:F,texture:{}},
    {binding:8,visibility:F,sampler:{}}
  ]});
  const pipeline=(entryPoint,formats,bindLayout)=>d.createRenderPipelineAsync({
    label:entryPoint,layout:d.createPipelineLayout({bindGroupLayouts:[bindLayout]}),
    vertex:{module,entryPoint:'triangle'},
    fragment:{module,entryPoint,targets:formats.map(format=>({format}))}
  });
  const [gather,combine]=await Promise.all([
    pipeline('gather',['rgba16float','rgba8unorm'],gatherLayout),
    pipeline('combine',['rgba16float'],combineLayout)
  ]);
  const sampler=d.createSampler({compare:'less-equal',magFilter:'linear',minFilter:'linear'});
  const linear=d.createSampler({magFilter:'linear',minFilter:'linear'});
  const dimensions=d.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const dims=new Float32Array(8);
  let low,bounce,result,fields,near,output,bound;
  const groups=new Map();
  function release(){
    low?.destroy();bounce?.destroy();result?.destroy();groups.clear();
    low=bounce=result=fields=near=output=bound=null
  }
  function render(r,view){
    const {game:g,color:{width:w,height:h},encoder}=r;
    const fraction=g.software?.42:g.q===0?.45:g.q===2?.75:.57;
    const x=Math.max(1,Math.floor(w*fraction)),y=Math.max(1,Math.floor(h*fraction));
    if(low?.width!==x||low.height!==y||result?.width!==w||result.height!==h){
      release();
      const make=(size,format,usage)=>d.createTexture({size,format,usage:GPUTextureUsage.RENDER_ATTACHMENT|usage});
      low=make([x,y],'rgba16float',GPUTextureUsage.TEXTURE_BINDING);fields=low.createView();
      bounce=make([x,y],'rgba8unorm',GPUTextureUsage.TEXTURE_BINDING);near=bounce.createView();
      // Match r.color's usage flags so we can ping-pong swap instead of copying.
      result=make([w,h],'rgba16float',GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST);output=result.createView()
    }
    dims[0]=w/x;dims[1]=h/y;dims[2]=+(!g.compact&&g.q>0);dims[3]=0;
    writeContactRay(dims,r.inverse.elements,g.camera.position);
    d.queue.writeBuffer(dimensions,0,dims);
    if(!bound||bound.cameras!==r.cameras||bound.z!==r.z||bound.maps!==r.maps||
       bound.fields!==fields||bound.near!==near){
      groups.clear();
      bound={cameras:r.cameras,z:r.z,maps:r.maps,fields,near}
    }
    let pair=groups.get(r.hdr);
    if(!pair){
      const cam={buffer:r.cameras,size:cameraBytes},dim={buffer:dimensions};
      pair={
        gather:d.createBindGroup({layout:gatherLayout,entries:[
          {binding:0,resource:cam},{binding:1,resource:r.z},{binding:2,resource:r.hdr},
          {binding:3,resource:r.maps},{binding:4,resource:sampler},{binding:7,resource:dim}
        ]}),
        combine:d.createBindGroup({layout:combineLayout,entries:[
          {binding:0,resource:cam},{binding:1,resource:r.z},{binding:2,resource:r.hdr},
          {binding:5,resource:fields},{binding:6,resource:near},{binding:7,resource:dim},
          {binding:8,resource:linear}
        ]})
      };
      groups.set(r.hdr,pair)
    }
    const draw=(pipeline,group,views,label)=>{
      const pass=encoder.beginRenderPass({label,timestampWrites:r.timer?.pass('contact'),
        colorAttachments:views.map(v=>({view:v,loadOp:'clear',storeOp:'store'}))});
      pass.setPipeline(pipeline);pass.setBindGroup(0,group,[view]);pass.draw(3);pass.end()
    };
    draw(gather,pair.gather,[fields,near],'Contact, bounce and shafts');
    draw(combine,pair.combine,[output],'Depth-aware reconstruction');
    // Swap the ping-pong HDR targets instead of a full-resolution copyTextureToTexture.
    const prevColor=r.color,prevHdr=r.hdr;
    r.optics.image=r.color=result;r.hdr=output;
    result=prevColor;output=prevHdr
  }
  return {render,release,destroy(){release();dimensions.destroy()}}
}
