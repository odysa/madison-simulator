import * as T from 'three';
import {reflectionPixels} from './illumination-kernel.js';
import {nativeKernels} from './walk-bridge.js';
import {hamelGlass} from './hamel-glass.js';

// Align both textures with the original 6 m cells. The campus raster
// ends at x = 768, but the North Henry Street extension reaches 1024.
export const reflectionMap={W:771,H:516,S:6,ox:-3594,oz:-1800};
const {W,H,S,ox,oz}=reflectionMap;

// A sparse grid of the actual nearby tree positions keeps reflections fixed
// to the landscape as the camera walks past the glass. Render targets and
// mirrored scene draws are unnecessary. The leaf masks are already loaded.
export function reflectionGrid(world,wasm=nativeKernels('reflections')){
  const pixels=reflectionPixels(wasm,world,reflectionMap,true);
  if(pixels){
    const t=new T.DataTexture(pixels,W,H,T.RGBAFormat,T.HalfFloatType);
    t.needsUpdate=true;
    return t
  }
  const data=new Uint16Array(W*H*4),score=new Float32Array(W*H).fill(1e7);
  const half=T.DataUtils.toHalfFloat;
  for(const [x,z,h,evergreen] of world.trees){
    if(x<ox||x>=ox+W*S||z<oz||z>=oz+H*S||h<2.25)continue;
    const gx=(x-ox)/S-.5,gz=(z-oz)/S-.5,k=Math.round(gx),l=Math.round(gz);
    const y=half(world.altitude(x,z)),height=half(evergreen?-h:h),r=h>16?2:1;
    for(let i=Math.max(0,k-r);i<=Math.min(W-1,k+r);i++){
      for(let j=Math.max(0,l-r);j<=Math.min(H-1,l+r);j++){
        const cell=i+j*W,d=((gx-i)**2+(gz-j)**2)/(h+5);
        if(d>=score[cell])continue;
        score[cell]=d;
        const n=cell*4;
        // Offset from the cell center. An absolute half-float coordinate
        // in the west of the map would jump two metres between values.
        data[n]=half(x-(ox+(i+.5)*S));data[n+1]=y;
        data[n+2]=half(z-(oz+(j+.5)*S));data[n+3]=height
      }
    }
  }
  const t=new T.DataTexture(data,W,H,T.RGBAFormat,T.HalfFloatType);
  t.needsUpdate=true;
  return t
}

