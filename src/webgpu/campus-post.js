// Browser counterpart of optics.js. Screen UVs, reprojection and noise use
// bottom-left coordinates until texture access. WebGPU clip depth is [0,1].
// The main color target stores display RGB and an AO receiver weight, just
// like the WebGL framebuffer. Neither channel may be premultiplied here.
const view=/* wgsl */`
struct View{
  pixel:vec2f, pitch:vec2f,
  clip:vec2f, plane:vec2f,
  sunUV:vec3f, quality:f32,
  key:vec3f, direct:f32,
  time:f32, exposure:f32, late:f32, moon:f32,
  spatial:f32, history:f32, local:f32, rays:f32,
  focus:vec2f, taps:f32, indoor:f32,
  eyeToLight:mat4x4f, reprojection:mat4x4f,
}
@group(0) @binding(0) var<uniform> u:View;
@group(0) @binding(1) var image:texture_2d<f32>;
@group(0) @binding(2) var zBuffer:texture_depth_2d;
@group(0) @binding(3) var smoothSampler:sampler;
@vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
  return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.);
}
fn flip(st:vec2f)->vec2f{return vec2f(st.x,1.-st.y);}
fn sample(t:texture_2d<f32>,v:vec2f)->vec4f{
  return textureSampleLevel(t,smoothSampler,flip(v),0.);
}
fn depthZ(v:vec2f)->f32{
  let size=vec2i(textureDimensions(zBuffer));
  // Select the upper pixel on exact edges, as in the survey shaders.
  let p=clamp(vec2i(v*vec2f(size)),vec2i(0),size-1);
  return textureLoad(zBuffer,vec2i(p.x,size.y-1-p.y),0);
}
fn eye(z:f32)->f32{return u.clip.x/(1.-z*(1.-u.clip.x/u.clip.y));}
fn depth(v:vec2f)->f32{return eye(depthZ(v));}
fn point(v:vec2f)->vec3f{
  let p=(floor(v/u.pixel+.01)+.5)*u.pixel;
  return vec3f((p*2.-1.)*u.plane,-1.)*depth(p);
}
fn luma(c:vec3f)->f32{return dot(c,vec3f(.25,.67,.08));}
fn randomN(p:vec2f)->f32{return fract(52.982*fract(dot(p,vec2f(.06711056,.00583715))));}
`;

