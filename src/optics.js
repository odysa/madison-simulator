import * as T from 'three';
import {profiling} from '../devtool/perf/enabled.js';
import {RayReflections} from './ray-reflections.js';
import {RayBudget} from './ray-budget.js';
import {RayLight,indirect} from './ray-light.js';
import {aperture} from './aperture.js';
import {gatherLocal,applyLocal} from './local-light.js';
import {highlightSupport,keepHighlights,highlightCurve} from './highlights.js';
import {Temporal,frameHistory,present} from './temporal.js';

// Two passes after the opaque world. Evaluate local occlusion in view space
// and collect light from the brightest parts of the frame. Reconstruct the
// result at the depth of each full-resolution surface to preserve silhouettes.
const triangle=`
varying vec2 st;
void main(){
  st=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const tools=`
uniform sampler2D colorBuffer;
uniform sampler2D zBuffer;
uniform vec2 pixel;
uniform vec2 clip;
uniform vec2 plane;
uniform float quality;
uniform vec3 sunUV;
varying vec2 st;
float eyeDepth(float z){return clip.x/(1.-z*(1.-clip.x/clip.y));}
float depth(vec2 uv){return eyeDepth(texture2D(zBuffer,uv).r);}
// Each depth belongs to a whole pixel, so put the point at its center.
// Between two pixels, always take the upper one.
vec3 P(vec2 uv){uv=(floor(uv/pixel+.01)+.5)*pixel;return vec3((uv*2.-1.)*plane,-1.)*depth(uv);}
float luma(vec3 c){return dot(c,vec3(.25,.67,.08));}
float randomN(vec2 p){
  return fract(52.982*(fract(dot(p,vec2(.06711056,.00583715)))));
}
`;
const gather=tools+`
// Integrate short light shafts in the actual directional shadow map.
// The 3D segment stops at the visible surface. The sun may lie just
// outside the picture and obstructions need not be visible on screen.
precision highp sampler2DShadow;
uniform sampler2DShadow shaftDepth;
uniform mat4 eyeToLight;
uniform vec3 keyInEye;
uniform float afternoon,directPower;
${gatherLocal}
vec3 throughAir(vec3 p,float seed){
  if(quality<.5||directPower<=0.)return vec3(0.);
  float z=length(p),march=min(42.,z);
  vec3 ray=p/max(.001,z);
  float cosine=dot(ray,keyInEye);
  if(cosine<.22||march<1.25)return vec3(0.);
  vec3 first=(eyeToLight*vec4(0.,0.,0.,1.)).xyz*.5+.5;
  vec3 run=(eyeToLight*vec4(ray*march,0.)).xyz*.5;
  int taps=quality>1.5?13:8;
  float lengthLit=0.;
  for(int i=0;i<13;i++){
    if(i>=taps)break;
    float f=(float(i)+seed)/float(taps);
    vec3 q=first+f*run;
    float edge=max(abs(q.x-.5),abs(q.y-.5));
    if(edge>.5)break;
    float transmit=texture(shaftDepth,q);
    lengthLit+=transmit*(1.-smoothstep(.405,.5,edge))*(1.-.33*f);
  }
  float phase=.171*smoothstep(.22,.76,cosine)+.39*pow(cosine,6.)+.53*pow(cosine,25.);
  float amount=phase*lengthLit*march/float(taps);
  return mix(vec3(.0073,.0076,.0079),vec3(.0217,.0173,.0114),afternoon)*amount*directPower;
}
vec3 tangentFor(vec3 p,vec2 direction){
  // This pass is smaller than the picture. Step from the pixel of p, since
  // a step from st can meet the same depth again and tilt level ground.
  vec2 at=.5-.5*p.xy/(p.z*plane);
  vec3 d=P(at+direction)-p,b=p-P(at-direction);
  return dot(d,d)<dot(b,b)?d:b;
}
float contact(float seed,vec3 p){
  #ifdef LOCAL_LIGHT
    nearLighting=vec4(0.);
  #endif
  float distance=-p.z;
  if(distance>185.)return 0.;
  vec3 N=normalize(cross(tangentFor(p,vec2(pixel.x,0.)),tangentFor(p,vec2(0.,pixel.y))));
  // Two physical radii. A short range grounds shoes and furniture. The
  // larger scale catches the recessed edges of windows and roof overhangs.
  float R=clamp(.36+.062*distance,.36,2.73);
  vec2 uvRadius=min(vec2(.096),R/(plane*2.*distance));
  float sum=0.;
  vec3 bounced=vec3(0.);
  float angle=6.2831853*seed;
  vec2 dir=vec2(sin(angle),cos(angle));
  float samples=quality<.5?7.:quality<1.5?12.:18.;
  for(int j=0;j<18;j++){
    if(float(j)>=samples)break;
    float f=(float(j)+.54+.38*seed)/samples;
    vec2 d=dir*max(pixel*1.51,uvRadius*(f*f));
    vec3 v=P(st+d)-p;
    float r2=max(.00001,dot(v,v));
    float strength=max(0.,dot(v,N)*inversesqrt(r2)-.064);
    float att=1.-smoothstep(.13,1.,r2/(R*R));
    sum+=strength*att;
    #ifdef LOCAL_LIGHT
      if(distance<43.&&strength*att>.002&&all(greaterThan(st+d,pixel))&&all(lessThan(st+d,1.-pixel))){
        // Diffuse colour from nearby visible surfaces. Screen-space
        // samples at grazing angles receive less weight. Clamp outliers
        // to prevent a sun reflection from lighting an entire wall.
        vec3 c=min(texture2D(colorBuffer,st+d).rgb,vec3(.943));
        float facing=.247+.753*max(.0,1.-v.z*v.z/r2);
        bounced+=c*c*(strength*att*facing);
      }
    #endif
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
  }
  #ifdef LOCAL_LIGHT
    float scale=4.728*(1.-smoothstep(21.,43.,distance))/samples;
    nearLighting=vec4(bounced*scale,contactWithSun(p,N,seed));
  #endif
  return min(.57,sum*2.71/samples)*(1.-smoothstep(83.,168.,distance));
}
vec3 shine(vec2 uv){
  vec3 c=texture2D(colorBuffer,uv).rgb;
  return c*smoothstep(.615,1.,luma(c));
}
void main(){
  vec3 p=P(st);
  float seed=randomN(gl_FragCoord.xy);
  float ao=contact(seed,p);
  vec2 dp=pixel*1.45;
  vec3 glow=(shine(st+dp)+shine(st-dp)+shine(st+vec2(dp.x,-dp.y))+shine(st+vec2(-dp.x,dp.y)))*.25;
  gl_FragColor=vec4(glow+throughAir(p,seed),ao);
}`;
const finish=tools+frameHistory+highlightCurve+indirect+`
uniform sampler2D lightField;
#ifdef LOCAL_LIGHT
  uniform sampler2D nearField;
  uniform float localStrength;
