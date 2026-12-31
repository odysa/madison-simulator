// Indoor shading is independent of the outdoor tone mapper. Transport and
// reflections are stored as square roots of linear radiance. Source images
// and paint colours are display RGB, as is the final canvas.
import * as T from 'three';
import {origin,angle,floor} from './redgym-plan.js';
import {outlook} from './redgym-outlook.js';

const vertex=`
attribute vec4 coat;
attribute vec2 sampleAt;
uniform vec2 chartScale;
varying vec3 point;
varying vec3 axis;
varying vec2 st;
flat varying vec4 tint;
varying vec2 chart;
void main(){
  point=position;
  axis=normal;
  st=uv;
  tint=coat;
  chart=(sampleAt+.5)*chartScale;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const common=`
uniform vec3 roomOrigin;
uniform vec2 basis;
uniform float late;
uniform float seconds;
uniform sampler2D specimens;
uniform sampler2D probes;
varying vec3 point;
varying vec3 axis;
varying vec2 st;
flat varying vec4 tint;
varying vec2 chart;
const float TAU=6.28318530718;
float sat(float x){return clamp(x,0.,1.);}
float luma(vec3 v){return dot(v,vec3(.234,.704,.062));}
vec3 square(vec3 v){return v*v;}
vec3 viewEye(){
  vec3 p=cameraPosition-roomOrigin;
  return vec3(dot(basis,p.xz),p.y,dot(vec2(-basis.y,basis.x),p.xz));
}
vec3 film(vec3 c){
  const float knee=.615;
  c=max(vec3(0.),c);
  c=min(vec3(knee),c)+(1.-knee)*(1.-exp(min(vec3(0.),(knee-c)/(1.-knee))));
  return max(12.92*min(c,.0031308),1.055*pow(c,vec3(.41666667))-.055);
}

// A software rasterizer handles explicit mip selection much better than
// general anisotropic gradients. Preserve the continuous derivatives over
// tile edges. Adjacent wood strips must not bleed into the surface samples.
vec3 grain(sampler2D map,vec2 uv,vec2 dx,vec2 dy){
  #ifdef REDGYM_SOFTWARE
    vec2 size=vec2(textureSize(map,0));
    dx*=size;
    dy*=size;
    float radius=max(dot(dx,dx),dot(dy,dy));
    return textureLod(map,uv,max(.0,.5*log2(max(radius,.0001))-.143)).rgb;
  #else
    return textureGrad(map,uv,dx,dy).rgb;
  #endif
}
vec3 sampleSpecimen(vec2 q,vec2 cell){
  vec2 d=vec2(.25,.5);
  vec2 coord=(cell+vec2(.0078125)+fract(q)*.984375)*d;
  return grain(specimens,coord,dFdx(q)*d*.984375,dFdy(q)*d*.984375);
}
vec3 weave(vec2 q,vec2 cell){return sampleSpecimen(q,cell)*1.68874;}
// Reserve the grain of the printed paper and metallic flake for hardware
// rendering. Retain the larger-scale wood and masonry on software.
vec3 textile(vec2 q,vec2 cell){
  #ifdef REDGYM_SOFTWARE
    return vec3(1.);
  #else
    return weave(q,cell);
  #endif
}
float hash12(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}


