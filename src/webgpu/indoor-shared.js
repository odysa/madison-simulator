// Indoor bakes are display-referred, with their own local reflection probes.
// Keep packed surface colours and chart coordinates in the room's basis.
import {DataArrayTexture,MeshBasicNodeMaterial} from 'three/webgpu';
import {attribute,bool,cameraPosition,cameraProjectionMatrix,highpModelViewMatrix,positionGeometry,sampler,texture,uniform,
  uv,varying,vec2,vec3,vec4} from 'three/tsl';

export {live} from './campus-uniforms.js';

export function pair(w){
  const t=texture(w.value);
  return [t,sampler(t)]
}

// A time-of-day swap replaces panorama and crown textures atomically in
// light.js. The room's wrappers survive the swap, the old GPU images do not.
export function skyPair(w){
  const t=texture(w.value).onRenderUpdate(()=>w.value);
  return [t,sampler(t)]
}

export function roomMaterial(src){
  const m=new MeshBasicNodeMaterial({name:src.name,side:src.side,transparent:src.transparent,
    depthWrite:src.depthWrite,depthTest:src.depthTest,blending:src.blending,
    forceSinglePass:true,toneMapped:false,fog:false});
  // Main computes modelView in JS. This keeps room-scale depth and seams
  // stable at millimetre offsets from walls and work surfaces.
  m.vertexNode=cameraProjectionMatrix.mul(highpModelViewMatrix).mul(vec4(positionGeometry,1));
  return m
}

export function roomInputs(src,flat=false){
  const u=src.uniforms;
  const p=cameraPosition.sub(uniform(u.roomOrigin.value)),basis=uniform(u.basis.value);
  const eyePosition=vec3(p.xz.dot(basis),p.y,p.xz.dot(vec2(basis.y.negate(),basis.x)));
  const coat=attribute('coat','vec4');
  const chart=varying(attribute('sampleAt','vec2').add(.5).mul(uniform(u.chartScale.value)));
  const compact=bool(!!(src.defines.INN_COMPACT||src.defines.REDGYM_COMPACT||src.defines.HCW_SMALL));
  return {u,point:positionGeometry,axis:attribute('normal','vec3'),st:uv(),
    tint:flat?varying(coat).setInterpolation('flat'):coat,chart,basis,eyePosition,compact}
}

export const roomMath=`
const TAU:f32=6.28318530718;
fn sat(x:f32)->f32{return clamp(x,0.,1.);}

fn square(v:vec3f)->vec3f{return v*v;}

fn period(t:f32,d:f32)->f32{return t-floor(t/d)*d;}
`;

export const probeLight=`
fn luma(v:vec3f)->f32{return dot(v,vec3f(.234,.704,.062));}

fn film(cIn:vec3f)->vec3f{
  var c=cIn;
  let knee=.615;
  c=max(vec3f(0.),c);
  c=min(vec3f(knee),c)+(1.-knee)*(1.-exp(min(vec3f(0.),(knee-c)/(1.-knee))));
  return max(12.92*min(c,vec3f(.0031308)),1.055*pow(c,vec3f(.41666667))-.055);
}

fn hash12(p:vec2f)->f32{
  var a=fract(vec3f(p.xyx)*vec3f(.1031,.1030,.0973));
  a+=vec3f(dot(a,a.yzx+33.33));
  return fract((a.x+a.y)*a.z);
}

fn hitProbe(p:vec3f,ray:vec3f,level:f32,probes:texture_2d<f32>,probesSampler:sampler,
  center:vec3f,lo:vec3f,hi:vec3f,tile:vec2f)->vec3f{
  let margin=mix(p-lo,hi-p,step(vec3f(0.),ray));
  let t=max(vec3f(.06),margin)/max(abs(ray),vec3f(.0001));
  let d=normalize(p+min(t.x,min(t.y,t.z))*ray-center);
  let uv=vec2f(.5)+vec2f(atan2(d.x,d.z),2.*asin(clamp(d.y,-1.,1.)))/TAU;
  // Blend both sides of the longitude seam without crossing into the next probe.
  let pad=exp2(ceil(level))*vec2f(.501/512.,.501/256.);
  var tap=clamp(uv,pad,1.-pad);
  var v=textureSampleLevel(probes,probesSampler,(tap+tile)/vec2f(3.,2.),level).rgb;
  let edge=min(uv.x,1.-uv.x);
  if(edge<pad.x){
    tap.x=1.-tap.x;
    let west=textureSampleLevel(probes,probesSampler,(tap+tile)/vec2f(3.,2.),level).rgb;
    v=mix(west,v,.5+.5*edge/pad.x);
  }
  return square(v)*8.;
}
`;

export const masonry=`
struct Surface{
  base:vec3f,
  relief:f32,
  rough:f32,
  polish:f32,
  metal:f32,
}

fn wall(p:vec3f,n:vec3f)->vec2f{
  let a=abs(n);
  if(a.x>.666){return p.zy;}
  return select(p.xy,p.xz,a.y>a.z);
}
// Use the screen footprint of a joint, never a hard repeating dark line.
fn joint(u:f32,halfWidth:f32,span:f32)->f32{
  let f=abs(fract(u+.5)-.5);
  let m=smoothstep(halfWidth,halfWidth+span*.648,f);
  return (1.-m)*min(1.,2.28*halfWidth/(span+.00001));
}

fn panel(u:vec2f,units:vec2f)->f32{
  let q=u/units;let w=fwidth(q);
  return max(joint(q.x,.004,w.x),joint(q.y,.004,w.y));
}

fn embossed(p:vec3f,n:vec3f,height:f32)->vec3f{
  let dx=dpdx(p);let dy=dpdy(p);
  let u=cross(dy,n);let v=cross(n,dx);
  let det=dot(dx,u);
  let slope=(u*dpdx(height)+v*dpdy(height))*sign(det);
  return normalize(n-slope/max(1e-8,abs(det)));
}
`;

// The compact loader can omit the outdoor foliage atlas entirely. Its
// fallback branch still needs a valid texture_2d_array binding in WebGPU.
let empty;
export function optionalAtlas(w){
  if(w?.value?.isDataArrayTexture)return pair(w);
  if(!empty){
    empty=new DataArrayTexture(new Uint8Array(4),1,1,1);
    empty.needsUpdate=true
  }
  return pair({value:empty})
}
