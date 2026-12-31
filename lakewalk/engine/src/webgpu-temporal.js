// Display-sized, de-jittered input. Preserve the logarithmic depth in the
// history alpha channel, never in the final visible image. Photo accumulation
// stays on the separate still-image path.
export const temporalWGSL=`
struct TemporalFrame {
  reprojection:mat4x4f,
  settings:vec4f, // near, far, history weight, local spill weight
}
@group(0) @binding(0) var current:texture_2d<f32>;
@group(0) @binding(1) var previous:texture_2d<f32>;
@group(0) @binding(2) var linearClamp:sampler;
@group(0) @binding(3) var<uniform> frame:TemporalFrame;
@group(0) @binding(4) var spill:texture_2d<f32>;

@vertex fn screen(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
  return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
}
fn texel(at:vec2i)->vec3f{
  let end=vec2i(textureDimensions(current))-vec2i(1);
  return textureLoad(current,clamp(at,vec2i(0),end),0).rgb;
}
// Five-tap cubic history filter. Explicit LOD allows disoccluded pixels to
// return before sampling without derivatives across divergent branches.
fn history(uv:vec2f,pixel:vec2f)->vec4f{
  let base=(floor(uv/pixel-vec2f(.5))+vec2f(.5))*pixel;
  let s=(uv-base)/pixel;
  let r=vec2f(1.)-s;
  let w0=-.5*s*r*r;
  let w3=-.5*s*s*r;
  let w2=s*(vec2f(.5)+s*(vec2f(2.)-1.5*s));
  let w12=vec2f(1.)-w0-w3;
  let mid=base+pixel*w2/w12;
  var c=textureSampleLevel(previous,linearClamp,mid,0.)*w12.x*w12.y;
  c+=textureSampleLevel(previous,linearClamp,vec2f(base.x-pixel.x,mid.y),0.)*w0.x*w12.y;
  c+=textureSampleLevel(previous,linearClamp,vec2f(base.x+2.*pixel.x,mid.y),0.)*w3.x*w12.y;
  c+=textureSampleLevel(previous,linearClamp,vec2f(mid.x,base.y-pixel.y),0.)*w12.x*w0.y;
  c+=textureSampleLevel(previous,linearClamp,vec2f(mid.x,base.y+2.*pixel.y),0.)*w12.x*w3.y;
  return c/(1.-(w0.x+w3.x)*(w0.y+w3.y));
}
@fragment fn resolve(@builtin(position) pos:vec4f)->@location(0) vec4f{
  let at=vec2i(pos.xy);
  let pixel=vec2f(1.)/vec2f(textureDimensions(current));
  let st=pos.xy*pixel;
  let raw=textureLoad(current,at,0);
  let cfg=frame.settings;
  var color=raw.rgb;
  if(cfg.w>0.){
    color=sqrt(color*color+.075*cfg.w*textureSampleLevel(spill,linearClamp,st,0.).rgb);
  }
  let fresh=vec4f(color,raw.a);
  if(cfg.z<.01){return fresh;}

  // Our histories are top-first. The camera still supplies GL clip space
  // (+Y up, Z in [-1,1]). Undo packDepth before reconstructing clip Z.
  let range=1.-cfg.x/cfg.y;
  let z=clamp(exp2(16.*raw.a-2.)-.25,cfg.x,cfg.y);
  let ndc=vec2f(2.,-2.)*st+vec2f(-1.,1.);
  let back=frame.reprojection*vec4f(ndc,2.*(1.-cfg.x/z)/range-1.,1.);
  if(back.w<=0.||abs(back.z)>back.w){return fresh;}
  let uv=vec2f(.5)+vec2f(.5,-.5)*back.xy/back.w;
  if(any(uv<pixel)||any(uv>vec2f(1.)-pixel)){return fresh;}
  let last=history(uv,pixel);
  let old=cfg.x/(1.-(.5+.5*back.z/back.w)*range);
  let drift=abs(last.a-(log2(old+.25)*.0625+.125));
  let speed=length((uv-st)/pixel);

  // Bound stale detail by the local range and variance. The low-frequency
  // irradiance is shared across this one-pixel cross.
  let a=texel(at+vec2i(1,0));
  let b=texel(at-vec2i(1,0));
  let c=texel(at+vec2i(0,1));
  let d=texel(at-vec2i(0,1));
  let center=raw.rgb;
  let lo=min(center,min(min(a,b),min(c,d)));
  let hi=max(center,max(max(a,b),max(c,d)));
  let avg=(a+b+c+d+center)*.2;
  let sigma=sqrt(abs((a*a+b*b+c*c+d*d+center*center)*.2-avg*avg));
  let moving=smoothstep(1.,11.,speed);
  let envelope=sigma*mix(1.65,1.22,moving)+vec3f(.032);
  let bias=color-center;
  let low=min(color,max(lo-vec3f(.014),avg-envelope)+bias);
  let high=max(color,min(hi+vec3f(.014),avg+envelope)+bias);
  let valid=max(clamp(last.rgb,low,high),vec3f(0.));
  let confidence=1.-smoothstep(.0035,.014,drift);
  let thin=.84*(1.-smoothstep(.25,2.,speed));
  let amount=cfg.z*mix(thin,1.,confidence)*(1.-.287*moving);
  return vec4f(sqrt(mix(color*color,valid*valid,amount)),raw.a);
}
@fragment fn present(@builtin(position) pos:vec4f)->@location(0) vec4f{
  let p=vec2i(pos.xy);
  let c=texel(p);
  let neighbours=texel(p+vec2i(1,0))+texel(p-vec2i(1,0))+
                 texel(p+vec2i(0,1))+texel(p-vec2i(0,1));
  let diff=clamp(c-neighbours*.25,vec3f(-.107),vec3f(.107));
  return vec4f(c+.328*diff,1.);
}`;
