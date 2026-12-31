import {drawWithoutParticles} from './particles.js';
import {DistrictView} from './district-view.js';
import {sunEffects,daylight,sunVertex,lensShader,forestShader} from './daylight-optics.js';
import {ClusterLight,clusterShader} from './cluster-light.js';
import {atlasLookup} from './cascades.js';
import * as T from 'three';
import {RayReflections} from './ray-reflections.js';
import {RayBudget} from './ray-budget.js';
import {RayLight,indirect} from './ray-light.js';
import {aperture} from './aperture.js';
import {gatherLocal,applyLocal} from './local-light.js';
import {transfer,highlightSupport,keepHighlights,highlightCurve} from './highlights.js';
import {Temporal,frameHistory,present,primaryScale} from './temporal.js';

// Outdoor post-processing. Evaluate local occlusion in view space
// and collect light from the brightest parts of the frame. Reconstruct the
// result at the depth of each full-resolution surface to preserve silhouettes.
const triangle=`
varying vec2 st;
void main(){
  st=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const tools=transfer+`
uniform sampler2D colorBuffer;
uniform highp sampler2D zBuffer;
uniform vec2 pixel;
uniform vec2 clip;
uniform vec2 plane;
uniform float quality;
uniform vec3 sunUV;
uniform float sunlight;
varying vec2 st;
float depth(vec2 uv){
  return clip.x/(1.-texture2D(zBuffer,uv).r*(1.-clip.x/clip.y));
}
// Reconstruct at the actual depth texel centre. The AO buffer is
// sub-resolution, so using an interpolated ray with nearest depth creates
// stripes on shallow slopes, especially at a 3:4 gather ratio.
vec3 atDepthTexel(ivec2 i){
  ivec2 size=textureSize(zBuffer,0);
  i=clamp(i,ivec2(0),size-1);
  vec2 centre=(vec2(i)+.5)/vec2(size);
  float z=texelFetch(zBuffer,i,0).r;
  return vec3((centre*2.-1.)*plane,-1.)*(clip.x/(1.-z*(1.-clip.x/clip.y)));
}
vec3 P(vec2 uv){
  return atDepthTexel(ivec2(uv*vec2(textureSize(zBuffer,0))));
}
float luma(vec3 c){return dot(c,vec3(.25,.67,.08));}
float randomN(vec2 p){
  // Stratify each 2x2 quad, scrambling the order and phase independently.
  // A linear phase progression leaves coherent diagonals when the low
  // resolution gather is reconstructed at 2.5 display pixels per sample.
  uvec2 xy=uvec2(p);
  uint state=((xy.x>>1u)+65536u*(xy.y>>1u))*747796405u+2891336453u;
  uint bits=((state>>((state>>28u)+4u))^state)*277803737u;
  bits^=bits>>22u;
  uint lane=(xy.x&1u)+2u*(xy.y&1u);
  lane=(lane^(bits&3u));
  uint jitter=(bits>>(2u+7u*lane))&127u;
  return (float(128u*lane+jitter)+.5)/512.;
}
`;
// Replace the old four-tap glow with a quarter-resolution separable
// bloom. Threshold before blurring, keeping the fog and AO out of the source.
const bloomHorizontal=tools+`
uniform float twilight;
vec3 bright(vec2 uv){
  vec3 c=texture2D(colorBuffer,uv).rgb;
  float y=luma(c);
  return min(sceneLinear(c),vec3(4.))*smoothstep(mix(.71,.43,twilight),mix(1.03,.86,twilight),y);
}
void main(){
  vec3 sum=vec3(0.);
  for(int i=-4;i<=4;i++){
    float a=float(i);
    vec2 p=st+vec2(4.*a*pixel.x,0.);
    vec2 offset=vec2(pixel.x,pixel.y);
    sum+=.102082*exp(-a*a*.125)*(bright(p-offset)+bright(p+offset));
  }
  gl_FragColor=vec4(sum,1.);
}`;
const gather=tools+`
// Integrate short light shafts in the actual directional shadow map.
// The 3D segment stops at the visible surface. The sun may lie just
// outside the picture and obstructions need not be visible on screen.
precision highp sampler2DShadow;
uniform sampler2DShadow shaftDepth;
uniform mat4 eyeWorld;
${atlasLookup}
uniform vec3 keyInEye;
uniform float afternoon,twilight,cloudCover,eyeHeight;
uniform vec3 upInEye;
${gatherLocal}
${clusterShader}
${forestShader}
vec3 throughAir(vec3 p,float seed){
  if(quality<.5)return vec3(0.);
  float z=length(p),march=min(42.,z);
  vec3 ray=p/max(.001,z);
  float cosine=dot(ray,keyInEye);
  bool volume=quality>1.5&&cloudCover>.01;
  if((!volume&&cosine<.22)||march<1.25)return vec3(0.);
  vec3 run=mat3(eyeWorld)*ray*march;
  int taps=quality>1.5?13:8;
  float lengthLit=0.,mist=0.,transmittance=1.,nearLit=0.;
  for(int i=0;i<13;i++){
    if(i>=taps)break;
    float f=(float(i)+seed)/float(taps);
    float transmit=atlasSun(eyeWorld[3].xyz+run*f,0.);
    if(volume){
      float altitude=eyeHeight+f*march*dot(ray,upInEye);
      float density=.031*cloudCover*exp(-.077*max(0.,altitude));
      float segment=1.-exp(-density*march/float(taps));
      mist+=transmittance*segment*(.19+.81*transmit);
      transmittance*=1.-segment;
    }
    // The first three CSM taps measure whether the camera is in shade.
    if(i<3)nearLit+=transmit/3.;
    lengthLit+=transmit*(1.-.33*f);
  }
  cosine=max(0.,cosine);
  float phase=.171*smoothstep(.22,.76,cosine)+.39*pow(cosine,6.)+.53*pow(cosine,25.);
  float amount=phase*lengthLit*march/float(taps);
  vec3 beam=sunlight>0.?forestBeam(nearLit,lengthLit/float(taps),march,cosine):vec3(0.);
  return beam+mix(vec3(.0073,.0076,.0079),vec3(.0217,.0173,.0114),afternoon)*amount+
    vec3(.56,.69,.86)*mist*(.61+.39*cosine*cosine);
}
vec3 tangentFor(vec3 p,ivec2 i,ivec2 direction){
  // At half resolution a sample can fall exactly between depth texels.
  // Offset the selected integer texel, never the ambiguous UV.
  vec3 d=atDepthTexel(i+direction)-p,b=p-atDepthTexel(i-direction);
  if(dot(b,b)<1.e-14)return d;
  if(dot(d,d)<1.e-14)return b;
  return dot(d,d)<dot(b,b)?d:b;
}
float contact(float seed,vec3 p,out vec3 spill){
  spill=vec3(0.);
  #ifdef LOCAL_LIGHT
    nearLighting=vec4(0.);
  #endif
  float distance=-p.z;
  if(distance>185.)return 0.;
  ivec2 i=ivec2(st*vec2(textureSize(zBuffer,0)));
  vec3 normal=cross(tangentFor(p,i,ivec2(1,0)),tangentFor(p,i,ivec2(0,1)));
  float area=dot(normal,normal);
  if(area<1.e-25)return 0.;
  vec3 N=normal*inversesqrt(area);
  spill=clustered(p,N);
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
    // Out-of-frame samples would repeatedly hit the same border strip.
    vec2 tap=st+d;
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
    if(any(lessThan(tap,vec2(0.)))||any(greaterThanEqual(tap,vec2(1.))))continue;
    vec3 v=P(tap)-p;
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
  }
  #ifdef LOCAL_LIGHT
    float scale=4.728*(1.-smoothstep(21.,43.,distance))/samples;
    nearLighting=vec4(bounced*scale,(1.-twilight)*contactWithSun(p,N,seed));
  #endif
  return min(.57,sum*2.71/samples)*(1.-smoothstep(83.,168.,distance));
}
uniform sampler2D bloomStrip;
uniform float bloomStrength;
vec3 bloomVertical(){
  vec2 d=vec2(0.,4.*pixel.y);
  vec3 c=texture2D(bloomStrip,st).rgb*.227027;
  c+=.316216*(texture2D(bloomStrip,st+1.384615*d).rgb+texture2D(bloomStrip,st-1.384615*d).rgb);
  c+=.070270*(texture2D(bloomStrip,st+3.230769*d).rgb+texture2D(bloomStrip,st-3.230769*d).rgb);
  return c;
}
void main(){
  vec3 p=P(st);
  float seed=randomN(gl_FragCoord.xy);
  vec3 spill;
  float ao=contact(seed,p,spill);
  vec3 glow=vec3(0.);
  if(bloomStrength>0.){
    if(quality<.5){
      vec3 c=texture2D(colorBuffer,st).rgb;
      glow=c*smoothstep(.65,1.,luma(c))*bloomStrength;
    }else glow=bloomStrength*bloomVertical();
  }
  gl_FragColor=vec4(spill+glow+(1.-twilight)*throughAir(p,seed),ao);
}`;
const finish=tools+frameHistory+highlightCurve+indirect+`
uniform sampler2D lightField;
#ifdef LOCAL_LIGHT
  uniform sampler2D nearField;
  uniform float localStrength;
