import {poolShader} from './hagenah-water.js';
import {facadeMorph} from './building-morph.js';
import {armoryTransfer,loadArmoryTransfer} from './armory-light.js';
import {enableFade} from './lod-fade.js';
/** Close-range surface treatments for the architecture batches. The original
 * object shader handles the shared palette, distant geometry, sunlight and
 * shadow map. Extra channels are local to the architecture batches. */
import * as T from 'three';
import {material} from './light.js';
import {reliefMasks} from './landmark-relief.js';
import {specular,raySurface} from './ray-shader.js';
import {facadeGrid,reflectedFacadeShader} from './landmark-reflections.js';
import {distantFacade} from './landmark-distance.js';
import {bondedSurface} from './building-masonry.js';
import {apertureVertex,registerGlazing,glazingShader} from './building-glazing.js';
import {counterMaps,counterShader} from './shop-windows.js';
import {picketShader} from './landmark-pickets.js';

export const GLASS=-1,ENAMEL=-2,CUT_STONE=-3,OAK=-4,BRONZE=-5,
  COLUMN=-6,MILK_GLASS=-7,TERRACOTTA=-8,PAVING=-9,STAIR=-10,PATINA=-11,LETTERS=-12;
export const PAINTED_SASH=-13,IRON_SASH=-14,GLASS_BLOCK=-15,CREST=-16,
  DENTIL=-17,TYMPANUM=-18,BALUSTER=-19,SCROLL=-20,GRILLE=-21;
export const VOLUTE=-22,CARTOUCHE=-23,FRET=-24,ROSETTE=-25,LEADED=-26;
export const STRAP=-27,CORBEL=-28,DATE=-29;
export const GRANITE=-30,BUFF_BRICK=-31,LOUVRES=-32;
export const SIDING=-48,PANELS=-49,PICKETS=-50;
// Distant elevations: a whole wall, or one column of bays, in a single quad.
// U counts bays, V counts floors, and the tint is the wall.
export const FAR_BRICK=-51,FAR_WALL=-52,FAR_STRIP=-53;
// Modular brick of any color, for the ordinary buildings on the streets.
export const STREET_BRICK=-54;

// Roman capitals for metal lettering, packed into a single mipmapped mask.
// The geometry only has to carry a quad per glyph, independent of font size.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function letterMasks(){
  const c=document.createElement('canvas');
  c.width=1024;c.height=1600;
  const g=c.getContext('2d');
  g.translate(0,960);
  g.font='bold 112px Georgia, "Liberation Serif", serif';
  g.fillStyle='#fff';
  for(let i=0;i<alphabet.length;i++){
    const glyph=alphabet[i],metrics=g.measureText(glyph);
    const width=metrics.actualBoundingBoxLeft+metrics.actualBoundingBoxRight;
    const height=metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent;
    const aspect=glyph==='I'?.469:glyph==='W'||glyph==='M'?1.059:1;
    g.save();
    g.translate((i%8)*128+64,(i>>3)*128+64);
    g.scale(105*aspect/Math.max(1,width),103/Math.max(1,height));
    g.fillText(glyph,(metrics.actualBoundingBoxLeft-metrics.actualBoundingBoxRight)*.5,
      (metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)*.5);
    g.restore()
  }
  reliefMasks(g);
  const texture=new T.CanvasTexture(c);
  texture.anisotropy=4;
  return texture
}
export function capitals(m,text,x,y,z,w,h,color){
  w=Math.min(w,h*1.216*text.length);
  const step=w/text.length;
  // Short inscriptions often have wide tracking. Keep actual glyphs narrow.
  const r=Math.min(step*.468,h*.618),v=h*.617;
  for(let i=0;i<text.length;i++){
    const k=alphabet.indexOf(text[i]);
    if(text[i]==="'")m.panel(x-w*.5+(i+.5)*step,y+h*.343,z,.117*h,.293*h,color);
    if(k<0)continue;
    const u=x-w*.5+(i+.5)*step;
    m.quad([u-r,y-v,z],[u+r,y-v,z],[u+r,y+v,z],[u-r,y+v,z],
      color,LETTERS,1/8,.2,(k%8)/8,.8-(k>>3)*.2)
  }
}

