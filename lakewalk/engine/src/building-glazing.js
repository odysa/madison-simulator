import {roomStride} from './window-programs.js';
import {campusRooms} from './campus-rooms.js';
import {windowLOD} from './window-lod.js';
import {BufferAttribute} from 'three';

// The sash grid counts individual lights. Also pass the full opening to
// the shaders, so an office shade has one height all the way across the
// window. Inferring these values from fragment derivatives instead would
// make shades flicker on grazing views and at the telephoto zoom limit.
// Integer arithmetic keeps worker and shader room schedules identical.
export function baySeed(i,j,nx,nz,x,z){
  const k=i+Math.round(nx*73)+Math.floor((x*nx+z*nz)*.46);
  const l=j+Math.round(nz*73)+Math.floor((x*nx+z*nz)*.46);
  const r=((k*37+l*71)%251+251)%251;
  return (r*r+31*r+97)%251/251
}
export function registerGlazing(mesh,collect=false){
  const geo=mesh.geometry;
  if(geo.userData.preparedGlazing)return mesh;
  const {position,uv,tile}=geo.attributes;
  const p=position.array,st=uv.array,t=tile.array;
  const lights=[];
  const add=(a,h,seed,blinds)=>{
    if(seed<.58||h<.62||h>5.5)return;
    const dx=p[a+3]-p[a],dz=p[a+5]-p[a+2],width=Math.hypot(dx,dz);
    if(width<.45||width>8)return;
    const drop=blinds?.124+.789*((seed*9.173)%1)**2:0;
    lights.push({x:p[a]+dx*.5,y:p[a+1]+h*(1.-drop),z:p[a+2]+dz*.5,
      nx:-dz/width,nz:dx/width,width,h:h*(1.-drop),top:p[a+1]+h+.2,seed})
  };
  let data;
  for(let i=0;i<=t.length-4;i++){
    const id=Math.round(t[i]);
    if(collect&&id>=100&&t[i]-id>.2&&t[i+3]===t[i]){
      const a=i*3,dx=p[a+3]-p[a],dz=p[a+5]-p[a+2],w=Math.hypot(dx,dz);
      const style=(id-100)%4,depth=style>1?.219:id<132?.186:.164;
      if(w>.45){
        const nx=-dz/w,nz=dx/w;
        add(a,p[a+10]-p[a+1],baySeed(Math.floor(st[2*i]),Math.floor(st[2*i+1]),
          nx,nz,p[a]+nx*depth,p[a+2]+nz*depth),true)
      }
      i+=3;continue
    }
    if(id!==-1&&id!==-13&&id!==-14&&id!==-26)continue;
    if(t[i+3]!==t[i]||st[2*i]>0||st[2*i]%roomStride!==0||st[2*i+1]!==0||
      st[2*i+3]!==0||st[2*i+6]!==st[2*i]||st[2*i+7]===0)continue;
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
    if(collect&&t[i]===id)add(a,h,seed/255,id===-13);
    const offset=i*4;
    for(let j=offset;j<offset+16;j+=4){data[j+2]=seed;data[j+3]=height}
    data[offset+4]=data[offset+8]=data[offset+9]=data[offset+13]=255;
    i+=3;
  }
  if(collect)mesh.userData.apertures=lights;
  if(data)geo.setAttribute('opening',new BufferAttribute(data,4,true));
  return mesh
}
export function apertureVertex(vertex){
  // Derivatives of world X/Z lose precision near a pane hundreds of metres
  // from the origin. Project relative to the eye at the vertices instead.
  // This varying is unused (and can be discarded) in the far and ray passes.
  return 'attribute vec4 opening;\nvarying vec4 vOpening;\nvarying float vPaneAxis;\n'+
    vertex.replace('vTile=tile;',`
      vOpening=opening;vTile=tile;
      vec3 paneN=mat3(modelMatrix)*normal;
      vec2 paneOffset=(modelMatrix*vec4(position,1.)).xz-cameraPosition.xz;
      vPaneAxis=dot(paneOffset,vec2(paneN.z,-paneN.x));
    `)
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
float openingSeed(vec2 cell,vec3 n,vec3 p){
  // Include the position of the wall, preventing duplicated shade patterns
  // at parallel fronts with the same window count.
  // A quarter-tagged lower pane sits behind the nominal wall. Undo that
  // offset before hashing so the detailed and flat geometry agree.
  float inset=step(100.,vTile)*step(.15,fract(vTile+.031));
  float style=mod(floor(vTile+.5)-100.,4.);
  float depth=style>1.5?.219:vTile<132.?.186:.164;
  vec2 key=cell+floor(n.xz*73.+.5)+floor((dot(n,p)+inset*depth)*.46);
  if(vTile<100.)return hash12(key);
  float r=mod(dot(key,vec2(37.,71.)),251.);
  return mod(r*r+31.*r+97.,251.)/251.;
}
${windowLOD}
`;

// Keep the reflective pass and its visible window on the same bent pane.
export const paneField=windowField+`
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

// Opening extents match the four measured sash rectangles in objects.webp.
// The first two storeys can be real holes in a wall. The same coordinates
// then describe only the glass and joinery at the back of the recess.
bool windowFrame(float style,vec3 n,vec3 V,out vec2 q,out float height,out float shade,out vec4 paint){
  vec4 rect=openingRect(style);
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
        bool side=delta.x<delta.y;
        vec3 sideNormal=side?vec3(axis.x,0.,axis.y):vec3(0.,-1.,0.);
        sideNormal*=sign(.5-(side?q.x:q.y));
        float falloff=smoothstep(0.,.056,-rim/rect.z);
        vec3 tone=side?(vTile<132.?vec3(.473,.259,.186):vec3(.53,.497,.424)):vec3(.394,.376,.336);
        if(!side&&q.y>1.)tone=vec3(.692,.666,.598);
        paint=vec4(litAt(tone,sideNormal,.418+.406*falloff,vP)*(.788+.213*falloff),1.);
        return true;
      }
    }
    float front=dot(sun,n);
    vec2 fromSun=q+depth*vec2(dot(sun.xz,axis),-sun.y)/(max(.117,front)*spans);
    vec2 margin=min(fromSun,1.-fromSun)*rect.zw;
    float shadow=1.-smoothstep(-aa,aa,min(margin.x,margin.y));
    shade-=.286*shadow*smoothstep(0.,.268,front);
  }
  float width=style<1.5?2.41:3.018;
  float flange=style<1.5?10.18:8.147;
  vec3 trim=style<1.5?vec3(.793,.759,.691):vec3(.166,.184,.182);
  float edge=1.-smoothstep(flange-aa,flange+aa,rim);
  if(edge>.99){
    vec3 seal=mix(vec3(.093,.098,.101),trim,smoothstep(2.,4.+aa*.46,rim));
    seal*=.768+.239*smoothstep(3.,7.,rim);
    paint=vec4(litAt(seal,n,frameExposure(vP,n,1.,.78),vP)*shade,1.);
    return true;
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
  shade*=.769+.231*smoothstep(.029,.147,q.y);
  shade*=.791+.209*smoothstep(8.,23.,rim);
  paint=vec4(litAt(trim,n,frameExposure(vP,n,bar,.74),vP)*(.832+.23*smoothstep(0.,width+.61,d)),bar);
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
    seed=openingSeed(floor(vUv),n,vP);
    blind=style>2.5?0.:1.;
  }else{
    height=vOpening.w*(255./32.);
    seed=height>.01?vOpening.z:.451;
    blind=id==-13.?1.:0.;
    shape=height>.01?vec2(vOpening.x,1.-vOpening.y):vec2(.5);
  }
  return true;
}
`;

import {officeRoom} from './office-room.js';
export const glazingShader=paneField+officeRoom+campusRooms+`
varying float vPaneAxis;
vec3 glassColor(vec3 n,vec3 V,vec2 uv,float seed,float detail,float height,float blinds,inout float lamp){
  vec2 pane,axis=vec2(n.z,-n.x);
  vec2 p=vec2(dot(vP.xz,axis),vP.y);
  vec3 smudge;float registerPane=step(.051,height);
  vec3 normal=paneNormal(n,uv,seed,height,pane,smudge);
  vec3 outside=reflection(normal,V,detail);
  float facing=sat(abs(dot(n,V)));
  vec2 slope=vec2(dot(V.xz,axis),V.y)/max(.122,facing);
  float style=vTile<0.?max(0.,-floor((vUv.x+.01)/${roomStride}.)):0.;
  bool hall=style>0.&&registerPane>.5;
  float sharedLight=hall&&style!=8.?1.:0.;
  float schedule=mix(seed,.83,sharedLight);
  vec3 room=roomCard(pane,seed,fwidth(pane),0.);
  float range=distance(cameraPosition,vP);
  float interior=highQuality<.5?1.-smoothstep(12.,34.,range):1.-smoothstep(50.,86.,range);
  // Registered panes use the unwrapped aperture coordinate. Its derivative
  // stays valid even when a pane spans several sash cells.
  float width=clamp(fwidth(vPaneAxis)/max(.000001,fwidth(uv.x)),.39,7.98);
  if(interior>0.&&abs(n.y)<.267){
    vec3 inside=vec3(0.);
    // A perspective-interpolated tile number can be one ulp off even
    // across a constant quad. Decode the material before testing it.
    float id=floor(vTile+.5),shop=16.*(vTile-id);
    bool shopfront=shop>.5&&id<0.;
    bool fanlight=vP.x>118.61&&vP.x<123.72&&vP.z>103.235&&vP.z<104.246&&vP.y>4.977&&vP.y<7.37;
    bool bespoke=shopfront||fanlight||(id==-1.&&abs(vP.z-39.47)<.14&&abs(vP.x+104.405)<4.778&&
      vP.y>9.525&&vP.y<12.749&&n.z>.986);
    if(hall&&!bespoke){
      inside=campusRoom(style,p,slope,height,pane,seed,range);
      blinds*=style==8.?1.:1.-interior;
      lamp=mix(lamp,roomSchedule(schedule),interior);
    }else{
    float solidRoom=highQuality>1.5&&registerPane>.5&&!bespoke?1.-smoothstep(28.,48.,range):0.;
    if(solidRoom<1.)inside=behindGlass(n,V,pane,height);
    if(solidRoom>0.)inside=mix(inside,furnishedOffice(pane,slope,width,height,seed),solidRoom);
    if(shopfront)inside=serviceBay(inside,n,V,shop);
    else if(id==-1.)inside=vestibuleGlass(inside,n,V);
    }
    room=mix(room,inside,interior);
  }
  // A roller shade hangs inside the sash, not on the reflected sky.
  // Its hem, ladder tapes and individual slats are all attached to
  // the same backing plane, independent of how many panes divide it.
  float blindDepth=(.109+.045*seed)*interior;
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
    room=mix(room,cloth,blind*.96);
  }
  // Two panes of glass over a dark room. Work in approximate linear light
  // here because adding sky and room in display space washes out both.
  // Effective reflection of two air/glass boundaries including internal
  // bounces. The surface normal carries pane bowing at grazing angles.
  float grazing=pow(1.-sat(abs(dot(normal,V))),5.);
  float singleFace=mix(.041+.013*seed,1.,grazing);
  float fresnel=2.*singleFace/(1.+singleFace);
  // Preserve occlusion, parallax and fixture contrast in lit offices.
  // Use transmitted radiance only so the sky cannot light an indoor lamp.
  lamp*=roomTransmission(room,1.-fresnel);
  vec3 tint=mix(vec3(.823,.916,.952),vec3(.886,.909,.937),lowSun());
  // An awning occludes the bright sky above the public counters. Keep
  // true grazing reflections and let the reduction fall off with detail.
  float eave=style==1.||style>=11.?interior*smoothstep(.1,.55,facing):0.;
  vec3 mirror=outside*tint*(1.-.13*eave);
  vec3 col=displayRGB(mix(sceneLinear(room),sceneLinear(mirror),fresnel));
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
bool windowSurface(float id,vec3 n,vec3 V,float detail,out vec3 color,out float lamp){
  lamp=0.;
  vec2 shape;vec4 paint;float height,seed,blind,shade;
  if(!paneOpening(id,n,V,shape,height,seed,blind,shade,paint))return false;
  if(paint.a>.995){color=paint.rgb;return true;}
  // Each real opening has its own threshold, so the dusk transition
  // is staggered and camera motion cannot move a light between windows.
  lamp=roomSchedule(seed)*(1.-paint.a);
  if(id==-15.)lamp=0.;
  vec3 field=vec3(.0);
  if(id!=-15.)field=glassColor(n,V,shape,seed,detail,height,blind,lamp);
  if(id>=0.){
    color=mix(field*shade,paint.rgb,paint.a);
  }else if(id==-1.)color=field*vColor;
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
      // Rounded block edges distort the transmitted room and catch a
      // much softer reflection than the neighbouring flat windows.
      vec3 edgeN=normalize(n+.28*(1.-rim)*(vec3(n.z,0.,-n.x)*(local.x-.5)+vec3(0.,local.y-.5,0.)));
      vec3 outside=filteredSky(reflect(-V,edgeN),2.55+rough.g);
      float f=.076+.72*pow(1.-sat(abs(dot(V,edgeN))),5.);
      field=displayRGB(mix(sceneLinear(field),sceneLinear(outside),f));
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
    lamp*=1.-bar;
    color=mix(field,litAt(frame,n,frameExposure(vP,n,bar,.88),vP),bar*.973);
  }
  return true;
}
`;
