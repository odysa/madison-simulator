import * as T from 'three';
import {bbox,closest} from './geo.js';

// A two-dimensional index of nearby wall segments. Each texel stores a
// local plane and the sill/eaves heights. Intersect the reflected view ray
// with the actual plane, avoiding six-meter steps in reflected rooflines.
// RGBA8 occupies 432 KiB and is shared by all architecture blocks.
export function facadeGrid(world){
  const W=384,H=288,S=6,ox=-1728,oz=-432;
  const data=new Uint8Array(W*H*4),score=new Float32Array(W*H).fill(5.6);
  for(const b of world.buildings){
    const line=b[6][0],[l,t,r,f]=bbox(line);
    const x0=Math.max(0,Math.floor((l-5.6-ox)/S));
    const z0=Math.max(0,Math.floor((t-5.6-oz)/S));
    const x1=Math.min(W-1,Math.floor((r+5.6-ox)/S));
    const z1=Math.min(H-1,Math.floor((f+5.6-oz)/S));
    if(b[4]<3||x0>x1||z0>z1)continue;
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const X=ox+(i+.5)*S,Z=oz+(j+.5)*S;
      const hit=closest(line,X,Z,true),k=i+j*W;
      if(hit.dist>=score[k])continue;
      const normal=hit.angle+Math.PI*.5;
      const distance=(hit.x-X)*Math.cos(normal)+(hit.z-Z)*Math.sin(normal);
      score[k]=hit.dist;
      const warm=b[7]==='brick'||b[0]===37804098||b[0]===37723611;
      data[k*4]=(Math.round(normal*128/Math.PI)+256)%256;
      data[k*4+1]=Math.round(distance*20+128);
      data[k*4+2]=(Math.max(0,Math.min(127,Math.round(b[3]*2)))<<1)+(warm?1:0);
      data[k*4+3]=Math.max(1,Math.min(255,Math.round((b[3]+b[4])*2)))
    }
  }
  const texture=new T.DataTexture(data,W,H);
  texture.needsUpdate=true;
  return texture
}

// Narrow timber and metal glazing bars can be in the shade while the
// reflected sky stays bright. One cached cascade is enough at this scale.
export const sashShadow=`
float frameExposure(vec3 pos,vec3 n,float coverage,float ordinary){
  if(lowSun()<.01||shadeOn<.5||coverage<.052||dot(n,sun)<.015)return ordinary;
  return outsideShadow(pos+n*.166,n);
}`;

