import * as T from 'three';
import {rayKernel} from './ray-shader.js';

// Each pixel represents a small footprint on a visible primary surface.
// The secondary ray, including its coverage test on the foliage atlas,
// is independent of the camera frustum. Store signed changes to diffuse
// light around the exact eight-bit neutral code and log eye depth in A.
const coding=`
const float neutral=128./255.;
float rayDepth(float z){return min(1.,log2(1.+z)/6.);}
float rayWeight(float a,float b){
  float dz=abs(a-b);
  return 1.-smoothstep(.0043,.019,dz);
}
`;

const secondary=`
uniform highp sampler2DArray palette;
uniform highp sampler2DShadow shaftDepth;
uniform mat4 sunVP,rayEye,rayHistoryVP;
uniform vec3 sun;
uniform vec2 rayOffset,rayPhase,rayPitch;
uniform float afternoon,directPower,raySamples,rayHistoryWeight,raySun;
uniform sampler2D rayHistory;
${rayKernel}
${coding}

vec3 primaryAt(vec2 v){
  return vec3((v*2.-1.+rayOffset)*plane,-1.)*depth(v);
}
vec3 deltaTo(vec3 p,vec2 direction){
  vec3 d=primaryAt(st+direction)-p,b=p-primaryAt(st-direction);
  return dot(d,d)<dot(b,b)?d:b;
}
float incident(vec3 point,vec3 n){
  vec3 q=(sunVP*vec4(point+n*.023,1.)).xyz*.5+.5;
  if(any(lessThan(q,vec3(.002)))||any(greaterThan(q,vec3(.998))))return .76;
  q.z-=.000293;
  return texture(shaftDepth,q);
}
vec3 hemisphere(vec2 uv,vec3 N,vec3 X,vec3 Y){
  float r=sqrt(uv.y);
  float phi=uv.x*6.283185307;
  return X*(r*cos(phi))+Y*(r*sin(phi))+N*sqrt(1.-uv.y);
}
// Sample directions across the solar disc (angular radius 0.266 degrees).
// The disk rotates with the actual sun when the light preset changes.
vec3 solarDisc(vec2 u){
  vec3 side=normalize(cross(sun,vec3(0.,1.,0.)));
  vec3 up=cross(side,sun);
  float angle=6.283185307*u.x;
  return normalize(sun+.00465*sqrt(u.y)*(side*cos(angle)+up*sin(angle)));
}
vec3 firstBounce(vec3 source,vec3 dir,RayHit h){
  if(h.range>=10.)return vec3(0.);
  vec3 p=source+h.range*dir;
  float face=dot(h.normal,sun);
  float key=max(.0,face);
  if(h.layer>.5)key+=.57*max(.0,-face);
  key*=directPower;
  if(key>.005)key*=incident(p,h.normal);
  vec3 daylight=mix(vec3(.968,.853,.695),vec3(1.082,.777,.479),afternoon);
  vec3 sky=mix(vec3(.169,.199,.258),vec3(.157,.173,.218),afternoon);
  sky*=.855+.145*h.normal.y;
  // Cosine importance sampling cancels the diffuse BRDF's cos(theta)/pi.
  // Incoming indirect radiance replaces part of the unobstructed sky
  // estimate already baked at the receiver. The smooth cutoff restricts
  // this local correction to the neighbourhood covered by the field.
  vec3 incoming=h.diffuse*h.diffuse*(sky+daylight*key);
  float nearby=1.-smoothstep(.14,2.7,h.range);
  vec3 blocked=mix(vec3(.129,.147,.173),vec3(.221,.23,.248),nearby);
  vec3 delta=clamp(.737*incoming-blocked,vec3(-.254),vec3(.248));
  return delta*(1.-smoothstep(2.4,10.,h.range));
}
// Reuse only samples reprojecting to the same surface. Weight each
// neighbour independently so an edge next to the sky cannot trail it.
vec3 history(vec3 now,vec3 world){
  if(rayHistoryWeight<.001)return now;
  vec4 back=rayHistoryVP*vec4(world,1.);
  vec2 centre=(back.xy/max(.001,back.w)+1.)*.5;
  if(back.w<=0.||any(lessThan(centre,rayPitch))||any(greaterThan(centre,1.-rayPitch)))return now;
  float z=rayDepth(back.w);
  vec2 grid=centre/rayPitch-.5;
  vec2 sub=fract(grid);
  vec3 past=vec3(0.);
  float sum=0.;
  for(int i=0;i<4;i++){
    vec2 cell=vec2(i&1,i>>1);
    vec2 w=1.-abs(sub-cell);
    vec4 v=texture2D(rayHistory,(floor(grid)+cell+.5)*rayPitch);
    float weight=w.x*w.y*rayWeight(z,v.a);
    past+=v.rgb*weight;
    sum+=weight;
  }
  float motion=length((centre-st)/rayPitch);
  float trust=smoothstep(.11,.81,sum)*(1.-.3*smoothstep(.5,7.,motion));
  return mix(now,past/max(.00001,sum),rayHistoryWeight*trust);
}
void main(){
  vec3 p=primaryAt(st);
  float z=-p.z;
  gl_FragColor=vec4(vec3(neutral),rayDepth(z));
  if(z>33.||z<.071)return;
  vec3 world=(rayEye*vec4(p,1.)).xyz;
  float radius=distance(world,rayHeader.yzw);
  if(radius>35.)return;
  vec3 tx=deltaTo(p,vec2(pixel.x,0.)),ty=deltaTo(p,vec2(0.,pixel.y));
  vec3 axis=cross(tx,ty);
  if(dot(axis,axis)<1.e-18)return;
  vec3 normal=normalize(axis);
  if(dot(normal,p)>0.)normal=-normal;
  vec3 n=mat3(rayEye)*normal;
  vec3 tangent=normalize(cross(abs(n.y)<.937?vec3(0.,1.,0.):vec3(1.,0.,0.),n));
  vec3 other=cross(n,tangent);
  vec2 random=fract(vec2(randomN(gl_FragCoord.xy),randomN(gl_FragCoord.yx+vec2(39.2,83.5)))+rayPhase);
  float bias=clamp(.011+z*pixel.y*plane.y,.011,.065);
  vec3 source=world+n*bias;
  // Only shaded fragments near the observer that still receive direct
  // light need the short ray. The normal and a small forward offset
  // avoid hitting the receiver. Existing distant shadows stay intact.
  float sunward=dot(n,sun);
  float exposed=0.;
  if(raySun>.001&&sunward>.045&&z<19.&&radius<24.){
    float mask=texture2D(colorBuffer,st).a;
    if(mask>.23)exposed=incident(world,n)*smoothstep(.045,.32,sunward)*mask;
  }
  vec3 energy=vec3(0.);
  for(int i=0;i<5;i++){
    bool direct=float(i)>=raySamples;
    if(direct&&exposed<.065)break;
    vec2 uv=fract(random+vec2(.5,.618034)*float(i)+vec2(.254878,.0)*floor(float(i)*.5));
    vec3 dir=direct?solarDisc(uv):hemisphere(uv,n,tangent,other);
    float reach=direct?3.67:10.;
    RayHit hit=rayTrace(source,dir,.018,reach,direct);
    if(direct){
      if(hit.range<reach){
        float proximity=1.-smoothstep(.56,reach,hit.range);
        float remaining=exposed*(1.-smoothstep(9.,19.,z))*proximity;
        if(hit.layer>.5)remaining*=.498;
        // Account for the sunlit part alone. A shadowed surface still
        // receives the diffuse lighting from the other rays.
        vec3 color=mix(vec3(.241,.211,.178),vec3(.294,.224,.133),afternoon);
        energy-=raySun*remaining*color;
      }
      break;
    }
    energy+=firstBounce(source,dir,hit)/raySamples;
  }
  float fade=1.-smoothstep(18.,34.,max(radius,z));
  vec3 corrected=vec3(neutral)+energy*(fade*1.48);
  gl_FragColor.rgb=history(corrected,world);
}
`;

