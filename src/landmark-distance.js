import {enableFade} from './lod-fade.js';
import {facadeMorph} from './building-morph.js';
import {letterBlend,letterShader,letterVertex} from './landmark-letters.js';
import {common,material,objVert} from './light.js';
import {sashShadow} from './landmark-reflections.js';
import {wallField} from './building-masonry.js';
import {windowField,apertureVertex} from './building-glazing.js';
import {hagenah} from './hagenah-site.js';
import {poolShader} from './hagenah-water.js';
import {benchShader} from './landmark-bleachers.js';
import {picketShader} from './landmark-pickets.js';
import {parkingShader} from './landmark-parking.js';

// Most distant city blocks have no cutouts at all. In that case remove
// every discard at compile time so buildings hidden by the hill, foliage
// and nearer wings can use early depth rejection. Keep the same wall and
// sash atlas coordinates at all three geometry levels.
const fragment=facade=>sashShadow+(facade?picketShader+benchShader:'')+`
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
#ifdef LANDMARK
uniform sampler2D letterMask;
${letterShader}
${poolShader}
${parkingShader}
#endif

${wallField}
${windowField}

vec3 distantStone(float id,vec2 point){
  vec3 weather;
  vec3 wall=dryWall(id,point,weather);
  if(id==-35.||id==-36.||id==8.||id==9.){
    // The larger exposed stones are still distinguishable across the hill.
    float row=id==-35.?.386:id==-36.?.431:id==8.?.361:.512;
    float j=floor((point.y+.071)/row);
    float course=hash12(vec2(j,32.73));
    float unit=id==-35.?.773:id==-36.?.933:id==8.?.884:1.134;
    vec2 uv=vec2(point.x/(unit*(.773+.46*course))+fract(course*8.639),(point.y+.071)/row);
    float block=hash12(floor(uv)+vec2(68.9,91.2))-.5;
    float amount=1.-smoothstep(.17,.582,fwidth(point.y));
    wall*=1.+amount*(block*.133+(course-.5)*.039);
  }
  return wall;
}
// The average of the bricks and mortar drawn by the near shader.
vec3 streetBrick(vec3 c){
  c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,.8);
  return mix(c,mix(vec3(.62,.59,.54),c,.35),.1)*.98;
}
// A low sun can reflect from several floors while the street below is
// already shaded. Use the actual view vector, even through the telephoto
// lens. Only a ray close to the solar disc needs a shadow lookup.
vec3 lateReflection(vec3 pane,vec3 ray,vec3 n){
  if(lowSun()<.01)return pane;
  float forward=sat(dot(ray,sun));
  float sky=smoothstep(-.02,.127,ray.y);
  float horizon=sky*(1.-smoothstep(.11,.477,ray.y));
  pane+=vec3(.046,.005,-.028)*horizon*(.53+.47*forward);
  // Approximate the broad, warm part of the sky field without another
  // texture fetch. At the glass LOD boundary it is still many pixels wide.
  pane+=vec3(.112,.051,.012)*sky*forward*forward*forward;
  float bright=smoothstep(.83,.997,forward);
  if(bright>0.&&dot(n,sun)>.013){
    float mask=1.;
    if(forward>.979&&shadeOn>.5)mask=sat((outsideShadow(vP,n)-.13)/.87);
    float core=smoothstep(.99938,.99996,forward);
    float flare=smoothstep(.99,.99972,forward);
    float shine=.133*bright+.105*flare+.546*core;
    pane+=vec3(1.,.81,.544)*shine*mix(1.,mask,smoothstep(.979,.995,forward));
  }
  return pane;
}
void main(){
  float id=floor(vTile+.5);
  if(id<=-2.&&id>=-11.&&vTile-id>.125)exposedSurface=0.;
  bool clothFlag=id==21.||id==-62.;
  vec3 n=normalize(vN)*(clothFlag&&!gl_FrontFacing?-1.:1.);
  vec3 base=vColor;
  float glass=0.;
  // At this scale the mortar relief and parallax project to a fraction
  // of a pixel. Keep the varying tint of each bay and the original panes.
  if(id>=100.){
    float wall=floor((id-100.)*.25);
    vec2 p=vec2(dot(vP.xz,vec2(n.z,-n.x)),vP.y);
    base*=distantStone(wall,p);
    vec4 windowTile=tex(16.+mod(id-100.,4.),vUv);
    float value=openingSeed(floor(vUv),n,vP);
    float pane=1.-smoothstep(.38,.64,windowTile.g);
    vec3 sash=windowTile.rgb*(.82+.31*value);
    sash=mix(sash,vec3(.31,.365,.393),pane*.174);
    glass=pane*windowTile.a;
    // A bay visible through the long lens can cover many pixels, even
    // a kilometre away. Resolve its reveal, metal mullion, lowered blind
    // and the sky reflected on that individual pane before it gets hazy.
    vec2 cell=fract(vUv),pixelWidth=clamp(fwidth(vUv),vec2(.0001),vec2(2.));
    float resolved=1.-smoothstep(.063,.242,max(pixelWidth.x,pixelWidth.y));
    if(resolved>.003){
      vec3 eye=normalize(cameraPosition-vP);
      vec3 r=reflect(-eye,n);
      float row=hash12(vec2(floor(vUv.y)+19.,floor(n.z*124.)));
      float unit=value;
      float grazing=pow(clamp(1.-abs(dot(eye,n)),0.,1.),3.);
      float horizon=smoothstep(-.06,.18,r.y+row*.026);
      vec3 reflected=mix(vec3(.133,.168,.154),vec3(.482,.575,.64),horizon);
      float shade=smoothstep(.54,.97,cell.y);
      float blind=blindMask(unit,(.864-cell.y)*1.52,pixelWidth.y);
      vec3 room=mix(vec3(.112,.143,.156),vec3(.228,.242,.243),value);
      room=mix(room,shadeCloth(unit),blind*.874);
      vec3 paneColor=mix(room,reflected,.19+.32*grazing+.15*row);
      paneColor=lateReflection(paneColor,r,n);
      paneColor*=1.-.218*shade;
      float mullion=1.-smoothstep(.003,.019+pixelWidth.x*.38,abs(cell.x-.5));
      float bar=1.-smoothstep(.002,.015+pixelWidth.y*.5,abs(cell.y-.673));
      float bars=max(mullion,bar);
      paneColor=mix(paneColor,vec3(.502,.519,.497),bars*.848);
      sash=mix(sash,paneColor,resolved*pane*.782);
      float ledge=1.-smoothstep(.0,.029+pixelWidth.y,abs(cell.y-.119));
      base*=1.+resolved*(.101*ledge-.133*smoothstep(.823,.997,cell.y));
    }
    base=mix(base,sash,windowTile.a);
    nightGlow=litRoom(hash12(floor(vUv)+floor(n.xz*6.)))*windowTile.a*.62;
  }else if(isMasonry(id,n)){
    base*=distantStone(id,id==-34.||id==-41.?vUv:wallPlane(vP,n));
  }else if(isRoof(id,n)){
    base*=roofTone(id,slopePlane(vP,n));
  }else if(id>0.){
    vec4 tile=tex(id,vUv);
    #ifdef LANDMARK
    if(tile.a<.4)discard;
    if(id>=48.)tile.rgb/=max(.4,tile.a);
    #endif
    base*=tile.rgb;
    if(id==10.)base*=.68+tex(37.,vUv*1.12).rgb*.463;
  }
  #ifdef LANDMARK
  else if(id==-12.){
    gl_FragColor=inscription(vUv,base,n,normalize(cameraPosition-vP),vP);
    return;
  }else if(id==-42.){
    vec3 view=cameraPosition-vP;
    float dCam=length(view);
    float shBay=(shadeOn>.5?outsideShadow(vP,n):1.)*directPower();
    vec3 emit;
    vec3 bay=parkingBay(vP,n,view/max(.001,dCam),vUv,base,dCam,shBay,emit);
    nightGlow=emit;
    gl_FragColor=vec4(fogged(bay,vP),1.);
    return;
  }else if(id<=-43.&&id>=-45.){
    vec2 p=vec2(dot(vP.xz,vec2(n.z,-n.x)),vP.y);
    vec3 sp=tex(31.,p*vec2(.532,.177)).rgb;
    float spBump;
    base=parkingSpandrel(id,p,vUv,base,sp,spBump);
  }else if(id==${hagenah.tile}.){
    gl_FragColor=vec4(fogged(hagenahPool(normalize(cameraPosition-vP)),vP),1.);
    return;
  }else if(id==-56.){
    // Keep the same dark shallows when using the lighter facade shader.
    vec3 v=normalize(cameraPosition-vP);
    vec3 reflected=lateReflection(vec3(.34,.45,.544),reflect(-v,n),n);
    float f=pow(1.-sat(v.y),3.);
    gl_FragColor=vec4(fogged(mix(base,reflected,.093+.462*f),vP),1.);
    return;
  }else if(id==-1.||id==-13.||id==-14.||id==-15.||id==-26.){
    // Filter the narrow muntins to retain the architectural rhythm from
    // across Bascom Hill. The room geometry is only used at close range.
    vec3 ray=reflect(normalize(vP-cameraPosition),n);
    float seed=vOpening.w>.002?vOpening.z:.45;
    vec3 pane=mix(vec3(.159,.167,.157),vec3(.214,.266,.311),smoothstep(-.034,.186,ray.y));
    pane*=.786+.381*seed;
    if(id==-13.&&vOpening.w>.002){
      float blind=blindMask(seed,1.-vOpening.y,max(.004,fwidth(vOpening.y)));
      pane=mix(pane,shadeCloth(seed),blind*.864);
    }
    pane=lateReflection(pane,ray,n);
    pane*=base;
    if(vOpening.w>.002){
      vec2 d=min(vOpening.xy,1.-vOpening.xy);
      pane*=.758+.242*smoothstep(.0,.116,min(d.x,d.y));
    }
    if(id==-15.)pane=vec3(.486,.562,.521);
    if(id!=-1.){
      vec2 d=abs(fract(vUv+.5)-.5);
      vec2 pixel=clamp(.44*fwidth(vUv),vec2(.0001),vec2(.123));
      float width=id==-15.?.048:id==-13.?.032:.025;
      vec2 coverage=1.-smoothstep(max(vec2(.0),width-pixel),width+pixel,d);
      vec3 frame=id==-13.?vec3(.788,.769,.676):vec3(.165,.198,.177);
      if(id==-15.)frame=vec3(.719,.722,.661);
      float bar=max(coverage.x,coverage.y);
      pane=mix(pane,litAt(frame,n,frameExposure(vP,n,bar,.88),vP),bar*.973);
    }
    nightGlow=litRoom(seed)*.55;
    gl_FragColor=vec4(fogged(pane,vP),1.);
    return;
  }else if(id<=-16.&&id>=-29.){
    vec2 cell=id<=-27.?vec2(-id-23.,0.):id<=-22.?vec2(-id-22.,0.):vec2(-id-14.,1.);
    vec2 unit=vec2(.125,.08);
    vec4 mask=textureGrad(letterMask,(cell+.017+fract(vUv)*.966)*unit,dFdx(vUv)*unit,dFdy(vUv)*unit);
    if(mask.a<.285)discard;
    base*=.188+.941*mask.r;
  }else if(id==-4.)base*=.63+.614*tex(12.,vUv*vec2(1.54,.17)).rgb;
  else if(id==-31.){
    vec2 p=vec2(dot(vP.xz,vec2(n.z,-n.x)),vP.y);
    vec3 clay=tex(7.,p*.92).rgb;
    base*=.264+1.21*clay.r+.182*(clay.g-clay.r);
  }
  else if(id==-48.)base*=.958;
  else if(id==-49.)base*=.98;
  else if(id==-50.)base*=cutPickets(vUv);
  else if(id==-54.)base=streetBrick(base);
  else if(id==-55.)base*=benches(vUv);
  else if(id<=-51.&&id>=-53.){
    if(id==-51.)base=streetBrick(base);
    // Box-filter the opening so the rows fade out instead of shimmering.
    vec2 w=max(fwidth(vUv),vec2(.0001)),c=abs(fract(vUv)-vec2(.5,.52));
    vec2 k=clamp((vec2(id==-53.?.6:.245,.26)-c)/w+.5,0.,1.);
    k=mix(k,vec2(id==-53.?1.:.49,.52),smoothstep(.4,1.,w));
    vec3 ray=reflect(normalize(vP-cameraPosition),n);
    vec3 pane=mix(vec3(.181,.174,.145),vec3(.216,.303,.349),smoothstep(.018,.242,ray.y));
    pane=lateReflection(pane,ray,n)*(.74+.16*hash12(floor(vUv)));
    glass=k.x*k.y;
    base=mix(base,pane,glass);
    nightGlow=litRoom(hash12(floor(vUv)))*glass*.7;
  }
  else if(id==-6.)base*=.994;
  else if(id==-11.&&base.r<.36)base=mix(base,vec3(.118,.311,.281),.41);
  else if(id==-9.||id==-10.)base*=.93;
  else if(id==-62.){}
  else if(id<0.&&id!=-7.)base*=1.022;
  #endif

  // Matte reflected daylight, with the same ambient and sun colours as
  // nearby limestone. Consult only the cached outer shadow cascade.
  float sh=(shadeOn>.5?outsideShadow(vP+(clothFlag?n*.08:vec3(0.)),n):1.)*directPower();
  nightGlow*=1.-snowOn(n,vP);
  if(clothFlag){
    vec3 front=litAt(base,n,sh,vP);
    vec3 back=litAt(base,-n,(shadeOn>.5?outsideShadow(vP-n*.08,-n):1.)*directPower(),vP);
    gl_FragColor=vec4(fogged(mix(front,back,.18),vP),1.);
    return;
  }
  if(id==0.||(id<=-16.&&id>=-29.)){
    gl_FragColor=vec4(fogged(litAt(base,n,sh,vP),vP),1.);
    return;
  }
  base=snowed(base,n,vP);
  float nl=max(dot(n,sun),0.);
  float up=n.y*.5+.5;
  float late=lowSun();
  vec3 sky=mix(vec3(.207,.211,.224),vec3(.347,.416,.539),up);
  sky*=mix(vec3(1.),vec3(.809,.818,.879),late);
  vec3 ambient=sky*indirectLight(vP,n);
  ambient+=mix(vec3(.069,.046,.026),vec3(.084,.048,.023),late)*(1.-up)*(.48+.52*sh);
  vec3 direct=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),late)*nl;
  // Fold the near shader's diffuse interreflection into the sun term.
  vec3 bounce=mix(vec3(.039),vec3(.0289,.0337,.0418),late);
  vec3 irradiance=ambient*.94+direct*(bounce+.987*sh);
  vec3 color=base*mix(sqrt(irradiance),vec3(1.),glass*.52);
  if(id==-7.)color+=vec3(.38,.29,.15);
  gl_FragColor=vec4(fogged(color,vP),1.);
}`;

const distant=new WeakMap();
export function distantFacade(light,landmark,mask){
  const base=light.solid;
  let shaders=distant.get(base);
  if(!shaders)distant.set(base,shaders=[]);
  const index=landmark?1:0;
  if(!shaders[index]){
    const flags=landmark?'#define LANDMARK\n':'';
    const uniforms=landmark?{...light.u,letterMask:{value:mask}}:light.u;
    const shader=material(uniforms,apertureVertex(landmark?letterVertex(objVert):objVert),flags+common+fragment(landmark),landmark?letterBlend:undefined);
    shader.defaultAttributeValues.opening=[0,0,0,0];
    enableFade(shader);facadeMorph(shader);
    shader.name=landmark?'Distant landmarks':'Distant masonry';
    shaders[index]=shader
  }
  return shaders[index]
}
