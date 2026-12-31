// The same trajectories as particles.js, expanded to four vertices per drop
// at display resolution. Drawing after the history update avoids accumulating
// bright streaks in temporal colour. The visible history still supplies depth.
export const weatherShader=(native=false)=>`
struct Weather {
  camera:mat4x4f,     // column-major camera.matrixWorld
  lens:vec4f,         // projection[0,5] and display width, height
  roof:vec4f,         // rainBounds.xyz and night
  rain:vec4f,         // travel, intensity
  wind:vec4f,         // rain drift xz, limit, seed count
  snow:vec4f,         // breeze xz, clock, density
  point:vec4f,        // source point count and focal length in display pixels
}
@group(0) @binding(0) var<uniform> f:Weather;
@group(0) @binding(1) var ceiling:texture_2d<f32>;
@group(0) @binding(2) var history:${native?'texture_depth_2d':'texture_2d<f32>'};
@group(0) @binding(3) var<storage,read> seeds:array<vec4f>;
// Three stores the two vec3 attributes tightly at a 12-byte stride.
@group(0) @binding(4) var<storage,read> positions:array<f32>;
@group(0) @binding(5) var<storage,read> styles:array<f32>;

struct Billboard {
  @builtin(position) clip:vec4f,
  @location(0) q:vec2f,
  @location(1) @interpolate(flat) tint:vec4f,
  // xy = motion, z = aspect (negative for rain, zero for spray), w = depth
  @location(2) @interpolate(flat) data:vec4f,
}
fn skip()->Billboard{
  return Billboard(vec4f(2.,2.,.5,1.),vec2f(0.),vec4f(0.),vec4f(0.));
}
fn corner(j:u32)->vec2f{
  return vec2f(f32(j&1u),f32(j>>1u))*2.-1.;
}
fn eyeSpace(v:vec3f)->vec3f{
  return v*mat3x3f(f.camera[0].xyz,f.camera[1].xyz,f.camera[2].xyz);
}
fn wrapped(v:vec3f,span:vec3f)->vec3f{
  return v-span*(floor(v/span)+.5);
}
fn exposure(world:vec3f)->f32{
  let uv=(world.xz-f.roof.xy)*f.roof.z;
  if(f.roof.z==0.||any(uv<vec2f(0.))||any(uv>=vec2f(1.))){return 1.;}
  let top=textureLoad(ceiling,vec2i(uv*vec2f(textureDimensions(ceiling))),0).r;
  return smoothstep(top-.13,top-.025,world.y);
}
fn packDepth(depth:f32)->f32{
  return log2(depth+.25)*.0625+.125;
}

@vertex fn rainVS(@builtin(vertex_index) j:u32,@builtin(instance_index) i:u32)->Billboard{
  let groupId=i/5u;
  let drop=seeds[groupId];
  let seed=fract(drop+f32(i%5u)*(vec4f(.413,.727,.293,.637)+.18*drop.wxyz));
  let span=vec3f(16.,11.,16.);
  let speed=8.+floor(seed.w*6.);
  let motion=f.rain.xyz*vec3f(1.,speed,1.);
  let offset=wrapped(seed.xyz*span+motion-f.camera[3].xyz,span);
  let eye=eyeSpace(offset);
  let depth=-eye.z;
  if(depth<=.6||length(offset)>=8.||abs(offset.y)>=5.5){return skip();}
  // The seed volume surrounds the eye. Cull conservatively before the
  // roof fetch, retaining drops whose expanded trail enters the viewport.
  let width=max(.0023+.0018*seed.w,1.34*depth/f.point.y);
  let margin=max(.17,width)+width;
  if(any((abs(eye.xy)-vec2f(margin))*f.lens.xy>vec2f(depth))){return skip();}
  if(exposure(f.camera[3].xyz+offset-vec3f(0.,.15,0.))<.5){return skip();}
  let vel=eyeSpace(vec3f(f.wind.x,-speed,f.wind.y));
  let projected=vel.xy+vel.z*eye.xy/depth;
  let len=length(projected);
  let dir=select(vec2f(0.,-1.),projected/max(.001,len),len>.001);
  let across=vec2f(dir.y,-dir.x);
  let trail=max(width,min(.17,len*(.0036+.005*f.rain.w+.002*seed.w)));
  let q=corner(j);
  let xy=eye.xy+dir*q.y*trail+across*q.x*width;
  var fade=smoothstep(.6,1.8,depth)*(1.-smoothstep(5.5,8.,length(offset)));
  fade*=1.-smoothstep(4.5,5.5,abs(offset.y));
  fade*=smoothstep(0.,.12,f.wind.z-f32(groupId)/f.wind.w);
  let color=mix(vec3f(.78,.87,.96),vec3f(.45,.57,.76),f.roof.w);
  let alpha=fade*(.31+.37*seed.w)*(.25+.75*f.rain.w);
  return Billboard(vec4f(xy*f.lens.xy,.5*depth,depth),q,vec4f(color,alpha),
    vec4f(0.,0.,-1.,packDepth(depth)));
}

@vertex fn snowVS(@builtin(vertex_index) j:u32,@builtin(instance_index) i:u32)->Billboard{
  let count=u32(f.point.x);
  let index=i%count;
  let layer=f32(i/count);
  let k=index*3u;
  let style=vec3f(styles[k],styles[k+1u],styles[k+2u]);
  let flake=style.x<.5;
  if((layer>0.&&!flake)||style.z<=0.){return skip();}
  let position=vec3f(positions[k],positions[k+1u],positions[k+2u]);
  let seed=fract(f32(index)*.754878+layer*.54927);
  var offset=position-f.camera[3].xyz;
  var alpha=style.z;
  if(flake){
    let span=vec3f(24.,14.,24.);
    let phase=fract(layer*(vec3f(.727,.491,.377)+f32(index)*vec3f(.3913,.7737,.1971)));
    let spin=f.snow.z*(.73+.97*seed)+seed*39.7;
    offset=wrapped(offset+span*(.5+phase),span)+vec3f(.128*sin(spin),0.,.092*cos(spin*1.17));
    alpha*=smoothstep(0.,1.,7.-abs(offset.y))*smoothstep(0.,1.,f.snow.w-layer);
  }
  let eye=eyeSpace(offset);
  let depth=-eye.z;
  if(depth<=.35||length(offset)>=12.){return skip();}
  // Snow and spray have a maximum 19-pixel diameter.
  if(any(abs(eye.xy)*f.lens.xy>depth*(1.+19./f.lens.zw))){return skip();}
  var diameter=clamp(style.y*f.point.y/depth,1.,16.);
  var axis=vec3f(0.);
  var color=select(vec3f(.79,.91,.99),vec3f(.85,.43,.094),style.x<2.5);
  color=select(color,vec3f(.69,.54,.36),style.x<1.5);
  if(flake){
    alpha*=exposure(f.camera[3].xyz+offset);
    if(alpha<=0.){return skip();}
    let flutter=sin(f.snow.z*(1.1+seed)+seed*57.);
    let vel=eyeSpace(vec3f(f.snow.x+.42*flutter,-.98-30.*style.y,f.snow.y));
    let motion=vel.xy+vel.z*eye.xy/depth;
    let speed=length(motion);
    let soft=1.-smoothstep(.7,3.4,depth);
    let width=style.y*(.65+.52*seed)*f.point.y/depth;
    let trail=min(1.25,speed*.0045/style.y);
    diameter=clamp(width*(1.+trail+.74*soft),2.1,19.);
    axis=vec3f(motion/max(.001,speed),1.+trail*(1.-soft)+.18*flutter);
    alpha*=(.67+.30*seed)*(.94+.06*flutter)*(1.-.53*soft)*smoothstep(.08,1.32,width);
    color=mix(vec3f(.72,.79,.86),vec3f(.96,.97,.98),seed);
  }
  color*=mix(vec3f(1.),vec3f(.37,.46,.61),f.roof.w);
  alpha*=smoothstep(.35,1.45,depth)*(1.-smoothstep(8.,12.,length(eye)));
  let q=corner(j);
  let xy=eye.xy*f.lens.xy+q*diameter*depth/f.lens.zw;
  return Billboard(vec4f(xy,.5*depth,depth),q,vec4f(color,alpha),vec4f(axis,packDepth(depth)));
}

@fragment fn weatherFS(b:Billboard)->@location(0) vec4f{
  // Integrate across one quantized log-depth interval to soften intersections
  // without washing bright particles across the edge of a foreground wall.
  let scene=${native?'packDepth(1./max(1e-6,f.point.z+textureLoad(history,vec2i(b.clip.xy),0)*f.point.w))':'textureLoad(history,vec2i(b.clip.xy),0).a'};
  let edge=smoothstep(-.5,.5,(scene-b.data.w)*255.);
  let q=b.q;
  var coverage=0.;
  if(b.data.z<0.){
    let crossSection=1.-smoothstep(0.,1.,abs(q.x));
    coverage=crossSection*smoothstep(-1.,.68,q.y)*(1.-smoothstep(.68,1.,q.y));
  }else if(b.data.z>0.){
    let across=dot(q,vec2f(b.data.y,-b.data.x));
    let r2=dot(q,q)+across*across*(b.data.z*b.data.z-1.);
    coverage=exp2(-3.8*r2)*(1.-smoothstep(.64,1.,r2));
  }else{
    coverage=1.-smoothstep(.06,1.,dot(q,q));
  }
  return vec4f(b.tint.rgb,b.tint.a*coverage*edge);
}
`;

export const precipitationWGSL=weatherShader();