// Short bilateral reconstruction in the ray buffer. This pass is separate
// from history to avoid broadening contact detail on each successive frame.
const spatial=coding+`
uniform sampler2D rayRaw;
uniform vec2 rayPitch;
varying vec2 st;
void main(){
  vec4 middle=texture2D(rayRaw,st);
  gl_FragColor=middle;
  if(middle.a>.87)return;
  vec3 sum=middle.rgb*1.55;
  float total=1.55;
  for(int i=0;i<16;i++){
    float a=(float(i)+.5)*2.399963;
    float r=sqrt((float(i)+.8)*.634);
    vec2 shift=round(vec2(cos(a),sin(a))*r)*rayPitch;
    vec4 v=texture2D(rayRaw,st+shift);
    float w=rayWeight(v.a,middle.a)/(1.+.267*r*r);
    sum+=v.rgb*w;total+=w;
  }
  gl_FragColor.rgb=sum/total;
}
`;

// Edge-aware upsampling at the original depth, before the display curve.
export const indirect=coding+`
uniform sampler2D rayLight;
uniform vec2 rayPitch;
uniform float rayStrength;
vec3 applyRays(vec3 c,vec2 coord,float z,float mask){
  if(rayStrength<.001||z>=34.)return c;
  float d=rayDepth(z);
  vec2 grid=coord/rayPitch-.5,sub=fract(grid);
  vec3 response=vec3(0.);float sum=.011;
  for(int i=0;i<4;i++){
    vec2 cell=vec2(i&1,i>>1),w=1.-abs(sub-cell);
    vec4 v=texture2D(rayLight,(floor(grid)+cell+.5)*rayPitch);
    float weight=w.x*w.y*rayWeight(d,v.a);
    response+=(v.rgb-vec3(neutral))*weight;
    sum+=weight;
  }
  float sensitivity=mix(.893,.293,smoothstep(.256,.857,luma(c)));
  sensitivity*=mix(.657,1.,mask);
  return c*(1.+rayStrength*sensitivity*response/(1.48*sum));
}
`;

