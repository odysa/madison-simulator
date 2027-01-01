import {nearbyTrees} from './tree-index.js';
import {treeMaterial} from './tree-fade.js';
import {writeBlocker} from './penumbra.js';
import * as T from 'three';
import {trimTree} from './tree-view.js';
import {distantStand,loadCrowns} from './treeline.js';
import {registerTree,enrollLaterals} from './near-canopy.js';
import {twigDistance} from './leaf-range.js';
import {shootField} from './tree-field.js';
import {fitProjections,shootSlope} from './shoot.js';
import {leafOptics,leafModel} from './leaf-optics.js';
import {physicallyBased} from './surface.js';
import {conifer} from './twig-conifer.js';
import {branchBatch} from './branch-batch.js';
import {barkBatch} from './bark-batch.js';
import {sprayBatch} from './spray-batch.js';
import {hardwood} from './botany.js';
import { Batch,rgb,shade,unit,vec,plus,cross } from './mesh.js';
import { common,material,cutoutMaterial,getImage } from './light.js';
import { TAU,clamp,random,closest } from './geo.js';

const colors=[0xffbd25,0xf69413,0xffcc2d,0xe35517,0xdc4018,0xff9b15,0xd2ba24,0xe86d10,0xf88115,0xaa3216,0x90a137,0x859e36,0xaeb838,0x759138,0xfac030,0xdc6e16,0xf5a923,0xc3401e];
const gold=[0xffc623,0xff9512,0xe64513,0xeb7611,0xffbd19,0xe2471d,0xeaa31d];
export function identity(t){
  const [x,z,h,pine]=t,s=t.id*941+325,r=random(s);
  let palette=colors;
  if(x>-320&&x<-65&&z>143&&z<256)palette=gold;
  let co=pine?0x4d703a:palette[Math.floor(r()*palette.length)];
  if(x>-12&&x<71&&z>8&&z<67)co=[0xff9e19,0xffbf1c,0xdc4317,0xef6a10,0xfeae11][Math.abs(Math.round(x))%5];
  let wide=(pine?.19:.336+r()*.105)*h,type=pine?3:Math.floor(r()*3);
  if(type===1)wide*=.796;
  // Narrow, trained young trees in surveyed street wells.
  if(t.crownScale)wide*=t.crownScale;
  if(x>28&&x<56&&z>=10&&z<64)wide*=.876;
  const [a,b,c]=rgb(co);
  const species=pine?3:a<.723&&b>.49?2:b<.426?1:0;
  return {co,wide,type,s,species};
}
const vert=twigDistance+`
#ifdef USE_INSTANCING
  attribute vec3 hinge;
#endif
attribute vec3 tint;
attribute float tile;
varying vec3 vDelta,vN,vColor;
varying vec2 vUv;
varying float vTile,lens;
varying vec2 flush;
uniform float time;
uniform float highQuality;
uniform vec4 foliageYear;
void main(){
  // A bare tree keeps its limbs, which belong to the trunk mesh.
  if(tile>47.5&&tile<69.5&&foliageYear.x>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 pos=position;
  lens=clamp(projectionMatrix[1][1]*.625,1.,8.);
  vTile=tile;vUv=uv;vN=normal;vColor=tint;
  #ifdef USE_INSTANCING
    vec3 origin=instanceMatrix[3].xyz;
    bool paired=tile-floor(tile+.5)>.125;
    float r=paired?twigRadius(highQuality,lens,fract(tile)>.3125):11.+3.6*highQuality;
    float distanceFade=paired?1.-smoothstep(r-.481,r+1.897,distance(origin,cameraPosition)):
      1.-smoothstep(r-2.,r+2.,distance(origin,cameraPosition));
    if(distanceFade<.012){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 rest=mix(hinge,position,distanceFade);
    pos=(instanceMatrix*vec4(rest,1.)).xyz;
    mat3 frame=mat3(instanceMatrix);
    vec3 scales=vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]));
    vN=normalize(frame*(normal/max(scales,vec3(.00001))));
    vColor*=instanceColor;
    // Only the free end of an individual blade flutters. Both segments
    // of a stem must agree at the knuckle during a change of detail.
    if(tile>.5){
      vec3 attachment=(instanceMatrix*vec4(hinge,1.)).xyz;
      float phase=dot(attachment,vec3(4.71,2.65,6.1));
      float gust=.64+.36*sin(dot(attachment.xz,vec2(.832,.414))+time*1.51);
      float g1=sin(dot(attachment.xz,vec2(.048,.033))-time*.95);
      float g2=sin(dot(attachment.xz,vec2(-.027,.061))-time*.58+1.7);
      gust*=.55+1.35*(.45+.55*smoothstep(-.55,.85,g1*.65+g2*.35));
      float bend=sin(phase+time*4.29)+.41*sin(phase*.61-time*6.35);
      float flex=max(0.,(uv.y-.043)*1.045);
      float twist=sin(phase*1.342+time*5.17)*(uv.x-.5);
      float flutter=(bend*.0074+twist*.0091)*gust*flex*distanceFade;
      pos+=vN*flutter;
      vN=normalize(vN+vec3(-twist*8.,11.,-4.)*flutter);
    }
  #endif
  // Age follows the supporting limb and the elevation within the crown.
  // Use the resting position, never the camera or the displaced tip.
  flush=vec2(.6,0.);
  if(tile>47.5&&tile<69.5){
    #ifdef USE_INSTANCING
      vec3 anchor=(instanceMatrix*vec4(hinge,1.)).xyz;
      flush.x=clamp(.487+.31*rest.y+.48*rest.z,.17,.96);
    #else
      vec3 anchor=position;
      flush.x=tile>60.5?.28+.62*uv.y:.72;
    #endif
    float state=dot(anchor,vec3(.93,.63,1.104));
    flush.y=.701*sin(state)+.414*cos(dot(anchor,vec3(1.22,-1.78,-.63)));
  }
  if(tile<29.5||tile>31.5){
    float phase=pos.x*.77+time*1.51+pos.z*.51;
    float sway=sin(phase)+.62*cos(pos.z*1.41+time*1.89);
    #ifdef USE_INSTANCING
      float wind=clamp(rest.y*(paired?1.:1.21),0.,1.);
    #else
      float wind=tile>47.5&&tile<60.5&&abs(fract(tile)-.125)<.015?.165*max(0.,uv.y-.043):uv.y;
    #endif
    float g1=sin(dot(pos.xz,vec2(.048,.033))-time*.95);
    float g2=sin(dot(pos.xz,vec2(-.027,.061))-time*.58+1.7);
    float wave=.42+.58*smoothstep(-.55,.85,g1*.65+g2*.35);
    float amp=.52+1.28*wave;
    pos+=vec3(.042*sway+.038*wave,.016*sin(phase*1.59),.029*sway+.026*wave)*wind*amp;
    vN=normalize(vN+vec3(sway*.095,0.,-sway*.075)*wave*wind);
  }
  // At the west end of the path, neighbouring pixels on a magnified leaf
  // can be less than a millimetre apart on a kilometre-scale coordinate.
  // Interpolate relative to the camera for stable surface derivatives.
  vDelta=pos-cameraPosition;
  vec4 clip=projectionMatrix*viewMatrix*vec4(pos,1.);
  if(tile>35.15&&tile<35.4&&projectionMatrix[3][3]<.5&&dot(vDelta,vDelta)>1056.25)
    clip.z=abs(clip.w)*2.+1.;
  gl_Position=clip;
}`;
const frag=common+physicallyBased+leafModel+twigDistance+`
uniform sampler2D trees;
uniform sampler2DArray shoots;
varying vec3 vDelta,vN,vColor;
varying vec2 vUv;
varying float vTile,lens;
varying vec2 flush;
void main(){
  bool distant=vTile>29.5&&vTile<31.5;
  bool spray=vTile>60.5&&vTile<69.5;
  bool projected=spray&&fract(vTile+.0625)>.078125;
  bool solidNeedle=vTile>35.15&&vTile<35.4;
  vec4 sampleCol;
  if(distant){
    float index=floor(vUv.x*4.);
    vec2 sub=vec2(fract(vUv.x*4.),vUv.y);
    vec2 uv=vec2(mod(index,2.),1.-floor(index*.5))*.5+sub*.5;
    sampleCol=texture2D(trees,uv);
    sampleCol.a*=1.-smoothstep(.942,1.,max(abs(sub.x-.5),abs(sub.y-.5))*2.);
  }else if(vTile<.5||solidNeedle)sampleCol=vec4(1.);
  else if(projected)sampleCol=texture(palette,vec3(vUv,vTile),-.19);
  else sampleCol=tex(vTile,vUv);
  float d=length(vDelta);
  vec3 view=-vDelta/d;
  bool tree=vTile>47.5;
  float apparent=d/lens;
  float cut=distant?.33:(tree?.446-.212*smoothstep(5.,56.,apparent):.42);
  // Recover surface orientation and optical depth from the photographed
  // blades composing the projection. A partially shed twig gets the same
  // holes in both the camera and shadow passes.
  vec3 normal=vN;
  float thickness=.55;
  bool blade=vTile>47.5&&vTile<60.5;
  vec2 optical=vec2(.669,.491);
  if(blade&&apparent<17.){
    vec4 detail=texture(tissue,vec3(vUv,floor(vTile+.5)-48.));
    float amount=1.-smoothstep(3.4,17.,apparent);
    normal=texturedNormal(vDelta,normalize(normal),vUv,detail.rg,.892*amount);
    optical=mix(optical,detail.ba,amount);
  }
  if(projected&&apparent<78.){
    vec3 x=dFdx(vDelta),y=dFdy(vDelta);
    vec2 u=dFdx(vUv),v=dFdy(vUv);
    vec3 a=normalize(x*v.y-y*u.y),b=normalize(y*u.x-x*v.x);
    float fade=1.-smoothstep(8.+lens*1.84,29.+lens*2.72,apparent);
    float detail=1.-smoothstep(33.,78.,apparent);
    vec4 effect=texture(shoots,vec3(vUv,floor(vTile+.5)-61.));
    vec3 incline=a*(2.*effect.r-1.)+b*(2.*effect.g-1.);
    cut+=detail*.041+fade*.018;
    // Undo the bend about the leader before measuring incidence. Both
    // derivatives flip together on the back face. Both flanks then
    // agree on the angle right up to the centre seam.
    vec3 surface=normalize(cross(x,y));
    const float bend=${shootSlope};
    vec3 plane=surface+a*(vUv.x<.5?bend:-bend);
    float facing=abs(dot(plane,view))*inversesqrt(1.+bend*bend);
    // At grazing incidence, individual blades turn out of sight
    // in the order of their slopes in the projected optical field.
    float aperture=smoothstep(.183,.424,facing+.095*dot(incline,view));
    // A bare petiole has a dark pigment and the neutral optical field
    // left between blades. Keep thin stems down to the shadow cutoff,
    // only while the texture footprint still resolves the little forks.
    vec3 bare=effect.rgb-vec3(.502,.502,.537);
    float wood=clamp(1.-79.*dot(bare,bare),0.,1.)*min(1.,4.*effect.a);
    wood*=clamp(1.-13.*dot(sampleCol,vec4(.55,.40,.05,-.34)),0.,1.);
    float resolve=clamp(1.25-325.*max(dot(u,u),dot(v,v)),0.,1.);
    cut-=max(0.,cut-.31)*wood*resolve*fade;
    // A rolling sheet otherwise becomes a bright disconnected bar
    // across the skyline. Keep the edge response into the middle
    // distance. Recover the narrow, dark stalk in its own mip band.
    float petiole=wood*(1.-smoothstep(.059,.169,abs(vUv.x-.5)))*
      (1.-smoothstep(.084,.354,vUv.y))*smoothstep(.024,.146,sampleCol.a);
    float add=max(0.,.539*petiole-sampleCol.a)*(1.-.735*fade)*min(1.,11.*detail);
    sampleCol+=vec4(.238,.158,.086,1.)*add;
    sampleCol*=mix(1.,aperture,detail*(1.-petiole));
    float sparse=fract(vTile*4.+.0625)>.3125?detail:0.;
    if(vTile-floor(vTile+.5)>.125){
      // The matching individual blades overlap for a short distance.
      bool small=fract(vTile*32.+.0625)>.25;
      float radius=twigRadius(highQuality,lens,small);
      sampleCol*=smoothstep(radius-1.424,radius+1.272,d);
    }
    sampleCol*=mix(1.,.07+.93*effect.a,sparse*(1.-petiole));
    // Keep the canopy's volume normal, but let individual blades turn
    // toward and away from the sun as their orientation changes.
    normal+=incline*(sign(u.x*v.y-u.y*v.x)*1.091*detail);
    optical.x=mix(.661,.461+.313*effect.b,detail);
    thickness=mix(thickness,effect.b,detail);
  }else if(spray&&apparent<51.){
    // Unmarked projections belong to the existing riverbank plantings.
    vec3 surface=normalize(cross(dFdx(vDelta),dFdy(vDelta)));
    float facing=abs(dot(surface,view));
    float fade=1.-smoothstep(8.+lens*1.84,29.+lens*2.72,apparent);
    sampleCol*=mix(1.,smoothstep(.092,.417,facing),fade);
    cut+=fade*.054;
  }
  bool conifer=vTile>34.5&&vTile<35.15;
  float pineRib=0.,pineTip=0.;
  if(solidNeedle){
    // Real 3D tapered pine needle blades: base dark spruce, tip fresh emerald.
    sampleCol.rgb=mix(vec3(.18,.29,.12),vec3(.34,.50,.18),vUv.y);
    pineTip=vUv.y;
    pineRib=.5;
  }
  if(conifer){
    // Suppress the pale matte on the fine outer needles.
    sampleCol.rgb*=vec3(.831,.913,.853)+sampleCol.a*vec3(.168,.095,.138);
    cut=.572-.159*smoothstep(11.,74.,apparent);
    float closePine=1.-smoothstep(12.,40.,apparent);
    vec3 org=tex(31.,vUv*2.75).rgb-.5;
    if(closePine>0.){
      // Break up conifer bough cards into radiating needle tufts, serrated
      // needle-tip silhouettes, and grazing-angle edge softening.
      vec3 px=dFdx(vDelta),py=dFdy(vDelta);
      vec2 du=dFdx(vUv),dv=dFdy(vUv);
      vec3 surf=normalize(cross(px,py));
      float face=abs(dot(surf,view));
      sampleCol*=mix(1.,smoothstep(.08,.36,face),closePine*.78);
      vec2 off=vec2(vUv.x-.41016,vUv.y);
      float sgn=off.x>=0.?1.:-1.;
      vec2 nDir=normalize(vec2(sgn*.76,.65));
      vec2 nPerp=vec2(-nDir.y,nDir.x);
      float across=dot(off,nPerp)+org.x*.042;
      float along=dot(off,nDir)+org.y*.035;
      float fine1=sin(across*195.+along*14.+org.z*4.5);
      float fine2=sin(across*315.-along*22.+org.x*6.2);
      pineRib=(fine1*.62+fine2*.38)*closePine;
      pineTip=smoothstep(.12,.85,abs(off.x)*1.9+vUv.y*.45)*closePine;
      float fringe=smoothstep(.18,.48,sampleCol.a)*(1.-smoothstep(.58,.92,sampleCol.a));
      cut-=pineRib*.145*fringe+org.y*.055*fringe;
      cut+=closePine*.038;
      float lum=dot(sampleCol.rgb,vec3(.25,.67,.08))/max(.12,sampleCol.a);
      vec3 tA=normalize(px*dv.y-py*du.y+vec3(1e-5)),tB=normalize(py*du.x-px*dv.x+vec3(1e-5));
      vec3 needleT=normalize(tA*nPerp.x+tB*nPerp.y);
      vec3 lGrad=tA*dFdx(lum)+tB*dFdy(lum);
      normal=normalize(normal+needleT*(pineRib*.52)+clamp(lGrad*12.,vec3(-.55),vec3(.55))*closePine);
    }else{
      float fringe=smoothstep(.18,.48,sampleCol.a)*(1.-smoothstep(.58,.92,sampleCol.a));
      cut-=org.y*.055*fringe;
    }
    sampleCol.rgb*=mix(vec3(.78,.88,.74),vec3(1.),smoothstep(.35,.88,sampleCol.a));
    sampleCol.rgb*=.89+.16*pineRib+.08*org.z*closePine;
  }
  // Only the lines of twigs stay in a distant crown without leaves.
  if(distant&&foliageYear.x>.01)cut+=foliageYear.x*(.12+.5*smoothstep(.3,.62,softNoise(vUv*vec2(170.,120.))));
  if((vTile>39.5&&vTile<43.5)||(vTile>73.5&&vTile<75.5)){
    // Fade riverbank and garden shrubs smoothly before their 16 m landscape
    // cells stream out (39 / 59 / 79 m) so ground bushes never pop abruptly.
    float shrubEnd=highQuality<.5?35.:highQuality<1.5?55.:75.;
    sampleCol.a*=1.-smoothstep(shrubEnd-10.,shrubEnd,d);
  }
  float alpha=solidNeedle?smoothstep(32.,18.,d):maskEdge(sampleCol.a,cut);
  if(alpha<.018)discard;
  vec3 vP=vDelta+cameraPosition;
  bool broadleaf=vTile>29.5&&vTile<31.5||vTile>47.5&&vTile<69.5;
  vec3 leaf=vColor*sampleCol.rgb;
  if(broadleaf)leaf=seasonLeaf(leaf);
  if(distant){
    leaf=bareTwigs(leaf);
    leaf*=mix(vec3(.68,.75,.81),vec3(1.125,1.134,.998),vUv.y);
    if(vUv.y<.29&&sampleCol.r<.5)leaf=mix(leaf,sampleCol.rgb,.73);
  }else{
    leaf/=max(.104,sampleCol.a);
    if(!broadleaf&&(vTile<34.5||vTile>35.5)&&vTile>.5)leaf=seasonTurf(leaf);
    vec3 n=normalize(normal);
    if(spray||blade){
      float sh=visibility(vP,leafReceiver(vN));
      float clearPath=spray?thickness:clamp(.391+.537*flush.x,.26,.958);
      leaf=leafLight(leaf,n,vP,view,sh,clearPath,optical.x,optical.y,flush.x,flush.y);
      leaf*=1.-.063*smoothstep(32.,105.,d);
    }else if(vTile<.5)leaf=litAt(leaf,n,visibility(vP,n),vP);
    else {
      // Keep the needle, grass and flower materials independent of the
      // thin leaf treatment applied to broadleaf trees and woody shrubs.
      leaf=mix(leaf,vec3(.88,.9,.94),.55*snowOn(vec3(n.x,abs(n.y)+.3,n.z),vP));
      float front=dot(n,sun);
      float sh=visibility(vP,n);
      float forward=max(0.,dot(-view,sun));
      float scatter=forward*forward;
      float fill=.879+.153*n.y;
      vec3 ambient=vec3(.541,.603,.713)*fill*sqrt(indirectLight(vP,n));
      vec3 sunlit=vec3(.769,.673,.493)*(.595+.405*front)*(.162+.838*sh);
      vec3 diffusion=vec3(.392,.306,.146)*scatter*mix(.29,1.,sh);
      float late=lowSun();
      ambient*=mix(vec3(1.),vec3(.838,.857,.877),late);
      sunlit*=mix(vec3(1.),vec3(1.143,.913,.669),late);
      diffusion*=mix(vec3(1.),vec3(1.43,1.133,.652),late);
      float sheen=max(0.,dot(normalize(view+sun),faceforward(n,-view,n)));
      float reflection=pow(sheen,22.)*.122*sh;
      float silver=.042*pow(1.-abs(dot(view,n)),3.)*sh;
      if(conifer||solidNeedle){
        float innerAO=solidNeedle?(.58+.42*vUv.y):(.66+.34*smoothstep(.08,.75,abs(vUv.x-.41016)*1.8+vUv.y*.55));
        ambient*=mix(vec3(.76,.88,1.08),vec3(1.02,1.03,.96),innerAO)*innerAO;
        float needleTrans=(.22+.78*scatter)*sh*(.35+.65*pineTip);
        leaf=mix(vec3(dot(leaf,vec3(.306,.583,.111))),leaf,1.12);
        leaf*=ambient+sunlit*(.85+.30*innerAO)+diffusion;
        leaf+=vec3(.34,.72,.16)*leaf*needleTrans*.62;
        leaf+=vec3(.92,.95,.84)*(pow(sheen,34.)*.22*sh+silver*1.35)*(.55+.45*max(0.,pineRib));
        leaf*=1.-.08*smoothstep(35.,120.,d);
      }else{
        if(tree)leaf=mix(vec3(dot(leaf,vec3(.306,.583,.111))),leaf,.911);
        leaf*=ambient+sunlit+diffusion;
        leaf+=vec3(.922,.881,.787)*(reflection+silver);
        leaf+=vec3(.126,.079,.031)*scatter*sh;
        if(tree)leaf*=1.-.121*smoothstep(30.,111.,d)*smoothstep(.35,.721,dot(leaf,vec3(.25,.67,.08)));
      }
      if((vTile>39.&&vTile<44.)||vTile>73.5)leaf*=.63+.37*smoothstep(0.,.76,vUv.y);
      leaf=leaf/(1.+.75*max(vec3(0.),leaf-.788));
    }
  }
  gl_FragColor=vec4(fogged(leaf,vP),alpha);
}`;
const depthFrag=writeBlocker+`
precision highp sampler2DArray;
uniform sampler2DArray palette;
uniform sampler2DArray shoots;
varying vec2 vUv;
varying float vTile;
void main(){
  float alpha=vTile>35.15&&vTile<35.4?1.:texture(palette,vec3(vUv,vTile)).a;
  if(vTile>60.5&&vTile<69.5&&fract(vTile*4.+.0625)>.3125){
    float mask=texture(shoots,vec3(vUv,floor(vTile+.5)-61.)).a;
    alpha*=.07+.93*mask;
  }
  if(alpha<(vTile>60.?.31:.48))discard;
  float moving=vTile>=61.||vTile>31.5&&vTile<36.?1.:0.;
  gl_FragColor=blockerDepth(moving);
}`;
export function plantImages(compact,afternoon,withTrees=true){
  return Promise.all([getImage('woods',compact),withTrees?getImage(afternoon?'treeline-late':'treeline',compact):null])
}
export async function initPlants(light,withTrees=true,images=null){
  const [image,crowns]=images||await plantImages(light.compact,light.afternoon,withTrees);
  light.crowns=withTrees?loadCrowns(light,crowns):null;
  plantDetails(light,image)
}
// The horizon, buildings and cars keep references to the same canopy
// sampler. Bind it before the actual atlas arrives.
export function plantMaterials(light){
  const u={...light.u,trees:{value:null},shoots:{value:null},tissue:{value:null}};
  light.plants=treeMaterial(cutoutMaterial(u,vert,frag));
  light.plantDepth=material(u,vert,depthFrag)
}
export function plantDetails(light,image,wasm){
  if(!light.plants)plantMaterials(light);
  const u=light.plants.uniforms,palette=light.u.palette.value;
  const trees=u.trees.value=new T.Texture(image);
  trees.needsUpdate=true;
  u.shoots.value=shootField(palette,wasm);
  u.tissue.value=leafOptics(palette,wasm)
}
// Each spray is placed on an independently oriented plane attached to
// a branch. Canopy normals vary continuously across the tree volume.
export function spray(batch,center,N,w,h,color,tex,a=0,normal=N){
  const R=unit(cross(N,Math.abs(N[1])>.94?[0,0,1]:[0,1,0])),D=unit(cross(R,N));
  const c=Math.cos(a),s=Math.sin(a),u=plus(R.map(x=>x*c),D,s).map(x=>x*w*.5),v=plus(D.map(x=>x*c),R,-s).map(x=>x*h*.5);
  const lo=plus(center,u,-1),hi=plus(center,u);
  batch.quad(plus(lo,v,-1),plus(hi,v,-1),plus(hi,v),plus(lo,v),color,tex,1,1,0,0,normal)
}
// Build the larger stands directly in compact working buffers. Positions
// retain their double precision through the final bend of the shoots.
// Trees use world coordinates throughout, with no per-batch transform.
// Signed normalised shorts retain sub-degree lighting precision and
// save six bytes per vertex while keeping UVs and layer tags exact.
function reserve(Type,data,n){
  const array=new Type(n);
  array.set(data);
  return array
}

