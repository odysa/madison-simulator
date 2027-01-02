import {blockWindows} from './block-kernel.js';
import {BufferAttribute} from 'three';
import {roomStride} from './window-programs.js';
import {campusRooms} from './campus-rooms.js';

// The sash grid counts individual lights. Also pass the full opening to
// the shaders, so an office shade has one height all the way across the
// window. Inferring these values from fragment derivatives instead would
// make shades flicker on grazing views and at the telephoto zoom limit.
// A single opening may be shared by several windows in the same shop.
// Keep its seeded lighting in sync with the native glass and cluster pass.
function aperture(lights,p,a,h,seed,blinds,store){
  if(h<.62||h>5.5||(!store&&(seed*7.31)%1<.34))return;
  const dx=p[a+3]-p[a],dz=p[a+5]-p[a+2],width=Math.hypot(dx,dz);
  if(width<.45||width>8)return;
  const drop=blinds&&seed>=.433?.124+.789*((seed*9.173)%1)**2:0;
  lights.push({x:p[a]+dx*.5,y:p[a+1]+h*(1-drop),z:p[a+2]+dz*.5,
    nx:-dz/width,nz:dx/width,width,h:h*(1-drop),top:p[a+1]+h+.2,seed,store})
}
export function registerGlazing(mesh,collect=false,wasm){
  const geo=mesh.geometry;
  if(geo.userData.preparedGlazing)return mesh;
  const {position,uv,tile}=geo.attributes;
  const p=position.array,st=uv.array,t=tile.array;
  const {lights,data}=blockWindows(wasm,p,st,t,roomStride,collect?aperture:null)??scanWindows(p,st,t,collect);
  if(lights)mesh.userData.apertures=lights;
  if(data)geo.setAttribute('opening',new BufferAttribute(data,4,true));
  return mesh
}
function scanWindows(p,st,t,collect){
  const lights=collect?[]:null;
  let data;
  for(let i=0;i<=t.length-4;i++){
    const id=Math.round(t[i]);
    // streetWindows also cuts individual panes into the lower masonry.
    // Its .25 tag separates these quads from an entire upper-floor grid.
    const recessed=id>=100&&t[i]-id===.25;
    if(!recessed&&id!==-1&&id!==-13&&id!==-14&&id!==-26)continue;
    if(t[i+3]!==t[i])continue;
    if(!recessed&&id===t[i]&&(st[2*i]>0||st[2*i]%roomStride!==0||st[2*i+1]!==0||
      st[2*i+3]!==0||st[2*i+6]!==st[2*i]||st[2*i+7]===0))continue;
    const a=3*i,h=p[a+10]-p[a+1];
    if(h<=.061||Math.abs(p[a+4]-p[a+1])>.001||Math.abs(p[a+7]-p[a+10])>.001)continue;
    if(!data)data=new Uint8Array(t.length*4);
    // Quantized world centres stay stable across different levels of
    // detail, even when an aperture's perimeter is simplified.
    let key=Math.imul(Math.round((p[a]+p[a+3])*1.5),1733179)^
      Math.imul(Math.round((p[a+2]+p[a+5])*1.5),2803399)^
      Math.imul(Math.round((p[a+1]+p[a+10])*1.5),1050139);
    key=Math.imul(key^(key>>>13),0x45d9f3b);
    const seed=(key^(key>>>16))&255,height=Math.min(255,Math.round(32*h));
    if(lights){
      const style=-st[2*i]/roomStride;
      const store=!recessed&&(style===1||style>=11||id!==t[i]);
      aperture(lights,p,a,h,seed/255,recessed||id===-13,store)
    }
    const offset=i*4;
    for(let j=offset;j<offset+16;j+=4){data[j+2]=seed;data[j+3]=height}
    data[offset+4]=data[offset+8]=data[offset+9]=data[offset+13]=255;
    i+=3;
  }
  return {lights,data}
}
export function apertureVertex(vertex){
  return 'attribute vec4 opening;\nvarying vec4 vOpening;\n'+
    vertex.replace('vTile=tile;','vOpening=opening;vTile=tile;')
}