// Match gather and local-light.js. A single reduced-resolution draw gathers
// both buffers, with the second attachment omitted on compact / tier zero.
function gather(local){
  return view+/* wgsl */`
@group(0) @binding(4) var shaft:texture_depth_2d;
@group(0) @binding(5) var solar:sampler_comparison;
struct Fields{
  @location(0) field:vec4f,
  ${local?'@location(1) nearby:vec4f,':''}
}
fn visibility(p:vec3f)->f32{
  return textureSampleCompareLevel(shaft,solar,flip(p.xy),p.z);
}
fn sunContact(p:vec3f,n:vec3f,seed:f32)->f32{
  let d=-p.z;
  let facing=dot(n,u.key);
  if(d>31.||facing<.061){return 0.;}
  let footprint=d*max(u.pixel.x*u.plane.x,u.pixel.y*u.plane.y)*2.;
  let bias=clamp(footprint*1.67,.0019,.036);
  let end=clamp(.213+.031*d,.216,.617);
  let anchor=p+n*bias;
  let q=(u.eyeToLight*vec4f(anchor+u.key*.079,1.)).xyz;
  var exposed=1.;
  if(all(q>vec3f(.01))&&all(q<vec3f(.99))){
    exposed=visibility(q);
    if(exposed<.044){return 0.;}
  }
  let count=select(6,10,u.quality>1.5);
  var peak=0.;
  for(var j=0;j<count;j++){
    let s=(f32(j)+.517+.38*seed)/f32(count);
    let r=.009+end*s*(.22+.78*s);
    let spot=anchor+u.key*r;
    if(spot.z>-.051){break;}
    let t=(spot.xy/max(.001,-spot.z))/u.plane*.5+.5;
    if(any(t<u.pixel)||any(t>1.-u.pixel)){break;}
    let obstacle=point(t);
    let delta=obstacle.z-spot.z;
    if(delta<=bias*.18){continue;}
    let thickness=.024+3.1*footprint+.123*r;
    let weight=1.-smoothstep(thickness*.23,thickness,delta);
    let h=smoothstep(.51*bias,1.59*bias,dot(obstacle-p,n));
    peak=max(peak,weight*h*(1.-smoothstep(.24,1.,s)));
    if(peak>.944){break;}
  }
  return peak*exposed*smoothstep(.061,.277,facing)*(1.-smoothstep(13.,31.,d));
}
fn throughAir(p:vec3f,seed:f32)->vec3f{
  if(u.quality<.5||u.direct<=0.){return vec3f(0);}
  let z=length(p);
  let march=min(42.,z);
  let ray=p/max(.001,z);
  let cosine=dot(ray,u.key);
  if(cosine<.22||march<1.25){return vec3f(0);}
  let first=u.eyeToLight[3].xyz;
  let run=(u.eyeToLight*vec4f(ray*march,0.)).xyz;
  let count=select(8,13,u.quality>1.5);
  var lit=0.;
  for(var i=0;i<count;i++){
    let f=(f32(i)+seed)/f32(count);
    let q=first+f*run;
    let edge=max(abs(q.x-.5),abs(q.y-.5));
    if(edge>.5){break;}
    lit+=visibility(q)*(1.-smoothstep(.405,.5,edge))*(1.-.33*f);
  }
  let phase=.171*smoothstep(.22,.76,cosine)+.39*pow(cosine,6.)+.53*pow(cosine,25.);
  let amount=phase*lit*march/f32(count);
  return mix(vec3f(.0073,.0076,.0079),vec3f(.0217,.0173,.0114),u.late)*amount*u.direct;
}
fn tangent(p:vec3f,dir:vec2f)->vec3f{
  let at=.5-.5*p.xy/(p.z*u.plane);
  let a=point(at+dir)-p;
  let b=p-point(at-dir);
  return select(b,a,dot(a,a)<dot(b,b));
}
fn glow(st:vec2f)->vec3f{
  let c=sample(image,st).rgb;
  return c*smoothstep(.615,1.,luma(c));
}
@fragment fn fragment(@builtin(position) pos:vec4f)->Fields{
  let xy=vec2f(pos.x,round(1./u.pitch.y)-pos.y);
  let st=xy*u.pitch;
  let seed=randomN(xy);
  let p=point(st);
  let d=-p.z;
  var fields:Fields;
  var ao=0.;
  if(d<=185.){
    let n=normalize(cross(tangent(p,vec2f(u.pixel.x,0.)),tangent(p,vec2f(0.,u.pixel.y))));
    let radius=clamp(.36+.062*d,.36,2.73);
    let offset=min(vec2f(.096),radius/(u.plane*2.*d));
    var sum=0.;
    var bounced=vec3f(0.);
    let angle=6.2831853*seed;
    var dir=vec2f(sin(angle),cos(angle));
    let count=select(select(7,12,u.quality>.5),18,u.quality>1.5);
    for(var j=0;j<count;j++){
      let f=(f32(j)+.54+.38*seed)/f32(count);
      let at=st+dir*max(u.pixel*1.51,offset*(f*f));
      let v=point(at)-p;
      let r2=max(.00001,dot(v,v));
      let strength=max(0.,dot(v,n)*inverseSqrt(r2)-.064);
      let amount=strength*(1.-smoothstep(.13,1.,r2/(radius*radius)));
      sum+=amount;
      ${local?`if(d<43.&&amount>.002&&all(at>u.pixel)&&all(at<1.-u.pixel)){
        let c=min(sample(image,at).rgb,vec3f(.943));
        let facing=.247+.753*max(0.,1.-v.z*v.z/r2);
        bounced+=c*c*(amount*facing);
      }`:''}
      dir=mat2x2f(-.737369,.67549,-.67549,-.737369)*dir;
    }
    ${local?`let scale=4.728*(1.-smoothstep(21.,43.,d))/f32(count);
    fields.nearby=vec4f(bounced*scale,sunContact(p,n,seed));`:''}
    ao=min(.57,sum*2.71/f32(count))*(1.-smoothstep(83.,168.,d));
  }
  let dp=u.pixel*1.45;
  let diagonal=vec2f(dp.x,-dp.y);
  let shine=(glow(st+dp)+glow(st-dp)+glow(st+diagonal)+glow(st-diagonal))*.25;
  fields.field=vec4f(shine+throughAir(p,seed),ao);
  return fields;
}`
}

