import {MathUtils} from 'three';

export const sunEffects=(search=globalThis.location?.search)=>new URLSearchParams(search).get('sunfx')!=='0';
export function daylight(elevation,twilight,cloud){
  return MathUtils.smoothstep(elevation,.003,.09)*(1-twilight)*
    (1-MathUtils.smoothstep(cloud,.14,.87))
}

// Run on the three vertices of the final fullscreen triangle. The sky
// leaves depth clear, including beyond the farthest visible buildings.
// Test a projected disk matching cloudSky's .01025 rad solar radius.
// Unlike a single depth tap this gives partial visibility between leaves.
export const sunVertex=`
uniform highp sampler2D zBuffer;
uniform sampler2D colorBuffer;
uniform vec2 plane;
uniform vec3 sunUV;
uniform float sunlight;
varying float diskLight;
varying vec2 st;
float visibleDisk(){
  vec2 margin=min(sunUV.xy,1.-sunUV.xy);
  float edge=smoothstep(.0,.056,min(margin.x,margin.y));
  if(sunlight<=0.||sunUV.z<.08||edge<=0.)return 0.;
  vec2 radius=.005125/(plane*sunUV.z);
  vec2 axis=(sunUV.xy-.5)*plane;
  axis/=max(.00001,length(axis));
  float clear=0.;
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<25;i++){
    vec2 p=dir*sqrt((float(i)+.5)/25.);
    p+=axis*dot(axis,p)*(1./sunUV.z-1.);
    vec2 uv=sunUV.xy+p*radius;
    float sky=step(1.,textureLod(zBuffer,uv,0.).r);
    vec3 c=textureLod(colorBuffer,uv,0.).rgb;
    clear+=sky*smoothstep(.66,.96,dot(c,vec3(.35,.55,.1)));
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
  }
  return edge*sunlight*smoothstep(.015,.94,clear/25.);
}
void main(){
  st=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
  diskLight=visibleDisk();
}`;

// Coated lens surfaces produce coloured images of a rounded hexagonal
// aperture on the line from the solar disc through the optical centre.
export const lensShader=`
varying float diskLight;
vec3 pupil(vec2 delta,float radius,float softness){
  vec2 a=abs(delta)/radius;
  float hex=max(a.y,dot(a,vec2(.8660254,.5)));
  float r=mix(length(a),hex,.64);
  vec3 channel=r*vec3(.966,1.,1.039);
  vec3 disc=1.-smoothstep(vec3(1.-softness),vec3(1.+softness),channel);
  vec3 rim=1.-smoothstep(vec3(0.),vec3(softness+.074),abs(channel-.97));
  return .59*disc+.41*rim;
}
vec3 lensGlare(){
  if(diskLight<=0.)return vec3(0.);
  vec2 aspect=plane/plane.y;
  vec2 pos=(st-.5)*aspect;
  vec2 axis=(sunUV.xy+jitter-.5)*aspect;
  float d=length(pos-axis);
  vec3 warmth=mix(vec3(1.,.85,.61),vec3(1.,.61,.3),afternoon);
  float halo=.123*exp(-d*8.)+.095*exp(-d*31.);
  halo+=.029*exp(-480.*(d-.15)*(d-.15));
  // Bound the footprint before computing the aperture responses.
  float offset=length(axis);
  vec3 light=warmth*halo;
  if(length(pos)<.93*offset+.134&&offset>.03){
    vec3 ghost=vec3(.057,.103,.089)*pupil(pos+.49*axis,.053,.23);
    ghost+=vec3(.078,.036,.018)*pupil(pos+.91*axis,.109,.36);
    ghost+=vec3(.09,.071,.038)*pupil(pos-.28*axis,.022,.37);
    light+=ghost*smoothstep(.03,.235,offset);
  }
  return light*diskLight;
}`;

// Estimate the contrast of the illuminated path against the near shadow.
// Open sky (both near and far fully lit) gets no additional veil.
export const forestShader=`
vec3 forestBeam(float nearLit,float lit,float march,float cosine){
  float shade=1.-smoothstep(.11,.98,nearLit);
  float forward=smoothstep(.61,.975,cosine);
  float distanceFade=smoothstep(1.25,13.,march);
  float beam=shade*lit*forward*distanceFade*sunlight;
  return mix(vec3(1.,.88,.63),vec3(1.,.58,.26),afternoon)*beam*1.86;
}`;