// A sparse grid of the actual nearby tree positions keeps reflections fixed
// to the landscape as the camera walks past the glass. Render targets and
// mirrored scene draws are unnecessary. The leaf masks are already loaded.
function reflectionGrid(world){
  const W=384,H=288,S=6,ox=-1728,oz=-432;
  const data=new Float32Array(W*H*4),score=new Float32Array(W*H).fill(1e7);
  for(const [x,z,h,evergreen] of world.trees){
    if(x<ox||x>=ox+W*S||z<oz||z>=oz+H*S||h<2.25)continue;
    const gx=(x-ox)/S-.5,gz=(z-oz)/S-.5,k=Math.round(gx),l=Math.round(gz);
    const y=world.altitude(x,z),r=h>16?2:1;
    for(let i=Math.max(0,k-r);i<=Math.min(W-1,k+r);i++){
      for(let j=Math.max(0,l-r);j<=Math.min(H-1,l+r);j++){
        const cell=i+j*W,d=((gx-i)**2+(gz-j)**2)/(h+5);
        if(d>=score[cell])continue;
        score[cell]=d;
        const n=cell*4;
        data[n]=x;data[n+1]=y;data[n+2]=z;data[n+3]=evergreen?-h:h
      }
    }
  }
  const t=new T.DataTexture(data,W,H,T.RGBAFormat,T.FloatType);
  t.needsUpdate=true;
  return t
}