// Parallax-corrected reflection volumes for both levels of the headhouse,
// the first gallery, the MSC and the remaining gallery. Keep centres aligned
// with the six Embree probes in tests/redgym-bake.mjs.
vec3 reflection(vec3 p,vec3 ray,float level){
  vec3 center=vec3(-5.437,1.62,-4.534),lo=vec3(-9.31,0.,-7.12),hi=vec3(.99,4.52,-1.047);
  vec2 tile=vec2(0.);
  if(p.z< -7.778&&p.y>4.03){
    if(p.x>3.38&&p.z> -27.828&&p.z< -17.96){
      tile=vec2(1.);
      center=vec3(8.681,6.273,-22.894);
      lo=vec3(3.38,4.74,-27.66);hi=vec3(14.4,10.6,-18.);
    }else if(p.z> -18.056){
      tile.y=1.;
      center=vec3(.35,6.296,-15.196);
      lo=vec3(-3.46,4.74,-18.06);hi=vec3(3.406,8.66,-7.78);
    }else{
      tile=vec2(2.,1.);
      center=vec3(.081,6.281,-33.158);
      lo=vec3(-3.48,4.74,-43.19);hi=vec3(3.42,15.04,-18.04);
    }
  }else if(p.x>.994){
    tile.x=1.;
    center=vec3(6.434,3.983,-4.047);
    lo=vec3(.99,1.8,-7.08);hi=vec3(8.108,9.79,-1.047);
  }else if(p.y>4.693){
    tile.x=2.;
    center=vec3(-1.74,6.34,-4.681);
    lo=vec3(-4.19,4.74,-7.08);hi=vec3(.99,9.79,-1.047);
  }
  vec3 margin=mix(p-lo,hi-p,step(vec3(0.),ray));
  vec3 t=max(vec3(.06),margin)/max(abs(ray),vec3(.0001));
  vec3 d=normalize(p+min(t.x,min(t.y,t.z))*ray-center);
  vec2 uv=vec2(.5)+vec2(atan(d.x,d.z),2.*asin(clamp(d.y,-1.,1.)))/TAU;
  // Some windows cross the longitude seam. Filter the two
  // extremes of this panorama together, never into the adjacent room.
  vec2 pad=exp2(ceil(level))*vec2(.501/512.,.501/256.);
  vec2 tap=clamp(uv,pad,1.-pad);
  vec3 v=textureLod(probes,(tap+tile)/vec2(3.,2.),level).rgb;
  float edge=min(uv.x,1.-uv.x);
  if(edge<pad.x){
    tap.x=1.-tap.x;
    vec3 west=textureLod(probes,(tap+tile)/vec2(3.,2.),level).rgb;
    v=mix(west,v,.5+.5*edge/pad.x);
  }
  return square(v)*8.;
}
`;

const finish=`
uniform sampler2D baked;
uniform sampler2D glazing;
uniform sampler2D paintings;

vec2 wall(vec3 p,vec3 n){
  vec3 a=abs(n);
  if(a.x>.666)return p.zy;
  return a.y>a.z?p.xz:p.xy;
}

// Use the screen footprint of a joint, never a hard repeating dark line.
float joint(float u,float halfWidth,float span){
  float f=abs(fract(u+.5)-.5);
  float m=smoothstep(halfWidth,halfWidth+span*.648,f);
  return (1.-m)*min(1.,2.28*halfWidth/(span+.00001));
}
float panel(vec2 u,vec2 units){
  vec2 q=u/units,w=fwidth(q);
  return max(joint(q.x,.004,w.x),joint(q.y,.004,w.y));
}

struct Surface{
  vec3 base;
  float relief;
  float rough;
  float polish;
  float metal;
};

vec3 embossed(vec3 p,vec3 n,float height){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 u=cross(dy,n),v=cross(n,dx);
  float det=dot(dx,u);
  vec3 slope=(u*dFdx(height)+v*dFdy(height))*sign(det);
  return normalize(n-slope/max(1e-8,abs(det)));
}


uniform sampler2D wool;
float finger(vec2 p,float phase,float len,float width,float blur){
  vec2 u=vec2(sin(phase),cos(phase));
  vec2 delta=p-u*clamp(dot(p,u),-.087,len);
  return 1.-smoothstep(width,width+blur,length(delta));
}
vec3 clockFace(vec2 p){
  vec2 at=vec2(1850.,1108.)+vec2(120.,-120.)*p;
  vec3 c=texture2D(paintings,at/2048.).rgb;
  float minute=seconds/60.+mix(20.,10.,late);
  float hr=mix(10.,16.,late)+minute/60.;
  float blur=clamp(length(fwidth(p))*.521,.008,.058);
  float h=finger(p,hr*TAU/12.,.509,.034,blur);
  float m=finger(p,minute*TAU/60.,.693,.017,blur);
  float s=finger(p,floor(seconds)*TAU/60.,.741,.007,blur);
  c=mix(c,vec3(.112,.109,.107),max(h,m));
  return mix(c,vec3(.724,.171,.074),s*.923);
}

