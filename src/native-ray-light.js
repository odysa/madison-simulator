import {frameWGSL,shadowWGSL} from './native-shader.js';
import {rayKernel} from './native-ray-kernel.js';

// Only the primary hit comes from a depth texture. Secondary rays traverse
// the same world-space triangles and moving tail as the WebGL 2 path.
const geometry=frameWGSL+`
fn depthKey(z:f32)->f32{return log2(1.+max(0.,z))/6.;}
fn agreement(a:f32,b:f32)->f32{return 1.-smoothstep(.0043,.019,abs(a-b));}
fn clipAt(uv:vec2f,z:f32)->vec4f{
  return vec4f((uv-.5)*vec2f(2.,-2.),z*2.-1.,1.);
}
fn eyeDepth(uv:vec2f,z:f32)->f32{
  return 1./max(.00001,(frame.inv*clipAt(uv,z)).w);
}
fn positionAt(uv:vec2f,z:f32)->vec3f{
  let p=frame.inv*clipAt(uv,z);
  return p.xyz/max(.00001,p.w);
}
`;
export const traceWGSL=geometry+shadowWGSL+`
struct Options {
  header:vec4f, moving:vec4f, previous:mat4x4f, phase:vec4f,
}
@group(1) @binding(0) var<uniform> params:Options;
@group(1) @binding(1) var<storage,read> rayAtlas:array<vec4f>;
@group(1) @binding(2) var palette:texture_2d_array<f32>;
@group(1) @binding(3) var repeating:sampler;
@group(1) @binding(4) var primary:texture_depth_2d;
@group(1) @binding(5) var outputImage:texture_storage_2d<rgba16float,write>;
@group(1) @binding(6) var normals:texture_2d<f32>;
@group(1) @binding(7) var surfaceDepth:texture_depth_2d;
@group(1) @binding(8) var history:texture_2d<f32>;
`+rayKernel+`
fn turn(v:vec3f)->vec3f{
  let a=params.moving.zw;
  return vec3f(a.x*v.x-a.y*v.z,v.y,a.y*v.x+a.x*v.z);
}
fn lightAt(p:vec3f,h:RayHit)->vec3f{
  let facing=dot(h.normal,frame.dir.xyz);
  var key=max(0.,facing);
  if(h.layer>.5){key+=.57*max(0.,-facing);}
  if(key>.005){key*=visibility(p,h.normal);}
  let sky=mix(vec3f(.169,.199,.258),vec3f(.012,.021,.046),frame.climate.w);
  let diffuse=sky*(.855+.145*h.normal.y)+keyRadiance()*vec3f(.968,.853,.695)*key;
  return h.diffuse*h.diffuse*diffuse;
}
@compute @workgroup_size(8,8)
fn reflections(@builtin(global_invocation_id) id:vec3u){
  let size=textureDimensions(outputImage);
  if(any(id.xy>=size)){return;}
  let pixel=vec2i(id.xy);
  textureStore(outputImage,pixel,vec4f(0.));
  let face=textureLoad(normals,pixel,0);
  if(face.a<=0.){return;}
  let uv=(vec2f(id.xy)+.5)/vec2f(size);
  let d=textureLoad(surfaceDepth,pixel,0);
  let z=eyeDepth(uv,d);
  let visible=eyeDepth(uv,textureLoad(primary,clamp(vec2i(uv*frame.counts.xy),vec2i(0),vec2i(textureDimensions(primary))-1),0));
  if(z>visible*1.035+.035){return;}
  var p=positionAt(uv,d);
  var n=normalize(face.xyz);
  var eye=frame.eyeTime.xyz;
  if(frame.counts.w==2.){
    // The paddler's overlay uses its own projection in boat space.
    eye.y-=.2;
    p=turn(p)+eye;
    n=turn(n);
  }
  if(distance(p,params.header.yzw)>=34.){return;}
  let incident=normalize(p-eye);
  n=faceForward(n,incident,n);
  let dir=reflect(incident,n);
  let start=p+n*.021;
  let hit=rayTrace(start,dir,.032,44.,false);
  if(hit.range>=44.){return;}
  let radiance=lightAt(start+dir*hit.range,hit);
  // The primary depth can lie behind a transparent vehicle window.
  // Keep its depth key so the final resolve accepts the visible glass.
  textureStore(outputImage,pixel,vec4f(radiance,depthKey(visible)));
}

fn worldAt(pixel:vec2i)->vec3f{
  let p=clamp(pixel,vec2i(0),vec2i(frame.counts.xy)-1);
  return positionAt((vec2f(p)+.5)/frame.counts.xy,textureLoad(primary,p,0));
}
fn deltaTo(p:vec3f,px:vec2i,step:vec2i)->vec3f{
  let a=worldAt(px+step)-p;
  let b=p-worldAt(px-step);
  return select(a,b,dot(b,b)<dot(a,a));
}
fn randomAt(p:vec2f)->f32{
  return fract(52.982*fract(dot(p,vec2f(.06711056,.00583715))));
}
fn reproject(now:vec3f,world:vec3f,uv:vec2f)->vec3f{
  if(params.phase.z<=0.){return now;}
  let prev=params.previous*vec4f(world,1.);
  let centre=prev.xy/max(.001,prev.w)*vec2f(.5,-.5)+.5;
  if(prev.w<=0.||any(centre<=vec2f(0.))||any(centre>=vec2f(1.))){return now;}
  let dims=vec2i(textureDimensions(history));
  let size=vec2f(dims);
  let grid=centre*size-.5;
  var sum=0.;
  var past=vec3f(0.);
  for(var i=0;i<4;i++){
    let offset=vec2i(i&1,i>>1);
    let tap=textureLoad(history,clamp(vec2i(floor(grid))+offset,vec2i(0),dims-1),0);
    let w=1.-abs(fract(grid)-vec2f(offset));
    let weight=w.x*w.y*agreement(depthKey(prev.w),tap.a);
    past+=weight*tap.rgb;
    sum+=weight;
  }
  let motion=length((centre-uv)*size);
  let trust=smoothstep(.11,.81,sum)*(1.-.3*smoothstep(.5,7.,motion));
  return mix(now,past/max(.00001,sum),params.phase.z*trust);
}
fn tangentTo(n:vec3f)->vec3f{
  return normalize(cross(select(vec3f(1,0,0),vec3f(0,1,0),abs(n.y)<.937),n));
}
@compute @workgroup_size(8,8)
fn bounce(@builtin(global_invocation_id) id:vec3u){
  let size=textureDimensions(outputImage);
  if(any(id.xy>=size)){return;}
  let cell=vec2i(id.xy);
  let pixel=clamp(vec2i((vec2f(id.xy)+.5)/vec2f(size)*frame.counts.xy),vec2i(0),vec2i(textureDimensions(primary))-1);
  let uv=(vec2f(pixel)+.5)/frame.counts.xy;
  let z=eyeDepth(uv,textureLoad(primary,pixel,0));
  textureStore(outputImage,cell,vec4f(0.));
  if(z>33.||z<.071){return;}
  let p=worldAt(pixel);
  let radius=distance(p,params.header.yzw);
  if(radius>35.){return;}
  let axis=cross(deltaTo(p,pixel,vec2i(1,0)),deltaTo(p,pixel,vec2i(0,1)));
  if(dot(axis,axis)<1.e-18){return;}
  let n=normalize(faceForward(axis,p-frame.eyeTime.xyz,axis));
  let tx=tangentTo(n);
  let ty=cross(n,tx);
  let source=p+n*clamp(.011+z/frame.counts.y,.011,.065);
  let seed=vec2f(cell)+.5;
  let noise=fract(vec2f(randomAt(seed),randomAt(seed.yx+vec2f(39.2,83.5)))+params.phase.xy);
  let sun=frame.dir.xyz;
  let sunward=dot(n,sun);
  var exposed=0.;
  if(frame.lawnInfo.w>0.&&sunward>.045&&z<19.&&radius<24.){
    exposed=visibility(p,n)*smoothstep(.045,.32,sunward)*frame.sun.w;
  }
  var energy=vec3f(0.);
  // One stochastic diffuse bounce and, where sunlit, a short visibility
  // ray. Share a single traversal site across quality levels and sun taps.
  for(var i=0;i<5;i++){
    let direct=f32(i)>=params.phase.w;
    if(direct&&exposed<.065){break;}
    let xi=fract(noise+vec2f(.5,.618034)*f32(i)+vec2f(.254878,0.)*f32(i/2));
    let a=xi.x*6.2831853;
    let r=sqrt(xi.y);
    var dir=(tx*cos(a)+ty*sin(a))*r+n*sqrt(1.-xi.y);
    if(direct){
      let side=tangentTo(sun);
      dir=normalize(sun+.00465*r*(side*cos(a)+cross(side,sun)*sin(a)));
    }
    let reach=select(10.,3.67,direct);
    let hit=rayTrace(source,dir,.018,reach,direct);
    if(direct){
      let fraction=(1.-smoothstep(.56,reach,hit.range))*select(1.,.498,hit.layer>.5);
      energy-=vec3f(.241,.211,.178)*exposed*fraction*(1.-smoothstep(9.,19.,z));
      break;
    }
    if(hit.range<reach){
      let incoming=lightAt(source+dir*hit.range,hit);
      let nearby=1.-smoothstep(.14,2.7,hit.range);
      let blocked=mix(vec3f(.129,.147,.173),vec3f(.221,.23,.248),nearby);
      let delta=clamp(.737*incoming-blocked,vec3f(-.254),vec3f(.248));
      energy+=delta*(1.-smoothstep(2.4,reach,hit.range))/params.phase.w;
    }
  }
  let fade=1.-smoothstep(18.,34.,max(z,radius));
  textureStore(outputImage,cell,vec4f(reproject(energy*fade,p,uv),depthKey(z)));
}
`;