export class RayLight{
  constructor(optics,shader,tools){
    this.optics=optics;
    const {u,light}=optics;
    Object.assign(u,{
      rayAtlas:light.u.rayAtlas,rayMoving:light.u.rayMoving,rayHeader:light.u.rayHeader,
      palette:light.u.palette,sunVP:light.u.sunVP,sun:light.u.sun,
      rayLight:{value:null},rayRaw:{value:null},rayHistory:{value:null},
      rayPitch:{value:new T.Vector2(1,1)},rayOffset:{value:new T.Vector2()},
      rayPhase:{value:new T.Vector2()},rayEye:{value:new T.Matrix4()},
      rayHistoryVP:{value:new T.Matrix4()},rayStrength:{value:0},
      raySamples:{value:1},rayHistoryWeight:{value:0},raySun:{value:1}
    });
    this.trace=shader(tools+secondary);
    this.filter=shader(spatial);
    this.frames=0;
    this.sunStrength=1;this.strength=1
  }
  reset(){this.frames=0}
  release(){
    this.reset();
    for(const t of this.targets||[])t.dispose();
    this.targets=null;
    const {u}=this.optics;
    u.rayHistory.value=u.rayLight.value=u.rayRaw.value=null;
    this.atlas=null
  }
  resize(w,h){
    const {u}=this.optics;
    const prev=this.targets?.[0];
    if(prev&&prev.width===w&&prev.height===h)return;
    this.release();
    this.targets=Array.from({length:3},()=>new T.WebGLRenderTarget(w,h,{
      depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter
    }));
    u.rayPitch.value.set(1/w,1/h)
  }
  render(cam,q,still){
    const {u,renderer,software,compact,pass,flat,layer,image}=this.optics;
    u.rayStrength.value=0;
    if(!u.rayHeader.value.x||this.strength<.001){
      if(this.targets)this.release();
      return
    }
    const photo=still>=0||this.optics.capturing;
    const budget=this.optics.rayBudget.diffuse(q,compact,software,photo);
    const k=Math.min(.5,Math.sqrt(budget/(image.width*image.height)));
    this.resize(Math.max(1,Math.round(image.width*k)),Math.max(1,Math.round(image.height*k)));
    // Two rebuilds between draws can land on the same atlas. Motion
    // uploads change its contents but keep the static field generation.
    const atlas=u.rayAtlas.value,generation=atlas.userData.generation;
    if(this.atlas!==atlas||this.generation!==generation||this.afternoon!==u.afternoon.value)this.reset();
    this.atlas=atlas;this.generation=generation;this.afternoon=u.afternoon.value;
    const [current,previous,smooth]=this.targets;
    u.rayHistory.value=previous.texture;
    u.rayHistoryWeight.value=Math.min(.911,this.frames/(1.+this.frames));
    u.raySamples.value=photo?(software?2:4):q===2&&!software&&!compact?2:1;
    u.raySun.value=q>0||photo?this.sunStrength*u.directPower.value:0;
    u.rayPhase.value.set((this.frames*.7548776662)%1,(this.frames*.569840291)%1);
    u.rayEye.value.copy(cam.matrixWorld);
    u.rayOffset.value.set(cam.projectionMatrix.elements[8],cam.projectionMatrix.elements[9]);
    layer.material=this.trace;renderer.setRenderTarget(current);renderer.render(pass,flat);
    u.rayHistoryVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    u.rayRaw.value=current.texture;
    layer.material=this.filter;renderer.setRenderTarget(smooth);renderer.render(pass,flat);
    u.rayLight.value=smooth.texture;u.rayStrength.value=this.strength;
    this.targets[0]=previous;this.targets[1]=current;
    this.frames++
  }
}