Surface brickwork(vec2 a,vec3 c,int code){
  bool painted=code==5;
  vec2 w=vec2(.216,.0746);
  vec2 unit=a/w;
  float arc=0.;
  // Put the joints through the centres of the two round-headed openings.
  if(code==38&&point.y>2.17&&point.y<4.631){
    bool front=point.z> -3.;
    vec2 q=point.xy+vec2(front?5.712:1.714,-2.173);
    float radius=front?2.314:1.253;
    float radial=length(q)-radius;
    if(abs(radial-.067)<.081&&
       (abs(point.z+2.)<.437||abs(point.z+7.425)<.434)){
      float t=atan(max(.0001,q.y),q.x)/TAU;
      float sector=front?93.:49.;
      unit=vec2(radial/.189+.193,t*(sector*2.));
      arc=1.;
    }
  }
  vec2 span=fwidth(unit);
  if(arc<.5)unit.x+=.5*mod(floor(unit.y),2.);
  float fx=joint(unit.x,.018,span.x),fy=joint(unit.y,.049,span.y);
  float jointLine=max(fx,fy);
  float face=hash12(floor(unit))-.5;
  vec3 wash=weave(a*vec2(.837,.992),vec2(1,0));
  vec3 patina=weave(a.yx*vec2(.183,.239)+.415,vec2(1,0));
  float coarse=patina.g-1.;
  float pore=wash.g-1.;
  float variation=face*(1.-smoothstep(.55,1.74,span.y));
  c*=1.+pore*(painted?.174:.353)+coarse*.189;
  c*=1.+variation*(painted?.079:.165);
  if(painted)c*=vec3(1.006,1.014,1.024);
  else c*=vec3(1.016,1.028,1.076);
  float filled=painted?.287*smoothstep(-8.15,-7.33,point.z):0.;
  c*=mix(vec3(1.),painted?vec3(.884,.873,.86):vec3(.845,.819,.793),jointLine*(1.-filled));
  float shoulder=max(joint(unit.x,.032,span.x),joint(unit.y,.082,span.y));
  float relief=(pore*.471+coarse*.301+variation*.522)*.00132;
  relief-=(jointLine*.548+shoulder*.452)*(painted?.00121:.00207);
  return Surface(c,relief,.827,.009,0.);
}