const surfaceShader=picketShader+poolShader+`
uniform sampler2D letterMask,canopyAtlas,treeGrid;
vec2 facadePoint(vec3 p,vec3 n){
  vec3 a=abs(n);
  if(a.y>.75)return p.xz;
  return vec2(a.x>a.z?p.z:p.x,p.y);
}
vec3 reflectedTree(vec3 outdoor,vec3 ray,vec2 horizontal,float depth){
  vec2 pos=vP.xz+horizontal*depth;
  ivec2 cell=ivec2(floor((pos+vec2(1728.,432.))/6.));
  if(cell.x<0||cell.y<0||cell.x>=384||cell.y>=288)return outdoor;
  vec4 tree=texelFetch(treeGrid,cell,0);
  if(abs(tree.w)<1.)return outdoor;
  vec2 delta=tree.xz-vP.xz;
  float along=dot(delta,horizontal);
  if(along<=.5)return outdoor;
  float x=dot(delta,vec2(-horizontal.y,horizontal.x));
  float h=abs(tree.w);
  float y=vP.y+along*ray.y/max(.05,length(ray.xz))-tree.y;
  if(y<.07&&y> -1.74&&abs(x)<h*.38){
    float shade=(1.-smoothstep(.12,h*.373,abs(x)))*smoothstep(-1.747,.019,y);
    outdoor*=1.-.496*shade;
  }
  vec2 uv=vec2(x/(h*(tree.w<0.?.61:.89))+.5,y/h);
  vec2 edge=min(uv,1.-uv);
  if(min(edge.x,edge.y)<.006)return outdoor;
  float f=hash12(floor(tree.xz*31.));
  float cellX=tree.w<0.?3.:floor(f*2.99);
  // Different projected trees may occupy adjacent fragments. Implicit
  // gradients would select the atlas's last mip and leave dark border seams.
  float level=clamp(log2(max(.01,along*1.27/h)),.44,3.7);
  vec4 crown=textureLod(canopyAtlas,(vec2(mod(cellX,2.),1.-floor(cellX*.5))+uv)*.5,level);
  vec3 color=tree.w<0.?vec3(.135,.216,.17):mix(vec3(.65,.218,.045),vec3(.93,.66,.15),f);
  color*=crown.rgb*(.48+uv.y*.73);
  if(lowSun()>.01){
    float through=sat(dot(ray,sun));
    color*=mix(vec3(.932,.883,.842),vec3(1.264,1.072,.678),through*through);
  }
  if(uv.y<.29&&crown.r<.52)color=vec3(.115,.093,.075);
  float edgeFade=smoothstep(.006,.036,min(edge.x,edge.y));
  return mix(outdoor,color,edgeFade*smoothstep(.052,.59,crown.a));
}
vec3 reflection(vec3 n,vec3 V,float detail){
  vec3 ray=reflect(-V,n);
  vec2 horizontal=normalize(ray.xz+vec2(.0001));
  float h=ray.y;
  vec3 sky=skybox(ray);
  float sunFacing=max(dot(ray,sun),0.);
  float late=lowSun();
  float glow=pow(sunFacing,12.),shine=pow(sunFacing,793.);
  if(late>.01){
    // The low disc is already in the environment. A narrow reflection
    // catches the exposed upper windows and disappears behind tree shade
    // or the facing roof. Keep the ambient sky visible through that shade.
    float cover=1.;
    if(sunFacing>.979&&shadeOn>.5)cover=visibility(vP,n);
    float shadow=(1.-cover)*smoothstep(.979,.995,sunFacing);
    sky=mix(sky,min(sky,vec3(.768,.689,.605)),shadow);
    float glint=.428*shine+1.06*smoothstep(.99948,.99996,sunFacing);
    sky+=vec3(1.,.744,.409)*(.116*glow+glint)*(1.-shadow);
  }else sky+=vec3(.96,.762,.55)*(.254*glow+1.48*shine);
  bool lake=vP.z<101.&&vP.x>-212.&&vP.x<149.&&ray.z<-.42;
  vec3 surface=lake?vec3(.226,.449,.571):vec3(.328,.352,.253);
  surface=mix(surface,vec3(.485,.435,.371),smoothstep(.038,lake?.114:.317,-h));
  surface*=mix(vec3(1.),lake?vec3(1.113,.966,.944):vec3(1.067,.927,.834),late);
  surface*=.86+.27*tex(31.,ray.xz*vec2(1.3,1.6)/(.148+abs(h))).g;
  vec3 outdoor=mix(surface,sky,smoothstep(.006,lake?.043:.172,h));
  if(detail>.21&&h<.867&&h>-.412)outdoor=mix(outdoor,facingWall(outdoor,ray,horizontal,detail),smoothstep(.21,.4,detail));
  float trace=rayInfluence(vP,detail);
  vec3 distanceView=outdoor;
  if(detail>.08&&h<.9&&h>-.53){
    if(detail>.55)outdoor=mix(outdoor,reflectedTree(outdoor,ray,horizontal,26.),smoothstep(.55,.78,detail));
    distanceView=mix(distanceView,outdoor,.542);
    outdoor=mix(outdoor,reflectedTree(outdoor,ray,horizontal,14.),smoothstep(.08,.31,detail));
    outdoor=mix(outdoor,reflectedTree(outdoor,ray,horizontal,7.),smoothstep(.08,.31,detail));
    if(detail>.55)outdoor=mix(outdoor,reflectedTree(outdoor,ray,horizontal,2.6),smoothstep(.55,.78,detail));
  }
  // Rays pass through the actual leaf cutouts. Do not fill the spaces
  // between them with the older projection of the same nearby tree.
  outdoor=nearEnvironment(outdoor,vP,ray,.13);
  outdoor=mix(outdoor,distanceView,trace*.976);
  return traceReflection(outdoor,vP,n*sign(dot(n,V)),ray,trace,.064,44.);
}
${counterShader}
${glazingShader}
${armoryTransfer}
${bondedSurface}
// The oxide is a dielectric coating. Only exposed bronze has a coloured
// specular response and loses its diffuse lobe.
vec3 bronzeLobe(vec3 n,vec3 v,vec3 l,float a,vec3 f0,vec3 diffuse){
  float nl=sat(dot(n,l)),nv=max(.035,dot(v,n));
  if(nl<=0.)return vec3(0.);
  vec3 h=normalize(l+v);
  vec3 f=f0+(1.-f0)*pow5(1.-sat(dot(v,h)));
  float dv=distribution(sat(dot(n,h)),a)*smith(nv,nl,a);
  return nl*((1.-f)*diffuse+f*min(3.141593*dv,4.));
}
vec3 bronzeSurface(vec3 base,vec3 n,vec3 v,float sh,float rough,float exposed){
  vec3 albedo=sceneLinear(base);
  vec3 f0=mix(vec3(.04),min(vec3(.93),albedo),exposed);
  vec3 diffuse=albedo*(1.-exposed);
  float a=rough*rough;
  vec3 r=reflect(-v,n);
  vec3 sky=mix(vec3(.37,.315,.235),skybox(r),smoothstep(-.24,.22,r.y));
  sky=nearEnvironment(sky,vP,r,rough);
  vec3 ambient=mix(sceneLinear(sky),vec3(.32,.36,.39),a);
  vec3 fv=f0+(max(vec3(1.-rough),f0)-f0)*pow5(1.-sat(dot(n,v)));
  vec3 energy=(fv*ambient+diffuse*vec3(.28,.32,.37))*indirectLight(vP,n);
  vec3 key=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),lowSun());
  energy+=sh*key*smoothstep(.0,.15,celestialDir.y)*bronzeLobe(n,v,sun,a,f0,diffuse);
  vec3 day=airTint(displayRGB(energy));
  if(twilight<=0.||highQuality<.5||distance(cameraPosition,vP)>80.)return day;
  vec3 lamps=vec3(0.);
  for(int i=0;i<8;i++){
    if(i>=lampCount)break;
    vec3 delta=pathLights[i].xyz-vP;
    float d2=dot(delta,delta);
    if(d2>=144.)continue;
    float fall=1.-d2/144.;
    float power=pathLights[i].w*localVisibility(i,delta,dot(n,delta)*inversesqrt(max(.0001,d2)))*fall*fall*min(1.,32./(d2+6.))*smoothstep(-.3,1.2,delta.y);
    lamps+=power*bronzeLobe(n,v,delta*inversesqrt(max(.0001,d2)),a,f0,diffuse);
  }
  return displayRGB(sceneLinear(day)+twilight*vec3(1.45,.78,.29)*lamps)+(.18+base)*lampBounce(vP);
}
void main(){
  float id=floor(vTile+.5);
  vec3 d=cameraPosition-vP;
  float dist=length(d);
  vec3 V=d/max(.001,dist),n=normalize(vN);
  float detail=highQuality<.5?.52*(1.-smoothstep(12.,36.,dist)):1.-smoothstep(42.,91.,dist);
  if(id==-55.){
    gl_FragColor=vec4(fogged(hagenahPool(V),vP),.42);
    return;
  }
  bool glass=id==-1.||(id<=-13.&&id>=-15.)||id==-26.;
  if(glass||id>=100.||(id>=16.&&id<=19.)){
    vec3 pane;float roomGlow;
    if(windowSurface(id,n,V,detail,pane,roomGlow)){
      if(id==-14.&&abs(vP.x-127.)<24.&&abs(vP.z-76.)<33.){
        // Deep iron sashes reflect less sky below the masonry hood.
        // Keep the lit room independent of exterior sky occlusion.
        vec3 occlusion=armoryIrradiance(vP,n);
        pane*=mix(vec3(.81,.895,.965)*(.48+.52*occlusion),vec3(1.),twilight);
      }
      gl_FragColor=vec4(windowWithFog(pane,vP,roomGlow),1.);
      return;
    }
  }
  float wall=id>=100.?floor((id-100.)*.25):id;
  if(isMasonry(wall,n)){
    vec2 p=wall==-34.||wall==-41.?vUv:wallPlane(vP,n);
    vec3 tint=vColor;
    if(id>=100.)tint*=.913+.087*smoothstep(.02,.314,vUv.y);
    vec3 finished=masonryLight(wall,p,n,tint);
    gl_FragColor=vec4(distanceFog(finished,vP),1.);
    return;
  }
  if(isRoof(id,n)){
    gl_FragColor=vec4(fogged(roofLight(id,n,vColor),vP),1.);
    return;
  }
  if(id>=0.){
    campusSurface();
    if(detail>.03&&id==0.){
      vec2 point=facadePoint(vP,n);
      vec3 noise=tex(31.,point*.323).rgb-.5;
      float stain=tex(31.,point*vec2(.83,.043)+noise.r*.045).g-.5;
      gl_FragColor.rgb*=1.+detail*(.136*noise.b+.052*noise.g+.061*stain);
    }
    return;
  }
  if(id<=-16.&&id>=-29.){
    vec2 unit=vec2(.125,.08);
    vec2 cell=id<=-27.?vec2(-id-23.,0.):id<=-22.?vec2(-id-22.,0.):vec2(-id-14.,1.);
    vec2 atlas=cell+(.017+fract(vUv)*.966);
    vec4 mask=textureGrad(letterMask,atlas*unit,dFdx(vUv)*unit,dFdy(vUv)*unit);
    if(mask.a<.285)discard;
    float occlusion=.196+.98*mask.r;
    float grain=tex(37.,facadePoint(vP,n)*.721).g;
    vec3 relief=vColor*occlusion*(.842+.236*grain);
    gl_FragColor=vec4(fogged(litAt(relief,n,visibility(vP,n),vP),vP),1.);
    return;
  }
  if(id==-12.){
    float mark=texture2D(letterMask,vUv*vec2(1.,.4)).a;
    // Preserve slender serifs as the glyph shrinks to a few pixels.
    // Limit the coverage correction before the atlas cells merge.
    vec2 footprint=fwidth(vUv)*vec2(8.,5.);
    float pixel=max(footprint.x,footprint.y);
    float thin=smoothstep(.044,.14,pixel)*(1.-smoothstep(.22,.39,pixel));
    if(mark<.29-.094*thin)discard;
    float glint=sat(.31+dot(normalize(sun+V),n));
    vec3 color=vColor*(.761+.189*glint)*(.911+.089*mark);
    gl_FragColor=vec4(fogged(color,vP),1.);
    return;
  }
  float rail=id==-50.?cutPickets(vUv):1.;
  vec2 p=facadePoint(vP,n);
  vec3 speckle=tex(31.,p*vec2(.532,.177)).rgb;
  vec3 base=vColor*rail,lightAdd=vec3(0.);
  float exposedBronze=0.;
  float sh=visibility(vP,n);
  if(id==-39.){
    // Rock-faced rustication under the Armory. Recess the weathered edges
    // independently of the much smaller surface fracture field.
    vec2 cell=vUv+vec2(.5*mod(floor(vUv.y),2.),0.);
    vec2 uv=fract(cell),d=min(uv,1.-uv)*vec2(1.18,.403);
    float cut=hash12(floor(cell)+vec2(14.,2.7));
    float age=hash12(floor(cell).yx+vec2(19.62,3.13));
    vec3 bite=tex(31.,p*vec2(1.327,1.68)).rgb-.5;
    float border=min(d.x,d.y)+.071*bite.x+.018*speckle.b-.009;
    float face=smoothstep(.0,.062,border);
    vec2 field=mix(uv,1.-uv,step(vec2(.5),vec2(cut,age)));
    float rock=stoneFace(field,cut,age,dFdx(vUv),dFdy(vUv));
    float fleck=tex(37.,p*2.237).g-.604;
    float mottled=.491*bite.r+.244*bite.g+.214*fleck;
    mottled+=.36*(tex(31.,p*vec2(.567,1.517)+.143*bite.gb).b-.5);
    base*=.673+.548*rock+.337*speckle.b+mottled+.136*age;
    base+=vec3(.167,.181,.194)*smoothstep(.189,.311,bite.b+.087*fleck);
    base*=.719+.281*face;
    float relief=.012*face+.0067*bite.r+.016*rock+.0009*fleck;
    vec3 normal=surfaceNormal(vP,n,relief,1.-smoothstep(6.,24.,dist));
    normal=normalize(n+clamp(normal-n,vec3(-.291),vec3(.291)));
    vec3 transfer=vec3(1.);
    if(abs(vP.x-127.)<25.&&abs(vP.z-76.)<34.){
      transfer=armoryIrradiance(vP,n);
      base*=vec3(.975,.986,1.04)*(1.-.19*precipitation.x);
    }
    vec3 col=transferredDaylight(base,normal,vP,sh,.848,.78+.184*face,.223,transfer);
    gl_FragColor=vec4(distanceFog(lampSurface(col,base,normal,vP,.848,.223),vP),1.);
    return;
  }else if(id==-2.||id==-5.){
    float roughness=tex(37.,p*vec2(.76,1.51)).r;
    base*=.839+.193*speckle.b+.094*roughness;
    if(id==-5.)exposedBronze=1.;
  }else if(id==-3.||id==-6.||id==-8.||id==-9.||id==-10.){
    vec3 stone=tex(37.,p*.71).rgb;
    float pores=.676+.347*stone.g+.221*speckle.r;
    base*=pores;
    float grime=tex(31.,p*vec2(1.16,.088)+speckle.gb*.031).r;
    base*=.808+.349*grime;
    if(id==-3.||id==-8.){
      float trace=tex(31.,p*vec2(2.583,.405)+speckle.rg*.024).g-.5;
      float salt=smoothstep(.166,.33,trace+(speckle.b-.526)*.471);
      base+=vec3(.022,.018,.014)*salt;
      base*=1.+trace*.133;
      if(abs(n.y)<.16){
        float edge=min(fract(vUv.y),1.-fract(vUv.y));
        float damp=(1.-smoothstep(.017,.167,edge))*smoothstep(.24,.78,grime);
        base*=1.-(id==-8.?.093:.148)*damp;
      }
    }
    if(id==-6.){
      float fluteWidth=1.-smoothstep(.011,.049,fwidth(vUv.x));
      float flutes=.5+.5*cos(vUv.x*125.663706);
      base*=.965+fluteWidth*(.117*flutes-.061);
      base*=.816+.184*smoothstep(.0,.149,min(fract(vUv.y),1.-fract(vUv.y)));
    }
    if(id==-9.||id==-10.){
      // Mortar joints on ashlar landings run in alternating bond. On the
      // stair treads the same joint continues uninterrupted down the riser.
      vec2 q=vUv;
      if(id==-9.){
        q.y*=1.83;
        q.x+=.5*mod(floor(q.y),2.);
      }
      vec2 joint=min(fract(q),1.-fract(q));
      float gap=id==-9.?min(joint.x,joint.y*.547):joint.x;
      float pixel=clamp(fwidth(gap)*.6,.0005,.046);
      float grout=1.-smoothstep(.001,.0037+pixel,gap);
      base*=1.-.413*grout*min(1.,.0063/pixel);
      base*=.91+.147*hash12(floor(q)+142.);
      base*=.823+.291*tex(37.,p*1.83).r;
      if(id==-9.)base*=.764+tex(46.,p*.551).rgb*vec3(.395,.388,.366);
    }
  }else if(id==-32.){
    vec2 pitch=vec2(p.x*.851,p.y*12.2);
    float sharp=1.-smoothstep(.09,.611,fwidth(pitch.y));
    float slat=.663+.65*fract(pitch.y);
    base*=mix(.828,slat,sharp)*(1.-.37*smoothstep(.479,.494,abs(fract(pitch.x)-.5)));
  }else if(id==-48.){
    // Lapped boards. The lower edge of each course throws a thin shadow.
    // Widen and fade that line with the pixel, or it turns into moire.
    float lap=p.y*7.3,f=fract(lap),px=max(fwidth(lap),.001);
    float sharp=1.-smoothstep(.12,.42,px);
    float line=clamp((.07-abs(fract(lap+.43)-.5))/px+.5,0.,1.)*min(1.,.14/px);
    base*=mix(.958,.971+.085*f-.31*line,sharp);
    base*=.945+.07*speckle.g+.045*mix(.5,hash12(vec2(floor(lap),7.)),sharp);
  }else if(id==-49.){
    // Cassette and fibre-cement panels, with dark open joints. Follow the
    // wall itself so the joint spacing is the same on a diagonal street.
    vec2 q=vec2(dot(vP.xz,vec2(n.z,-n.x)),vP.y)/vec2(1.22,.784);
    vec2 cell=floor(q),e=min(fract(q),1.-fract(q))*vec2(1.22,.784);
    float px=max(fwidth(q.x),fwidth(q.y));
    float sharp=1.-smoothstep(.06,.4,px);
    float joint=1.-smoothstep(.008,.013+px*.7,min(e.x,e.y));
    base*=mix(1.,.93+.14*hash12(cell+floor(n.xz*9.)),sharp);
    base*=(1.-.24*joint*sharp)*(.96+.07*speckle.g);
  }else if(id==-54.){
    // Running bond at true size: 203 mm bricks in 68 mm courses.
    vec2 q=p/vec2(.2032,.0677);
    q.x+=.5*mod(floor(q.y),2.);
    vec2 cell=floor(q),e=min(fract(q),1.-fract(q))*vec2(.2032,.0677);
    vec2 w=fwidth(p);
    float sharp=1.-smoothstep(.012,.05,max(w.x,w.y));
    float joint=1.-smoothstep(.0035,.0065+max(w.x,w.y)*.8,min(e.x,e.y));
    float fire=hash12(cell+floor(n.xz*7.));
    float patchy=tex(31.,p*vec2(.089,.054)).g;
    base=mix(vec3(dot(base,vec3(.299,.587,.114))),base,.8);
    vec3 mortar=mix(vec3(.62,.59,.54),base,.35);
    base*=1.+sharp*(.34*fire-.2)*step(.0,fire);
    base=mix(base,mortar,joint*sharp*.8+.1*(1.-sharp));
    base*=.86+.09*speckle.b+.15*patchy;
  }else if(id==-31.){
    // Cream brick, with the same fired faces and recessed mortar as the
    // red clay courses. Desaturate before applying the local wall tint.
    vec3 clay=tex(7.,p*.92).rgb;
    float weather=tex(31.,p*vec2(.089,.054)).g;
    float fired=(clay.r-.625)*.907+(clay.g-.34)*.185;
    base*=.945+fired*(.218+.892*(1.-smoothstep(3.,19.,dist)));
    base*=.846+.127*speckle.b+.167*weather;
  }else if(id==-30.){
    if(vTile< -30.125){
      float width=max(fwidth(vUv.x),.0001);
      float d=abs(fract(vUv.x+.5)-.5);
      float coverage=clamp((.5*width+.003-d)/width,0.,min(1.,.006/width));
      base*=1.-.63*coverage;
    }
    vec2 grain=mat2(.788,.616,-.616,.788)*p;
    float stone=tex(37.,grain*1.043).g;
    float flake=tex(31.,grain*1.373).r;
    float fleck=tex(37.,p*2.54).b;
    // Measure in crystal cells, including distortion. Fade the unfiltered
    // mineral flecks before they become subpixel and perturb relief normals.
    vec2 crystal=grain*148.+(stone-.536)*.817;
    float footprint=max(length(dFdx(crystal)),length(dFdy(crystal)));
    float mineral=(1.-smoothstep(.14,.72,footprint))*(hash12(floor(crystal))-.5);
    base*=.559+.328*stone+.134*flake+.247*fleck+.127*mineral;
  }else if(id==-11.){
    // Cast bronze takes on a dull green patina in recesses. The hands and
    // boot tips are burnished where visitors touch the sculpture.
    vec2 surface=vec2(vP.x+vP.z*.617,vP.y+vP.z*.284);
    float scale=tex(37.,surface*3.718).g;
    float oxide=tex(31.,surface*vec2(2.323,.641)).r;
    float polished=smoothstep(.356,.584,vColor.r);
    float verdigris=(.268+.391*smoothstep(.343,.794,oxide))*(1.-polished);
    base=mix(vColor,vec3(.118,.311,.281),verdigris);
    base*=.698+.351*scale+.214*oxide;
    exposedBronze=1.-verdigris;
  }else if(id==-4.){
    vec3 oak=tex(44.,p.yx/vec2(1.823,.811)).rgb;
    vec3 ray=tex(12.,p*vec2(1.57,.18)).rgb;
    base*=.616+.426*oak+.293*ray;
    base*=.971+.083*speckle.g;
    lightAdd+=vec3(.054,.042,.028)*pow(1.-min(1.,abs(dot(n,V))),2.);
  }else if(id==-7.){
    base*=.92+.08*speckle.g;
    lightAdd=vec3(.443,.338,.188);
  }
  // In addition to the texture-array materials, the carved sections use
  // the directional daylight model. Give fluting and weathered cast metal
  // a physical height gradient, preserving the wide sun glint on bronze.
  float metal=step(-5.5,id)*step(id,-4.5);
  float patina=id==-11.?1.:0.;
  float polish=patina*smoothstep(.368,.571,vColor.r);
  float coated=id==-2.?1.:0.;
  float rough=.816-.424*metal-.372*patina-.124*polish-.411*coated;
  float gloss=.213+.431*coated;
  float grain=dot(base,vec3(.266,.613,.121))-.42;
  float chisel=id==-6.?.029:id==-11.?.0054:id==-30.?.0037:.0023;
  vec3 reliefN=surfaceNormal(vP,n,grain,chisel*detail);
  reliefN=normalize(n+clamp(reliefN-n,vec3(-.23),vec3(.23)));
  if(exposedBronze>0.){
    vec3 bronze=bronzeSurface(base,reliefN,V,sh,rough,exposedBronze);
    gl_FragColor=vec4(distanceFog(bronze,vP),1.);
    return;
  }
  vec3 col=daylight(base,reliefN,vP,sh,rough,.971+.022*speckle.g,gloss);
  col+=lightAdd*(.482+.33*sh);
  gl_FragColor=vec4(distanceFog(lampSurface(col,base,reliefN,vP,rough,gloss),vP),1.);
}`;