class StandBatch extends Batch{
  constructor(n){
    super();
    this.sharedRib=true;
    this.grow(n)
  }
  grow(n){
    this.pos=reserve(Float64Array,this.pos,3*n);
    this.ns=reserve(Int16Array,this.ns,3*n);
    this.uv=reserve(Float32Array,this.uv,2*n);
    this.col=reserve(Float32Array,this.col,3*n)
  }
  v(p,n,c,u,v,tile){
    const i=this.tile.length,k=i*3;
    if(k>=this.pos.length)this.grow((i*3>>1)+384);
    this.pos[k]=p[0];this.pos[k+1]=p[1];this.pos[k+2]=p[2];
    this.ns[k]=Math.round(32767*clamp(n[0],-1,1));
    this.ns[k+1]=Math.round(32767*clamp(n[1],-1,1));
    this.ns[k+2]=Math.round(32767*clamp(n[2],-1,1));
    this.col[k]=c[0];this.col[k+1]=c[1];this.col[k+2]=c[2];
    this.uv[2*i]=u;this.uv[2*i+1]=v;
    this.tile.push(tile);
    return this
  }
  geometry(){
    const g=new T.BufferGeometry(),n=this.tile.length;
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos.subarray(0,n*3),3));
    g.setAttribute('normal',new T.BufferAttribute(this.ns.slice(0,n*3),3,true));
    g.setAttribute('uv',new T.BufferAttribute(this.uv.slice(0,n*2),2));
    g.setAttribute('tint',new T.BufferAttribute(this.col.slice(0,n*3),3));
    g.setAttribute('tile',new T.Float32BufferAttribute(this.tile,1));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g
  }
}

