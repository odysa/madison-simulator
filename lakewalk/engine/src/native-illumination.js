// The same campus probes and short-range lamp transport as the CPU
// simulation. A change of sun preset or streamed light cell updates only
// its own texture. No per-frame scene readback.
export const illuminationWGSL=`
struct Bounce {
  rect:vec4f, origin:vec4f, shape:vec4f, lamps:array<vec4f,8>, slots:array<vec4f,8>
}
@group(2) @binding(4) var lampDepth:texture_depth_2d;
@group(2) @binding(5) var campusProbes:texture_2d<f32>;
@group(2) @binding(6) var lampFlux:texture_2d<f32>;
@group(2) @binding(7) var fieldSampler:sampler;
@group(2) @binding(8) var<uniform> bounce:Bounce;
fn indirect(p:vec3f,n:vec3f)->vec3f{
  if(frame.counts.w!=0.||bounce.rect.z==0.){return vec3f(1.);}
  let st=clamp((p.xz+n.xz*1.75-bounce.rect.xy)*bounce.rect.zw,vec2f(.0008),vec2f(.9992))*vec2f(1.,.5);
  let low=textureSampleLevel(campusProbes,fieldSampler,st,0.);
  let h=p.y-low.a*63.75;
  var rgb=low.rgb;
  if(h>1.23){rgb=mix(rgb,textureSampleLevel(campusProbes,fieldSampler,st+vec2f(0.,.5),0.).rgb,smoothstep(1.23,10.8,h));}
  return mix(rgb*(255./192.),vec3f(1.),smoothstep(10.8,29.,h));
}
fn lampShade(slot:vec3f,p:vec3f,nl:f32)->f32{
  let b=abs(p);
  var z=b.z;
  var q=vec2f(-sign(p.z)*p.x,p.y);
  var row=select(5.,4.,p.z>0.);
  var cone=1.;
  if(slot.y>.5){
    z=-p.y;
    cone=smoothstep(.37,.60,z*inverseSqrt(max(.0001,dot(p,p))));
    if(cone<=0.){return 0.;}
    row=0.;q=vec2f(-p.x,p.z)/2.6;
  }else if(b.x>=b.y&&b.x>=b.z){
    z=b.x;q=vec2f(sign(p.x)*p.z,p.y);row=select(1.,0.,p.x>0.);
  }else if(b.y>=b.z){
    z=b.y;q=vec2f(sign(p.y)*p.x,p.z);row=select(3.,2.,p.y>0.);
  }
  if(slot.x<0.||z<=.52){return cone;}
  let step=bounce.shape.z;
  let bias=.018+2.*z*step*select(1.,2.6,slot.y>.5)*(.23+.85*(1.-nl));
  let depth=(12.1/11.58)*(1.-.52/max(.01,z-bias));
  let uv=clamp(q*vec2f(.5,-.5)/z+.5,vec2f(.55*step),vec2f(1.-.55*step));
  let atten=textureSampleCompareLevel(lampDepth,pcf,(vec2f(slot.x,row)+uv)*bounce.shape.xy,depth);
  return cone*mix(1.,.09+.91*atten,slot.z);
}
fn streetLight(p:vec3f,n:vec3f)->vec3f{
  if(frame.climate.w<=.001||frame.counts.w!=0.){return vec3f(0.);}
  var power=0.;
  for(var j=0u;j<u32(bounce.shape.w);j++){
    let lamp=bounce.lamps[j];
    let delta=lamp.xyz-p;
    let r2=dot(delta,delta);
    if(r2>=144.||lamp.w<=0.){continue;}
    let nl=saturate(dot(delta,n)*inverseSqrt(max(.0001,r2)));
    let a=1.-r2/144.;
    power+=lamp.w*(nl*a*a*min(1.,32./(r2+6.))*lampShade(bounce.slots[j].xyz,-delta,nl)+2.*exp(-14.*r2));
  }
  var result=vec3f(1.,.71,.39)*power*frame.climate.w;
  let q=(p.xz-bounce.origin.xy)*.5;
  let edge=max(abs(q.x-20.),abs(q.y-20.));
  if(edge<20.&&bounce.origin.z>0.){
    let uv=(q+.5)/vec2f(41.,123.);
    let a=textureSampleLevel(lampFlux,fieldSampler,uv,0.);
    let height=clamp((p.y-a.a*63.75)*.25,0.,3.);
    let b=textureSampleLevel(lampFlux,fieldSampler,uv+vec2f(0.,1./3.),0.).rgb;
    let c=textureSampleLevel(lampFlux,fieldSampler,uv+vec2f(0.,2./3.),0.).rgb;
    let flux=mix(mix(a.rgb,b,min(height,1.)),c,saturate(height-1.));
    result+=bounce.origin.z*vec3f(.44,.31,.17)*flux*(1.-smoothstep(16.,20.,edge))*(1.-smoothstep(2.,3.,height));
  }
  return result;
}
`;

export function illumination(d,game){
  const u=game.light.u,data=new Float32Array(76);
  const buffer=d.createBuffer({size:data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const tex=(width,height,format='rgba8unorm')=>d.createTexture({size:[width,height],format,
    usage:GPUTextureUsage.TEXTURE_BINDING|(format==='depth24plus'?GPUTextureUsage.RENDER_ATTACHMENT:GPUTextureUsage.COPY_DST)});
  const {count,side}=game.lampAtlas;
  const local=tex(count*side,side*6,'depth24plus'),maps=local.createView();
  const {width,height}=u.skyField.value.image,sky=tex(width,height),flux=tex(41,123);
  const inputs=[maps,sky.createView(),flux.createView(),d.createSampler({magFilter:'linear',minFilter:'linear'}),{buffer}];
  function upload(target,field){
    const {width,height,data}=field.image;
    d.queue.writeTexture({texture:target},data,{bytesPerRow:width*4},[width,height])
  }
  let last,revision;
  function update(){
    if(last!==u.skyField.value){last=u.skyField.value;upload(sky,last)}
    if(revision!==u.lampField.value.version){
      revision=u.lampField.value.version;upload(flux,u.lampField.value)
    }
    u.probeRect.value.toArray(data);u.lampOrigin.value.toArray(data,4);data[6]=u.giIntensity.value;
    u.lampLayout.value.toArray(data,8);data[11]=u.lampCount.value;
    for(let i=0;i<u.lampCount.value;i++){
      u.pathLights.value[i].toArray(data,12+i*4);u.lampSlot.value[i].toArray(data,44+i*4)
    }
    d.queue.writeBuffer(buffer,0,data)
  }
  return {maps,inputs,update,destroy(){for(const r of [local,sky,flux,buffer])r.destroy()}}
}