// These helpers are shared with the far shader. Ground-floor shopfronts
// remain transparent and only enclosed upper sashes have office blinds.
export const windowField=`
varying vec4 vOpening;
float shadeDrop(float seed){
  float roll=fract(seed*9.173);
  return step(.433,seed)*(.124+.789*roll*roll);
}
vec3 shadeCloth(float seed){
  return mix(vec3(.334,.357,.369),vec3(.592,.562,.496),fract(seed*16.831));
}
float blindMask(float seed,float y,float pixel){
  float drop=shadeDrop(seed);
  if(drop<.02)return 0.;
  return 1.-smoothstep(drop-pixel,drop+pixel,y);
}
#ifndef RAY_DEPTH
float openingSeed(vec2 cell,vec3 n,vec3 p){
  // Include the position of the wall, preventing duplicated shade patterns
  // at parallel fronts with the same window count.
  return hash12(cell+floor(n.xz*73.)+floor(dot(n,p)*.46));
}
#endif
`;

// Keep the reflective pass and its visible window on the same bent pane.
export const paneField=windowField+`
#ifndef RAY_DEPTH
vec3 paneNormal(vec3 n,vec2 uv,float seed,float height,out vec2 pane,out vec3 smudge){
  vec2 axis=vec2(n.z,-n.x);
  vec2 p=vec2(dot(vP.xz,axis),vP.y);
  smudge=tex(31.,p*vec2(.68,.213)).rgb-.5;
  pane=clamp(uv,0.,1.);
  float registerPane=step(.051,height);
  vec2 bow=(pane-.5)*vec2(.007,-.009)*registerPane;
  bow+=.0051*smudge.rg+.0037*vec2(seed-.5,fract(seed*4.213)-.5);
  return normalize(n+vec3(bow.x*axis.x,bow.y,bow.x*axis.y));
}
#endif

// Opening extents match the four measured sash rectangles in objects.webp.
// The first two storeys can be real holes in a wall. The same coordinates
// then describe only the glass and joinery at the back of the recess.
bool windowFrame(float style,vec3 n,vec3 V,out vec2 q,out float height,out float shade,out vec4 paint){
  vec4 rect=style<.5?vec4(127.,90.,258.,312.):style<1.5?vec4(95.,72.,322.,337.):
    style<2.5?vec4(17.,54.,478.,360.):vec4(110.,48.,292.,381.);
  vec2 local=fract(vUv);
  q=(vec2(local.x,1.-local.y)*512.-rect.xy)/rect.zw;
  vec2 delta=min(q,1.-q)*rect.zw;
  float rim=min(delta.x,delta.y);
  if(style>2.5&&q.y*rect.w<rect.z*.5){
    rim=rect.z*.5-length(vec2((q.x-.5)*rect.z,q.y*rect.w-rect.z*.5));
  }
  if(rim<0.)return false;
  shade=1.;
  vec2 pixel=fwidth(vUv);
  float aa=clamp(length(pixel)*173.,.5,7.);
  vec2 axis=vec2(n.z,-n.x);
  vec2 spans=clamp(fwidth(vec2(dot(vP.xz,axis),vP.y))*rect.zw/(512.*max(vec2(.000001),pixel)),vec2(.483),vec2(7.98));
  height=spans.y;
  // The lower bays already have physical reveals (the quarter-step tag).
  // Trace the same depth on upper floors, including which return is visible
  // from a shallow viewing angle and the strip of shadow beneath the head.
  if(vTile>=100.&&style<2.5){
    float depth=style>1.5?.219:vTile<132.?.186:.164;
    if(fract(vTile+.031)<.15){
      vec2 slope=vec2(dot(V.xz,axis),-V.y)/max(.118,abs(dot(n,V)));
      q-=depth*slope/spans;
      delta=min(q,1.-q)*rect.zw;
      rim=min(delta.x,delta.y);
      if(rim<0.){
        #ifdef RAY_MASK
          paint=vec4(0.,0.,0.,1.);
          return true;
        #else
          bool side=delta.x<delta.y;
          vec3 sideNormal=side?vec3(axis.x,0.,axis.y):vec3(0.,-1.,0.);
          sideNormal*=sign(.5-(side?q.x:q.y));
          float falloff=smoothstep(0.,.056,-rim/rect.z);
          vec3 tone=side?(vTile<132.?vec3(.473,.259,.186):vec3(.53,.497,.424)):vec3(.394,.376,.336);
          if(!side&&q.y>1.)tone=vec3(.692,.666,.598);
          paint=vec4(litAt(tone,sideNormal,.418+.406*falloff,vP)*(.788+.213*falloff),1.);
          return true;
        #endif
      }
    }
    #ifndef RAY_MASK
      float front=dot(sun,n);
      vec2 fromSun=q+depth*vec2(dot(sun.xz,axis),-sun.y)/(max(.117,front)*spans);
      vec2 margin=min(fromSun,1.-fromSun)*rect.zw;
      float shadow=1.-smoothstep(-aa,aa,min(margin.x,margin.y));
      shade-=.286*shadow*smoothstep(0.,.268,front);
    #endif
  }
  float width=style<1.5?2.41:3.018;
  float flange=style<1.5?10.18:8.147;
  #ifndef RAY_MASK
    vec3 trim=style<1.5?vec3(.793,.759,.691):vec3(.166,.184,.182);
  #endif
  float edge=1.-smoothstep(flange-aa,flange+aa,rim);
  if(edge>.99){
    #ifdef RAY_MASK
      paint=vec4(0.,0.,0.,1.);
      return true;
    #else
      vec3 seal=mix(vec3(.093,.098,.101),trim,smoothstep(2.,4.+aa*.46,rim));
      seal*=.768+.239*smoothstep(3.,7.,rim);
      paint=vec4(litAt(seal,n,frameExposure(vP,n,1.,.78),vP)*shade,1.);
      return true;
    #endif
  }
  // Directional shadow just inside the reveal plus thin reflected
  // highlights on the aluminium or painted timber muntins.
  float divisions=style<.5?2.:style<1.5?3.:style<2.5?4.:3.;
  float x=abs(fract(q.x*divisions+.5)-.5)/divisions;
  float y;
  if(style<.5)y=min(min(abs(q.y-.26),abs(q.y-.73)),abs(q.y-.5)*.64);
  else if(style<1.5)y=min(abs(q.y-.33),abs(q.y-.64));
  else if(style<2.5)y=abs(q.y-.66);
  else y=min(min(abs(q.y-.4),abs(q.y-.62)),abs(q.y-.8));
  float d=min(x*rect.z,y*rect.w);
  float bar=max(edge,1.-smoothstep(max(0.,width-aa),width+aa,d));
  #ifdef RAY_MASK
    paint=vec4(0.,0.,0.,bar);
  #else
    shade*=.769+.231*smoothstep(.029,.147,q.y);
    shade*=.791+.209*smoothstep(8.,23.,rim);
    paint=vec4(litAt(trim,n,frameExposure(vP,n,bar,.74),vP)*(.832+.23*smoothstep(0.,width+.61,d)),bar);
  #endif
  return true;
}

bool paneOpening(float id,vec3 n,vec3 V,out vec2 shape,out float height,out float seed,out float blind,out float shade,out vec4 paint){
  paint=vec4(0.);
  height=seed=blind=0.;shade=1.;
  if(id>=0.){
    float style=id>=100.?mod(id-100.,4.):id-16.;
    if(!windowFrame(style,n,V,shape,height,shade,paint))return false;
    if(paint.a>.995){
      shape=vec2(.5);
      return true;
    }
    #ifndef RAY_DEPTH
      seed=vOpening.w>.001?vOpening.z:openingSeed(floor(vUv),n,vP);
      blind=style>2.5?0.:1.;
    #endif
  }else{
    height=vOpening.w*(255./32.);
    seed=height>.01?vOpening.z:.451;
    blind=id==-13.?1.:0.;
    shape=height>.01?vec2(vOpening.x,1.-vOpening.y):vec2(.5);
  }
  return true;
}
`;