// Pruned street trees fit a full crown in a small space. Keep the
// folded shoots and add individual leaves to the low branch facing
// the footway. A twig directly above a walker is out of their view.
function youngTip([x,z],tips,world){
  let path;
  for(const [kind,,,,line] of world.street?.near(x,z,4)??[]){
    if(kind)continue;
    const q=closest(line,x,z);
    if(!path||q.dist<path.dist)path=q
  }
  const u=path?x+.25*(path.x-x):x,v=path?z+.25*(path.z-z):z;
  let best,score=Infinity;
  for(const tip of tips){
    // The matrix carries the insertion and leader in columns 3 and 1.
    const a=tip.m.elements;
    const dx=a[12]+.2*a[4]-u,dz=a[14]+.2*a[6]-v;
    const d=dx*dx+dz*dz+.35*(a[13]+.2*a[5]);
    if(d<score){best=tip;score=d}
  }
  tips.length=0;
  if(best)tips.push(best)
}

export function stand(trees,world,light,lod,collect=null,wasm){
  if(lod>=2)return distantStand(trees,world,light,identity);
  const g=new T.Group();
  // Reserve a typical broadleaf's vertex count. Taller specimens or
  // especially dense stands grow these buffers as the sprays are added.
  const sprays=sprayBatch(wasm,trees.length,lod===0);
  const crown=sprays??(lod===0?new Batch():new StandBatch(trees.length*1224));
  const trunk=lod===0?barkBatch(wasm,trees.length):branchBatch(wasm,trees.length,StandBatch);
  for(const t of trees){
    const ground=world.altitude(t[0],t[1]);
    if(t[3])conifer(t,ground,lod,trunk,crown,world,identity(t));
    else {
      const tips=[],traits=identity(t),first=crown.tile.length,command=sprays?.count;
      const quality=light.u?.highQuality?.value??0;
      // A small spreading maple can put its entire crown in the
      // close-up range. Keep the individual leaves on outer tips and
      // use folded shoots for the shaded interior of that tree.
      const layered=quality>.5&&!t.crownScale&&!t.outerTipsOnly;
      hardwood(t,ground,lod,trunk,crown,traits,tips,world,layered);
      if(!sprays)fitProjections(crown,first);
      if(lod===0){
        if(layered){
          if(sprays)sprays.laterals(tips,command,first,ground);
          else enrollLaterals(crown,tips,first,ground)
        }
        else if(t.crownScale)youngTip(t,tips,world);
        if(collect)collect(t,traits.species,tips);
        else registerTree(g,t,traits.species,tips,light)
      }
    }
  }
  if(sprays?sprays.count:crown.idx.length){
    const geo=sprays?(sprays.expand()??sprays.replay(lod===0?new Batch():new StandBatch(trees.length*1224))):crown.geometry();
    const obj=new T.Mesh(geo,light.plants);
    obj.layers.enable(1);
    if(lod===0)g.userData.folds=obj.geometry.getAttribute('position');
    obj.userData.depth=light.plantDepth;
    g.add(trimTree(obj))
  }
  if(trunk.idx.length||trunk.hasBranches?.())g.add(trimTree(trunk.mesh(light.solid)));
  return g
}