// Keep history unblurred. Both reconstruction stages reject taps on a
// different surface, especially at sky silhouettes and foreground rails.
export const filterWGSL=`
@group(0) @binding(0) var raw:texture_2d<f32>;
@group(0) @binding(1) var filtered:texture_storage_2d<rgba16float,write>;
@compute @workgroup_size(8,8)
fn filterLight(@builtin(global_invocation_id) id:vec3u){
  let dims=textureDimensions(filtered);
  if(any(id.xy>=dims)){return;}
  let p=vec2i(id.xy);
  let limit=vec2i(textureDimensions(raw))-1;
  let middle=textureLoad(raw,clamp(p,vec2i(0),limit),0);
  if(middle.a<=0.){textureStore(filtered,p,middle);return;}
  var sum=middle.rgb*1.55;
  var total=1.55;
  for(var i=0;i<16;i++){
    let a=(f32(i)+.5)*2.399963;
    let r=sqrt((f32(i)+.8)*.634);
    let shift=vec2i(round(vec2f(cos(a),sin(a))*r));
    let v=textureLoad(raw,clamp(p+shift,vec2i(0),limit),0);
    let w=(1.-smoothstep(.0043,.019,abs(v.a-middle.a)))/(1.+.267*r*r);
    sum+=v.rgb*w;
    total+=w;
  }
  textureStore(filtered,p,vec4f(sum/total,middle.a));
}
`;

