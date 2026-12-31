// The cast, baitfish and breaching fish share a single ring of real
// disturbances in fishing-effects.js, synchronized with the lake vertices.
import {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,positionGeometry,
  varying,wgslFn} from 'three/tsl';
import {actorSurface,live,liveArray} from './actor-lighting.js';
import {motion} from './game-lake.js';

const pose=wgslFn(`
fn splashPose(slot:f32,q:vec2f,spray:vec4f,mark:vec4f,center:vec4f,axis:vec4f,
    eye:vec3f,view:mat4x4f,projection:mat4x4f,clock:f32,pxScale:f32,time:f32)->mat4x4f{
  let empty=mat4x4f(vec4f(-2.,-2.,0.,1.),vec4f(0.),vec4f(0.),vec4f(0.));
  if(slot<-.5){
    let span=axis.w;
    if(span<.001){return empty;}
    let head=reflectInLake(center.xyz-axis.xyz,eye);
    let tail=reflectInLake(center.xyz+axis.xyz,eye);
    let chord=tail-head;
    let across=vec2f(-chord.y,chord.x)/max(.001,length(chord));
    let h=center.y+axis.y*1.21*q.x;
    let width=span*.288+.029+.16*max(h,0.);
    let at=.5*(head+tail)+.653*chord*q.x+width*across*q.y;
    let d=length(at-eye.xz);
    let power=smoothstep(-.107*span,.15*span,h)*(1.-smoothstep(8.,16.,d));
    let world=vec3f(at.x,lakeWave(at,d,time).z+.007+.00026*d,at.y);
    return mat4x4f(projection*view*vec4f(world,1.),vec4f(q,clock,power),vec4f(-1.,0.,0.,0.),vec4f(0.));
  }
  let age=clock-mark.z;
  var power=abs(mark.w);
  let splash=spray.z;
  if(power<.001||age<.0||age>2.31){return empty;}
  var st=q;
  var p=vec3f(mark.x,0.,mark.y);
  var clip=vec4f(0.);
  if(splash< -1.5){
    if(mark.w>=0.||age>.229){return empty;}
    let t=age/.229;
    let arc=sin(3.14159*t);
    p+=vec3f(spray.x,0.,spray.y)*(.077*q.x+.28*(t-.5));
    let d=length(p.xz-eye.xz);
    p.y=lakeWave(p.xz,d,time).z+.009+.039*arc+.024*(1.-2.*t)*q.x;
    var local=view*vec4f(p,1.);
    local.y+=q.y*(.013-.48*local.z*pxScale);
    power=arc*clamp(.033/max(.001,-local.z*pxScale),.35,1.);
    clip=projection*local;
  }else if(splash<.01){
    let width=.289+.164*power+.81*age;
    st*=width;
    p+=vec3f(st.x,0.,st.y);
    let d=length(eye.xz-p.xz);
    p.y=lakeWave(p.xz,d,time).z+.009+.00026*d;
    clip=projection*view*vec4f(p,1.);
  }else{
    let t=age-.024*spray.w;
    let speed=power*(1.46+1.97*spray.z);
    let y=t*(speed-4.905*t);
    if(t<0.||y<0.||power<.32){return empty;}
    p.y+=y;
    p+=t*power*(1.32-.64*spray.z)*vec3f(spray.x,0.,spray.y);
    var local=view*vec4f(p,1.);
    let width=.003+.006*spray.w+.827*(-local.z)*pxScale;
    let trail=1.+.636*abs(speed-9.81*t);
    local+=vec4f(width*(q.x+.31*spray.x*q.y),width*trail*q.y,0.,0.);
    clip=projection*local;
  }
  return mat4x4f(clip,vec4f(st,age,power),vec4f(splash,spray.w,0.,0.),vec4f(0.));
}
fn reflectInLake(p:vec3f,eye:vec3f)->vec2f{
  let height=max(p.y,0.);
  return mix(p.xz,eye.xz,height/(max(.1,eye.y)+height));
}`,[motion]);