// Near-canopy emitters. Stable, world-space phase avoids sliding when we
// turn around and avoids leaves raining from the sky above the water.
const driftVert=`
attribute vec3 tint;
attribute float tile;
varying vec2 vUv;
varying vec3 vColor,vPos,vFace;
varying float vId;
uniform float time;
void main(){
  float phase=position.z*1.41+position.x*2.45;
  float t=time*(.73+normal.z*.25);
  float f=fract(phase*.19+t/normal.x);
  vec3 p=position;
  float g1=sin(dot(position.xz,vec2(.048,.033))-time*.95);
  float g2=sin(dot(position.xz,vec2(-.027,.061))-time*.58+1.7);
  float gustBoost=smoothstep(-.4,.85,g1*.65+g2*.35);
  p.x+=sin(t*2.1+phase)*(.572+.35*gustBoost)+f*normal.x*(.28+.24*gustBoost);
  p.z+=cos(t*1.57+phase)*(.36+.25*gustBoost)+f*normal.x*(.125+.16*gustBoost);
  p.y+=normal.x*(1.-f)+sin(t*3.+phase)*(.12+.06*gustBoost);
  float a=phase+t*(2.73+1.4*gustBoost),b=sin(t*3.8+phase)*1.318+.46;
  float d=distance(cameraPosition,p);
  float size=normal.y*smoothstep(.67,1.48,d)*(1.-smoothstep(16.,24.,d))*
    smoothstep(0.,.077,f)*(1.-smoothstep(.922,1.,f));
  vec3 u=vec3(cos(a),0.,sin(a)),v=vec3(-sin(a)*sin(b),cos(b),cos(a)*sin(b));
  vec2 st=uv-.5;
  vec3 w=cross(u,v);
  float bend=.312+.128*sin(phase+5.41*t);
  float twist=.347*cos(phase-2.653*t);
  float curl=st.x*st.x*bend-st.y*st.y*.184+st.x*st.y*twist;
  p+=size*(u*st.x+v*st.y+w*curl);
  vFace=normalize(w-u*(2.*bend*st.x+twist*st.y)-v*(twist*st.x-.368*st.y));
  vColor=tint;vUv=uv;vId=tile;vPos=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
export class Drift{
  constructor(scene,world,light){
    this.scene=scene;this.w=world;
    this.mat=cutoutMaterial(light.u,driftVert,common+`
      varying vec2 vUv;
      varying vec3 vColor,vPos,vFace;
      varying float vId;
      void main(){
        vec4 l=tex(vId,vUv);
        float alpha=maskEdge(l.a,.396);
        if(alpha<.018)discard;
        vec3 view=normalize(cameraPosition-vPos),n=normalize(vFace);
        n=faceforward(n,-view,n);
        float nl=dot(n,sun),fwd=max(0.,-dot(view,sun)),back=pow(fwd,3.);
        float sh=visibility(vPos,vec3(0.,1.,0.));
        vec3 c=l.rgb*vColor/max(.15,l.a);
        vec3 sky=vec3(.559,.611,.686)*(.889+.15*abs(n.y));
        vec3 forward=vec3(.867,.715,.528)*(.35+.65*abs(nl));
        forward+=vec3(.385,.279,.141)*back*max(0.,-nl);
        float late=lowSun();
        vec3 litColor=c*(sky*(1.-.117*late)+forward*sh*mix(vec3(1.),vec3(1.102,.921,.656),late));
        litColor+=pow(max(0.,dot(normalize(view+sun),n)),26.)*sh*vec3(.173,.152,.129);
        float trans=pow(fwd,2.1);
        vec3 glow=mix(c*c,c,.55)*vec3(1.36,1.02,.42)*sh*(.14+.62*trans)*(.45+.55*max(0.,-nl));
        float fres=pow(1.-max(0.,dot(view,n)),3.);
        litColor=sqrt(max(vec3(0.),litColor*litColor+glow))+sky*(.09*fres);
        gl_FragColor=vec4(fogged(litColor,vPos),alpha);
      }`);
    this.x=Infinity;this.z=Infinity
  }
  update(x,z,still){
    if(this.node)this.node.visible=!still;
    if(still||Math.hypot(this.x-x,this.z-z)<8)return;
    this.x=x;this.z=z;
    const b=new Batch();
    for(const tree of nearbyTrees(this.w,x,z,45,39,.35,true)){
      const [u,v,h,pine]=tree;
      if(pine||Math.hypot(u-x,v-z)>39+h*.35)continue;
      const {species,wide,s}=identity(tree),r=random(s+332);
      const candidates=species===2?[50,58,59,60]:species===1?[49,53,54,56,57]:[48,51,52,52,53,55,60];
      const n=Math.max(2,Math.min(7,Math.round(h*.31)));
      for(let j=0;j<n;j++){
        const a=r()*TAU,d=(.31+.67*r())*wide;
        const X=u+Math.cos(a)*d,Z=v+Math.sin(a)*d;
        const height=(.48+.282*r())*h;
        const y=this.w.floor(X+height*.28,Z+height*.125);
        const p=[X,y+.048,Z];
        const tint=[1.066,.853+r()*.244,.95];
        const id=candidates[Math.floor(r()*candidates.length)];
        const info=[height,.096+.091*r(),r()];
        for(let a=0;a<=2;a++)for(let k=0;k<=2;k++){
          const index=b.tile.length;
          b.v(p,info,tint,a*.5,k*.5,id);
          if(k&&a)b.idx.push(index-4,index-1,index,index-4,index,index-3)
        }
      }
    }
    if(this.node){
      this.node.removeFromParent();this.node.geometry.dispose();this.node=null;
    }
    if(!b.idx.length)return;
    const node=this.node=b.mesh(this.mat,false);
    node.frustumCulled=false;this.scene.add(node)
  }
}