// Five-tap cubic reprojection and variance clipping from temporal.js.
// Reproject pixel centers through the *unjittered* camera, not the rays.
const history=/* wgsl */`
@group(0) @binding(4) var previous:texture_2d<f32>;
fn packDepth(z:f32)->f32{return log2(max(z+.25,.25))*.0625+.125;}
struct Cross{a:vec3f,b:vec3f,c:vec3f,d:vec3f}
fn neighbors(st:vec2f)->Cross{
  let x=vec2f(u.pixel.x,0.);
  let y=vec2f(0.,u.pixel.y);
  return Cross(sample(image,st-x).rgb,sample(image,st+x).rgb,sample(image,st+y).rgb,sample(image,st-y).rgb);
}
fn resolve(st:vec2f,current:vec3f,raw:f32,center:vec3f,t:Cross)->vec3f{
  if(u.history<0.){
    let old=sample(previous,st).rgb;
    return sqrt(mix(current*current,old*old,-u.history));
  }
  if(u.history<.01){return current;}
  let back=u.reprojection*vec4f(st*2.-1.,raw,1.);
  let uv=back.xy/max(back.w,.000001)*.5+.5;
  if(back.w<=0.||any(uv<u.pixel)||any(uv>1.-u.pixel)){return current;}
  let base=(floor(uv/u.pixel-.5)+.5)*u.pixel;
  let s=(uv-base)/u.pixel;
  let w0=-.5*s*(1.-s)*(1.-s);
  let w3=-.5*s*s*(1.-s);
  let w2=s*(.5+s*(2.-1.5*s));
  let w12=1.-w0-w3;
  let mid=base+u.pixel*w2/w12;
  var last=sample(previous,mid)*w12.x*w12.y;
  last+=sample(previous,vec2f(base.x-u.pixel.x,mid.y))*w0.x*w12.y;
  last+=sample(previous,vec2f(base.x+2.*u.pixel.x,mid.y))*w3.x*w12.y;
  last+=sample(previous,vec2f(mid.x,base.y-u.pixel.y))*w12.x*w0.y;
  last+=sample(previous,vec2f(mid.x,base.y+2.*u.pixel.y))*w12.x*w3.y;
  last/=1.-(w0.x+w3.x)*(w0.y+w3.y);
  let drift=abs(last.a-packDepth(eye(back.z/back.w)));
  let speed=length((uv-st)/u.pixel);
  let hi=max(center,max(max(t.a,t.b),max(t.c,t.d)));
  let lo=min(center,min(min(t.a,t.b),min(t.c,t.d)));
  let average=(t.a+t.b+t.c+t.d+center)*.2;
  let sigma=sqrt(abs((t.a*t.a+t.b*t.b+t.c*t.c+t.d*t.d+center*center)*.2-average*average));
  let moving=smoothstep(1.,11.,speed);
  let envelope=sigma*mix(1.65,1.22,moving)+.032;
  let bias=current-center;
  let minimum=min(current,max(lo-.014,average-envelope)+bias*.59);
  let maximum=max(current,min(hi+.014,average+envelope)+bias*.59);
  let valid=clamp(last.rgb,minimum,maximum);
  let confidence=1.-smoothstep(.0035,.014,drift);
  let amount=u.history*mix(mix(.862,.122,moving),1.,confidence);
  let positive=max(valid,vec3f(0.));
  return sqrt(mix(current*current,positive*positive,amount*(1.-.287*moving)));
}
`;
const interior=view+history+/* wgsl */`
@fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
  let st=flip(pos.xy*u.pixel);
  let center=sample(image,st).rgb;
  let raw=depthZ(st);
  return vec4f(resolve(st,center,raw,center,neighbors(st)),packDepth(eye(raw)));
}`;