Surface timber(vec2 a,vec3 c,vec3 n,int code){
  bool floorboard=code==19&&n.y>.921;
  bool casing=code==12||code==29;
  float polish=casing?.066:.036;
  float rough=casing?.239:.365;
  float depth=0.;
  // Orient long-grain and cross-grain independently of UV unwraps. Strip
  // boards change length, oxidation and grain offset in adjacent courses.
  vec2 q=code==2||code==29?a.yx:a;
  if(floorboard)q=point.z< -7.781?point.zx:point.xz;
  // Mill the grain along each rail or stile. Vary sheets between
  // parallel planes without cutting diagonally across a vertical panel.
  vec3 plane=step(vec3(.999),abs(n));
  float sheet=hash12(vec2(floor(dot(point,plane)*411.+.5),float(code)));
  q+=vec2(3.807,2.143)*sheet;
  vec2 dx=dFdx(q),dy=dFdy(q);
  if(floorboard||code==13){
    float board=code==13?.143:.0645;
    vec2 limit=abs(dx)+abs(dy);
    float plank=floor(q.y/board);
    float seed=hash12(vec2(plank,.719));
    float len=code==13?4.672:mix(1.179,2.282,seed);
    float along=q.x/len+seed*3.981;
    float part=hash12(vec2(floor(along),plank));
    float edge=joint(q.y/board,.012,limit.y/board);
    float end=joint(along,.00068,limit.x/len);
    float line=max(edge,end);
    float wear=(seed-.5)*.124+(part-.5)*.148;
    q+=vec2(seed,part)*5.649;
    depth-=line*.000923;
    c*=1.-.417*line+wear;
    if(floorboard){
      c*=vec3(.996,1.085,1.192);
      rough=.224+.114*seed;
      polish=.065-.019*part;
    }else{
      c*=vec3(.918,.924,.935);
      rough=.736;
      polish=.012;
    }
  }else{
    // Stair treads are cut across the direction of travel.
    if(n.y>.967&&point.x>.8&&point.x<5.244&&point.z> -7.112)q=q.yx;
    if(n.y<.921&&code==19)c*=.661;
    if(code==28)c*=vec3(.99,1.079,1.041);
  }
  vec2 scale=code==13?vec2(.289,.486):floorboard?vec2(.446,1.488):vec2(.705,1.93);
  vec2 tile=code==28||floorboard||code==13?vec2(2,1):vec2(0);
  vec2 s=scale*vec2(.25,.5)*.984375;
  vec2 uv=(tile+.0078125+fract(q*scale)*.984375)*vec2(.25,.5);
  vec3 coarse=grain(specimens,uv,dx*s,dy*s)*1.69;
  float pores=coarse.r-1.;
  #if !defined(REDGYM_COMPACT) && !defined(REDGYM_SOFTWARE)
    float fine=sampleSpecimen(a*vec2(1.74,4.821),vec2(2,1)).r-.59;
    pores+=fine*.512;
  #endif
  float amount=code==13?.632:floorboard?1.132:casing?.743:.798;
  c*=1.+vec3(.949,1.,1.034)*amount*pores;
  // Stain remains in the hairline pores underneath the varnish.
  c*=vec3(.987,1.032,1.088);
  depth+=pores*(casing?.000198:.000334);
  return Surface(c,depth,rough,polish,0.);
}

Surface carpet(vec2 p,vec3 c){
  vec2 q=p/.6096;
  vec2 tile=floor(q);
  vec2 dx=dFdx(q),dy=dFdy(q);
  float turn=mod(tile.x+tile.y,2.);
  float variation=hash12(tile);
  float seam=panel(q,vec2(1.));
  float wear=variation-.5;
  vec2 u=mix(q,q.yx,turn);
  vec3 fiber=grain(wool,u+vec2(variation,wear*1.819),mix(dx,dx.yx,turn),mix(dy,dy.yx,turn));
  vec3 dye=fiber*vec3(1.728,1.919,2.202);
  float stripe=(turn-.5)*.103;
  if(point.x<3.376){
    // The west reading bay has a more linear fine taupe weave.
    float bars=sampleSpecimen(p.yx*vec2(.88,3.169),vec2(2,1)).r-.592;
    dye*=vec3(1.073,1.001,1.05)*(1.+1.047*bars);
    stripe*=.327;
  }
  float fleck=(dye.r-1.)*.001296;
  c*=dye*vec3(.969,.937,.854);
  c*=1.-.125*seam+.103*wear+stripe;
  return Surface(c,fleck-seam*.000863,.944,.007,0.);
}


