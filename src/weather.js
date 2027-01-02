import {slopes,rings as nearRings,waveMotion} from './ripples.js';
import * as T from 'three';
import {PaddleWake,wakeSurface} from './paddle-wake.js';
import {FloatingLeaves} from './shallows-leaves.js';
import {gravel,convergence,shallowWater} from './shallows.js';
import {specular,raySurface} from './ray-shader.js';
import {openSky} from './climate-shader.js';
import {common,material} from './light.js';
import {buildHorizon,shoreField} from './horizon.js';
import {waterline} from './waterfront.js';
import {depthGrid} from './mendota-depth.js';
import {WINTER_LIBERTY} from './winter-lake-site.js';

function bathymetry(){
  const {data,width,height,left,top,step}=depthGrid();
  const soundings=new T.DataTexture(data,width,height,T.RedFormat);
  soundings.minFilter=soundings.magFilter=T.LinearFilter;
  soundings.unpackAlignment=1;soundings.needsUpdate=true;
  const uv=new T.Vector4(1/(width*step),1/(height*step),(.5-left/step)/width,(.5-top/step)/height);
  return {soundings:{value:soundings},soundingsUV:{value:uv}}
}

// A narrow lookup for the curved seating at Alumni Park. Sample the same
// analytic edge as the collision mesh instead of relying on a 2 m raster.
function stepsEdge(){
  const n=256;
  const bytes=Uint8Array.from({length:n},(_,i)=>Math.round((waterline(55.7+i*88.3/(n-1))+2)*255/8));
  const curve=new T.DataTexture(bytes,n,1,T.RedFormat);
  curve.minFilter=curve.magFilter=T.LinearFilter;
  curve.needsUpdate=true;
  return curve;
}