function finish(local){
  return view+history+/* wgsl */`
@group(0) @binding(5) var field:texture_2d<f32>;
@group(0) @binding(6) var rayLight:texture_2d<f32>;
${local?'@group(0) @binding(7) var nearby:texture_2d<f32>;':''}
fn lowpass(color:vec3f,t:Cross)->vec3f{
  let mean=(t.a+t.b+t.c+t.d)*.25;
  let delta=color-mean;
  let diff=abs(delta);
  let ridge=max(abs(luma(delta)),.29*max(diff.x,max(diff.y,diff.z)));
  let across=max(abs(luma(t.a-t.b)),abs(luma(t.c-t.d)));
  if(u.spatial==0.){
    let edge=smoothstep(.15,.52,max(across,ridge));
    return clamp(color+delta*mix(.132,-.096,edge),vec3f(0.),vec3f(3.28));
  }
  let shape=ridge/max(.03,ridge+.25*across);
  let weight=smoothstep(.027,.147,max(across,2.*ridge));
  let amount=u.spatial*(.105+.395*smoothstep(.426,.81,shape));
  let energy=(t.a*t.a+t.b*t.b+t.c*t.c+t.d*t.d)*.25;
  let rms=sqrt(mix(color*color,energy,amount));
  let filtered=mix(mix(color,mean,amount),rms,.665);
  let detail=color+clamp(delta*.064,vec3f(-.008),vec3f(.008));
  return clamp(mix(detail,filtered,weight),vec3f(0.),vec3f(3.28));
}
fn tone(color:vec3f)->vec3f{
  let c=color*(1.+(u.exposure-1.)*(1.-.938*smoothstep(vec3f(.43),vec3f(.986),color)));
  let y=luma(c);
  let sky=smoothstep(.44,.9,y);
  let balance=mix(vec3f(.96,.997,1.066),vec3f(1.053,1.012,.946),sky*.89+.12);
  let tint=mix(vec3f(.984,.994,1.057),vec3f(1.057,1.003,.945),smoothstep(.19,.687,y));
  let s=max(vec3f(0.),mix(vec3f(y),c,.905)*balance*mix(vec3f(1.),tint,u.late));
  let peak=max(max(s.x,s.y),s.z);
  let end=min(s,vec3f(.844))+.156*(1.-exp(-max(s-.844,vec3f(0.))/.156));
  let lum=.844+.156*(1.-exp(-max(0.,peak-.844)/.156));
  let safe=s*(lum/max(.001,peak));
  let rolled=select(s,mix(safe,end,.63+.257*smoothstep(.887,1.51,peak)),peak>=.844);
  return rolled+.213*rolled*(1.-rolled)*(2.*rolled-.867)
    +vec3f(.011,.009,.006)*smoothstep(.024,.188,y)*(1.-smoothstep(.194,.407,y));
}
const ring=array<vec2f,8>(
  vec2f(1.,0.),vec2f(.7071068,.7071068),vec2f(0.,1.),vec2f(-.7071068,.7071068),
  vec2f(-1.,0.),vec2f(-.7071068,-.7071068),vec2f(0.,-1.),vec2f(.7071068,-.7071068));
@fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
  let xy=vec2f(pos.x,round(1./u.pixel.y)-pos.y);
  let st=xy*u.pixel;
  let center=sample(image,st);
  let taps=neighbors(st);
  var color=lowpass(center.rgb,taps);
  let raw=depthZ(st);
  let z=eye(raw);
  let light=sample(field,st);
  var total=1.;
  var shine=light.rgb;
  var ao=light.a;
  ${local?'var ambient=sample(nearby,st);':''}
  for(var i=0;i<8;i++){
    let d=ring[i];
    let at=st+d*u.pitch*1.13;
    let s=sample(field,at);
    let weight=1./(1.+abs(z-depth(at))*28./max(1.,z));
    ao+=weight*s.a;
    total+=weight;
    ${local?'ambient+=weight*sample(nearby,at);':''}
    shine+=sample(field,st+d*u.pitch*select(4.26,3.26,i<4)).rgb;
  }
  ao=clamp(ao/total,0.,.54)*center.a;
  color*=1.-ao*vec3f(1.03,.981,.92);
  ${local?`let bounce=ambient/total;
  let shadow=bounce.a*mix(.413,1.,center.a);
  let remove=mix(vec3f(.316,.298,.247),vec3f(.378,.312,.212),u.late);
  let indirect=1.193*(bounce.rgb*.25)/(vec3f(.205)+color*color);
  color*=mix(vec3f(1.),(1.-remove*shadow)*sqrt(1.+indirect),u.local);`:''}
  if(u.rays>=.001&&z<34.){
    let d=min(1.,log2(1.+z)/6.);
    let size=vec2i(textureDimensions(rayLight));
    let grid=st*vec2f(size)-.5;
    let sub=fract(grid);
    var response=vec3f(0.);
    var sum=.011;
    for(var i=0;i<4;i++){
      let cell=vec2i(i&1,i>>1u);
      let w=1.-abs(sub-vec2f(cell));
      let v=textureLoad(rayLight,clamp(vec2i(floor(grid))+cell,vec2i(0),size-1),0);
      let weight=w.x*w.y*(1.-smoothstep(.0043,.019,abs(d-v.a)));
      response+=(v.rgb-128./255.)*weight;
      sum+=weight;
    }
    let sensitivity=mix(.893,.293,smoothstep(.256,.857,luma(color)))*mix(.657,1.,center.a);
    color*=1.+u.rays*sensitivity*response/(1.48*sum);
  }
  color+=shine*.111111*vec3f(.18,.158,.132)*(1.-color*.61);
  let delta=u.sunUV.xy-st;
  let d=length(delta*u.plane);
  if(u.sunUV.z>.04&&d<1.04&&u.direct>.01){
    var occl=0.;
    let seed=randomN(xy);
    for(var i=0;i<10;i++){
      let q=st+delta*((f32(i)+seed)*.071);
      let open=smoothstep(260.,940.,depth(q));
      let border=min(q,1.-q);
      occl+=open*smoothstep(.0,.023,min(border.x,border.y));
    }
    let power=(1.-smoothstep(.75,1.03,d))*(.012*exp(-d*3.42)+.016*exp(-d*11.7))*min(1.,u.sunUV.z*3.)*u.direct;
    color+=mix(vec3f(1.,.799,.465),vec3f(.62,.70,.88),u.moon)*(1.-.6*u.moon)*occl*power;
  }
  color=tone(color);
  let lens=(st-.5)*1.5;
  color*=1.024-.121*dot(lens,lens);
  color+=(randomN(xy+floor(u.time*17.))-.5)*.0105;
  return vec4f(clamp(resolve(st,color,raw,center.rgb,taps),vec3f(0.),vec3f(1.)),packDepth(z));
}`
}