Surface surface(int code,vec3 c,vec3 n){
  vec2 a=wall(point,n);
  if(code==5||code==38||code==4)return brickwork(a,c,code);
  if(code==1||code==2||code==12||code==13||code==19||code==28||code==29){
    return timber(a,c,n,code);
  }
  if(code==6)return carpet(a,c);
  float relief=0.,rough=.749,polish=.016,metal=0.;
  if(code==3||code==9||code==16||code==18||code==30||code==34){
    float grit=textile(st*vec2(2.1,4.3),vec2(1,1)).r-1.;
    c*=1.+.373*grit;
    relief=grit*.000121;
    if(code==30){
      // Paired 30 mm handmade rivet heads down each of the rolled
      // arch members. Filter the silhouette before it becomes subpixel.
      float span=.154;
      vec2 p=vec2(abs(st.x)-.083,fract(st.y/span+.51)*span-.5*span);
      float d=length(p);
      float alias=1.-smoothstep(.009,.071,length(fwidth(st)));
      float bolt=(1.-smoothstep(.012,.018,d))*alias;
      float lip=(1.-smoothstep(.017,.022,d))*alias;
      relief+=bolt*.0098;
      c*=1.-.376*lip+bolt*(.349+.178*p.y/.018);
    }
    if(code==34||code==30){
      float paint=textile(a*.825,vec2(1,0)).r-1.;
      c*=1.+.15*paint;
      rough=.421;polish=.083;metal=.248;
    }else{
      rough=code==3?.212:code==9?.232:code==16?.493:.318;
      polish=code==16?.093:code==9?.346:.31;
      metal=code==16?.319:.79;
    }
  }else if(code==14||code==20||code==40){
    c=code==40?clockFace(st):texture2D(paintings,st).rgb;
    float pulp=textile(a*4.4,vec2(1,0)).b-1.;
    c*=.997+.147*pulp;
    relief=pulp*.000081;
    polish=code==40?.058:.011;
    rough=code==40?.261:.817;
  }else if(code==36){
    float reed=cos(a.x*412.)*(1.-smoothstep(.005,.017,fwidth(a.x)));
    c*=1.+.079*reed;
    relief=reed*.000101;
    rough=.352;polish=.172;
  }else if(code==35){
    float u=(abs(n.y)>.63?a.x:a.y)/.031;
    float fin=joint(u,.145,fwidth(u));
    c*=1.-.303*fin;
    relief=-.00131*fin;
    rough=.523;polish=.041;
  }else if(code==11||code==32||code==7||code==31||code==39){
    float v=weave(a*vec2(4.661,3.862),vec2(1,0)).g-1.;
    if(code==7){
      v=weave(a*vec2(2.84,2.183),vec2(1,1)).r-1.;
      rough=.472;polish=.049;
    }
    if(code==31){
      float rib=joint(a.x/.0195,.149,fwidth(a.x)/.0195);
      c*=1.-.32*rib;
      relief-=.001255*rib;
    }
    if(code==11){
      v*=.592;
      if(c.r<.315){
        rough=.523;polish=.037;
      }
    }
    if(code==32&&point.y>8.45)v*=.519;
    c*=1.+.691*v;
    relief+=v*.000969;
  }else if(code==8||code==15||code==0){
    float v=textile(a*1.121,vec2(1,0)).g-1.;
    c*=1.+(code==0?.218:.46)*v;
    relief=v*.000722;
  }else if(code==17||code==37||code==10){
    float v=textile(a*.748,vec2(1,1)).r-1.;
    c*=1.+v*.207;
    // Dormant screen, vitreous enamel and painted metal.
    bool screen=code==17&&c.g<.105;
    relief=screen?0.:v*.000163;
    rough=screen?.172:code==10?.467:.328;
    polish=screen?.062:code==10?.037:.051;
  }else if(code==33){
    // A 21 mm anti-slip inlay covers only a fraction of a pixel when
    // descending the far flight. Bring its colour towards the underlying
    // oak by that coverage so it won't flicker as each nosing passes.
    if(point.z> -7.081&&n.y>.921){
      float cover=.021/max(.021,fwidth(point.x));
      c=mix(vec3(.646,.451,.291),c,.184+.816*cover);
    }
    relief=.000318*(textile(a*1.79,vec2(1,0)).r-1.);
    polish=.028;rough=.684;
  }
  return Surface(c,relief,rough,polish,metal);
}