const cache=new WeakMap(),masks=new WeakMap();
function atlas(base){
  if(!masks.has(base))masks.set(base,letterMasks());
  return masks.get(base)
}
export function facadeMaterial(light,world){
  const base=light.solid;
  if(cache.has(base))return cache.get(base);
  if(typeof document==='undefined'||!light.plants?.uniforms?.trees)return base;
  const shared=base.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/,'void campusSurface(){');
  const uniforms={...base.uniforms,...counterMaps(light),letterMask:{value:atlas(base)},
    canopyAtlas:light.plants.uniforms.trees,treeGrid:{value:reflectionGrid(world)},wallGrid:{value:facadeGrid(world)}};
  const result=material(uniforms,apertureVertex(base.vertexShader),shared+specular+reflectedFacadeShader+surfaceShader);
  result.defaultAttributeValues.opening=[0,0,0,0];
  enableFade(result);facadeMorph(result);
  result.name='Stone, joinery and reflected trees';
  raySurface(light,result,'glass');
  cache.set(base,result);
  return result
}

// A driver can reject a complex shader even if the sampler count fits.
// Check the actual program once before any district can reference it.
// The landmark shader keeps the same meshes, window openings, masks and
// inscriptions. Only the close-up treatment changes on a failed link.
const simple=new WeakSet();
export async function prepareFacades(light,world,camera){
  const r=light.renderer,gl=r.getContext();
  const close=facadeMaterial(light,world);
  const transfer=loadArmoryTransfer(close.uniforms.letterMask.value)
    .catch(error=>console.warn('Using campus probes for Red Gym',error));
  const probe=new T.Mesh(undefined,close);
  const target=r.getRenderTarget();
  let ready;
  try{
    // Use an offscreen target so Three compiles the same color-space
    // variant as the regular scene. No pixels are drawn here.
    r.setRenderTarget(light.target);
    if(r.extensions.has('KHR_parallel_shader_compile'))ready=r.compileAsync(probe,camera);
    else r.compile(probe,camera)
  }finally{r.setRenderTarget(target)}
  await Promise.all([ready,transfer]);
  const handle=r.properties.get(close).currentProgram;
  if(!handle||gl.isContextLost())return;
  if(!gl.getProgramParameter(handle.program,gl.LINK_STATUS)){
    console.warn('Using the lighter building material.',gl.getProgramInfoLog(handle.program));
    simple.add(light.solid);
    // Traffic still uses these uniforms for tree and building reflections.
    close.dispose()
  }
}