// Multiply diffuse light, then blend premultiplied specular radiance
// directly into the HDR attachment. No full-size scene copy is needed.
export const compositeWGSL=geometry+`
@group(0) @binding(1) var depth:texture_depth_2d;
@group(0) @binding(2) var field:texture_2d<f32>;
@group(0) @binding(3) var material:texture_2d<f32>;
fn resolveAt(pixel:vec2f,specular:bool)->vec4f{
  let uv=pixel/frame.counts.xy;
  let z=eyeDepth(uv,textureLoad(depth,clamp(vec2i(pixel),vec2i(0),vec2i(textureDimensions(depth))-1),0));
  if(z>=36.){return vec4f(0.);}
  let key=depthKey(z);
  let size=textureDimensions(field);
  let grid=uv*vec2f(size)-.5;
  var color=vec3f(0.);
  var coverage=0.;
  for(var i=0;i<4;i++){
    let offset=vec2i(i&1,i>>1);
    let cell=clamp(vec2i(floor(grid))+offset,vec2i(0),vec2i(size)-1);
    let w=1.-abs(fract(grid)-vec2f(offset));
    let tap=textureLoad(field,cell,0);
    var weight=w.x*w.y*agreement(key,tap.a);
    if(specular){
      weight*=textureLoad(material,cell,0).a*(1.-smoothstep(21.,34.,z));
    }
    coverage+=weight;
    color+=weight*tap.rgb;
  }
  return vec4f(color,coverage);
}
@fragment fn indirect(@builtin(position) p:vec4f)->@location(0) vec4f{
  let delta=resolveAt(p.xy,false);
  return vec4f(1.+.82*delta.rgb/(.011+delta.a),1.);
}
@fragment fn specular(@builtin(position) p:vec4f)->@location(0) vec4f{
  return resolveAt(p.xy,true);
}
`;