// A cell stores a wall plane and the floor and eave heights. Only
// visit cells close to each segment. Scanning whole building rectangles
// repeatedly tested every edge of the stadium against its empty center.
// Traffic shares these two textures with buildings (4.55 MiB total).
export function facadeGrid(world,wasm=nativeKernels('reflections')){
  const pixels=reflectionPixels(wasm,world,reflectionMap,false);
  if(pixels){
    const t=new T.DataTexture(pixels,W,H);
    t.needsUpdate=true;
    return t
  }
  const data=new Uint8Array(W*H*4),reach=Math.fround(5.6);
  // At a shared corner a tie belongs to the first segment. Rounding
  // squared distances to float32 can flip the wall normal by 90°.
  const best=new Float64Array(W*H).fill(reach*reach);
  const left=ox+.5*S,top=oz+.5*S;
  for(const b of world.buildings){
    if(b[4]<3)continue;
    const line=b[6][0];
    const warm=b[7]==='brick'||b[0]===37804098||b[0]===37723611;
    const base=(Math.max(0,Math.min(127,Math.round(b[3]*2)))<<1)+(warm?1:0);
    const eaves=Math.max(1,Math.min(255,Math.round((b[3]+b[4])*2)));
    for(let p=0,q=line.length-2;p<line.length;q=p,p+=2){
      const x=line[q],z=line[q+1],u=line[p],v=line[p+1];
      const x0=Math.max(0,Math.ceil((Math.min(x,u)-reach-left)/S));
      const z0=Math.max(0,Math.ceil((Math.min(z,v)-reach-top)/S));
      const x1=Math.min(W-1,Math.floor((Math.max(x,u)+reach-left)/S));
      const z1=Math.min(H-1,Math.floor((Math.max(z,v)+reach-top)/S));
      if(x0>x1||z0>z1)continue;
      const dx=u-x,dz=v-z,len2=dx*dx+dz*dz;
      if(!len2)continue;
      const normal=Math.atan2(dz,dx)+Math.PI*.5;
      const angle=Math.round(normal*128/Math.PI),nx=Math.cos(normal),nz=Math.sin(normal);
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
        const X=left+i*S,Z=top+j*S,k=j*W+i;
        const f=Math.min(1,Math.max(0,((X-x)*dx+(Z-z)*dz)/len2));
        const a=x+f*dx-X,c=z+f*dz-Z,d=a*a+c*c;
        if(d>=best[k])continue;
        best[k]=d;
        data[4*k]=angle&255;
        data[4*k+1]=Math.round(128+20*(a*nx+c*nz));
        data[4*k+2]=base;
        data[4*k+3]=eaves
      }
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
uniform sampler2D wallGrid,treeGrid;
const vec2 reflectionOrigin=vec2(${ox}.,${oz}.);
ivec2 reflectionCell(vec2 p){
  return ivec2(floor((p-reflectionOrigin)/${S}.));
}
bool outsideReflection(ivec2 c){
  return c.x<0||c.y<0||c.x>=${W}||c.y>=${H};
}
vec2 reflectionCenter(ivec2 c){
  return (vec2(c)+.5)*${S}.+reflectionOrigin;
}
vec4 treeInCell(ivec2 c){
  vec4 tree=texelFetch(treeGrid,c,0);
  tree.xz+=reflectionCenter(c);
  return tree;
}
// Occupied buildings in the reflection are low-detail proxies. Sky and
// foliage remain continuous when the sight line clears the eaves.
vec3 facingWall(vec3 outdoor,vec3 ray,vec2 horizontal,float detail){
  float slope=ray.y/max(.1,length(ray.xz));
  for(int i=0;i<10;i++){
    if(i>=6&&detail<.42)break;
    float along=6.4+float(i)*6.9;
    vec2 pos=vP.xz+along*horizontal;
    ivec2 cell=reflectionCell(pos);
    if(outsideReflection(cell))break;
    vec4 data=floor(texelFetch(wallGrid,cell,0)*255.+.5);
    if(data.a<.5)continue;
    float turn=data.r*.0245436926;
    vec2 N=vec2(cos(turn),sin(turn));
    float forward=dot(N,horizontal);
    if(abs(forward)<.179)continue;
    vec2 plane=reflectionCenter(cell)+N*(data.g-128.)*.05;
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

${hamelGlass}
// Project the room behind a sheet of glass in real-world meters. Lighting,
// ledges and sill shadows move with the eye across door jambs and mullions.
vec3 behindGlass(vec3 n,vec3 V,vec3 base,float seed,vec2 aperture,float openingHeight){
  if(n.z>.995&&vP.z>399.78&&vP.z<401.315&&vP.x>147.42&&vP.x<180.72&&vP.y>5.67&&vP.y<14.89)
    return musicLobby(n,V);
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
  float wallDepth=5.86+1.81*seed;
  float reach=slopes.y>.0002?(rise-y)/slopes.y:slopes.y<-.0002?-y/slopes.y:wallDepth;
  float t=clamp(reach,.117,wallDepth);
  vec2 p=vec2(u,y)+slopes*t;
  if(t<wallDepth&&slopes.y>.003){
    // Recessed linear fixtures in rows set back from the exterior glazing.
    // The same world u on adjacent lights gives one continuous ceiling.
    vec2 soffit=vec2(p.x*.856,t*1.612);
    vec2 gap=abs(fract(soffit+.5)-.5);
    float shadow=1.-smoothstep(.0,.026+.4*fwidth(soffit.y),min(gap.x,gap.y));
    vec2 fixture=vec2(p.x*.283,t*.441);
    vec2 d=abs(fract(fixture)-.5),aa=clamp(fwidth(fixture),.002,.115);
    vec2 light=1.-smoothstep(vec2(.139,.041)-aa,vec2(.174,.067)+aa,d);
    float on=step(.262,hash12(floor(fixture)));
    float lit=light.x*light.y*mix(.142,1.,on)*smoothstep(.38,1.01,t);
    vec3 ceiling=mix(vec3(.124,.127,.118),vec3(.225,.211,.186),seed);
    ceiling*=.91+.079*smoothstep(.29,2.21,t)-.11*shadow;
    return ceiling+lit*vec3(.614,.533,.392)*(.68+.288*seed);
  }
  if(t<wallDepth&&slopes.y<-.003){
    float plank=.811+.164*hash12(vec2(floor(p.x*5.05),floor(t*.39)));
    return vec3(.154,.112,.074)*plank;
  }
  // A service counter or low desk in front of the rear wall. Corners and
  // shelves recede together and are attenuated by the exterior reflection.
  float front=2.424+seed*.937;
  vec2 work=vec2(u,y)+slopes*front;
  float edge=1.-smoothstep(.393,.438,abs(fract(work.x*.334)-.5));
  float cabinet=(1.-smoothstep(.826,.861,work.y))*edge;
  float shelf=1.-smoothstep(.022,.055,abs(work.y-.831));
  float grain=hash12(floor(vec2(p.x*.724,p.y*3.138)));
  vec2 panel=abs(fract(vec2(p.x*.378,p.y*.269))-.5);
  float post=smoothstep(.446,.467,panel.x);
  vec3 wall=mix(base,vec3(.221,.188,.129),.204+.161*grain);
  wall*=1.-.371*post;
  if(seed<.376){
    // A shallow shelf bay on part of the back wall.
    float books=hash12(floor(vec2(p.x*13.,p.y*3.131)));
    float rail=1.-smoothstep(.021,.087,fract(p.y*3.131));
    float bay=1.-smoothstep(.293,.334,panel.x);
    vec3 spines=mix(vec3(.094,.073,.061),vec3(.156,.164,.163),books);
    wall=mix(wall,spines*(1.-.293*rail),bay);
  }
  vec3 wood=vec3(.176,.123,.081)*(.849+.139*sin(work.x*9.3));
  return mix(wall,wood,cabinet)+vec3(.089,.071,.056)*shelf*edge;
}
`;