// The photographic panorama already includes the sun and atmospheric
// scattering. Sample it directly for consistent sky and water reflections.
const skyVert=`
varying vec3 ray;
void main(){
  ray=position;
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=p.xyww;
}`;
const skyFrag=common+openSky+`
varying vec3 ray;
void main(){
  gl_FragColor=vec4(openSky(normalize(ray)),1.);
}`;
// A camera-centered ring mesh resolves centimetre-scale waves beside the
// landing. The outer rings run to the far clip plane at lake level. All
// phases are in fixed world metres, even as the player crosses the bridge.
function lakeSurface(){
  const rings=[0];
  for(let i=1;i<=nearRings.count;i++)rings.push(i*nearRings.step);
  rings.push(11.2,12.6,14.6,19,38,90,230,740,2200,6800,12400);
  const parts=nearRings.segments,point=[0,0,0],index=[];
  for(let i=1;i<rings.length;i++)for(let j=0;j<parts;j++){
    const a=j*2*Math.PI/parts,r=rings[i];
    const n=point.length/3,m=j===parts-1?n-parts+1:n+1;
    point.push(r*Math.cos(a),0,r*Math.sin(a));
    if(i===1)index.push(0,m,n);
    else index.push(n-parts,m,n,n-parts,m-parts,m);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(point,3));
  g.setIndex(index);
  return g;
}
const waterVert=`
varying vec3 p;
varying vec4 reflectionPoint;
varying vec2 swell;
uniform mat4 mirrorVP;
uniform float time;
uniform vec4 foliageYear;
${waveMotion}
void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  float frozen=smoothstep(.5,.95,foliageYear.x);
  vec3 motion=gravityWave(p.xz,length(position.xz))*(1.-frozen);
  p.y+=motion.z;
  swell=motion.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  reflectionPoint=mirrorVP*vec4(p.x,0.,p.z,1.);
}`;
// The reflection pass evaluates exactly the same wind and gravity waves.
export const shoreLookup=wakeSurface+`
varying vec3 p;
varying vec4 reflectionPoint;
varying vec2 swell;
uniform sampler2D reflection;
uniform float hasMirror;
uniform sampler2D slopes;
uniform sampler2D shore;
uniform sampler2D seating;
uniform vec4 shoreUV;
uniform vec4 nearSails[2];
float sailRadius(vec2 q){
  float visible=0.;
  for(int i=0;i<2;i++){
    vec4 vessel=nearSails[i];
    if(vessel.w>.5){
      float gap=length(q-vessel.xy)-vessel.z;
      visible=max(visible,1.-smoothstep(7.,16.,gap));
    }
  }
  return visible;
}

// Distance to a mapped water's edge in metres, capped at 41.5 m. Use
// the sharp modeled edge at the Terrace where a two-metre raster cannot
// follow the bottom seating step precisely.
float shoal(vec2 q){
  vec2 st=q*shoreUV.xy+shoreUV.zw;
  float measured=texture2D(shore,st).r*42.5-1.;
  vec2 outside=min(st,1.-st)/shoreUV.xy;
  measured=mix(41.5,measured,smoothstep(-12.,22.,min(outside.x,outside.y)));
  if(q.x>=-24.&&q.x<=144.&&q.y>=-20.&&q.y<6.){
    float along=((q.x-55.7)*(255./88.3)+.5)/256.;
    float line=q.x<=55.7?3.2+(q.x-55.7)*.19687875:texture2D(seating,vec2(along,.5)).r*8.-2.;
    float precise=smoothstep(-20.,-14.,q.y)*smoothstep(-24.,-21.,q.x)*(1.-smoothstep(142.,144.,q.x));
    measured=mix(measured,(line-q.y)*.98117,precise);
  }
  return max(.0,measured);
}
`;
export const waterSlope=`
  // Wind chop travels across longer, slower swells. Rotate the secondary
  // slope sample back into world coordinates before adding the normals.
  mat2 turn=mat2(.743,.669,-.669,.743);
  vec2 wind=texture2D(slopes,q*.0116+vec2(-.006,.003)*t).rg-.5;
  vec2 wave=texture2D(slopes,q*.047-vec2(.013,.016)*t+wind*.014).rg-.5;
  vec2 windUV=turn*q*.132-vec2(.009,.052)*t+wave*.022;
  vec2 crossWind=texture2D(slopes,windUV).rg-.5;
  vec2 ripple=texture2D(slopes,q*.337+vec2(.053,-.081)*t+crossWind*.026).gr-.5;
  vec2 slope=wind*.16+wave*.69+transpose(turn)*crossWind*.54+ripple*.36;
  vec2 micro=slope*(.305+.113*smoothstep(.1,7.,bank));
  vec4 wake=paddleSurface(q,ripple+crossWind+wave,t);
  micro+=wake.xy;
  vec3 n=normalize(vec3(micro.x-swell.x,1.,micro.y-swell.y));
`;
const waterFrag='#define AURORA_REFLECT 1\n'+common+openSky+specular+shallowWater+shoreLookup+`
uniform mat4 mirrorVP;
uniform sampler2D soundings;
uniform vec4 soundingsUV;
// Same depth scale, cell centres and bank adjustment as lakeDepth(). At
// distant points beyond the survey, blend to the colour of open water.
float column(vec2 q,float bank){
  vec2 uv=q*soundingsUV.xy+soundingsUV.zw;
  vec2 edge=min(uv,1.-uv)/soundingsUV.xy;
  float water=texture2D(soundings,uv).r*25.5;
  float slope=.12+.02*min(bank,8.);
  float level=mix(slope,max(slope,water),smoothstep(0.,8.,bank));
  return mix(12.,level,smoothstep(-4.,32.,min(edge.x,edge.y)));
}
void main(){
  vec3 delta=cameraPosition-p;
  float d=length(delta);
  vec3 view=delta/max(.001,d);
  float t=time;
  float shoreLate=lowSun();
  vec2 q=p.xz;
  float bank=shoal(q);
  float frozen=smoothstep(.5,.95,foliageYear.x);
  if(frozen>.5){
    vec2 dx=dFdx(q),dz=dFdy(q);
    float footprint=max(length(dx),length(dz));
    float snow=climate.z;
    float night=climate.y;
    float cloud=climate.x;
    // Anisotropic wind-swept snowdrifts aligned with Madison's NW-SE winter winds.
    vec2 wq=mat2(.82,.57,-.57,.82)*q;
    float d1=softNoise(wq*vec2(.017,.054));
    float d2=softNoise(wq*vec2(.072,.205)+4.3);
    float d3=softNoise(q*.62+11.7);
    float drift=d1*.52+d2*.33+d3*.15;
    // Swept clear pond-hockey / skating oval east of Lady Liberty.
    float rinkMask=1.-smoothstep(.76,1.03,length((q-vec2(76.,-25.))/vec2(10.4,6.2)));
    float shoreSnow=(1.-smoothstep(0.,4.6,bank))*.66;
    float snowMask=clamp(smoothstep(.34,.78,drift+snow*.38-.20)*smoothstep(.04,.48,snow)+shoreSnow,0.,1.);
    snowMask*=1.-.88*rinkMask;
    // Deep translucent blue-slate lake ice with internal frost clouding.
    float depth=max(.04,column(q,bank));
    vec3 iceDeep=mix(vec3(.24,.38,.49),vec3(.10,.19,.30),1.-exp(-depth*.44));
    float frost=softNoise(q*.34+2.1)*.62+softNoise(q*1.42-3.7)*.38;
    vec3 iceBase=mix(iceDeep,vec3(.53,.66,.77),frost*.54+(1.-smoothstep(0.,8.,bank))*.22);
    // Delicate Lake Mendota pressure cracks & refrozen fissures (anti-aliased).
    float aa=1.-smoothstep(.07,.52,footprint);
    float warp1=softNoise(q*.11)*2.6+softNoise(q*.37)*.7;
    float r1=abs(fract(dot(q,vec2(.047,.031))+warp1*.28)-.5);
    float r2=abs(fract(dot(q,vec2(-.035,.051))+warp1*.33+.37)-.5);
    float cMacro=max(1.-smoothstep(.003,.023,r1),1.-smoothstep(.003,.021,r2));
    float warp2=softNoise(q*.43+7.1)*1.4;
    float r3=abs(fract(dot(q,vec2(.17,-.11))+warp2*.35)-.5);
    float cFine=(1.-smoothstep(.004,.032,r3))*(1.-smoothstep(14.,52.,d));
    float crack=clamp(cMacro*.85+cFine*.52,0.,1.)*aa*(1.-smoothstep(28.,145.,d))*(1.-snowMask*.86);
    iceBase=mix(iceBase,vec3(.79,.89,.97),crack*.70);
    // Subtle static frost micro-normal (no animated ripples).
    vec2 gIce=(texture2D(slopes,q*.085).rg-.5)*(.038+.072*snowMask);
    vec3 nIce=normalize(vec3(gIce.x,1.,gIce.y));
    vec3 rIce=reflect(-view,nIce);
    float rough=smoothstep(.04,.22,footprint);
    vec3 flatRay=vec3(-view.x,view.y,-view.z);
    vec3 sky=openSky(normalize(mix(rIce,flatRay,.24*rough)));
    vec3 env=sky;
    if(hasMirror>.01&&d<165.&&reflectionPoint.w>.01){
      float reach=min(8.,.236*reflectionPoint.w);
      vec4 point=reflectionPoint+(mirrorVP*vec4(rIce,0.))*reach;
      vec2 uv=point.xy/point.w*.5+.5;
      vec2 border=min(uv,1.-uv);
      float usable=smoothstep(.006,.075,min(border.x,border.y))*(1.-smoothstep(72.,165.,d));
      env=mix(env,texture2D(reflection,uv).rgb,usable*hasMirror*(1.-.84*snowMask));
    }
    vec3 snowCol=vec3(.86,.90,.95)*(.91+.14*d3);
    vec3 surf=mix(iceBase,snowCol,snowMask);
    float wet=visibility(p,vec3(0.,1.,0.));
    vec3 fill=mix(vec3(.56,.62,.71),vec3(.50,.54,.61),shoreLate);
    vec3 directTint=mix(vec3(.68,.60,.50),vec3(.82,.60,.38),shoreLate);
    vec3 litSurf=surf*(fill+directTint*wet*pow(max(0.,dot(nIce,sun)),.72));
    litSurf=mix(litSurf,vec3(dot(litSurf,vec3(.3,.6,.1)))*vec3(.97,1.03,1.07),.35*cloud)*climateTone();
    float nv=sat(dot(nIce,view));
    float fres=(.08+.56*pow(1.-nv,4.1))*(1.-.86*snowMask);
    vec3 color=mix(litSurf,env,fres);
    // Crisp sun specular reflection on swept blue ice + gentle frost sheen on snow.
    float direct=mix(wet,smoothstep(.14,.93,wet),shoreLate);
    float sunAlign=sat(dot(sun,rIce));
    vec3 rayTint=mix(vec3(1.,.96,.88),vec3(1.,.74,.44),shoreLate);
    color+=direct*rayTint*(pow(sunAlign,180.)*(1.-.88*snowMask)*1.55+pow(sunAlign,22.)*(.12+.08*(1.-snowMask)));
    // Soft winter aurora reflection across clear ice patches at night.
    if(dusk.w>.004){
      vec3 auroraShimmer=auroraBorealis(normalize(mix(rIce,flatRay,.16*rough)))*(1.-.9*cloud);
      color+=auroraShimmer*(.14+.52*fres)*(1.-.68*snowMask)*smoothstep(-.08,.12,rIce.y);
    }
    // Campus shoreline lamps + warm flickering light pools from Lady Liberty's torch & carnival fire pits.
    float flicker=1.+.09*sin(t*7.3)+.05*sin(t*13.7);
    if(night>.004)color+=surf*lampLight(p)*night*.34;
    float nightTorch=clamp(night*1.25+dusk.z*.55,0.,1.);
    vec3 warmGlow=vec3(0.);
    if(nightTorch>.01){
      vec3 lp=vec3(${WINTER_LIBERTY.torchX},${WINTER_LIBERTY.torchY},${WINTER_LIBERTY.torchZ})-p;
      float ld2=dot(lp,lp);
      float att=1./(1.+ld2*.0095)*exp(-ld2*.0011);
      vec3 ldir=lp*inversesqrt(max(.01,ld2));
      float lspec=pow(sat(dot(rIce,ldir)),48.)*(1.-.78*snowMask);
      warmGlow+=vec3(1.,.68,.24)*nightTorch*flicker*(surf*att*.82+vec3(1.,.82,.42)*lspec*att*1.25);
    }
    // Cozy warm pools from the two Winter Carnival warming fire pits.
    float fireVis=.14+nightTorch*.72;
    for(int fi=0;fi<2;fi++){
      vec3 fp=(fi==0?vec3(33.,1.35,-17.):vec3(60.,1.35,-17.))-p;
      float fd2=dot(fp,fp);
      float fatt=1./(1.+fd2*.065)*exp(-fd2*.0055);
      vec3 fdir=fp*inversesqrt(max(.01,fd2));
      float fspec=pow(sat(dot(rIce,fdir)),36.)*(1.-.78*snowMask);
      warmGlow+=vec3(1.,.52,.16)*fireVis*flicker*(surf*fatt*.68+vec3(1.,.72,.35)*fspec*fatt*.85);
    }
    // Soft highlight roll-off in display space so warm torchlight never clips to flat white.
    color+=warmGlow/(vec3(1.)+warmGlow*.95);
    float air=1.-exp(-max(.0,d-85.)*.00057-max(0.,d-7.)*keyLight.w);
    vec3 distanceTint=mix(vec3(.68,.75,.82),vec3(.127,.172,.213)+sky*.458,shoreLate);
    color=mix(color,atmosphere(distanceTint,-view),air);
    gl_FragColor=vec4(color,.111);
    return;
  }
  ${waterSlope}
  vec3 R=reflect(-view,n);
  // A screen row can span several wavelets at grazing angles. Mipmaps
  // average their slopes, but applying a sharp sky/horizon response to
  // just that average produces alternating bright and dark rows. Broaden
  // the response as the pixel covers more water, keeping the actual
  // normal for nearby objects, wakes, the lake bed and solar highlights.
  vec2 dx=dFdx(q),dz=dFdy(q);
  float footprint=max(length(dx),length(dz));
  float rough=smoothstep(.038,.201,footprint);
  vec3 flatRay=vec3(-view.x,view.y,-view.z);
  vec3 sky=openSky(normalize(mix(R,flatRay,.29*rough)));
  vec3 env=sky;
  if(hasMirror>.01 && d<165. && reflectionPoint.w>.01){
    // Project a short stretch of the reflected ray with the same inverted
    // camera that drew the mirror. The mirror has no depth to trace, so
    // bound the reach to a nearby boat or pier and keep w positive.
    float reach=min(8.,.236*reflectionPoint.w);
    vec4 point=reflectionPoint+(mirrorVP*vec4(R,0.))*reach;
    vec2 uv=point.xy/point.w*.5+.5;
    vec2 border=min(uv,1.-uv);
    float usable=smoothstep(.006,.075,min(border.x,border.y))*(1.-smoothstep(72.,165.,d));
    env=mix(env,texture2D(reflection,uv).rgb,usable*hasMirror);
  }

  // At the waterline, follow the actual facet normal to nearby masonry,
  // hulls and landing posts. The planar camera retains its view of the
  // distant shore and objects beyond this small static field.
  float hull=boatState.x*(1.-smoothstep(2.91,5.1,d));
  float boat=max(hull,d<19.?sailRadius(q)*(1.-smoothstep(13.,19.,d)):0.);
  if(d<19.&&(bank<12.||boat>.0)&&R.y>-.023){
    float local=max(boat,(1.-smoothstep(10.,19.,d))*(1.-smoothstep(6.,12.,bank)));
    env=traceReflection(env,p,n,R,rayInfluence(p,1.)*local,.024,24.);
  }
  float incidence=sat(dot(n,view));
  float grazing=pow(1.-mix(incidence,sat(view.y),.245*rough),4.57);
  float spread=.22*rough;
  float horizon=smoothstep(-.11-spread,.113+spread,R.y);
  // Looking down from a dock, the liquid reflects broad areas of sky
  // between the darker troughs. Keep the grazing-angle horizon response.
  float down=smoothstep(.16,.65,view.y);
  float fres=.089+.471*grazing*(.227+.918*horizon)+down*(.036+.134*(1.-incidence));
  float depth=max(.04,p.y+column(q,bank));
  float path=depth/(.29+.71*max(.0,view.y));
  vec3 basin=mix(vec3(.083,.267,.247),vec3(.022,.197,.274),1.-exp(-path*.51));
  basin+=down*vec3(.024,.006,-.019);
  float wet=visibility(p,vec3(0.,1.,0.));
  // Keep the expensive part on the near shelf. The same average colour
  // carries through to the distant bank without shimmering on small texels.
  if(bank<14.){
    vec3 bed=vec3(.401,.382,.288);
    float detail=(1.-smoothstep(8.,18.,d))*(1.-smoothstep(5.,12.,bank));
    if(detail>.0)bed=lakeShelf(q,view,n,depth,wet,windUV,turn,detail,dx,dz);
    basin=mix(basin,bed,.815*exp(-path*1.44)*(1.-smoothstep(10.,14.,bank)));
    // Even in the shade a tilted ripple reflects a little more of the sky.
    // This breaks up the view through the surface close to a landing.
    fres+=detail*down*(.015+.114*smoothstep(.0012,.017,1.-n.y));
    // Small dark contact beneath the steps. Only a broken sliver of the
    // ripple catches the sky, with no breaking surf in the sheltered cove.
    float wash=bank+.54*p.y+.087*wave.x;
    float rim=1.-smoothstep(.001,.032,abs(wash-.042));
    basin*=.79+.21*smoothstep(.0,.23,bank);
    basin+=vec3(.047,.061,.055)*rim*(.47+.53*wet);
  }
  basin+=vec3(.028,.048,.055)*(wind.x+wave.y*.69);
  // Under cloud the lake loses its blue and takes the gray of the sky.
  basin=mix(basin,vec3(dot(basin,vec3(.3,.6,.1)))*vec3(.98,1.09,1.12),.6*climate.x)*climateTone();
  // The late sun is nearly grazing. The lake stays blue in shadow and
  // catches a warm streak only looking toward sunlit wave facets.
  float direct=mix(wet,smoothstep(.14,.93,wet),shoreLate);
  float sunlight=sat(dot(sun,R));
  float glitter=smoothstep(.779,.999,sunlight);
  basin*=mix(vec3(1.),mix(vec3(.71,.743,.828),vec3(.962,.845,.749),wet),shoreLate);
  if(climate.y>.004)basin+=basin*lampLight(p)*climate.y;
  vec3 color=mix(basin,env,fres);
  if(dusk.w>.004){
    // Luminous aurora curtains shimmer brightly across dark winter lake ripples.
    vec3 auroraShimmer=auroraBorealis(normalize(mix(R,flatRay,.18*rough)))*(1.-.9*climate.x);
    color+=auroraShimmer*(.26+.58*fres)*horizon;
  }
  color*=mix(1.,.74+.26*wet/max(.02,directPower()),smoothstep(.02,.3,directPower()));
  // Suppress unresolved, single-pixel flashes by spreading the same lobe
  // over the angular footprint of a pixel. Retain the high sun response.
  vec3 span=fwidth(R);
  float resolved=1./(1.+shoreLate*min(6.,87.*dot(span,span)));
  float core=pow(sunlight,mix(453.,1240.,shoreLate)*resolved)*resolved;
  float veil=pow(sunlight,mix(24.,49.,shoreLate));
  vec3 rayTint=mix(vec3(1.,.949,.824),vec3(1.,.688,.323),shoreLate);
  color+=direct*rayTint*(core*mix(4.3,1.47,shoreLate)+veil*mix(.245,.137,shoreLate));
  // Short capillary waves catch the light at crests. Slopes rather than
  // screen-space noise keep each highlight tied to its travelling wave.
  float chop=abs(.72*wave.x+.54*crossWind.y+.52*ripple.x);
  float crest=smoothstep(.206,.384,chop)*smoothstep(.12,.31,dot(slope,vec2(.74,.67)));
  float sparkle=smoothstep(.065,.343,abs(ripple.y-.52*crossWind.x));
  // Crest orientation follows the wind, illumination follows the sun.
  vec3 foam=mix(vec3(.81,.885,.936),vec3(.927,.756,.546)*(.47+.97*sat(dot(n,sun))),shoreLate);
  foam*=climateTone();
  crest*=(.59+.41*smoothstep(.22,5.,bank))*(1.-down*.683);
  color+=direct*foam*(.249+.51*glitter)*crest*(.158+sparkle);
  color*=1.-.389*wake.w;
  color=mix(color,foam*(.742+.163*wet),clamp(wake.z,.0,.746));
  float air=1.-exp(-max(.0,d-85.)*.00057-max(0.,d-7.)*keyLight.w);
  vec3 distanceTint=mix(vec3(.379,.532,.658),vec3(.127,.172,.213)+sky*.458,shoreLate);
  color=mix(color,atmosphere(distanceTint,-view),air);
  // The water already receives physical shadows. Avoid contact bands
  // from screen-space occlusion of a partly transparent surface.
  gl_FragColor=vec4(color,.111);
}
`;
// Mark 32 m cells (and 4 m shoreline subcells) containing any mapped water.
// A full reflection pass is expensive when the lake lies behind the camera.
class ReflectionArea{
  constructor(world,field){
    this.bounds=world.bounds;
    const {width,height,data}=field.image;
    if(width===1)return;
    const [x0,z0]=this.bounds;
    this.cols=Math.ceil(width/16);this.rows=Math.ceil(height/16);
    const total=this.cols*this.rows;
    // 0 = dry, 1 = shoreline (check 4 m subcells), 2 = completely wet.
    this.cells=new Uint8Array(total);
    this.fine=new Uint8Array(total*8);
    const counts=new Uint16Array(total);
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      if(!data[j*width+i])continue;
      const idx=(j>>4)*this.cols+(i>>4);
      counts[idx]++;
      this.fine[(idx<<3)|((j>>1)&7)]|=1<<((i>>1)&7);
    }
    for(let idx=0;idx<total;idx++){
      if(counts[idx])this.cells[idx]=counts[idx]===256?2:1;
    }
    // Include the analytic Terrace/Alumni Park seating edge where shoal()
    // overrides the 2 m raster.
    for(let x=-24;x<=144;x+=2){
      const line=x<=55.7?3.2+(x-55.7)*.19687875:waterline(x);
      const i=Math.floor((x-x0)/2),jMax=Math.round((line-z0)/2);
      if(i<0||i>=width)continue;
      for(let j=Math.max(0,jMax-2);j<=Math.min(height-1,jMax);j++){
        const idx=(j>>4)*this.cols+(i>>4);
        if(!this.cells[idx])this.cells[idx]=1;
        this.fine[(idx<<3)|((j>>1)&7)]|=1<<((i>>1)&7);
      }
    }
    this.vp=new T.Matrix4();
    this.frustum=new T.Frustum();
    this.box=new T.Box3();
  }
  visible(cam){
    if(!this.cells)return true;
    const p=cam.position,[x0,z0,x1,z1]=this.bounds;
    if(p.x<x0+165||p.x>x1-165||p.z<z0+165||p.z>z1-165)return true;
    const i=Math.floor((p.x-x0)/32),j=Math.floor((p.z-z0)/32);
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    for(let v=Math.max(0,j-6);v<=Math.min(this.rows-1,j+6);v++)
      for(let u=Math.max(0,i-6);u<=Math.min(this.cols-1,i+6);u++){
        const idx=v*this.cols+u,state=this.cells[idx];
        if(!state)continue;
        const cx=x0+u*32,cz=z0+v*32;
        this.box.min.set(cx-1.2,-.15,cz-1.2);this.box.max.set(cx+31.2,.15,cz+31.2);
        if(this.box.distanceToPoint(p)>=165||!this.frustum.intersectsBox(this.box))continue;
        if(state===2)return true;
        const base=idx<<3;
        for(let sv=0;sv<8;sv++){
          let bits=this.fine[base+sv];
          if(!bits)continue;
          const fz=cz+sv*4;
          for(let su=0;bits;su++,bits>>=1){
            if(!(bits&1))continue;
            const fx=cx+su*4;
            this.box.min.set(fx-1.2,-.15,fz-1.2);this.box.max.set(fx+3.2,.15,fz+3.2);
            if(this.box.distanceToPoint(p)<165&&this.frustum.intersectsBox(this.box))return true;
          }
        }
      }
    return false;
  }
}