// The camera and normal presentation share the final sharpening pass.
// Only the photo lens needs the Vogel-disk integral and focus depth.
function present(lens){
  return view+/* wgsl */`
fn median(a:f32,b:f32,c:f32)->f32{return max(min(a,b),min(max(a,b),c));}
fn subject()->f32{
  let x=vec2f(1.88*u.pixel.x,0.);
  let y=vec2f(0.,1.88*u.pixel.y);
  let c=depth(u.focus);
  let h=median(c,depth(u.focus+x),depth(u.focus-x));
  let v=median(c,depth(u.focus+y),depth(u.focus-y));
  return median(c,h,v);
}
@fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f{
  let st=flip(pos.xy*u.pixel);
  let c=sample(image,st).rgb;
  let x=vec2f(u.pixel.x,0.);
  let y=vec2f(0.,u.pixel.y);
  let around=sample(image,st+x).rgb+sample(image,st-x).rgb+sample(image,st+y).rgb+sample(image,st-y).rgb;
  let sharp=c+.328*clamp(c-around*.25,vec3f(-.107),vec3f(.107));
  ${lens?`let d=depth(st);
  let f=.018/max(u.plane.x,u.plane.y);
  let focal=max(f+.048,subject());
  let pitch=min(u.pixel.x,u.pixel.y);
  let radius=f*f/(2.*1.8*.036*pitch*(focal-f));
  let cap=min(26.,.016/pitch);
  let circle=clamp(radius*(1.-focal/d),-cap,cap);
  let extent=abs(circle);
  if(extent<.46){return vec4f(sharp,1.);}
  var dir=vec2f(.887,.462);
  var weight=1.;
  var sum=c*c;
  for(var j=0;j<i32(u.taps);j++){
    let r=sqrt((.58+f32(j))/u.taps)*extent;
    let uv=st+dir*r*u.pixel;
    let z=depth(uv);
    let disk=clamp(radius*(1.-focal/z),-cap,cap);
    var w=smoothstep(r-.74,r+.63,abs(disk));
    if(circle<0.){w*=1.-smoothstep(.036,.228,(z-d)/max(.1,d));}
    else if(disk<-.15){w*=.384;}
    let col=sample(image,uv).rgb;
    w*=1.+1.14*smoothstep(.825,1.,max(col.r,max(col.g,col.b)));
    sum+=w*col*col;
    weight+=w;
    dir=mat2x2f(-.7373689,.6754903,-.6754903,-.7373689)*dir;
  }
  let soft=sqrt(sum/weight);
  return vec4f(mix(sharp,soft,smoothstep(.46,1.44,extent)),1.);`:'return vec4f(sharp,1.);'}
}`
}

