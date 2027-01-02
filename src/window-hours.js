import {Vector3,Vector4} from 'three';
import {BAKED_SUN} from './climate.js';

// Rooms are baked with a clear morning and a clear late afternoon. Both
// renderers use the hour of the outdoor scene to take the sky out of that
// light and to darken the view. The lamps of a room are always on.
// Every value here leaves the two baked hours as they are.
const vec=v=>v.join(',');
const {morning,afternoon}=BAKED_SUN;
// Sky light by the baked share of visible sky. Fitted to a second bake with
// dark windows: where the sky is seen, the error (RMS) falls from 50 to
// 10 of 255.
const SKY=[4.73,5.32,5.98],FALL=.909;

// The same uniform objects as outdoors, so they never need a copy.
export const hourUniforms=light=>{
  const u=light?.u||{},zero=()=>({value:new Vector4(0,0,0,0)});
  return {climate:u.climate||zero(),foliageYear:u.foliageYear||zero(),keyLight:u.keyLight||zero(),dusk:u.dusk||zero(),
    sundir:u.sun||{value:new Vector3(...(light?.afternoon?afternoon:morning))}}
};

export const hoursGLSL=`
uniform vec4 climate,foliageYear,keyLight,dusk;
uniform vec3 sundir;
float hourSun(){return (1.-keyLight.x)*(1.-keyLight.y);}
// The baked sun patches of morning and afternoon, while the sun is there.
vec2 hourPatches(){
  vec2 near=vec2(dot(sundir,vec3(${vec(morning)})),dot(sundir,vec3(${vec(afternoon)})));
  return hourSun()*smoothstep(.62,.93,near);
}
vec3 hourAmbient(vec3 light,float sky){
  vec3 day=min(light*.92,vec3(${vec(SKY)})*pow(max(sky,0.),${FALL})),rest=light-climate.y*day;
  // What is left is the light of the lamps. Where the sky was most of it,
  // the baked color is too coarse.
  float gone=climate.y*dot(day,vec3(.333))/max(.001,dot(light,vec3(.333)));
  float lamps=max(dot(rest,vec3(.3,.6,.1)),min(dot(light,vec3(.3,.6,.1)),.19*climate.y));
  return mix(rest,lamps*vec3(1.04,1.,.93),.93*smoothstep(.15,.7,gone));
}
// Windows in a reflection are bright and bluish, and dark at night. Desks
// and floors below the lamps lose the light that came from outside.
vec3 hourReflection(vec3 c,float up){
  float below=1.-smoothstep(-.05,.1,up);
  float window=smoothstep(.04,.18,(c.b-c.r)/max(c.b,.01));
  return c*mix(1.,min(1.,mix(.05,.3,below)/max(c.g,.001)),climate.y*max(window,below));
}
float hourHash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
// Display colors from here on, like the rest of the view.
vec3 hourAir(vec3 c,vec3 d){
  float up=max(0.,d.y);
  c=mix(c,mix(vec3(.118,.13,.215),vec3(.034,.046,.1),smoothstep(0.,.5,up)),climate.y);
  float side=dot(normalize(d.xz+vec2(.00001)),dusk.xy)*.5+.5;
  vec3 glow=mix(vec3(.66,.43,.47),vec3(.98,.6,.33),side*side);
  return mix(c,glow,dusk.z*exp(-up*4.6)*(.24+.56*side*side)*(1.-.45*climate.y));
}
vec3 hourStars(vec3 d){
  if(climate.y<.1||d.y<.03)return vec3(0.);
  vec2 s=d.xz/(1.+d.y)*172.,cell=floor(s);
  vec2 at=fract(s)-.32-.36*vec2(hourHash(cell+3.),hourHash(cell+7.));
  float star=exp(-dot(at,at)*34.)*smoothstep(.971,1.,hourHash(cell));
  return vec3(.55,.62,.75)*star*climate.y*(1.-climate.x)*smoothstep(.03,.2,d.y);
}
const vec3 hourShade=vec3(.235,.265,.37);
vec3 hourTint(vec3 c){return c*mix(vec3(1.),hourShade,climate.y)*mix(vec3(1.),vec3(1.04,.89,.84),dusk.z*(1.-climate.y));}
// A surface outside: the moon, and the lamps and windows around it.
vec3 hourSurface(vec3 lit,vec3 base,float lamps){
  return mix(lit,base*(hourShade*.8+vec3(.86,.68,.45)*lamps),climate.y)*mix(vec3(1.),vec3(1.04,.89,.84),dusk.z*(1.-climate.y));
}
// Half of the rooms across the street are lit after dark.
vec3 hourPane(vec3 c,vec2 room,float height){
  float a=hourHash(room);
  vec3 lit=mix(vec3(.94,.68,.38),vec3(.86,.83,.7),hourHash(room+5.3))*(.3+.26*a+.24*height*height);
  return mix(c,mix(c*.3,lit,step(.5,hourHash(room+2.7))),climate.y);
}
`;
// The language differs, the formulas do not. `frame` carries the same hour.
// obj.extra.w says that a room follows it. The Rathskeller and the Red Gym
// keep their baked daylight, so their windows do too.
export const hoursWGSL=`
fn hourNight()->f32{return frame.climate.w*obj.extra.w;}
fn hourSun()->f32{return mix(1.,frame.sun.w*(1.-frame.weather.w),obj.extra.w);}
fn hourPatches()->vec2f{
  let near=vec2f(dot(frame.dir.xyz,vec3f(${vec(morning)})),dot(frame.dir.xyz,vec3f(${vec(afternoon)})));
  return hourSun()*smoothstep(vec2f(.62),vec2f(.93),near);
}
// Direction of the sun and the strength of its glow, as in climate.js.
fn hourDusk()->vec3f{
  let height=degrees(asin(clamp(frame.sun.y,-1.,1.)));
  return vec3f(normalize(frame.sun.xz+vec2f(.00001)),
    (1.-smoothstep(-1.,9.,height))*smoothstep(-12.,-2.,height)*(1.-.85*frame.climate.x)*obj.extra.w);
}
fn hourAmbient(light:vec3f,sky:f32)->vec3f{
  let day=min(light*.92,vec3f(${vec(SKY)})*pow(max(sky,0.),${FALL}));
  let rest=light-hourNight()*day;
  let gone=hourNight()*dot(day,vec3f(.333))/max(.001,dot(light,vec3f(.333)));
  let lamps=max(dot(rest,vec3f(.3,.6,.1)),min(dot(light,vec3f(.3,.6,.1)),.19*hourNight()));
  return mix(rest,lamps*vec3f(1.04,1.,.93),.93*smoothstep(.15,.7,gone));
}
fn hourReflection(c:vec3f,up:f32)->vec3f{
  let below=1.-smoothstep(-.05,.1,up);
  let window=smoothstep(.04,.18,(c.b-c.r)/max(c.b,.01));
  return c*mix(1.,min(1.,mix(.05,.3,below)/max(c.g,.001)),hourNight()*max(window,below));
}
fn hourHash(p:vec2f)->f32{
  var v=fract(p.xyx*vec3f(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
fn hourAir(c:vec3f,d:vec3f)->vec3f{
  let up=max(0.,d.y);
  let dusk=hourDusk();
  let dark=mix(c,mix(vec3f(.118,.13,.215),vec3f(.034,.046,.1),smoothstep(0.,.5,up)),hourNight());
  let side=dot(normalize(d.xz+vec2f(.00001)),dusk.xy)*.5+.5;
  let glow=mix(vec3f(.66,.43,.47),vec3f(.98,.6,.33),side*side);
  return mix(dark,glow,dusk.z*exp(-up*4.6)*(.24+.56*side*side)*(1.-.45*hourNight()));
}
fn hourStars(d:vec3f)->vec3f{
  if(hourNight()<.1||d.y<.03){return vec3f(0.);}
  let s=d.xz/(1.+d.y)*172.;
  let cell=floor(s);
  let at=fract(s)-.32-.36*vec2f(hourHash(cell+3.),hourHash(cell+7.));
  let star=exp(-dot(at,at)*34.)*smoothstep(.971,1.,hourHash(cell));
  return vec3f(.55,.62,.75)*star*hourNight()*(1.-frame.climate.x)*smoothstep(.03,.2,d.y);
}
const hourShade=vec3f(.235,.265,.37);
fn hourWarmth()->vec3f{return mix(vec3f(1.),vec3f(1.04,.89,.84),hourDusk().z*(1.-hourNight()));}
fn hourTint(c:vec3f)->vec3f{return c*mix(vec3f(1.),hourShade,hourNight())*hourWarmth();}
fn hourSurface(lit:vec3f,base:vec3f,lamps:f32)->vec3f{
  return mix(lit,base*(hourShade*.8+vec3f(.86,.68,.45)*lamps),hourNight())*hourWarmth();
}
fn hourPane(c:vec3f,room:vec2f,height:f32)->vec3f{
  let a=hourHash(room);
  let lit=mix(vec3f(.94,.68,.38),vec3f(.86,.83,.7),hourHash(room+5.3))*(.3+.26*a+.24*height*height);
  return mix(c,mix(c*.3,lit,step(.5,hourHash(room+2.7))),hourNight());
}
// A room and its view are finished in display colors. Undo the camera's own contrast and
// tint in native-sky.js, so the screen shows the same as WebGL 2.
fn develop(d:vec3f)->vec3f{
  let s=max(d-.16*d*(1.-d)*(d*2.-.867),vec3f(0.));
  let c=select(s/12.92,pow((s+.055)/1.055,vec3f(2.4)),s>vec3f(.04045));
  return c/mix(vec3f(.951,.99,1.057),vec3f(1.015,1.,.987),smoothstep(.08,.54,dot(c,vec3f(.2126,.7152,.0722))));
}
`;