export const glazingShader=paneField+campusRooms+`
vec3 paneBlend(vec3 a,vec3 b,float coverage){
  return sqrt(max(vec3(0.),mix(a*a,b*b,coverage)));
}
vec3 glassColor(vec3 n,vec3 V,vec2 uv,float seed,float detail,float height,float blinds){
  vec2 pane,axis=vec2(n.z,-n.x);
  vec2 p=vec2(dot(vP.xz,axis),vP.y);
  vec3 smudge;float registerPane=step(.051,height);
  vec3 normal=paneNormal(n,uv,seed,height,pane,smudge);
  bool isPond=floor(vTile+.5)==-56.;
  if(isPond){
    // The undisturbed pond is much calmer than the open lake. Two
    // slow, oblique wave fields break the outlines of the reflected trees.
    vec2 xz=vP.xz+vec2(1112.,28.);
    vec2 wave=tex(31.,xz*vec2(.517,1.24)+time*vec2(.012,.037)).rg-.5;
    wave+=tex(31.,xz.yx*vec2(1.4,.448)-time*vec2(.025,.008)).gb-.5;
    normal=normalize(vec3(wave.x*.073,1.,wave.y*.119));
  }
  vec3 outside=reflection(normal,V,detail);
  if(isPond){
    float grazing=pow(1.-sat(dot(V,normal)),3.);
    vec3 bottom=litAt(vColor,n,visibility(vP,n),vP);
    return mix(bottom,outside*vec3(.78,.854,.754),.141+.754*grazing);
  }
  float facing=sat(abs(dot(n,V)));
  vec2 slope=vec2(dot(V.xz,axis),V.y)/max(.122,facing);
  vec3 room=mix(vec3(.077,.088,.088),vec3(.155,.138,.111),seed);
  room*=.834+.185*smoothstep(.012,.31,pane.y);
  float style=vTile<0.?max(0.,-floor((vUv.x+.01)/${roomStride}.)):0.;
  float id=floor(vTile+.5),shop=16.*(vTile-id);
  if(detail>.147&&abs(n.y)<.267){
    vec3 inside=behindGlass(n,V,room,seed,pane,height);
    if(style>0.&&registerPane>.5){
      inside=campusRoom(style,p,slope,height,pane,seed,distance(cameraPosition,vP));
      if(style!=8.)blinds=0.;
    }
    // A perspective-interpolated tile number can be one ulp off even
    // across a constant quad. Decode the material before testing it.
    if(shop>.5&&id<0.)inside=serviceBay(inside,n,V,shop);
    else if(shop< -.5&&(id==-14.||id==-1.))inside=displayWindow(inside,n,V,shop);
    else if(id==-1.)inside=vestibuleGlass(inside,n,V);
    room=paneBlend(room,inside,.887*smoothstep(.147,.654,detail));
  }
  // A roller shade hangs inside the sash, not on the reflected sky.
  // Its hem, ladder tapes and individual slats are all attached to
  // the same backing plane, independent of how many panes divide it.
  float blindDepth=.109+.045*seed;
  vec2 behind=pane-vec2(slope.x,-slope.y)*blindDepth/max(.48,height);
  float span=clamp(.56*fwidth(behind.y),.0013,.096);
  float blind=blinds*blindMask(seed,behind.y,span)*registerPane;
  if(blind>.001){
    float slat=(p.y-slope.y*blindDepth)*39.13;
    float resolved=1.-smoothstep(.194,.633,fwidth(slat));
    float fold=fract(slat),lip=.048-.21*(1.-smoothstep(.0,.402,fold));
    float hem=1.-smoothstep(.006,.014+span,abs(shadeDrop(seed)-behind.y));
    float strings=1.-smoothstep(.001,.004+span*.37,abs(abs(behind.x-.5)-.298));
    vec3 cloth=shadeCloth(seed)*(.91+.081*smudge.b+.084*pane.y);
    cloth*=1.+resolved*lip-.156*hem-.156*strings*resolved;
    room=paneBlend(room,cloth,blind*.96);
  }
  bool retail=style==1.||style>=11.||id==-14.||(id==-1.&&abs(shop)>.5);
  bool vestibule=id==-1.&&abs(vP.z-39.47)<.18&&abs(vP.x+104.405)<4.85&&vP.y>9.4&&vP.y<12.9;
  // Subtle upper-lintel reveal shadow so glazing never reads as uniformly
  // backlit right up to the header mullion.
  room*=.84+.16*smoothstep(.0,.22,pane.y);
  // Tenant plates and architectural rooms carry their own lighting structure.
  // Radiate warm inviting interior tungsten light from storefronts after dark.
  bool plated=style==1.||style>=11.||abs(shop)>.5;
  vec3 shopWarm=plated
    ?room*vec3(1.38,1.05,.64)+vec3(.11,.065,.022)*(.45+.55*smoothstep(.0,.72,pane.y))
    :room*vec3(1.65,1.24,.74)+vec3(.22,.135,.052)*(.45+.55*smoothstep(.0,.72,pane.y));
  vec3 lamp=retail?shopWarm:litRoom(seed)*(.46+1.80*dot(room,vec3(.4,.5,.1)));
  nightGlow=lamp*(1.-.35*blind);
  // Physical daylight-vs-night glass exposure: in bright direct sunlight,
  // double-pane architectural glass reflects sky/trees over a deep, shaded
  // interior; under cloud, dusk, or night, interior warmth comes forward.
  float daySun=(1.-climate.y)*(1.-.35*climate.x)*(1.-.35*lowSun());
  float dayVis=mix(retail||vestibule?.96:.92,retail||vestibule?.66:.48,daySun);
  vec3 glassAbsorb=mix(vec3(.92,.96,.95),vec3(1.),climate.y);
  vec3 roomView=room*dayVis*glassAbsorb;
  float grazing=pow(1.-facing,4.);
  float f0=retail?(.145+.035*seed):(.175+.045*seed);
  float fresnel=mix(f0,.86,grazing);
  vec3 tint=mix(vec3(.84,.92,.96),vec3(.90,.92,.94),lowSun());
  vec3 mirror=outside*tint;
  vec3 col=sqrt(max(vec3(.0),roomView*roomView*(1.-fresnel)+mirror*mirror*fresnel));
  vec2 gap=min(pane,1.-pane);
  float edge=min(gap.x,gap.y);
  float trapped=(1.-smoothstep(.0,.071,edge))*registerPane;
  float seal=(1.-smoothstep(.004,.019,edge))*registerPane;
  col*=1.-.164*trapped-.216*seal;
  float dust=clamp((smudge.y+.17)*.084,0.,.045);
  col+=dust*(.2+trapped)*vec3(1.,.925,.847);
  col*=1.+.043*smudge.b;
  return col;
}

// All architectural panes share this path into the environment lookup.
// Keeping a single call lets mobile shader compilers inline the reflected
// wall, tree and room intersection code only once per fragment program.
bool windowSurface(float id,vec3 n,vec3 V,float detail,out vec3 color){
  vec2 shape;vec4 paint;float height,seed,blind,shade;
  if(!paneOpening(id,n,V,shape,height,seed,blind,shade,paint))return false;
  if(paint.a>.995){color=paint.rgb;return true;}
  vec3 field=vec3(.0);
  if(id!=-15.)field=glassColor(n,V,shape,seed,detail,height,blind);
  if(id>=0.){
    color=paneBlend(field*shade,paint.rgb,paint.a);
  }else if(id==-1.)color=field*vColor;
  else if(id==-56.)color=field;
  else{
    // Continuous lighting across muntins in each painted or leaded sash.
    vec2 local=fract(vUv),dEdge=min(local,1.-local);
    vec2 pixel=clamp(fwidth(vUv),vec2(.0003),vec2(.28));
    float width=id==-15.?.048:id==-13.?.032:.025;
    vec2 edge=1.-smoothstep(max(vec2(0.),width-.44*pixel),width+.44*pixel,dEdge);
    float bar=max(edge.x,edge.y);
    vec2 coord=facadePoint(vP,n);
    if(id==-15.){
      vec3 rough=tex(37.,coord*1.724).rgb;
      float block=hash12(floor(vUv));
      float rim=smoothstep(.056,.223,min(dEdge.x,dEdge.y));
      field=litAt(vec3(.57,.637,.594)*(.66+.34*rough.r+.11*block)*(.83+.19*rim),n,.89,vP);
      field+=vec3(.056,.086,.11)*smoothstep(.09,.27,rough.g);
    }else field*=vColor;
    if(id==-26.){
      vec2 diagonal=abs(fract(vec2(vUv.x+vUv.y,vUv.x-vUv.y)+.5)-.5);
      float px=max(pixel.x,pixel.y);
      bar=max(bar,1.-smoothstep(.007,.034+px*.56,min(diagonal.x,diagonal.y)));
    }
    vec3 frame=id==-14.||id==-26.?vec3(.165,.198,.177):vec3(.788,.769,.676);
    if(id==-15.)frame=vec3(.719,.722,.661);
    vec2 fringe=1.-smoothstep(vec2(width),1.79*width+.53*pixel,dEdge);
    float lip=max(fringe.x,fringe.y);
    float highlight=smoothstep(.0,width,min(dEdge.x,dEdge.y));
    frame*=.949+.117*highlight;
    field*=1.-.194*lip;
    nightGlow*=1.-bar;
    color=paneBlend(field,litAt(frame,n,frameExposure(vP,n,bar,.88),vP),bar*.973);
  }
  return true;
}
`;