// 4x High uses exactly one depth value for AO, ray traversal and history.
// WebGPU does not implicitly resolve depth when it resolves a color target.
const resolveDepth=/* wgsl */`
@group(0) @binding(0) var z:texture_depth_multisampled_2d;
@vertex fn vertex(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
  return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.);
}
@fragment fn fragment(@builtin(position) p:vec4f)->@builtin(frag_depth) f32{
  return textureLoad(z,vec2i(p.xy),0);
}`;

const rgba='rgba8unorm';
function colors(device,label,width,height){
  const texture=device.createTexture({label,format:rgba,size:[width,height],
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
  return {texture,view:texture.createView(),dispose:()=>texture.destroy()}
}
function pass(device,async,label,code,formats,depthStencil){
  const module=device.createShaderModule({label,code});
  const descriptor={label,layout:'auto',vertex:{module,entryPoint:'vertex'},
    fragment:{module,entryPoint:'fragment',targets:formats.map(format=>({format}))},depthStencil};
  if(async)return device.createRenderPipelineAsync(descriptor).then(pipeline=>record(device,label,pipeline));
  return record(device,label,device.createRenderPipeline(descriptor))
}
function record(device,label,pipeline){
  const layout=pipeline.getBindGroupLayout(0);
  const groups=new Map();
  const execute=(encoder,slot,inputs,targets,depth)=>{
    let entry=groups.get(slot);
    if(!entry||inputs.some((resource,i)=>entry.inputs[i]!==resource)){
      const entries=[];
      inputs.forEach((resource,binding)=>{if(resource)entries.push({binding,resource})});
      const bind=device.createBindGroup({label,layout,entries});
      groups.set(slot,entry={inputs,bind})
    }
    const rp=encoder.beginRenderPass({label,colorAttachments:targets.map(view=>({view,loadOp:'clear',storeOp:'store'})),
      depthStencilAttachment:depth?{view:depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}:undefined});
    rp.setPipeline(pipeline);
    rp.setBindGroup(0,entry.bind);
    rp.draw(3);
    rp.end()
  }
  execute.release=()=>groups.clear();
  return execute
}

export class CampusPost{
  constructor(device,temporal){
    this.device=device;
    this.temporal=temporal;
    this.params=new Float32Array(60);
    this.buffer={buffer:device.createBuffer({label:'Campus exposure and reprojection',size:this.params.byteLength,
      usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})};
    this.linear=device.createSampler({minFilter:'linear',magFilter:'linear'});
    this.solar=device.createSampler({minFilter:'linear',magFilter:'linear',compare:'less-equal'});
    this.blank=colors(device,'No history',1,1);
    this.format=navigator.gpu.getPreferredCanvasFormat();
    this.views=new WeakMap();
    this.pending=new Map();
    this.passes=new Map()
  }
  setup(width,height,q,history,local,factor,inside){
    if(this.width===width&&this.height===height&&this.q===q&&this.temporalOn===history&&
      this.local===local&&this.inside===inside)return;
    this.release();
    Object.assign(this,{width,height,q,temporalOn:history,local,inside});
    this.gatherKey=local?'gather-local':'gather';
    this.resolveKey=(inside?'indoor':local?'outdoor-local':'outdoor')+(history?'-taa':'');
    const w=Math.max(1,Math.floor(width*factor)),h=Math.max(1,Math.floor(height*factor));
    if(!inside){
      this.low=colors(this.device,'Contact and bright pass',w,h);
      if(local)this.near=colors(this.device,'Short range indirect light',w,h)
    }
    if(history)this.temporal.buffers=[0,1].map(i=>colors(this.device,'Frame history '+i,width,height));
    this.params.set([1/width,1/height,1/w,1/h]);
    this.index=0
  }
  release(){
    this.low?.dispose();this.near?.dispose();
    this.low=this.near=null;
    this.resolved?.destroy();this.resolved=null;
    this.temporal.resize(1,1,false);
    // Shader modules and pipelines are independent of target dimensions.
    // Drop only the old views on a resize or a camera mode change.
    for(const pass of this.passes.values())pass.release()
  }
  dispose(){
    this.release();
    this.disposed=true;this.passes.clear();
    this.buffer.buffer.destroy();
    this.blank.dispose()
  }
  build(key,async){
    const {device,format}=this;
    if(key==='depth')return pass(device,async,'Resolve camera depth',resolveDepth,[],
      {format:'depth32float',depthWriteEnabled:true,depthCompare:'always'});
    if(key==='Lens'||key==='Sharpen')return pass(device,async,key,present(key==='Lens'),[format]);
    const local=key.includes('-local');
    if(key.startsWith('gather'))
      return pass(device,async,'Contact, bounce and shafts',gather(local),local?[rgba,rgba]:[rgba]);
    return pass(device,async,'Reconstruct and expose',key.startsWith('indoor')?interior:finish(local),
      [key.endsWith('-taa')?rgba:format])
  }
  get(key){
    const {passes}=this;
    if(!passes.has(key))passes.set(key,this.build(key,false));
    return passes.get(key)
  }
  warmup(samples,lens=false){
    const {passes,pending}=this;
    if(!this.device.createRenderPipelineAsync)return;
    const keys=[this.resolveKey];
    if(!this.inside)keys.push(this.gatherKey);
    if(this.temporalOn)keys.push(lens?'Lens':'Sharpen');
    if(samples>1)keys.push('depth');
    return Promise.all(keys.map(key=>{
      if(passes.has(key))return;
      if(!pending.has(key))pending.set(key,this.build(key,true).then(run=>{
        if(!this.disposed&&!passes.has(key))passes.set(key,run)
      }).finally(()=>pending.delete(key)));
      return pending.get(key)
    }))
  }
  view(texture){
    let v=this.views.get(texture);
    if(!v)this.views.set(texture,v=texture.createView());
    return v
  }
  prepareDepth(encoder,depth){
    if(depth.sampleCount===1)return depth;
    if(!this.resolved){
      this.resolved=this.device.createTexture({label:'Single-sample depth',size:[depth.width,depth.height],
        format:'depth32float',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
    }
    this.get('depth')(encoder,0,[this.view(depth)],[],this.view(this.resolved));
    return this.resolved
  }
  encode(encoder,{camera,color,depth,sunDepth,output,bounce,rayStrength=1,eyeToLight,key,sunUV,weather,late,
    exposure,time,spatial,lens,capturing,localStrength=1}){
    const {device,temporal:t,params:p,buffer,linear,inside,local,index}=this;
    const proj=camera.projectionMatrix.elements;
    p[4]=camera.near;p[5]=camera.far;p[6]=1/proj[0];p[7]=1/proj[5];
    sunUV.toArray(p,8);p[11]=this.q;
    key.toArray(p,12);p[15]=1-weather.x;
    p[16]=time;p[17]=exposure;p[18]=late;p[19]=weather.y;
    p[20]=spatial;p[21]=t.u.historyMix.value;p[22]=localStrength;p[23]=bounce?rayStrength:0;
    p[24]=lens?.x??.5;p[25]=lens?.y??.5;p[26]=capturing?52:this.q===2?30:20;p[27]=+inside;
    eyeToLight.toArray(p,28);
    t.u.reprojection.value.toArray(p,44);
    device.queue.writeBuffer(buffer.buffer,0,p);
    const source=this.view(color),z=this.view(depth);
    if(!inside){
      this.get(this.gatherKey)(encoder,0,[buffer,source,z,linear,this.view(sunDepth),this.solar],
        local?[this.low.view,this.near.view]:[this.low.view])
    }
    const frame=t.buffers?.[0]?.view,previous=t.buffers?.[1]?.view??this.blank.view;
    const inputs=[buffer,source,z,linear,previous];
    if(!inside){
      inputs.push(this.low.view,bounce?this.view(bounce):this.blank.view);
      if(local)inputs.push(this.near.view)
    }
    this.get(this.resolveKey)(encoder,index,inputs,[frame??output]);
    if(frame&&output){
      const op=lens?'Lens':'Sharpen';
      this.get(op)(encoder,index,[buffer,frame,lens?z:null,linear],[output])
    }
    if(frame)this.index=1-index
  }
}