#endif
uniform vec2 pitch;
uniform float frameTime,exposure,afternoon;
uniform bool storeDepth;
${lensShader}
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
  s=displayRGB(shoulder(sceneLinear(s)));
  s+=.213*s*(1.-s)*(s*2.-.867);
  s+=vec3(.011,.009,.006)*smoothstep(.024,.188,y)*(1.-smoothstep(.194,.407,y));
  return s;
}
vec3 lowpass(vec2 v){
  vec3 color=texture2D(colorBuffer,v).rgb;
  vec3 a=texture2D(colorBuffer,v+vec2(-pixel.x,0.)).rgb;
  vec3 b=texture2D(colorBuffer,v+vec2(pixel.x,0.)).rgb;
  vec3 c=texture2D(colorBuffer,v+vec2(0.,pixel.y)).rgb;
  vec3 d=texture2D(colorBuffer,v-vec2(0.,pixel.y)).rgb;
  vec3 av=(a+b+c+d)*.25;
  // FXAA-style directional reconstruction before temporal resolve. Reuse
  // the axial taps for contrast rejection and leave thin isolated lines intact.
  float leftY=luma(a),rightY=luma(b),topY=luma(c),bottomY=luma(d);
  float lo=min(luma(color),min(min(leftY,rightY),min(topY,bottomY)));
  float hi=max(luma(color),max(max(leftY,rightY),max(topY,bottomY)));
  vec2 tangent=vec2(bottomY-topY,rightY-leftY);
  float strength=max(abs(tangent.x),abs(tangent.y));
  vec3 crisp=clamp(color+(color-av)*.132,vec3(0.),vec3(3.28));
  float threshold=max(.043,hi*.115);
  if(strength<threshold)return crisp;
  // At most six pixels end to end. Reject the wider estimate when
  // it crosses into a different brightness range at an edge junction.
  vec2 span=pixel*tangent*(3./(strength+.065));
  vec3 innerPair=.5*(texture2D(colorBuffer,v-span/3.).rgb+
                     texture2D(colorBuffer,v+span/3.).rgb);
  vec3 widePair=.5*innerPair+.25*(texture2D(colorBuffer,v-span).rgb+
                                  texture2D(colorBuffer,v+span).rgb);
  float y=luma(widePair);
  vec3 along=y<lo||y>hi?innerPair:widePair;
  float edge=smoothstep(threshold,threshold+.15,strength);
  vec3 filtered=mix(mix(color,av,.094),along,quality>.5?.35:.57);
  return mix(crisp,filtered,edge);
}
void main(){
  vec2 v=sourceUV();
  vec3 color=lowpass(v);
  float z=depth(v);
  vec4 field=texture2D(lightField,v);
  float total=1.;
  #ifdef LOCAL_LIGHT
    vec4 ambient=texture2D(nearField,v);
  #endif
  vec3 glow=field.rgb;float ao=field.a;
  for(int i=0;i<8;i++){
    float angle=float(i)*.785398;
    vec2 d=vec2(cos(angle),sin(angle));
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
  ao=clamp(ao/total,0.,.54)*texture2D(colorBuffer,v).a;
  glow*=.111111;
  color*=1.-ao*vec3(1.03,.981,.92);
  ${applyLocal}
  color=applyRays(color,v,z,texture2D(colorBuffer,v).a);
  color=displayRGB(sceneLinear(color)+glow*vec3(.085,.078,.071));
  // Soft forward scattering towards low sun. Objects in front of the
  // sun interrupt it through the sampled depth along the projected ray.
  vec2 sunDelta=sunUV.xy-v;
  float d=length(sunDelta*plane);
  if(sunlight<0.&&sunUV.z>.04&&d<1.04){
    float occl=0.,seed=randomN(gl_FragCoord.xy);
    for(int i=0;i<10;i++){
      vec2 q=v+sunDelta*((float(i)+seed)*.071);
      float open=smoothstep(260.,940.,depth(q));
      vec2 border=min(q,vec2(1.)-q);
      occl+=open*smoothstep(.0,.023,min(border.x,border.y));
    }
    float power=(1.-smoothstep(.75,1.03,d))*(.012*exp(-d*3.42)+.016*exp(-d*11.7))*min(1.,sunUV.z*3.);
    color+=vec3(1.,.799,.465)*occl*power;
  }
  color=tone(color+lensGlare());
  // The HUD already fades the edges for legibility. Keep world exposure
  // uniform across the frame so the corners do not darken twice.
  color+=(randomN(gl_FragCoord.xy)-.5)/255.;
  color=resolve(color,v);
  gl_FragColor=vec4(clamp(color,0.,1.),storeDepth?packDepth(z):1.);
}`;
export class Optics{
  constructor(renderer,sun,software,compact=false,light){
    this.light=light;
    this.highlightSupport=highlightSupport(renderer,compact);
    this.compact=compact;
    this.primaryScale=primaryScale();
    this.sunFX=sunEffects();
    this.renderer=renderer;this.sun=sun;this.software=software;
    this.pass=new T.Scene();this.flat=new T.Camera();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.clusters=new ClusterLight();this.districtView=new DistrictView();
    this.u={...this.clusters.uniforms,
      colorBuffer:{value:null},zBuffer:{value:null},lightField:{value:null},
      bloomStrip:{value:null},bloomStrength:{value:1},
      nearField:{value:null},localStrength:{value:1},
      eyeHeight:{value:0},upInEye:{value:new T.Vector3()},cloudCover:light.u.cloudCover,
      twilight:light.u.twilight,shaftDepth:light.u.shadows,eyeWorld:{value:new T.Matrix4()},
      cascadeTile:light.u.cascadeTile,cascadeVP:light.u.cascadeVP,cascadeEnd:light.u.cascadeEnd,shadowOrigin:light.u.shadowOrigin,
      keyInEye:{value:new T.Vector3()},afternoon:{value:0},
      quality:{value:1},pixel:{value:new T.Vector2()},pitch:{value:new T.Vector2()},
      plane:{value:new T.Vector2()},sunUV:{value:new T.Vector3()},clip:{value:new T.Vector2()},
      storeDepth:{value:true},sunlight:{value:0},frameTime:{value:0},exposure:{value:1},
      focusPoint:{value:new T.Vector2(.5,.5)},photoTaps:{value:22}
    };
    this.temporal=new Temporal(this.u);
    const shader=(s,vertexShader=triangle)=>new T.ShaderMaterial({uniforms:this.u,vertexShader,fragmentShader:s,depthWrite:false,depthTest:false});
    this.rayBudget=new RayBudget();
    this.reflections=new RayReflections(this);
    this.rays=new RayLight(this,shader,tools);
    this.bloomPass=shader(bloomHorizontal);
    this.filter=shader(gather);this.final=shader(finish,sunVertex);this.present=shader(present);
    this.focused=shader(aperture);
    this.roomFinish=shader(tools+frameHistory+`
      void main(){
        float z=depth(st);
        gl_FragColor=vec4(resolve(texture2D(colorBuffer,st).rgb,st),packDepth(z));
      }`);
    this.localFilter=shader('#define LOCAL_LIGHT 1\n'+gather);
    this.localFinish=shader('#define LOCAL_LIGHT 1\n'+finish,sunVertex);
    this.layer=new T.Mesh(g,this.filter);this.layer.frustumCulled=false;this.pass.add(this.layer)
  }
  targets(displayW,displayH,q,native=false){
    const scale=q>0&&!native?this.primaryScale:1;
    const w=Math.max(1,Math.round(displayW*scale)),h=Math.max(1,Math.round(displayH*scale));
    // At high pixel counts prefer floating-point highlights and TAA to
    // multisampling a second full set of color and depth buffers.
    const samples=scale<1||this.software||this.compact||q<2||w*h>4.45e6||
      (this.highlightSupport.single&&!this.highlightSupport.multi)?0:4;
    const temporal=q>0||!!this.autoAA||!!this.lens;
    const wide=keepHighlights(this.highlightSupport,w,h,samples,q);
    if(this.displayW===displayW&&this.displayH===displayH&&this.image?.width===w&&
      this.image.height===h&&this.samples===samples&&q===this.q&&this.history===temporal&&this.wide===wide)return;
    this.history=temporal;
    this.q=q;
    this.displayW=displayW;this.displayH=displayH;
    this.temporal.resize(displayW,displayH,temporal);
    this.wide=wide;
    this.samples=samples;
    this.image?.dispose();this.low?.dispose();this.bloom?.dispose();
    this.bloom=new T.WebGLRenderTarget(Math.ceil(w/4),Math.ceil(h/4),{type:wide?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false});
    this.u.bloomStrip.value=this.bloom.texture;
    this.image=new T.WebGLRenderTarget(w,h,{
      depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),samples,
      type:wide?T.HalfFloatType:T.UnsignedByteType,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter
    });
    this.local=!this.compact&&q>0;
    // Keep the visible image and history native. The bilateral gather
    // reconstructs the lower-frequency occlusion and light shafts.
    const factor=this.software?.42:q===0?.45:this.compact?(scale<=.63?.4:.5):q===2?.75:.57;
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
    if(!q&&!this.autoAA&&!this.lens&&!this.capturing){
      r.setRenderTarget(null);r.render(scene,cam);return
    }
    this.targets(r.domElement.width,r.domElement.height,Math.max(q,1),true);
    // A direct visit has no outdoor frame to set up the lens.
    const p=cam.projectionMatrix.elements;
    u.plane.value.set(1/p[0],1/p[5]);
    u.clip.value.set(cam.near,cam.far);
    u.quality.value=q;
    const exposures=this.capturing&&q&&!this.software?4:1;
    if(exposures>1)t.reset();
    for(let i=0;i<exposures;i++){
      t.start(cam,this.image.width,this.image.height,exposures>1?i:-1);
      r.setRenderTarget(this.image);r.render(scene,cam);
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
    this.targets(r.domElement.width,r.domElement.height,q,still>=0||this.capturing||this.photo||this.lens);
    this.temporal.start(cam,this.image.width,this.image.height,still);
    u.frameTime.value=time;
    u.quality.value=this.compact&&still<0&&!this.photo&&!this.capturing&&this.primaryScale<=.63?Math.min(q,1):q;
    const p=cam.projectionMatrix.elements;
    u.plane.value.set(1./p[0],1./p[5]);u.clip.value.set(cam.near,cam.far);
    const t=u.sunUV.value.copy(this.light.u.celestialDir.value).transformDirection(cam.matrixWorldInverse);
    u.eyeHeight.value=cam.position.y;
    u.upInEye.value.set(0,1,0).transformDirection(cam.matrixWorldInverse);
    u.keyInEye.value.copy(t);
    u.eyeWorld.value.copy(cam.matrixWorld);
    u.afternoon.value=this.light.u.dusk.value;
    u.sunlight.value=this.sunFX?daylight(this.light.u.celestialDir.value.y,u.twilight.value,u.cloudCover.value):-1;
    const vis=-t.z;
    if(vis>0){t.applyMatrix4(cam.projectionMatrix).multiplyScalar(.5).addScalar(.5)}
    t.z=vis*(1.-this.light.u.twilight.value);
    this.reflections.render(scene,cam,q,still);
    r.setRenderTarget(this.image);
    const gpu=this.gpu?.active&&still<0&&this.temporal.buffers&&!this.photo&&!this.capturing&&!this.lens?this.gpu:null;
    if(gpu)drawWithoutParticles(this.game,()=>this.districtView.draw(r,scene,cam,this.game?.stream));
    else{
      this.gpu?.hide();
      this.districtView.draw(r,scene,cam,this.game?.stream)
    }
    this.clusters.update(this.game,cam,this.image.width,this.image.height,!!gpu);
    this.rays.render(cam,q,still);
    u.bloomStrength.value=this.bloomEnabled===false?0:.88+1.38*u.twilight.value;
    if(q>0&&u.bloomStrength.value>0){
      this.layer.material=this.bloomPass;r.setRenderTarget(this.bloom);r.render(this.pass,this.flat)
    }
    this.layer.material=this.local?this.localFilter:this.filter;r.setRenderTarget(this.low);r.render(this.pass,this.flat);
    u.storeDepth.value=!!this.temporal.buffers;
    if(gpu){
      const mix=u.historyMix.value;
      try{
        u.historyMix.value=0;u.previous.value=null;
        this.layer.material=this.local?this.localFinish:this.final;
        r.setRenderTarget(null);r.render(this.pass,this.flat);
        gpu.draw(cam,mix);
        this.temporal.finish(cam);
        return
      }catch(error){
        gpu.fail(error);
        this.clusters.update(this.game,cam,this.image.width,this.image.height)
      }finally{u.historyMix.value=gpu.active?mix:0}
    }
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
  }
}
