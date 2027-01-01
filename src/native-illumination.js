import {BEAMS} from './climate-shader.js';
import {CELL} from './lamp-field.js';
// The same campus probes and short-range lamp transport as the CPU
// simulation. A change of sun preset or streamed light cell updates only
// its own texture. No per-frame scene readback.
export const illuminationWGSL=`
struct Bounce {
  rect:vec4f, origin:vec4f, shape:vec4f, lamps:array<vec4f,8>, slots:array<vec4f,8>, pools:vec4f,
  beamAt:array<vec4f,${BEAMS}>, beamTo:array<vec4f,${BEAMS}>
}
@group(2) @binding(4) var lampDepth:texture_depth_2d;
@group(2) @binding(5) var campusProbes:texture_2d<f32>;
@group(2) @binding(6) var lampFlux:texture_2d<f32>;
@group(2) @binding(7) var fieldSampler:sampler;
@group(2) @binding(8) var<uniform> bounce:Bounce;
@group(2) @binding(9) var lampMap:texture_2d<f32>;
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
// The rider and traffic share NightLights.aim with WebGL 2. Positions
// are in metres, directions include the road grade and the low-beam tilt.
fn headlights(p:vec3f,n:vec3f)->vec3f{
  var sum=0.;
  for(var i=0u;i<${BEAMS}u;i++){
    let source=bounce.beamAt[i];
    if(source.w<=0.){break;}
    let delta=p-source.xyz;
    let d=length(delta)+.05;
    let ray=delta/d;
    let cone=saturate(dot(ray,bounce.beamTo[i].xyz)*6.9-5.8)*(1.-.8*saturate(ray.y*7.7));
    sum+=source.w*cone*cone*(.7-.3*dot(n,ray))*saturate(1.44-d*.0313)/(1.+.0045*d*d);
  }
  return sum*frame.climate.w*vec3f(1.05,.98,.84);
}
fn streetLight(p:vec3f,n:vec3f)->vec3f{
  if(frame.climate.w<=.001||frame.counts.w!=0.){return vec3f(0.);}
  var power=0.;
  var reservedPool=0.;
  for(var j=0u;j<u32(bounce.shape.w);j++){
    let lamp=bounce.lamps[j];
    let delta=lamp.xyz-p;
    let r2=dot(delta,delta);
    if(r2>=144.||lamp.w<=0.){continue;}
    let nl=saturate(dot(delta,n)*inverseSqrt(max(.0001,r2)));
    let a=1.-r2/144.;
    let incident=lamp.w*nl*a*a*min(1.,32./(r2+6.));
    reservedPool+=incident;
    power+=incident*lampShade(bounce.slots[j].xyz,-delta,nl)+2.*lamp.w*exp(-14.*r2);
  }
  // pathLights already includes the twilight gain. On level surfaces,
  // fill the gaps beyond the live shadowed lamps with the city's static
  // light pools. Clustered road lights only add a vertical response.
  var result=vec3f(1.,.71,.39)*power;
  if(n.y>.18&&bounce.pools.z>0.){
    let field=textureSampleLevel(lampMap,fieldSampler,(p.xz-bounce.pools.xy)*bounce.pools.zw,0.);
    let fall=1.-smoothstep(4.5,10.5,p.y-field.a*63.75);
    let level=field.rb*2.-1.;
    let toward=vec3f(level.x,sqrt(max(.04,1.-dot(level,level))),level.y);
    let wrap=.3+.8*max(0.,dot(n,toward));
    let pool=field.g*field.g*1.6*wrap*fall*smoothstep(.18,.8,n.y)*frame.climate.w;
    result+=vec3f(1.,.79,.55)*max(0.,pool*.76-reservedPool);
  }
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
  return result+headlights(p,n);
}
`;

export function illumination(d,game){
  const u=game.light.u,data=new Float32Array(80+8*BEAMS);
  const buffer=d.createBuffer({size:data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const tex=(width,height,format='rgba8unorm')=>d.createTexture({size:[width,height],format,
    usage:GPUTextureUsage.TEXTURE_BINDING|(format==='depth24plus'?GPUTextureUsage.RENDER_ATTACHMENT:GPUTextureUsage.COPY_DST)});
  const {count,side}=game.lampAtlas;
  const local=tex(count*side,side*6,'depth24plus'),maps=local.createView();
  // Lamp casters share the depth pipelines. They do not need wind data.
  const lampMask=d.createTexture({size:[count*side,side*6],format:'r8unorm',usage:GPUTextureUsage.RENDER_ATTACHMENT});
  const {width,height}=u.skyField.value.image,sky=tex(width,height),flux=tex(41,123);
  // NightLights creates the CPU map lazily at first dusk. Reserve its
  // exact dimensions up front to keep the receiver bind group stable.
  const [x,z,X,Z]=game.world.bounds;
  const pools=tex(Math.ceil((X-x)/CELL),Math.ceil((Z-z)/CELL));
  const inputs=[maps,sky.createView(),flux.createView(),d.createSampler({magFilter:'linear',minFilter:'linear'}),{buffer},pools.createView()];
  function upload(target,field){
    const {width,height,data}=field.image;
    d.queue.writeTexture({texture:target},data,{bytesPerRow:width*4},[width,height])
  }
  let last,revision,street;
  function update(){
    if(last!==u.skyField.value){last=u.skyField.value;upload(sky,last)}
    if(revision!==u.lampField.value.version){
      revision=u.lampField.value.version;upload(flux,u.lampField.value)
    }
    if(street!==u.lampMap.value){
      street=u.lampMap.value;
      if(street){upload(pools,street);u.lampRect.value.toArray(data,76)}
      else data.fill(0,76)
    }
    u.probeRect.value.toArray(data);u.lampOrigin.value.toArray(data,4);data[6]=u.giIntensity.value;
    u.lampLayout.value.toArray(data,8);data[11]=u.lampCount.value;
    for(let i=0;i<u.lampCount.value;i++){
      u.pathLights.value[i].toArray(data,12+i*4);u.lampSlot.value[i].toArray(data,44+i*4)
    }
    for(let i=0;i<BEAMS;i++){
      u.beamAt.value[i].toArray(data,80+4*i);
      u.beamTo.value[i].toArray(data,80+4*(BEAMS+i))
    }
    d.queue.writeBuffer(buffer,0,data)
  }
  return {maps,dummy:lampMask.createView(),inputs,update,destroy(){for(const r of [lampMask,local,sky,flux,pools,buffer])r.destroy()}}
}
