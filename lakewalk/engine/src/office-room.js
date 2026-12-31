// In the aperture frame X points right, Y points up, Z goes into the
// room. The start is just inside the glass. Only the closest positive
// ray hit is visible. A box may hide either fixture or another box.
export const officeRoom=`
struct RoomHit{
  float depth;
  vec3 normal;
  vec3 color;
  float label;
};
void officeBox(vec3 eye,vec3 invRay,vec3 center,vec3 halfSize,vec3 tint,float label,inout RoomHit hit){
  vec3 mid=(center-eye)*invRay,radius=abs(invRay)*halfSize;
  vec3 lo=mid-radius,hi=mid+radius;
  float t=max(max(lo.x,lo.y),lo.z);
  if(t<.001||t>=hit.depth||t>min(min(hi.x,hi.y),hi.z))return;
  vec3 n=t==lo.x?vec3(1.,0.,0.):t==lo.y?vec3(0.,1.,0.):vec3(0.,0.,1.);
  hit=RoomHit(t,-sign(invRay)*n,tint,label);
}
// Four-point Gauss quadrature over a downward-facing rectangle.
// Source cosine, receiver cosine, inverse square falloff and patch area
// keep the diffuse pool local, even when the viewer moves along the wall.
float ceilingPool(vec3 p,vec3 n,vec3 emitter,vec2 extent){
  float sum=0.;
  for(int i=0;i<4;i++){
    vec2 corner=vec2((i%2)==0?-1.:1.,i<2?-1.:1.)*.57735*extent;
    vec3 L=emitter+vec3(corner.x,0.,corner.y)-p;
    float d2=max(.09,dot(L,L));
    sum+=max(0.,dot(n,L))*max(0.,L.y)/(d2*d2);
  }
  return min(1.,sum*extent.x*extent.y);
}
float deskMask(vec2 uv,vec2 halfSize,float aa){
  vec2 d=abs(uv)-halfSize;
  return 1.-smoothstep(-aa,aa,max(d.x,d.y));
}
vec3 furnishedOffice(vec2 pane,vec2 slope,float width,float height,float seed){
  float sill=height>2.773?.22:.77;
  float ceiling=max(2.46,sill+height+.41);
  float halfRoom=max(1.86,width*.5+.39),back=4.1+seed*1.32;
  float flip=fract(seed*7.1)<.5?1.:-1.;
  vec3 eye=vec3((pane.x-.5)*width*flip,sill+(1.-pane.y)*height,0.);
  vec3 ray=vec3(-slope.x*flip,-slope.y,1.);
  vec3 invRay=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))/max(abs(ray),vec3(.00001));
  vec3 farCorner=vec3(ray.x<0.?-halfRoom:halfRoom,ray.y<0.?0.:ceiling,back);
  vec3 exits=(farCorner-eye)*invRay;
  float t=min(min(exits.x,exits.y),back);
  vec3 n=t==exits.x?vec3(1.,0.,0.):t==exits.y?vec3(0.,1.,0.):vec3(0.,0.,1.);
  vec3 plaster=mix(vec3(.324,.31,.291),vec3(.431,.388,.337),seed);
  RoomHit hit=RoomHit(t,-n*sign(invRay),plaster,0.);
  if(hit.normal.y>.5)hit.color=vec3(.243,.243,.221);
  if(hit.normal.y<-.5)hit.color=vec3(.423,.419,.392);

  // Desk, drawer pedestal, second support, monitor, case and trim.
  float shift=(fract(seed*13.7)-.5)*.82;
  vec3 walnut=vec3(.335,.261,.198);
  officeBox(eye,invRay,vec3(shift,.779,1.91),vec3(1.12,.042,.40),walnut*1.23,1.,hit);
  officeBox(eye,invRay,vec3(shift-.817,.37,1.93),vec3(.233,.37,.34),walnut,1.,hit);
  officeBox(eye,invRay,vec3(shift+.97,.37,1.93),vec3(.04,.37,.34),walnut,1.,hit);
  officeBox(eye,invRay,vec3(shift+.34,.91,1.94),vec3(.049,.095,.061),vec3(.087),1.,hit);
  officeBox(eye,invRay,vec3(shift+.34,1.169,1.96),vec3(.36,.21,.039),vec3(.067,.073,.084),2.,hit);
  officeBox(eye,invRay,vec3(-.632,1.072,back-.257),vec3(1.08,1.072,.244),walnut,3.,hit);
  // Desk accessories have real depth in the room, and are too small
  // to resolve at street distances. The same ray also clips their sides.
  float range=length(cameraPosition-vP);
  float fine=1.-smoothstep(7.,16.,range);
  if(fine>0.){
    officeBox(eye,invRay,vec3(shift+.34,.831,1.94),vec3(.157,.01,.11),vec3(.097),6.,hit);
    officeBox(eye,invRay,vec3(shift+.32,.837,1.691),vec3(.223,.016,.077),vec3(.145),7.,hit);
    officeBox(eye,invRay,vec3(shift-.68,.879,1.91),vec3(.182,.058,.14),vec3(.484,.45,.392),8.,hit);
  }
  vec3 fixture=vec3(0.,sill+height+.2,1.6);
  vec2 extent=vec2(max(.45,.31*width),.246);
  officeBox(eye,invRay,fixture,vec3(extent.x,.037,extent.y),vec3(.423,.419,.382),4.,hit);
  officeBox(eye,invRay,vec3(-.632,2.178,back-.49),vec3(1.084,.027,.047),vec3(.376,.354,.304),5.,hit);

  vec3 p=eye+ray*hit.depth;
  vec3 color=hit.color;
  vec2 desk=p.xz-vec2(shift,1.91);
  vec2 surface=abs(hit.normal.y)>.5?p.xz:vec2(abs(hit.normal.x)>.5?p.z:p.x,p.y);
  float aa=clamp(.0008*(range+hit.depth),.0015,.034);
  float grain=0.;
  if(fine>0.){
    float mip=clamp(log2(aa*412.),0.,5.);
    grain=textureLod(palette,vec3(surface*vec2(.69,2.3),37.),mip).g-.5;
    color*=1.+grain*.18*fine;
  }
  if(hit.label==0.){
    // Window bounce and contact at the skirting, cabinet and desktop.
    float side=halfRoom-abs(p.x),rear=back-p.z;
    if(hit.normal.y>.5){
      float ao=deskMask(desk,vec2(1.14,.427),.51);
      color*=1.-.43*ao-.29*deskMask(vec2(p.x+.632,rear),vec2(1.12,.58),.22);
      color*=.67+.33*smoothstep(0.,.24,min(side,rear));
      float daylight=deskMask(p.xz-vec2(p.z*.22,1.),vec2(width*.52,1.87),.29);
      color+=vec3(.115,.109,.094)*daylight*(1.-twilight)*(1.-ao);
    }else if(abs(hit.normal.y)<.5){
      color*=.66+.34*smoothstep(0.,.47,hit.normal.z<-.5?side:rear);
      color*=.57+.43*smoothstep(.094-aa,.094+aa,p.y);
      color*=.8+.25*smoothstep(.2,2.6,p.y);
      if(hit.normal.z<-.5){
        color*=1.-.4*deskMask(p.xy-vec2(-.64,1.),vec2(1.12,1.21),.18);
        vec2 pin=p.xy-vec2(1.127,1.492);
        color=mix(color,vec3(.214,.18,.14),deskMask(pin,vec2(.487,.385),aa));
        color=mix(color,vec3(.382,.307,.234),deskMask(pin,vec2(.465,.362),aa));
        vec2 paper=pin-vec2(-.123,.035);
        paper.x+=.095*paper.y;
        color=mix(color,vec3(.581,.558,.499),deskMask(paper,vec2(.163,.225),aa));
        color=mix(color,vec3(.416,.467,.461),deskMask(pin-vec2(.204,-.076),vec2(.123,.148),aa));
      }
    }
  }else if(hit.label==1.){
    if(p.y>.736){
      float rim=min(1.12-abs(desk.x),.4-abs(desk.y));
      float trim=hit.normal.y>.5?rim:.821-p.y;
      color*=.89+.11*smoothstep(.008,.018,trim);
      color+=vec3(.115,.104,.091)*(1.-smoothstep(.001,.009+aa,trim));
      color*=1.+fine*.27*grain;
      if(hit.normal.y>.5){
        color*=1.-.52*deskMask(desk-vec2(.34,.03),vec2(.181,.123),.067)
          -.35*deskMask(desk-vec2(-.68,0.),vec2(.19,.15),.043);
      }
    }else if(hit.normal.z<-.5&&desk.x<-.55){
      vec2 drawer=vec2(desk.x+.817,mod(p.y,.244)-.122);
      color*=.37+.63*deskMask(drawer,vec2(.224,.114),aa);
      color*=.56+.44*smoothstep(0.,.14,.74-p.y);
      color=mix(color,vec3(.088),deskMask(drawer-vec2(0.,.043),vec2(.084,.021),aa));
      color+=.372*deskMask(drawer-vec2(0.,.052),vec2(.079,.008),aa);
    }
  }else if(hit.label==3.&&hit.normal.z<-.5){
    float row=p.y*2.798;
    float slot=(p.x+1.712)*(14.+3.*hash12(vec2(floor(row),seed)))+floor(row)*.37;
    float code=hash12(vec2(floor(slot),floor(row))+seed);
    vec2 uv=fract(vec2(slot,row));
    float top=.64+.306*fract(code*8.2);
    float book=smoothstep(.089,.117,uv.y)*(1.-smoothstep(top-.018,top+.018,uv.y));
    vec3 spine=mix(vec3(.132,.181,.183),vec3(.421,.29,.216),code);
    spine=mix(spine,vec3(.507,.468,.385),smoothstep(.68,.9,fract(code*3.7)));
    spine*=.59+.41*smoothstep(.01,.24,min(uv.x,1.-uv.x));
    float band=deskMask(uv-vec2(.5,.248),vec2(.335,.061),.047);
    spine=mix(spine,vec3(.58,.55,.462),band*fine*.81);
    spine*=.79+.21*smoothstep(.089,.27,uv.y);
    vec3 cavity=mix(walnut*.22,spine,book);
    float divider=abs(fract((p.x+1.712)/.72+.5)-.5);
    color=mix(walnut,cavity,smoothstep(.064,.097,uv.y)*smoothstep(.016,.034,divider));
    color+=.084*(1.-smoothstep(.003,.032,abs(uv.y-.082)));
  }else if(hit.label==2.&&hit.normal.z<-.5){
    vec2 screen=p.xy-vec2(shift+.34,1.178);
    vec3 lcd=mix(vec3(.068,.101,.118),vec3(.19,.239,.264),smoothstep(-.22,.18,screen.y-screen.x*.31));
    lcd+=.082*deskMask(screen-vec2(.195,.08),vec2(.071,.33),.052);
    color=mix(color,lcd,deskMask(screen,vec2(.343,.185),aa));
    color+=vec3(.127,.484,.342)*deskMask(screen-vec2(.316,-.202),vec2(.006,.003),aa);
  }else if(hit.label>=6.){
    if(hit.label==7.&&hit.normal.y>.5){
      vec2 key=abs(fract((desk-vec2(.32,-.219))*vec2(37.,42.))-.5);
      color+=.093*deskMask(key,vec2(.402),.117);
    }else if(hit.label==8.){
      color*=.91+.09*grain;
      if(hit.normal.y<.5)color*=.43+.57*smoothstep(.013,.024,mod(p.y-.821,.039));
      else color=vec3(.198,.255,.263);
    }
    color=mix(walnut*1.23,color,fine);
  }
  float light=roomSchedule(seed);
  float pool=ceilingPool(p,hit.normal,fixture,extent);
  float edge=min(halfRoom-abs(p.x),min(p.y,ceiling-p.y));
  float contact=.803+.197*smoothstep(0.,.264,edge);
  color*=.814+.237*exp(-p.z*.49)+.153*(1.-twilight)*smoothstep(.12,1.23,halfRoom-abs(p.x));
  color*=contact*(.91+.165*hit.normal.y+.167*max(0.,-hit.normal.z));
  color*=1.+light*vec3(1.392,1.154,.86)*sqrt(pool);
  if(hit.label==4.&&hit.normal.y<-.5||hit.label==5.&&hit.normal.z<-.5)
    color+=light*vec3(1.16,1.03,.79);
  return color;
}
`;