// A 128 m block can contain both the building at the camera and a whole
// facade across the hill. On software renderers, choose the material for
// each visible partition on its next draw. Three has already selected the
// current draw's material. Starting with full detail protects the first
// frame after relocation. Neither the mirror nor shadow pass drives LOD.
function nextFacade(renderer,scene,camera,geometry,object){
  const pair=object.userData.facades;
  if(!pair||camera.position.y<=0||scene.overrideMaterial)return;
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  const d=geometry.boundingBox.distanceToPoint(camera.position);
  if(d>58)object.material=pair.far;
  else if(d<46)object.material=pair.close
}
// The worker and foreground must pick the same mid-distance shader.
// Each street span records half-open vertex indices. Facades that only
// use the street materials can use the less costly distant shader.
export function facadeDetail({tile,street=[]},lod){
  let k=0,decorated=false;
  for(let i=0;i<tile.length;i++){
    const t=tile[i];
    if(!(t<0||t>=16&&t<100))continue;
    decorated=true;
    if(lod!==1)break;
    while(k<street.length&&i>=street[k][1])k++;
    if(k===street.length||i<street[k][0])return {decorated,landmark:true}
  }
  return {decorated,landmark:false}
}
export function facadeMesh(batch,w,light,lod){
  if(!batch.idx.length)return null;
  if(typeof document==='undefined'||!light.plants?.uniforms?.trees)
    return batch.mesh(light.solid,lod!==2);
  const software=light.software&&light.u.highQuality.value<.5;
  const {decorated,landmark}=batch.decorated==null?facadeDetail(batch,lod):batch;
  if((lod===0||landmark)&&simple.has(light.solid))
    return registerGlazing(batch.mesh(distantFacade(light,true,atlas(light.solid)),true));
  if(!software&&(lod===0||landmark))
    return registerGlazing(batch.mesh(facadeMaterial(light,w),true),lod===0);
  const far=distantFacade(light,decorated,decorated?atlas(light.solid):null);
  if(lod){
    const mesh=batch.mesh(far,lod!==2);
    return decorated?registerGlazing(mesh):mesh
  }
  const close=facadeMaterial(light,w),mesh=batch.mesh(close);
  close.onBeforeRender=far.onBeforeRender=nextFacade;
  mesh.userData.facades={close,far};
  return registerGlazing(mesh,true)
}