#endif
uniform vec2 pitch;
uniform float frameTime,exposure,afternoon,directPower,moonlit,spatialWeight;
vec3 tone(vec3 c){
  // The meter brightens shade on wooded paths. Compress highlights
  // per channel so the white sails and sunlit sky retain their shape.
  c*=1.+(exposure-1.)*(1.-.938*smoothstep(vec3(.43),vec3(.986),c));
  float y=luma(c);
  vec3 s=mix(vec3(y),c,.905);
  float sky=smoothstep(.44,.9,y);
  vec3 cold=vec3(.96,.997,1.066);
  vec3 warm=vec3(1.053,1.012,.946);
  s*=mix(cold,warm,sky*.89+.12);
  vec3 finish=mix(vec3(.984,.994,1.057),vec3(1.057,1.003,.945),smoothstep(.19,.687,y));
  s*=mix(vec3(1.),finish,afternoon);
  // Deep shadows retain sky fill under the lower branches. Rolloff
  // precedes contrast so bright specular marks cannot reverse polarity.
  s=shoulder(s);
  s+=.213*s*(1.-s)*(s*2.-.867);
  s+=vec3(.011,.009,.006)*smoothstep(.024,.188,y)*(1.-smoothstep(.194,.407,y));
  return s;
}
vec3 lowpass(vec3 color,Neighbors taps){
  vec3 a=taps.west,b=taps.east,c=taps.north,d=taps.south;
  vec3 av=(a+b+c+d)*.25;
  // The two sky samples next to a wire can agree even though its
  // center is dark. Include a color difference for red and green leaves
  // that happen to have nearly equal luminance.
  vec3 delta=color-av;
  vec3 difference=abs(delta);
  float ridge=max(abs(luma(delta)),.29*max(difference.x,max(difference.y,difference.z)));
  float across=max(abs(luma(a-b)),abs(luma(c-d)));
  // Accumulated frames and photos resolve energy later. Keep fine
  // texture here and avoid sharpening isolated points into glints.
  if(spatialWeight==0.){
    float edge=smoothstep(.15,.52,max(across,ridge));
    return clamp(color+delta*mix(.132,-.096,edge),vec3(.0),vec3(3.28));
  }
  // On a single exposure, distinguish the quarter-step residual of a
  // clean edge from a diagonal corner or an isolated sample. Keep at
  // least half the central weight so a checkerboard cannot flip polarity.
  float contrast=max(across,2.*ridge);
  float shape=ridge/max(.03,ridge+.25*across);
  float weight=smoothstep(.027,.147,contrast);
  float amount=spatialWeight*(.105+.395*smoothstep(.426,.81,shape));
  // Recover some brightness from narrow highlights without spreading
  // the full radiance of the sky across a dark silhouette.
  vec3 energy=.25*(a*a+b*b+c*c+d*d);
  vec3 rms=sqrt(mix(color*color,energy,amount));
  vec3 filtered=mix(mix(color,av,amount),rms,.665);
  vec3 detail=color+clamp(delta*.064,vec3(-.008),vec3(.008));
  return clamp(mix(detail,filtered,weight),vec3(.0),vec3(3.28));
}
void main(){
  vec2 v=st;
  // Share the original samples with temporal clipping and receiver masks.
  vec4 center=texture2D(colorBuffer,v);
  Neighbors taps=neighbors(v);
  vec3 color=lowpass(center.rgb,taps);
  float rawDepth=texture2D(zBuffer,v).r;
  float z=eyeDepth(rawDepth);
  vec4 field=texture2D(lightField,v);
  float total=1.;
  #ifdef LOCAL_LIGHT
    vec4 ambient=texture2D(nearField,v);
  #endif
  vec3 glow=field.rgb;float ao=field.a;
  const vec2 ring[8]=vec2[8](
    vec2(1.,0.),vec2(.7071068,.7071068),vec2(0.,1.),vec2(-.7071068,.7071068),
    vec2(-1.,0.),vec2(-.7071068,-.7071068),vec2(0.,-1.),vec2(.7071068,-.7071068)
  );
  for(int i=0;i<8;i++){
    vec2 d=ring[i];
    vec2 off=v+d*pitch*1.13;
    vec4 s=texture2D(lightField,off);
    float w=1./(1.+abs(z-depth(off))*28./max(1.,z));
    ao+=w*s.a;total+=w;
    #ifdef LOCAL_LIGHT
      ambient+=w*texture2D(nearField,off);
    #endif
    glow+=texture2D(lightField,v+d*pitch*(i<4?3.26:4.26)).rgb;
  }
  // Opaque materials can attenuate screen-space contact shadowing.
  // Fine grasses need only a small fraction of that coarse estimate.
  ao=clamp(ao/total,0.,.54)*center.a;
  glow*=.111111;
  color*=1.-ao*vec3(1.03,.981,.92);
  ${applyLocal}
  color=applyRays(color,v,z,center.a);
  color+=glow*vec3(.18,.158,.132)*(1.-color*.61);
  // Soft forward scattering towards low sun. Objects in front of the
  // sun interrupt it through the sampled depth along the projected ray.
  vec2 sunDelta=sunUV.xy-v;
  float d=length(sunDelta*plane);
  if(sunUV.z>.04&&d<1.04&&directPower>.01){
    float occl=0.,seed=randomN(gl_FragCoord.xy);
    for(int i=0;i<10;i++){
      vec2 q=v+sunDelta*((float(i)+seed)*.071);
      float open=smoothstep(260.,940.,depth(q));
      vec2 border=min(q,vec2(1.)-q);
      occl+=open*smoothstep(.0,.023,min(border.x,border.y));
    }
    float power=(1.-smoothstep(.75,1.03,d))*(.012*exp(-d*3.42)+.016*exp(-d*11.7))*min(1.,sunUV.z*3.)*directPower;
    color+=mix(vec3(1.,.799,.465),vec3(.62,.70,.88),moonlit)*(1.-.6*moonlit)*occl*power;
  }
  color=tone(color);
  vec2 lens=(v-.5)*1.5;
  color*=1.024-.121*dot(lens,lens);
  color+=(randomN(gl_FragCoord.xy+floor(frameTime*17.))-.5)*.0105;
  color=resolve(color,rawDepth,center.rgb,taps);
  gl_FragColor=vec4(clamp(color,0.,1.),packDepth(z));
}`;
export class Optics{
  constructor(renderer,sun,software,compact=false,light){
    this.light=light;
    this.highlightSupport=highlightSupport(renderer,compact);
    this.compact=compact;
    this.renderer=renderer;this.sun=sun;this.software=software;
    this.pass=new T.Scene();this.flat=new T.Camera();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.u={
      colorBuffer:{value:null},zBuffer:{value:null},lightField:{value:null},
      nearField:{value:null},localStrength:{value:1},
      shaftDepth:light.u.shadows,eyeToLight:{value:new T.Matrix4()},
      keyInEye:{value:new T.Vector3()},afternoon:{value:0},directPower:{value:1},moonlit:{value:0},
      quality:{value:1},pixel:{value:new T.Vector2()},pitch:{value:new T.Vector2()},
      plane:{value:new T.Vector2()},sunUV:{value:new T.Vector3()},clip:{value:new T.Vector2()},
      frameTime:{value:0},exposure:{value:1},spatialWeight:{value:0},
      focusPoint:{value:new T.Vector2(.5,.5)},photoTaps:{value:22}
    };
    this.temporal=new Temporal(this.u);
    const shader=s=>new T.ShaderMaterial({uniforms:this.u,vertexShader:triangle,fragmentShader:s,depthWrite:false,depthTest:false});
    this.rayBudget=new RayBudget();
    this.reflections=new RayReflections(this);
    this.rays=new RayLight(this,shader,tools);
    this.filter=shader(gather);this.final=shader(finish);this.present=shader(present);
    this.focused=shader(aperture);
    this.roomFinish=shader('#define INDOOR 1\n'+tools+frameHistory+`
      void main(){
        float rawDepth=texture2D(zBuffer,st).r;
        vec3 color=texture2D(colorBuffer,st).rgb;
        gl_FragColor=vec4(resolve(color,rawDepth),packDepth(eyeDepth(rawDepth)));
      }`);
    this.localFilter=shader('#define LOCAL_LIGHT 1\n'+gather);
    this.localFinish=shader('#define LOCAL_LIGHT 1\n'+finish);
    this.layer=new T.Mesh(g,this.filter);this.layer.frustumCulled=false;this.pass.add(this.layer)
  }
  targets(w,h,q,still=-1){
    const baseSamples=this.software||this.compact||q<2?0:4;
    const temporal=q>0||!!this.autoAA||!!this.lens;
    const interactiveTwo=!!(!this.film&&baseSamples&&this.highlightSupport.two&&!this.capturing&&still<0);
    // Evaluate HDR eligibility at the interactive 2x sample count so Retina High
    // (~4.88M px) keeps both 2x MSAA and RGBA16F instead of falling back to 4x 8-bit.
    const wide=keepHighlights(this.highlightSupport,w,h,interactiveTwo?2:baseSamples,q)||
      !!(this.film&&this.highlightSupport.multi);
    // Halve interactive HDR sample storage alongside TAA. Keep 4x for
    // captures (including direct photograph calls) and 8-bit targets.
    const samples=interactiveTwo&&wide?2:baseSamples;
    if(this.image?.width===w&&this.image.height===h&&this.samples===samples&&q===this.q&&this.history===temporal&&this.wide===wide)return;
    this.history=temporal;
    this.q=q;
    this.temporal.resize(w,h,temporal);
    this.wide=wide;
    this.samples=samples;
    this.image?.dispose();this.low?.dispose();
    this.image=new T.WebGLRenderTarget(w,h,{
      depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),samples,
      type:wide?T.HalfFloatType:T.UnsignedByteType,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter
    });
    this.local=!this.compact&&q>0;
    const factor=this.software?.42:q===0?.45:q===2?.75:.57;
    this.low=new T.WebGLRenderTarget(Math.max(1,Math.floor(w*factor)),Math.max(1,Math.floor(h*factor)),{depthBuffer:false,count:this.local?2:1});
    this.u.pixel.value.set(1/w,1/h);
    this.u.pitch.value.set(1/this.low.width,1/this.low.height);
    this.u.colorBuffer.value=this.image.texture;this.u.zBuffer.value=this.image.depthTexture;
    this.u.nearField.value=this.low.textures[1]||null;
    this.u.lightField.value=this.low.texture
  }
  // Indoor light and window reflections are already baked into the room.
  // Reuse the lens and history buffers, skipping all outdoor light passes.
  renderInterior(scene,cam,q){
    const {renderer:r,u,temporal:t}=this;
    const perf=profiling&&this.perf?.active?this.perf:null;
    if(!q&&!this.autoAA&&!this.lens&&!this.capturing){
      perf?.beginPass('main');
      r.setRenderTarget(null);r.render(scene,cam);
      perf?.endPass('main');
      return
    }
    this.targets(r.domElement.width,r.domElement.height,Math.max(q,1));
    // A direct visit has no outdoor frame to set up the lens.
    const p=cam.projectionMatrix.elements;
    u.plane.value.set(1/p[0],1/p[5]);
    u.clip.value.set(cam.near,cam.far);
    u.quality.value=q;
    const exposures=this.capturing&&q&&!this.software?4:1;
    if(exposures>1)t.reset();
    for(let i=0;i<exposures;i++){
      t.start(cam,this.image.width,this.image.height,exposures>1?i:-1);
      perf?.beginPass('main');
      r.setRenderTarget(this.image);r.render(scene,cam);
      perf?.endPass('main');
      perf?.beginPass('post');
      this.layer.material=this.roomFinish;
      r.setRenderTarget(t.buffers[0]);r.render(this.pass,this.flat);
      if(i===exposures-1){
        if(this.lens){
          u.focusPoint.value.set(this.lens.x,this.lens.y);
          u.photoTaps.value=this.capturing?52:q===2?30:20
        }
        this.layer.material=this.lens?this.focused:this.present;
        r.setRenderTarget(null);r.render(this.pass,this.flat)
      }
      perf?.endPass('post');
      t.finish(cam)
    }
    if(exposures>1)t.reset()
  }
  // Keep the entire world at a single instant for subpixel sampling.
  // One history buffer stores the running average of four exposures.
  photograph(scene,cam,time){
    this.temporal.reset();
    try{
      for(let i=0;i<4;i++)this.render(scene,cam,time,this.compact?1:2,i)
    }finally{this.temporal.reset()}
  }
  render(scene,cam,time,q,still=-1){
    const {renderer:r,u}=this;
    this.targets(r.domElement.width,r.domElement.height,q,still);
    this.temporal.start(cam,this.image.width,this.image.height,still);
    u.frameTime.value=time;u.quality.value=q;
    // Frames with no history, sample coverage or photo exposures need
    // a spatial resolve. A new history gets a lighter seed for detail.
    const single=still<0&&!this.capturing&&!this.samples&&!u.historyMix.value;
    u.spatialWeight.value=single?(this.history?.76:1):0;
    const p=cam.projectionMatrix.elements;
    u.plane.value.set(1./p[0],1./p[5]);u.clip.value.set(cam.near,cam.far);
    const t=u.sunUV.value.copy(this.sun).transformDirection(cam.matrixWorldInverse);
    u.keyInEye.value.copy(t);
    u.eyeToLight.value.multiplyMatrices(this.light.u.sunVP.value,cam.matrixWorld);
    const {x:lost,y:moon,z:cool}=this.light.u.keyLight.value;
    u.directPower.value=1-lost;
    u.moonlit.value=moon;
    u.afternoon.value=this.light.afternoon?1-cool:0;
    const vis=-t.z;
    if(vis>0){t.applyMatrix4(cam.projectionMatrix).multiplyScalar(.5).addScalar(.5)}
    t.z=vis;
    const perf=profiling&&this.perf?.active?this.perf:null;
    perf?.beginPass('reflect');
    this.reflections.render(scene,cam,q,still);
    perf?.endPass('reflect');
    perf?.beginPass('main');
    r.setRenderTarget(this.image);
    r.render(scene,cam);
    perf?.endPass('main');
    perf?.beginPass('raylight');
    this.rays.render(cam,q,still);
    perf?.endPass('raylight');
    perf?.beginPass('post');
    this.layer.material=this.local?this.localFilter:this.filter;r.setRenderTarget(this.low);r.render(this.pass,this.flat);
    this.layer.material=this.local?this.localFinish:this.final;
    r.setRenderTarget(this.temporal.buffers?.[0]||null);r.render(this.pass,this.flat);
    if(this.temporal.buffers){
      if(still<0||still===3){
        if(this.lens){
          u.focusPoint.value.set(this.lens.x,this.lens.y);
          u.photoTaps.value=this.capturing?52:q===2?30:20;
        }
        this.layer.material=this.lens?this.focused:this.present;
        r.setRenderTarget(null);r.render(this.pass,this.flat)
      }
      this.temporal.finish(cam)
    }
    perf?.endPass('post')
  }
}
