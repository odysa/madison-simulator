// Shared display-space weather for the campus. Equations and thresholds are
// from climate-shader.js, lamp-field.js and light.js. Keep linear conversion
// at the material boundary, after fog and practical lights.
import {live,liveArray} from './campus-uniforms.js';
import {DataTexture,LinearFilter} from 'three/webgpu';
import {Fn,If,Loop,cameraPosition,float,mix,positionWorld,sharedUniformGroup,texture,vec2,vec3,wgslFn} from 'three/tsl';

const empty=new DataTexture(new Uint8Array(4),1,1);
empty.minFilter=empty.magFilter=LinearFilter;
empty.needsUpdate=true;

export function climateTone(u){
  if(!u.climate)return vec3(1);
  const c=live(u.climate);
  return mix(vec3(1),vec3(1.21,1.23,1.25),c.x)
    .mul(mix(vec3(1),mix(vec3(.5,.515,.585),vec3(.565,.52,.485),c.x),c.y))
}
function lampLight(u,n,p){
  if(!u.lampRect||!u.lampMap)return vec3(0);
  const rect=live(u.lampRect);
  // The lamp atlas is installed asynchronously. An explicit level also
  // makes this lookup legal inside a non-uniform flow control block.
  const lamps=texture(u.lampMap.value??empty).onRenderUpdate(()=>u.lampMap.value??empty);
  lamps.mergeable=false;
  const f=lamps.sample(p.xz.sub(rect.xy).mul(rect.zw)).level(0);
  const power=f.g.mul(f.g).mul(1.6).mul(p.y.sub(f.a.mul(63.75)).smoothstep(4.5,10.5).oneMinus());
  const level=f.rb.mul(2).sub(1),toward=vec3(level.x,level.dot(level).oneMinus().max(.04).sqrt(),level.y);
  const wrap=n.dot(n).greaterThan(.1).select(n.dot(toward).max(0).mul(.8).add(.3),float(.8));
  return power.mul(wrap).mul(vec3(1,.79,.55))
}
// Both arrays are common to every illuminated material. One binding per
// render context keeps separate targets independent (lake, mirrors, main).
const headlights=new WeakMap();
function beamLight(u,n,p){
  if(!u.beamAt?.value?.length||!u.beamTo?.value)return vec3(0);
  let group=headlights.get(u.beamAt);
  if(!group)headlights.set(u.beamAt,group=sharedUniformGroup('campusHeadlights'));
  const at=liveArray(u.beamAt,'vec4',group),to=liveArray(u.beamTo,'vec3',group);
  const sum=float(0).toVar();
  If(at.element(0).w.greaterThan(0),()=>{
    Loop(u.beamAt.value.length,({i})=>{
      const origin=at.element(i),offset=p.sub(origin.xyz),d=offset.length().add(.05),ray=offset.div(d);
      const cone=ray.dot(to.element(i)).mul(6.9).sub(5.8).saturate().mul(ray.y.mul(7.7).saturate().mul(.8).oneMinus());
      const face=float(.7).sub(n.dot(ray).mul(.3));
      sum.addAssign(origin.w.mul(cone).mul(cone).mul(face).mul(float(1.44).sub(d.mul(.0313)).saturate())
        .div(d.mul(d).mul(.0045).add(1)))
    })
  });
  return sum.mul(vec3(1.05,.98,.84))
}
export function climateLit(u,color,n,glow=vec3(0),p=positionWorld,beamNormal=n){
  if(!u.climate)return color;
  const night=live(u.climate).y;
  return Fn(()=>{
    const result=color.mul(climateTone(u)).toVar();
    If(night.greaterThan(.004),()=>{
      result.addAssign(glow.add(color.mul(lampLight(u,n,p).add(beamLight(u,beamNormal,p)))).mul(night))
    });
    return result
  })()
}
// HEADLIGHTS_FIRST in ground.js and railroad.js samples vehicle beams
// while lampSide is still zero. Street lamps keep the final PBR normal.
export function foggedEarlyBeams(u,color,n){
  return fogged(u,color,n,vec3(0),positionWorld,vec3(0))
}
export function fogged(u,color,n,glow=vec3(0),p=positionWorld,beamNormal=n){
  const lit=climateLit(u,color,n,glow,p,beamNormal);
  if(!u.haze||!u.keyLight||!u.sun||!u.climate)return lit;
  const sun=live(u.sun),key=live(u.keyLight),c=live(u.climate);
  const offset=p.sub(cameraPosition),dist=offset.length(),ray=offset.div(dist.max(.001));
  const sunSide=ray.dot(sun).max(0).pow(5);
  const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(key.z.oneMinus());
  const sky=mix(mix(vec3(.805,.867,.918),vec3(1,.92,.77),sunSide.mul(.72)),
    mix(vec3(.746,.779,.801),vec3(.988,.782,.579),sunSide.mul(.75).add(.25)),late);
  let air=mix(mix(sky,vec3(.702,.735,.768),c.x),mix(vec3(.082,.094,.158),vec3(.212,.19,.178),c.x),c.y);
  if(u.dusk){
    const dusk=live(u.dusk),side=ray.xz.add(vec2(.00001)).normalize().dot(dusk.xy).mul(.5).add(.5);
    const bright=side.mul(side);
    const glow=mix(vec3(.61,.36,.42),vec3(1,.56,.27),bright);
    const weight=dusk.z.mul(ray.y.max(0).mul(-4.6).exp()).mul(bright.mul(.62).add(.18)).mul(c.y.mul(.45).oneMinus());
    air=mix(air,glow,dusk.z.greaterThan(.001).select(weight,float(0)))
  }
  const fog=dist.sub(7).max(0).mul(live(u.haze).add(key.w)).negate().exp().oneMinus().saturate();
  return mix(lit,air,fog)
}

const snow=wgslFn(`
fn snowCover(p:vec3f, eye:vec3f, y:f32, amount:f32, exposure:f32)->f32{
  if(amount<.004 || y<=.299){return 0.;}
  let drift=snowNoise(p.xz*.73)*.62+snowNoise(p.xz*3.9+p.y)*.38;
  let level=smoothstep(.42,.77,y+.24*(drift-.5));
  let depth=smoothstep(0.,.3,amount*exposure*1.32-drift);
  return level*depth*smoothstep(1.05,1.62,distance(eye,p));
}
fn snowNoise(p:vec2f)->f32{
  let i=floor(p);
  let a=fract(p);
  let f=a*a*(3.-2.*a);
  return mix(mix(snowHash(i),snowHash(i+vec2f(1,0)),f.x),
    mix(snowHash(i+vec2f(0,1)),snowHash(i+1.),f.x),f.y);
}
fn snowHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1030,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}`);
export function snowOn(u,n,exposure=float(1),p=positionWorld){
  return u.climate?snow(p,cameraPosition,n.y,live(u.climate).z,exposure):float(0)
}
export function snowed(u,base,n,exposure=float(1),p=positionWorld){
  if(!u.climate)return base;
  return mix(base,vec3(.902,.921,.951),snowOn(u,n,exposure,p))
}
export function dampness(u,n,exposure=float(1)){
  if(!u.climate)return float(0);
  return live(u.climate).w.mul(exposure).mul(n.y.smoothstep(-.1,.75))
}