export class Weather{
  constructor(scene,world,light,prepared){
    this.world=world;
    this.light=light;
    const sMat=material(light.u,skyVert,skyFrag,{depthWrite:false,side:T.BackSide});
    this.sky=new T.Mesh(new T.SphereGeometry(1,24,12),sMat);
    this.sky.frustumCulled=false;this.sky.renderOrder=95;scene.add(this.sky);
    this.horizon=buildHorizon(world,light,prepared?.geometry);
    if(this.horizon)scene.add(this.horizon);
    this.rt=new T.WebGLRenderTarget(576,320,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    this.mirrorCam=new T.PerspectiveCamera();
    const waves=slopes(prepared?.waves);
    this.wake=new PaddleWake();
    this.waterUniforms={...light.u,...this.wake.u,nearSails:{value:[new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0)]},...shoreField(world),...bathymetry(),seating:{value:stepsEdge()},
      slopes:{value:waves},lakeBed:{value:gravel(light.compact,prepared?.bed)},focusField:{value:convergence(waves,prepared?.focus)},
      mirrorVP:{value:new T.Matrix4()},reflection:{value:this.rt.texture},hasMirror:{value:0}};
    this.area=new ReflectionArea(world,this.waterUniforms.shore.value);
    const wMat=material(this.waterUniforms,waterVert,waterFrag);
    raySurface(light,wMat,'water');
    this.water=new T.Mesh(lakeSurface(),wMat);
    this.water.name='Lake Mendota';
    this.water.frustumCulled=false;
    this.water.renderOrder=45;
    this.leaves=new FloatingLeaves(this.water,world,light);
    scene.add(this.water);
    this.forward=new T.Vector3();
    this.look=new T.Vector3();
    this.clip=new T.Plane();
    this.point=new T.Vector4();
    this.plane=new T.Vector4();
    this.lastMirror=-Infinity;
    this.mirrorSun=new T.Vector3();
  }
  reflect(renderer,scene,cam,now,q,force=false){
    const pos=cam.position;
    this.water.position.set(pos.x,0,pos.z);
    if(this.world?.lakeFrozen)this.leaves.mesh.visible=false;
    else this.leaves.update(pos.x,pos.z,now);
    const forward=cam.getWorldDirection(this.forward);
    const angle=cam.fov*Math.PI/360;
    const near=pos.y<15&&pos.z<135&&forward.y<Math.sin(angle+.02);
    if(!near||q<1){this.waterUniforms.hasMirror.value=0;return}
    // The shared sun vector is mutated in place. Compare against a copy
    // from the last successful pass so an abrupt change never reuses a
    // midday mirror, even when the camera and game clock are stationary.
    const sun=this.waterUniforms.sun?.value;
    const age=now-this.lastMirror;
    if(!force&&this.waterUniforms.hasMirror.value>0&&age>=0&&age<(q>1?.066:.115)
      &&(!sun||this.mirrorSun.distanceToSquared(sun)<.001))return;
    if(!this.area.visible(cam)){this.waterUniforms.hasMirror.value=0;return}
    const mirror=this.mirrorCam;
    mirror.copy(cam);
    mirror.position.y=-pos.y;
    forward.y*=-1;
    mirror.up.set(0,1,0).applyQuaternion(cam.quaternion);mirror.up.y*=-1;
    mirror.lookAt(this.look.copy(mirror.position).add(forward));
    mirror.updateMatrixWorld(true);
    this.waterUniforms.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    // Oblique near plane in mirror-camera space (Lengyel). Clip submerged
    // stones, pile bottoms and terrain before distorting the reflection.
    this.clip.normal.set(0,1,0);this.clip.constant=-.012;
    this.clip.applyMatrix4(mirror.matrixWorldInverse);
    const n=this.clip.normal;
    const plane=this.plane.set(n.x,n.y,n.z,this.clip.constant);
    const m=mirror.projectionMatrix.elements;
    const corner=this.point.set((Math.sign(n.x)+m[8])/m[0],(Math.sign(n.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    const dot=plane.dot(corner);
    if(dot<.001){this.waterUniforms.hasMirror.value=0;return}
    plane.multiplyScalar(2/dot);
    m[2]=plane.x;m[6]=plane.y;m[10]=plane.z+1;m[14]=plane.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    this.waterUniforms.hasMirror.value=0;
    const previous=renderer.getRenderTarget();
    this.water.visible=false;
    try{
      renderer.setRenderTarget(this.rt);
      renderer.render(scene,mirror);
      if(sun)this.mirrorSun.copy(sun);
      this.lastMirror=now;
      this.waterUniforms.hasMirror.value=.91;
    }finally{
      renderer.setRenderTarget(previous);
      this.water.visible=true;
    }
  }
}