const color=wgslFn(`
fn splashColor(point:vec4f,details:vec2f)->vec4f{
  let q=point.xy;
  let age=point.z;
  let power=point.w;
  let splash=details.x;
  let variation=details.y;
  let light=vec3f(.853,.921,.929);
  let dark=vec3f(.098,.225,.244);
  if(splash<-1.5){
    let body=1.-smoothstep(.43,1.,dot(q,q));
    var tint=mix(light,dark,smoothstep(-.13,.43,q.y));
    return vec4f(tint,power*body);
  }
  if(splash<-.5){
    // A rough water surface resolves broken strips of the underside,
    // becoming diffuse as the fish rises away from its reflection.
    var chop=sin(11.*q.x+6.*q.y+age*7.)*cos(21.*q.y-5.*age-5.*q.x);
    var noise=sin(43.*q.x+28.*q.y-age*6.)*cos(36.*q.y+4.*age);
    let p=q+vec2f(.082*chop,.14*chop+.077*noise);
    let edge=length((p+vec2f(.058,0.))*vec2f(1.23,1.94));
    let ghost=(1.-smoothstep(.48,1.27,edge))*(.54+.284*chop+.217*noise);
    let belly=smoothstep(.014,.34,-p.y+.185*chop);
    var tint=mix(vec3f(.086,.121,.093),vec3f(.433,.438,.342),.68*belly);
    return vec4f(tint,.714*ghost*power);
  }
  if(splash>.01){
    let bubble=1.-smoothstep(.21,1.,dot(q,q));
    var tint=mix(light,vec3f(1.,.973,.881),variation);
    return vec4f(tint,bubble*(.56+.44*variation));
  }
  let d=length(q);
  var chop=sin(q.x*15.-age*4.)*cos(q.y*24.-age*2.3);
  let wake=sin(q.x*26.+q.y*39.+age*3.7)*cos(q.x*13.-q.y*11.-age*3.23);
  var noise=sin(q.x*53.-q.y*44.+age*4.4)*cos(q.y*56.+age*3.);
  let a=d-.803*age-.051+.024*chop+.012*wake+.007*noise;
  let pixel=clamp(fwidth(d),.008,.16);
  let phase=52.*a;
  let envelope=exp(-10.7*abs(a));
  let crest=cos(phase)*mix(.91,.11,smoothstep(.05,.159,pixel))+.169;
  let splashPad=1.-smoothstep(.02,.15+.2*age,d);
  let dust=pow(.5+.5*sin(q.x*134.+q.y*81.+chop*4.),3.);
  let foam=splashPad*(1.-smoothstep(.05,.54,age))*(.56+.68*dust);
  // Successive waves lift patches of reflected sky. Break up the
  // outer arcs, where the lake's own chop absorbs the disturbance.
  let patches=smoothstep(-.328,.532,wake+.46*chop+.27*noise);
  let ring=envelope*abs(crest)*(.165+.724*patches);
  let alpha=(ring+foam)*power*(1.-smoothstep(.16,1.819,age));
  let c=mix(dark,light,smoothstep(-.07,.17,crest+foam*2.3));
  if(alpha<.018){discard;}
  return vec4f(c,min(.892,alpha));
}`);

export function splash(src){
  const m=actorSurface(src),u=src.uniforms;
  const slot=attribute('slot','float'),marks=liveArray(u.mark,'vec4');
  const data=pose(slot,positionGeometry.xy,attribute('spray','vec4'),marks.element(slot.round().max(0).toInt()),
    live(u.mirrorCenter),live(u.mirrorAxis),cameraPosition,cameraViewMatrix,cameraProjectionMatrix,
    live(u.clock),live(u.pxScale),live(u.time));
  m.vertexNode=data.element(0);
  const rgba=color(varying(data.element(1)),varying(data.element(2).xy));
  m.campusDisplay=true;
  m.colorNode=rgba.rgb;
  m.opacityNode=rgba.a;
  return m
}