export const reflectedFacadeShader=sashShadow+`
uniform sampler2D wallGrid;
// Occupied buildings in the reflection are low-detail proxies. Sky and
// foliage remain continuous when the sight line clears the eaves.
vec3 facingWall(vec3 outdoor,vec3 ray,vec2 horizontal,float detail){
  float slope=ray.y/max(.1,length(ray.xz));
  for(int i=0;i<10;i++){
    if(i>=6&&detail<.42)break;
    float along=6.4+float(i)*6.9;
    vec2 pos=vP.xz+along*horizontal;
    ivec2 cell=ivec2(floor((pos+vec2(1728.,432.))/6.));
    if(cell.x<0||cell.y<0||cell.x>=384||cell.y>=288)break;
    vec4 data=floor(texelFetch(wallGrid,cell,0)*255.+.5);
    if(data.a<.5)continue;
    float turn=data.r*.0245436926;
    vec2 N=vec2(cos(turn),sin(turn));
    float forward=dot(N,horizontal);
    if(abs(forward)<.179)continue;
    vec2 plane=(vec2(cell)+.5)*6.-vec2(1728.,432.)+N*(data.g-128.)*.05;
    float dist=dot(N,plane-vP.xz)/forward;
    if(abs(dist-along)>6.1||dist<3.2)continue;
    float y=vP.y+slope*dist;
    float bottom=floor(data.b*.5)*.5,top=data.a*.5;
    if(y<bottom-.546||y>top+.151)continue;
    float u=dot(vP.xz+dist*horizontal,vec2(N.y,-N.x));
    vec2 uv=vec2(u*.342,(y-bottom)*.259);
    vec2 local=abs(fract(uv)-.5);
    vec2 window=1.-smoothstep(vec2(.155,.249),vec2(.204,.311),local);
    float sunward=dot(N*sign(-forward),sun.xz);
    float recess=hash12(floor(uv));
    vec3 stone=mix(vec3(.62,.515,.394),vec3(.457,.226,.153),mod(data.b,2.));
    stone*=.616+max(0.,sunward)*.39;
    if(lowSun()>.01)stone*=mix(vec3(.916,.927,.962),vec3(1.184,.982,.819),sat(sunward));
    stone*=.826+.096*cos(y*14.)+.058*cos(y*6.58);
    vec3 dark=mix(vec3(.099,.118,.125),vec3(.188,.243,.309),recess);
    vec3 face=mix(stone,dark,window.x*window.y);
    if(abs(top-y-.27)<.16)face*=1.186;
    return mix(outdoor,face,.86*smoothstep(.13,.39,abs(forward))*(1.-.0056*dist));
  }
  return outdoor;
}

// Mask in metres on a plane behind the glass. Independent planes give
// the desk, monitor and backdrop separate parallax even through mullions.
float roomRect(vec2 p,vec2 extent,float aa){
  vec2 d=abs(p)-extent;
  return 1.-smoothstep(-aa,aa,max(d.x,d.y));
}
vec3 roomLayers(vec3 wall,vec2 origin,vec2 slope,float stop,float rise,float aa){
  // Draw back to front, clipping every plane against the room shell.
  vec2 rack=origin+slope*4.25;
  if(stop>4.25){
    float bay=floor(rack.x/3.4);
    float choice=hash12(vec2(bay,floor(rise*2.)));
    rack.x=mod(rack.x,3.4)-1.7;
    float casework=roomRect(rack-vec2(0.,1.12),vec2(1.32,1.12),aa);
    vec3 timber=vec3(.286,.221,.162);
    if(choice<.6){
      vec2 slot=rack*vec2(13.,3.125);
      float book=hash12(floor(slot)+bay);
      float rail=roomRect(vec2(rack.x,(fract(slot.y)-.435)*.32),vec2(1.26,.126),aa);
      float top=smoothstep(.65,.94,fract(slot.y)+.27*book);
      vec3 spines=mix(vec3(.127,.188,.213),vec3(.43,.325,.241),book);
      timber=mix(timber,spines*(1.-.62*top),rail);
    }else{
      float whiteboard=roomRect(rack-vec2(0.,1.58),vec2(1.25,.59),aa);
      timber=mix(timber,vec3(.574,.565,.498),whiteboard);
      casework*=smoothstep(.85-aa,.85+aa,rack.y);
    }
    wall=mix(wall,timber,casework);
  }
  if(stop>2.05){
    vec2 screen=origin+slope*2.05;
    float bay=floor(screen.x/2.54);
    screen.x=mod(screen.x,2.54)-1.27;
    float stand=roomRect(screen-vec2(0.,.89),vec2(.042,.19),aa);
    screen.y-=1.167;
    float housing=roomRect(screen,vec2(.35,.207),aa);
    float panel=roomRect(screen,vec2(.319,.175),aa);
    vec3 color=vec3(.061,.064,.066)+panel*vec3(.097,.172,.211)*(.6+screen.y);
    wall=mix(wall,color,max(stand,housing)*step(.29,hash12(vec2(bay,18.))));
  }
  if(stop>1.57){
    vec2 desk=origin+slope*1.57;
    desk.x=mod(desk.x,2.54)-1.27;
    float top=roomRect(desk-vec2(0.,.78),vec2(1.052,.041),aa);
    float legs=roomRect(vec2(abs(desk.x)-.92,desk.y-.37),vec2(.049,.37),aa);
    wall=mix(wall,vec3(.117,.111,.089),legs);
    wall=mix(wall,vec3(.419,.327,.248),top);
  }
  if(stop>1.36){
    vec2 lamp=origin+slope*1.36;
    lamp.x=mod(lamp.x,5.08)-2.54;
    lamp.y=rise-lamp.y;
    float cord=roomRect(lamp-vec2(0.,.303),vec2(.012,.303),aa);
    float cap=roomRect(lamp-vec2(0.,.653),vec2(.128+.48*(lamp.y-.65),.089),aa);
    float bulb=1.-smoothstep(.067-aa,.073+aa,length(lamp-vec2(0.,.726)));
    wall=mix(wall,vec3(1.22,1.07,.824),bulb);
    wall=mix(wall,vec3(.159,.173,.187),max(cap,cord));
  }
  return wall;
}

// Project the room behind a sheet of glass in real-world meters. Lighting,
// ledges and sill shadows move with the eye across door jambs and mullions.
vec3 behindGlass(vec3 n,vec3 V,vec2 aperture,float openingHeight){
  // The Red Gym fanlight looks into the semicircular entrance vestibule
  // with its warm globe lamps and plaster soffit.
  if(vP.x>118.61&&vP.x<123.72&&vP.z>103.235&&vP.z<104.246&&vP.y>4.977&&vP.y<7.37){
    vec2 at=(vP-V*(1.228/max(.217,V.z))).xy;
    float globe=1.-smoothstep(.133,.183,length(vec2(abs(at.x-121.24)-2.079,at.y-6.492)));
    float trim=smoothstep(.419,.474,abs(fract(at.y*2.07)-.5));
    return vec3(.213,.192,.109)*(1.-.167*trim)+globe*vec3(.857,.759,.513);
  }
  vec2 right=vec2(n.z,-n.x);
  float u=dot(vP.xz,right),h=openingHeight;
  bool whole=h>.046;
  float sill=whole?vP.y-(1.-aperture.y)*h:floor(vP.y/3.966)*3.966+.778;
  float floorY=sill-(h>2.773?.221:.772);
  float rise=whole?h+1.334:3.443;
  // Honor the stepped Terrace, lake gallery and recessed Langdon entrance.
  bool unionArea=vP.x> -46.&&vP.x<69.&&vP.z>6.&&vP.z<100.;
  if(unionArea&&vP.y<9.54){
    floorY=vP.x< -5.?5.47:4.256;
    if(vP.z>93.&&vP.x>4.&&vP.x<22.)floorY=8.588;
    else if(vP.z>92.)floorY=5.211;
    rise=max(3.544,sill+h+.49-floorY);
  }
  vec2 slopes=-vec2(dot(V.xz,right),V.y)/max(.138,abs(dot(V,n)));
  float y=vP.y-floorY;
  // Adjacent windows look into the same room. Its partitions and props
  // are anchored to the facade rather than the random per-window blind.
  float dist=distance(cameraPosition,vP);
  float close=highQuality>1.5?1.-smoothstep(21.,42.,dist):0.;
  vec2 origin=vec2(u,clamp(y,.02,rise-.02));
  float cell=floor(u/6.8);
  float roomSeed=hash12(vec2(cell,floor(floorY+.5)));
  float wallDepth=5.1+1.48*roomSeed;
  vec2 toward=mix(vec2(0.),vec2(6.8,rise),step(vec2(0.),slopes));
  vec2 hit=abs(toward-vec2(mod(u,6.8),origin.y))/max(abs(slopes),vec2(.0001));
  float t=min(min(hit.x,hit.y),wallDepth);
  vec2 p=origin+slopes*t;
  float aa=clamp(.58*length(fwidth(origin+slopes*2.6)),.006,.089);
  vec3 wall=mix(vec3(.302,.294,.257),vec3(.414,.353,.282),roomSeed);
  if(t<wallDepth&&hit.x<hit.y){
    wall*=.64+.39*exp(-t*.55);
    wall*=.59+.41*smoothstep(.075,.142,p.y);
  }else if(t<wallDepth&&slopes.y>0.){
    vec2 fixture=vec2(p.x*.283,t*.441);
    vec2 d=abs(fract(fixture)-.5);
    float lit=roomRect(d,vec2(.164,.054),aa*.46)*smoothstep(.38,1.01,t);
    float on=step(.262,hash12(floor(fixture)));
    wall*=.787+.12*smoothstep(.29,2.21,t);
    wall+=lit*vec3(.856,.795,.656)*mix(.12,1.,on);
  }else if(t<wallDepth){
    float plank=.811+.164*hash12(vec2(floor(p.x*5.05),floor(t*.39)));
    wall=vec3(.246,.175,.118)*plank;
  }else{
    wall*=.85+.15*smoothstep(0.,.36,min(p.y,rise-p.y));
    float door=roomRect(vec2(mod(p.x,6.8)-3.4,p.y-1.063),vec2(.485,1.063),aa);
    wall=mix(wall,vec3(.207,.122,.086),door);
  }
  wall*=.84+.16*smoothstep(.03,.37,min(p.y,rise-p.y)+.17);
  if(close>0.)wall=mix(wall,roomLayers(wall,origin,slopes,t,rise,aa),close);
  return wall;
}
`;
