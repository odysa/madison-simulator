import {lampField} from './lamp-field.js';

// The player's own light and the nearest cars.
export const BEAMS=6;
// Every uniform here is zero for the clear fall day the campus was built
// for, so a material that knows nothing about the weather still looks right.
//   climate: cloud, night, snow on the ground, wet ground
//   foliageYear: bare trees, green leaves, spring leaves, fallen leaves gone
//   keyLight: lost direct light, moonlight, lost warmth, fog per meter
//   dusk: direction of the sun (x, z), strength of its afterglow, and winter-night aurora strength
export const climateUniforms=`
uniform vec4 climate,foliageYear,keyLight,dusk;
uniform vec4 beamAt[${BEAMS}];
uniform vec3 beamTo[${BEAMS}];
`;
export const climateField=lampField+`
// Light a material gives off by itself. It shows after dark.
vec3 nightGlow=vec3(0.);
// How well snow and rain stay on this surface. People and cars shed them.
float exposedSurface=1.;
float softNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f*=f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),f.x),
    mix(hash12(i+vec2(0.,1.)),hash12(i+1.),f.x),f.y);
}
float directPower(){return 1.-keyLight.x;}
// Overcast light comes from the whole sky, so shade is brighter than on a
// clear day. City light keeps the night soft, and warmer under cloud.
vec3 climateTone(){
  vec3 tone=mix(vec3(1.),vec3(1.21,1.23,1.25),climate.x);
  return tone*mix(vec3(1.),mix(vec3(.5,.515,.585),vec3(.565,.52,.485),climate.x),climate.y);
}
vec3 atmosphere(vec3 clear,vec3 ray){
  vec3 air=mix(clear,vec3(.702,.735,.768),climate.x);
  air=mix(air,mix(vec3(.082,.094,.158),vec3(.212,.19,.178),climate.x),climate.y);
  if(dusk.z>.001){
    float side=dot(normalize(ray.xz+vec2(.00001)),dusk.xy)*.5+.5;
    float low=exp(-max(0.,ray.y)*4.6);
    vec3 glow=mix(vec3(.61,.36,.42),vec3(1.,.56,.27),side*side);
    air=mix(air,glow,dusk.z*low*(.18+.62*side*side)*(1.-.45*climate.y));
  }
  return air;
}
// Two thirds of the rooms on campus are lit after dark.
vec3 litRoom(float seed){
  return step(.34,fract(seed*7.31))*mix(vec3(.98,.67,.34),vec3(.87,.84,.71),fract(seed*23.7))*(.62+.5*fract(seed*3.17));
}
// Headlights. Low beams fall on the road ahead and fade within a block.
// night-lights.js packs active beams from slot 0, so slot 0 == 0 means none are active.
vec3 beamLight(vec3 p){
  if(beamAt[0].w<=0.)return vec3(0.);
  float sum=0.;
  for(int i=0;i<${BEAMS};i++){
    vec3 ray=p-beamAt[i].xyz;
    float d=length(ray)+.05;
    ray/=d;
    float cone=sat(dot(ray,beamTo[i])*6.9-5.8)*(1.-.8*sat(ray.y*7.7));
    float face=.7-.3*dot(lampSide,ray);
    sum+=beamAt[i].w*cone*cone*face*sat(1.44-d*.0313)/(1.+.0045*d*d);
  }
  return sum*vec3(1.05,.98,.84);
}
// A long shader works its headlights out first. A loop at its end takes
// some compilers seconds longer.
#ifdef HEADLIGHTS_FIRST
vec3 headlights=vec3(0.);
#else
#define headlights beamLight(p)
#endif
vec3 climateLit(vec3 c,vec3 p){
  vec3 result=c*climateTone();
  if(climate.y>.004)result+=climate.y*(nightGlow+c*(lampLight(p)+headlights));
  return result;
}
float snowOn(vec3 n,vec3 p){
  if(climate.z<.004||n.y<=.299)return 0.;
  float drift=softNoise(p.xz*.73)*.62+softNoise(p.xz*3.9+p.y)*.38;
  float level=smoothstep(.42,.77,n.y+.24*(drift-.5));
  float depth=smoothstep(.0,.3,climate.z*exposedSurface*1.32-drift);
  // Nothing settles on what the player holds in front of the camera.
  return level*depth*smoothstep(1.05,1.62,distance(VIEW_EYE,p));
}
vec3 snowed(vec3 base,vec3 n,vec3 p){
  float cover=snowOn(n,p);
  return cover>0.?mix(base,vec3(.902,.921,.951),cover):base;
}
float dampness(vec3 n){return climate.w*exposedSurface*smoothstep(-.1,.75,n.y);}
// Turn fall pigment into the same leaf earlier in the year. The brightness
// of each leaf and twig stays, so the crowns keep their depth.
vec3 seasonLeaf(vec3 pigment){
  if(foliageYear.y<.004)return pigment;
  float value=dot(pigment,vec3(.38,.52,.1));
  vec3 mature=vec3(.52,.86,.27)*value,young=vec3(.78,1.08,.34)*value;
  return mix(pigment,mix(mature,young,foliageYear.z),foliageYear.y);
}
vec3 bareTwigs(vec3 pigment){
  float value=dot(pigment,vec3(.33,.55,.12));
  return mix(pigment,vec3(.46,.41,.37)*(.45+.75*value),foliageYear.x);
}
// Dormant turf is straw-colored, May turf is fresh and lush.
vec3 seasonTurf(vec3 turf){
  float value=dot(turf,vec3(.33,.56,.11));
  vec3 lush=mix(vec3(.62,1.12,.36),vec3(.7,1.19,.37),foliageYear.z)*value;
  turf=mix(turf,lush,.62*foliageYear.y);
  return mix(turf,vec3(1.12,1.,.7)*value,.85*foliageYear.x);
}
`;
// The sky in windows, paint and metal. Reflections are too soft for stars or
// the folds of a cloud, and every glossy shader has to compile this.
export const climateSky=`
vec3 nightAir(vec3 ray){
  float up=sat(ray.y);
  // Madison lights the haze low over the isthmus.
  return mix(vec3(.071,.086,.15),vec3(.018,.028,.069),smoothstep(0.,.62,up))+vec3(.16,.105,.062)*exp(-up*7.);
}
vec3 cityCloud(vec3 ray){return mix(vec3(.212,.19,.178),vec3(.125,.117,.128),smoothstep(.02,.6,ray.y));}
vec3 throughFog(vec3 sky,vec3 ray){
  if(dusk.z>.001)sky=mix(sky,atmosphere(sky,ray),dusk.z);
  // Fog has no horizon.
  float thick=1.-exp(-keyLight.w*420./(max(0.,ray.y)*2.4+.35));
  return mix(sky,atmosphere(vec3(.79,.83,.86),ray),thick);
}
vec3 climateSkyAt(vec3 clear,vec3 ray){
  vec3 sky=climate.y>=1.?vec3(0.):mix(clear,mix(vec3(.702,.735,.768),vec3(.67,.696,.727),smoothstep(.01,.35,ray.y)),smoothstep(0.,.85,climate.x));
  if(climate.y>.004)sky=mix(sky,mix(nightAir(ray),cityCloud(ray),climate.x*.94),climate.y);
  return throughFog(sky,ray);
}
`;
// The sky itself, for the dome and the lake. Goes after `common`.
export const openSky=`
float starField(vec3 ray){
  vec3 q=ray*104.,cell=floor(q);
  float seed=hash12(cell.xy+cell.z*vec2(17.13,41.71));
  if(seed<.93)return 0.;
  vec3 at=cell+.25+.5*vec3(hash12(cell.yz+3.1),hash12(cell.zx+7.7),hash12(cell.xy+11.3));
  return (1.-smoothstep(.05,.21,distance(q,at)))*(.3+.7*fract(seed*61.7));
}
float auroraIGN(vec2 p){
  return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));
}
// Evaluate a single folded 2D geomagnetic curtain ribbon with analytical gradient
// normalization (1 / |grad f|) and Nyquist step-span anti-aliasing.
float auroraRibbon(vec2 p,float center,float curve,float t,float ph,float width,float span,float n0,out float foldBoost){
  float base=p.y+center+curve*p.x*p.x;
  if(abs(base)>3.2){foldBoost=0.;return 0.;}
  float u=p.x*.48+p.y*.56+t*.36+ph;
  float v=p.x*.33-p.y*.68-t*.28+ph*1.7;
  float su=sin(u),cu=cos(u),sv=sin(v),cv=cos(v);
  float wx=p.x+.68*su,wy=p.y+.68*cv;
  float w=wx*.88-wy*.78-t*.48+ph*2.3;
  float sw=sin(w),cw=cos(w);
  float f=base+1.12*su+.74*cv+.48*sw+n0;
  float dfdx=2.*curve*p.x+1.12*cu*.48-.74*sv*.33+.48*cw*(.88*(1.+.68*cu*.48)+.78*.68*sv*.33);
  float dfdy=1.+1.12*cu*.56+.74*sv*.68+.48*cw*(.88*.68*cu*.56-.78*(1.-.68*sv*.68));
  float g=clamp(length(vec2(dfdx,dfdy)),.40,3.5);
  float d=abs(f)/g;
  // Fold factor peaks where the curtain curves back tangentially toward the viewer.
  foldBoost=smoothstep(1.15,.22,abs(dfdy));
  float wEff=max(width,span);
  float w2=wEff*wEff;
  float energy=width/wEff;
  return (exp(-d*d/w2)+.08*exp(-d*d/(w2*4.5)))*energy;
}
vec3 auroraBorealis(vec3 ray){
  if(dusk.w<=.004||ray.y<=.008)return vec3(0.);
  // North is -Z in Madison campus coordinates, looking out across Lake Mendota.
  float north=smoothstep(-.26,.40,-ray.z);
  float horiz=smoothstep(.014,.090,ray.y);
  float zenith=1.-smoothstep(.78,.985,ray.y);
  float mask=dusk.w*north*horiz*zenith;
  if(mask<=.002)return vec3(0.);
  float t=time*.045;
  // Curved-atmosphere spherical shell from 100 km (1.0) to 320 km (3.2), R_E = 63.71.
  const float RE=63.71;
  float ry=ray.y;
  float rey=RE*ry;
  float rey2=rey*rey;
  float horizProj=sqrt(max(0.,1.-ry*ry));
  float northProj=max(0.,-ray.z);
#ifdef AURORA_REFLECT
  const int STEPS=8;
  const float W1=.24,W2=.28,W3=.32;
  const float SPAN_K=1.20;
  float jitter=.5+(auroraIGN(gl_FragCoord.xy)-.5)*.32;
#else
  const int STEPS=28;
  const float W1=.108,W2=.128,W3=.165;
  const float SPAN_K=.82;
  float jitter=auroraIGN(gl_FragCoord.xy);
#endif
  vec3 lin=vec3(0.);
  for(int i=0;i<STEPS;i++){
    float u=(float(i)+jitter)/float(STEPS);
    // Concentrate samples in the sharp lower emission core (100-170 km).
    float v=u*u*.62+u*.38;
    float jac=(1.24*u+.38)/float(STEPS);
    float h=mix(1.,3.2,v);
    float root=sqrt(rey2+h*(2.*RE+h));
    float s=root-rey;
    vec3 pos=ray*s;
    // Project along Madison's ~16 deg magnetic field-line tilt so vertical rays converge upward.
    vec2 pm=pos.xz-(h-1.)*vec2(.035,.285);
    float dsDhRaw=(RE+h)/max(1.,root);
    float stepSpan=max(.02,(2.2*jac)*max(.22,dsDhRaw*horizProj-.285*northProj))*SPAN_K;
    float n0=(softNoise(pm*.18+vec2(t*.07,-t*.05))-.5)*1.05;
    float fb1,fb2,fb3;
    float r1=auroraRibbon(pm,4.10,.036,t,.55,W1,stepSpan,n0,fb1)*1.18;
    float r2=auroraRibbon(pm,2.15,.048,t*.85,2.75,W2,stepSpan,n0*.9,fb2)*.86;
    float r3=auroraRibbon(pm,6.75,.022,t*.7,5.1,W3,stepSpan,n0*.8,fb3)*.55;
    float ribbon=r1+r2+r3;
    if(ribbon<.012)continue;
    float invR=1./max(.001,ribbon);
    float foldAct=clamp((r1*fb1+r2*fb2+r3*fb3)*invR,0.,1.);
    // Distant horizon curtain stays predominantly emerald so its upper red plume never sits below hero curtains.
    float upperShare=clamp((r1+r2+r3*.22)*invR,0.,1.);
    // Macro activity envelope (natural bright arches & dark starry gaps along curtains).
    float act=.24+.76*smoothstep(.18,.78,softNoise(pm*.38+vec2(t*.18,-t*.11)));
    // Isotropic 2D field-aligned vertical ray pillars (invariant along magnetic field lines).
    float pMed=softNoise(pm*3.1+vec2(t*.32,-t*.19));
#ifdef AURORA_REFLECT
    float rayMod=.44+.56*pMed;
    float reach=.92+.24*pMed;
#else
    // Analytic rotated harmonic striations for crisp silky drapery pleats & fine magnetic needles.
    vec2 rp=mat2(.8,-.6,.6,.8)*pm;
    float f1=.5+.5*sin(pm.x*7.6+pm.y*3.9+pMed*4.6+t*2.1);
    float aa2=1.-smoothstep(.10,.24,stepSpan);
    float aa3=1.-smoothstep(.06,.16,stepSpan);
    float f2=mix(.5,.5+.5*sin(rp.x*15.2-rp.y*8.4-t*2.9+pMed*3.2),aa2);
    float f3=.5+.5*sin(pm.x*26.5-pm.y*14.8+t*3.6);
    float pillars=pow(clamp(pMed*.42+f1*.36+f2*.22,0.,1.),1.42);
    float needles=mix(1.,.68+.32*f3,aa3);
    float rayMod=(.15+.85*pillars)*needles;
    float reach=.74+.52*(pMed*.58+f1*.42);
#endif
    // Organic lower-border undulation & uneven soaring upper ray tips.
    float hBase=.024*(pMed-.5);
    float hl=clamp((v-hBase)/reach,0.,1.25);
#ifdef AURORA_REFLECT
    float fringeProf=0.;
    float greenProf=smoothstep(0.,.14,hl)*exp(-max(0.,hl-.05)*3.9);
    float upperProf=smoothstep(.24,.56,hl)*exp(-max(0.,hl-.32)*2.4)*(1.-smoothstep(.88,1.15,hl));
#else
    // Sharp N2+ rose-crimson lower fringe right beneath the brightest active folds.
    float fringeAct=smoothstep(.34,.82,foldAct*act*1.28);
    float fringeProf=smoothstep(.004,.038,hl)*(1.-smoothstep(.050,.135,hl))*fringeAct;
    // Razor-sharp 557.7 nm emerald-green core right above the bottom fringe.
    float greenProf=smoothstep(.026,.098,hl)*exp(-max(0.,hl-.045)*4.2);
    // Tall gossamer 630.0 nm ruby-crimson to cosmic-violet upper crown.
    float upperProf=smoothstep(.20,.50,hl)*exp(-max(0.,hl-.30)*2.45)*(1.-smoothstep(.88,1.15,hl))*upperShare;
#endif
    vec3 colGreen=mix(vec3(.07,1.04,.30),vec3(.03,.78,.42),smoothstep(.06,.34,hl));
    vec3 colFringe=vec3(1.,.10,.36);
    vec3 colUpper=mix(vec3(.80,.05,.28),vec3(.36,.06,.66),smoothstep(.40,.85,hl));
    vec3 emit=colGreen*greenProf*1.18+colFringe*fringeProf*1.15+colUpper*upperProf*.72;
    // Perspective path-length weight (gentle clamp avoids horizon blow-out).
    float dsDh=min(2.5,dsDhRaw*.58);
    float density=ribbon*rayMod*act*(.74+.66*foldAct);
    lin+=emit*(density*jac*dsDh);
  }
  // Subtle whisper of diffuse geomagnetic glow (never washes out dark starry sky).
  vec2 vp=ray.xz/(ray.y+.28);
  float veilNoise=softNoise(vp*.45+vec2(t*.12,-t*.08));
  float veil=smoothstep(.03,.24,ray.y)*(1.-smoothstep(.34,.72,ray.y))*(.3+.7*veilNoise);
  lin+=vec3(.0005,.0032,.0019)*veil;
  lin*=mask*5.65;
  // Hue-preserving soft HDR knee so intense edge-on folds glow richly without flat clipping.
  float peak=max(lin.r,max(lin.g,lin.b));
  lin/=1.+.34*peak;
  // Linear HDR light addition mapped into display-referred (gamma-2) additive delta over dark night sky.
  const float k=.055;
  return sqrt(max(vec3(0.),lin)+vec3(k*k))-vec3(k);
}
vec3 nightSky(vec3 ray){
  vec3 c=nightAir(ray)+vec3(.8,.86,1.)*starField(ray)*smoothstep(.03,.24,sat(ray.y));
  c+=auroraBorealis(ray);
  float facing=dot(ray,sun)*step(.001,keyLight.y);
  float disc=smoothstep(.99992,.99996,facing);
  c+=keyLight.y*(vec3(.92,.93,.89)*disc*(.8+.2*softNoise(ray.xy*230.))
    +vec3(.16,.19,.25)*pow(sat(facing),900.)+vec3(.03,.037,.055)*pow(sat(facing),24.));
  return c;
}
vec3 cloudDeck(vec3 ray){
  vec2 p=ray.xz/(max(0.,ray.y)+.19)+time*vec2(.0021,.0009);
  float folds=softNoise(p*1.3)*.58+softNoise(p*3.1+4.7)*.28+softNoise(p*7.3)*.14;
  vec3 deck=mix(vec3(.55,.585,.63),vec3(.79,.807,.823),folds);
  vec3 level=vec3(.702,.735,.768);
  return mix(level,deck,smoothstep(.01,.35,ray.y));
}
vec3 openSky(vec3 ray){
  vec3 sky=vec3(0.);
  if(climate.y<1.){
    if(climate.x>=.85)sky=cloudDeck(ray);
    else{
      sky=clearSky(ray);
      if(climate.x>.004)sky=mix(sky,cloudDeck(ray),smoothstep(0.,.85,climate.x));
    }
  }
  if(climate.y>.004){
    vec3 night=nightSky(ray);
    if(climate.x>0.){
      float folds=.86+.28*softNoise(ray.xz/(max(0.,ray.y)+.3)*2.1);
      night=mix(night,cityCloud(ray)*folds,climate.x*.94);
    }
    sky=climate.y>=1.?night:mix(sky,night,climate.y);
  }
  return throughFog(sky,ray);
}
`;