vec3 emission(int code){
  if(code==26||code==27){
    vec3 face=texture2D(paintings,st).rgb;
    return square(face)*(code==26?1.267:.96);
  }
  vec3 c=square(tint.rgb);
  if(code==24){
    vec3 n=normalize(axis);
    float f=abs(dot(n,normalize(viewEye()-point)));
    return c*(.813+.943*f-.237*n.y);
  }
  return c*(code==23?3.72:1.97);
}
`;


const illumination=`
// A slender reflection of the late sky or the small opal pendant on
// varnished slats survives below the resolution of the panoramic probe.
vec3 gloss(vec3 d,int code,float rough){
  if(code!=19||d.y<.056)return vec3(0.);
  vec3 c=vec3(0.);
  float y=point.y;
  float z=point.z;
  bool first=z> -7.773;
  vec3 loc=vec3(-.22,7.686,-12.863);
  if(first){
    if(y<.5){
      loc=point.x< -3.63?vec3(-5.624,3.667,-4.073):vec3(-1.804,3.671,-4.795);
    }else if(y<3.9){
      loc=vec3(6.655,7.703,-4.966);
    }else{
      loc=vec3(-1.694,8.029,-4.188);
    }
  }else{
    if(z< -17.65)return c;
    float q=point.z+d.z*((loc.y-y)/d.y);
    loc.z=q> -11.017? -9.378:q> -14.591? -12.863:-16.214;
  }
  float h=(loc.y-y)/d.y;
  if(h>0.&&h<12.){
    vec2 q=point.xz+h*d.xz-loc.xz;
    float blur=.182+.118*rough*h;
    float shine=exp2(-2.3*dot(q,q)/(blur*blur));
    c+=vec3(1.33,.918,.612)*shine*min(1.,3.2/h);
  }
  if(y>2.2&&d.z>.12&&first){
    vec2 p=point.xy+d.xy*((-1.13-point.z)/d.z);
    vec2 a=vec2(p.x-7.112,max(0.,p.y-6.621));
    vec2 b=vec2(p.x-2.824,max(0.,p.y-8.081));
    float east=(1.-smoothstep(.841,1.21,length(a)))*smoothstep(4.91,5.38,p.y);
    float west=(1.-smoothstep(.841,1.21,length(b)))*smoothstep(6.41,6.84,p.y);
    c+=vec3(.351,.412,.513)*max(east,west);
  }
  return c;
}
void main(){
  int code=int(tint.a*255.+.5);
  if(code>=23&&code<=27){
    gl_FragColor=vec4(film(emission(code)),1.);
    return;
  }
  vec3 n=normalize(axis);
  vec3 v=normalize(viewEye()-point);
  if(dot(v,n)<0.)n=-n;
  Surface mat=surface(code,tint.rgb,n);
  #ifndef REDGYM_COMPACT
    n=embossed(point,n,mat.relief);
  #endif
  vec3 ambient=square(texture2D(baked,chart).rgb)*6.5;
  vec3 daylight=square(texture2D(glazing,chart).rgb);
  float skylight=sat(daylight.z*2.727);
  float solar=mix(daylight.x,daylight.y,late);
  float stair=smoothstep(-8.166,-7.058,point.z);
  float gallery=1.-smoothstep(-18.523,-17.329,point.z);
  float dusk=late*skylight;
  vec3 white=mix(vec3(.933,1.019,1.142),vec3(.837,.986,1.256),stair);
  white=mix(white,vec3(.973,1.,1.038),skylight);
  white*=mix(vec3(1.),vec3(.692,.614,.546),dusk);
  vec3 sun=mix(vec3(4.78,4.45,3.82),vec3(4.546,3.115,1.847),late);
  vec3 direct=solar*sun;
  float exposure=1.111-stair*.291+gallery*.062;
  vec3 light=(ambient*white+direct)*exposure*(.989-late*(.034+.056*gallery));
  // Luminous clerestories and the old screens reflect the pale daylight
  // outside even on the shaded side of the window reveals.
  if((code==5||code==15)&&point.y>6.817&&abs(point.x)>13.4){
    light+=vec3(.113,.164,.262)*skylight*(1.-late*.427);
  }
  vec3 pigment=mix(square(mat.base),square(mat.base)*mat.base,.157);
  vec3 rgb=pigment*max(light,vec3(.009))*(1.-mat.metal*.478);
  float nv=sat(dot(n,v));
  float fresnel=pow(1.-nv,4.);
  if(mat.polish>.02||fresnel>.426){
    vec3 ray=reflect(-v,n);
    float mip=clamp(.46+6.3*mat.rough,1.,4.);
    vec3 env=reflection(point,ray,mip)*vec3(.956,.991,1.071);
    env*=mix(vec3(1.),vec3(.934,.798,.671),late);
    float strength=mat.polish+fresnel*(1.-mat.rough)*.331;
    vec3 shine=env*strength*mix(vec3(1.),mat.base,mat.metal);
    #ifndef REDGYM_COMPACT
      shine+=gloss(ray,code,mat.rough)*.269;
    #endif
    float occlusion=smoothstep(.056,1.372,luma(light));
    rgb+=shine*(.251+.749*occlusion);
  }
  vec3 color=film(rgb);
  float lum=luma(color);
  color=mix(vec3(lum),color,1.-.052*stair-.029*gallery);
  color*=1.-(.197+.089*stair)*(1.-smoothstep(.069,.583,lum));
  gl_FragColor=vec4(color,1.);
}
`;

const glass=`
void main(){
  vec3 n=normalize(axis);
  vec3 v=normalize(viewEye()-point);
  if(tint.r<.246){
    // Fine charcoal netting stretched over a curved chair frame. Blend
    // the weave to its measured area fraction beyond the adjacent table.
    vec2 warp=st*vec2(311.,392.);
    float strands=cos(warp.x*TAU)*cos(warp.y*TAU);
    float strength=1.-smoothstep(.115,.67,max(fwidth(warp.x),fwidth(warp.y)));
    float edge=pow(1.-clamp(abs(dot(n,v)),0.,1.),2.);
    gl_FragColor=vec4(tint.rgb*.61,.714+.184*edge+.116*strands*strength);
    return;
  }
  vec3 r=reflect(-v,n);
  float grazing=pow(1.-abs(dot(v,n)),4.);
  float haze=sampleSpecimen(st*vec2(.77,.68),vec2(1,0)).r-.591;
  float smoked=1.-smoothstep(.436,.764,tint.g);
  float transom=1.-smoothstep(.036,.167,abs(point.z+27.658));
  transom*=smoothstep(3.359,3.568,point.x);
  float art=smoothstep(.844,.918,tint.r);
  vec3 env=reflection(point,r,.916+smoked*.387);
  vec3 c=film(env*vec3(.918,1.,1.085)*(1.174-.611*smoked));
  c+=vec3(.095,.123,.149)*(.451+haze);
  float alpha=(.172+.406*grazing+haze*.058+.345*smoked)*(1.-.456*art);
  c*=1.-transom*.389;
  alpha=mix(alpha,.631+.21*grazing,transom);
  gl_FragColor=vec4(c*mix(vec3(1.),tint.rgb,.264),alpha);
}
`;

export function roomMaterials(model,textures,compact,afternoon,light){
  const [w,h]=model.size;
  const uniforms={
    roomOrigin:{value:new T.Vector3(origin.x,floor,origin.z)},
    basis:{value:new T.Vector2(Math.cos(angle),Math.sin(angle))},
    chartScale:{value:new T.Vector2(1/w,1/h)},
    late:{value:afternoon?1:0},seconds:{value:0},
    baked:{value:textures.light},glazing:{value:textures.sun},probes:{value:textures.probes},
    specimens:{value:textures.tiles},paintings:{value:textures.prints},wool:{value:textures.yarn},
    canopy:light?.crowns?.uniforms?.crowns||{value:null},skyDome:light?.u?.skyDome||{value:null},
    sprays:light?.u?.palette||{value:null}
  };
  const detail=compact?{REDGYM_COMPACT:1}:{};
  if(light?.software)detail.REDGYM_SOFTWARE=1;
  const rear={};
  if(uniforms.skyDome.value)rear.REDGYM_SKY=1;
  if(uniforms.canopy.value)rear.REDGYM_TREES=1;
  if(uniforms.canopy.value&&uniforms.sprays.value?.isDataArrayTexture)rear.REDGYM_TWIGS=1;
  const make=(name,body,defines,transparent=false)=>new T.ShaderMaterial({
    name,uniforms,defines,vertexShader:vertex,fragmentShader:common+body,
    side:T.DoubleSide,transparent,depthWrite:!transparent,toneMapped:false,forceSinglePass:true
  });
  return {
    solid:make('Armory finishes',finish+illumination,detail),
    windows:make('Armory glass',glass,{},true),
    outside:make('Armory outlook',outlook,rear),
    uniforms
  }
}
