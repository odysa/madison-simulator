// Outdoor proxies seen through the glass use the same seat inventory,
// sky and tree atlas as the campus. They never borrow the shadow camera,
// outdoor render targets or the lifetime of any outdoor scene object.
import * as T from 'three';
import {stampProfile} from './stamp.js';
import {lakeSky} from './rathskeller-horizon.js';
import {promenade} from './rathskeller-plaza.js';
import {parkMask} from './rathskeller-park.js';

const sunrise=[.654203,.601815,.458079];
const sundown=[-.86397629,.27563736,.42138939];

// Sun and contact masks for the terrace furniture. One orthographic
// projection for each time of day, both evaluated at room construction.
function casts(trees,sets,compact,areas){
  const hz=compact?4:8,w=160*hz,h=76*hz;
  const a=new Uint8Array(w*h*4);a.fill(255);
  if(areas)parkMask(a,w,h,hz,areas);
  function ellipse(x,z,u,v,c,s,depth,slot=2){
    x=(x+25)*hz;z*=hz;
    u*=hz;v*=hz;
    const X=Math.abs(u*c)+Math.abs(v*s),Z=Math.abs(u*s)+Math.abs(v*c);
    const i0=Math.max(0,Math.floor(x-X)),i1=Math.min(w-1,Math.ceil(x+X));
    const j0=Math.max(0,Math.floor(z-Z)),j1=Math.min(h-1,Math.ceil(z+Z));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const p=i+.5-x,q=j+.5-z;
      const d=((p*c+q*s)/u)**2+((p*s-q*c)/v)**2;
      if(d>1)continue;
      const k=4*(j*w+i)+slot;
      a[k]=Math.min(a[k],255*(1-depth*Math.min(1,(1-d)*(slot===2?1.37:3.93))))
    }
  }
  for(let i=0;i<2;i++){
    const [x,y,z]=i?sundown:sunrise;
    const dx=x/y,dz=z/y,r=Math.hypot(dx,dz),c=dx/r,s=dz/r;
    for(const [u,v,h] of trees){
      if(u< -38||u>122||v>87)continue;
      const mid=.64*h;
      ellipse(u-dx*mid,v-dz*mid,h*(.282+.184*r),h*.291,c,s,.61,i);
      ellipse(u-dx*h*.186,v-dz*h*.186,.28+h*r*.241,.143+h*.012,c,s,.72,i);
      if(!i)ellipse(u,v,.39+h*.039,.39+h*.039,1,0,.68)
    }
    for(const {x:u,z:v,seats} of sets){
      ellipse(u-.767*dx,v-.767*dz,.532,.532,1,0,.72,i);
      if(!i)ellipse(u,v,.82,.82,1,0,.579);
      for(const [m,n] of seats){
        ellipse(m-.532*dx,n-.532*dz,.287+.043*r,.241,c,s,.633,i);
        if(!i)ellipse(m,n,.381,.381,1,0,.433)
      }
    }
  }
  const texture=new T.DataTexture(a,w,h);
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture
}

const groundVertex=`
attribute vec3 tint;
attribute float tile;
varying vec3 p,normalWS,base;
varying vec2 q;
varying float layer;
void main(){
  p=position;normalWS=normal;base=tint;q=uv;layer=tile;
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
  clip.z=min(clip.z,clip.w*.999997);
  gl_Position=clip;
}`;

const groundFragment=stampProfile+`
#ifdef INN_GARDEN
precision highp sampler2DArray;
uniform sampler2DArray garden;
#endif
uniform sampler2D specimens;
uniform sampler2D shadowSheet;
uniform vec3 sundir;
uniform float late;
varying vec3 p,normalWS,base;
varying vec2 q;
varying float layer;
float sat(float x){return clamp(x,0.,1.);}
float facing(vec3 p,vec2 a,vec2 b,float top){
  vec2 lo=(a-p.xz)/sundir.xz,hi=(b-p.xz)/sundir.xz;
  vec2 nearEdge=min(lo,hi),farEdge=max(lo,hi);
  float gap=max(max(nearEdge.x,nearEdge.y),.01);
  float limit=min(min(farEdge.x,farEdge.y),(top-p.y)/sundir.y);
  return smoothstep(-.094,.338,limit-gap);
}
vec3 scan(vec2 u,vec2 tile){
  vec2 d=vec2(.25,.5);
  return textureGrad(specimens,(tile+.008+fract(u)*.984)*d,dFdx(u)*d,dFdy(u)*d).rgb;
}
void main(){
  int id=int(floor(layer+.5));
  vec3 col=base;
  vec3 V=normalize(cameraPosition-p),N=normalize(normalWS);
  if(dot(V,N)<0.)N=-N;
  float dist=length(p-cameraPosition);
  vec2 coord=(p.xz+vec2(25.,0.))/vec2(160.,76.);
  vec4 shadows=texture2D(shadowSheet,clamp(coord,vec2(0.),vec2(1.)));
  bool cutout=id>=72&&id<=75||id>=40&&id<=43;
  if(cutout){
    #ifdef INN_GARDEN
      vec4 cut=texture(garden,vec3(q,float(id)),-.48);
      if(cut.a<.334)discard;
      col*=cut.rgb/cut.a;
    #else
      if(length(q-.5)>.429)discard;
    #endif
  }else if(id==30||id==31||id==32){
    if(stampEdge(layer,q,fwidth(q.x))<0.)discard;
  }else if(id>=200&&id<=207){
    vec2 u=p.xz;
    vec3 grime=scan(u*.431,vec2(1,0));
    if(id==207){
      vec3 turf=col*vec3(.559,.633,.386)*(.371+.829*grime);
      vec3 soil=vec3(.257,.198,.114)*(.544+.718*grime);
      vec3 stone=vec3(.767,.718,.625)*(.699+.387*grime);
      float cover=p.x<71.39||p.x>134.97||p.z>75.98?1.:shadows.a;
      col=mix(mix(stone,soil,smoothstep(.09,.39,cover)),turf,smoothstep(.54,.927,cover));
    }else if(id==206){
      vec2 m=fract(q);
      col*=.886+.211*grime;
      if(m.x>.162&&m.x<.91&&m.y>.28&&m.y<.831)col=vec3(.26,.31,.32);
    }else{
      vec2 f=fract(mat2(.997,-.017,.017,.997)*u/1.817);
      vec2 joint=abs(f-.5);
      float line=smoothstep(.491,.498,max(joint.x,joint.y));
      col*=vec3(.847,.816,.763)*(.676+.486*grime)*(1.-.153*line);
    }
  }else if(id==11){
    vec2 u=vec2(q.x*2.,p.y*.318);
    float grain=scan(u,vec2(2,0)).r;
    float stripe=scan(u.yx*vec2(.681,2.32),vec2(0,0)).g;
    col=vec3(.35,.29,.229)*(.072+grain*.931+stripe*.688);
  }else if(id==18||id==19||id<=-13&&id>=-15||id==-1){
    vec2 f=abs(fract(q)-.5);
    vec3 glaze=mix(vec3(.226,.267,.241),vec3(.52,.612,.707),sat(reflect(-V,N).y+.24));
    col=mix(glaze,vec3(.176,.176,.132),smoothstep(.412,.475,max(f.x,f.y)));
  }else if(id<0||id==46){
    float weather=scan(vec2(p.x+p.z,p.y)*.242,vec2(1,0)).g;
    if(id==-33||id==-34||id==-41)col*=vec3(.626,.411,.319);
    if(id==-36||id==-9||id==46)col*=vec3(.843,.824,.796);
    col*=.717+.427*weather;
  }
  vec2 edge=abs(coord-.5);
  float inside=1.-smoothstep(.492,.5,max(edge.x,edge.y));
  float sh=mix(1.,mix(shadows.r,shadows.g,late),inside);
  float ao=1.-(1.-shadows.b)*(.738*inside);
  float direct=max(dot(N,sundir),0.);
  if(cutout)direct=max(.45,direct);
  if(p.y<7.7&&p.z>0.){
    float old=facing(p,vec2(-8.,57.),vec2(28.,79.),19.8);
    float lounge=facing(p,vec2(26.17,39.84),vec2(69.55,54.33),8.493);
    float wing=facing(p,vec2(32.41,51.663),vec2(63.64,68.),19.11);
    float roof=facing(p,vec2(20.567,7.967),vec2(32.125,13.89),8.173);
    float cover=max(max(old,lounge),max(wing,roof));
    sh*=1.-.87*cover;
    if(id==207&&p.x<126.)sh*=.676+.324*smoothstep(.388,.804,scan(p.xz*.087,vec2(1,0)).g);
    sh*=.581+.419*smoothstep(.066,.516,scan(p.xz*.189,vec2(2,0)).r);
  }
  vec3 sun=mix(vec3(.787,.671,.527),vec3(.994,.626,.375),late);
  vec3 air=mix(vec3(.661,.693,.759),vec3(.611,.598,.579),late);
  col*=air*(.852+.134*N.y)+sun*sh*direct;
  col*=ao;
  col+=mix(vec3(.024,.035,.052),vec3(.047,.035,.025),late)+
    sun*.117*pow(max(0.,dot(reflect(-V,N),sundir)),54.)*sh;
  vec3 haze=mix(vec3(.749,.832,.931),vec3(.878,.792,.676),late);
  gl_FragColor=vec4(mix(col*1.117,haze,min(.616,.00149*dist)),1.);
}`;


const crownVertex=`
attribute vec3 tint;
attribute float tile;
varying vec3 anchor,color;
varying vec2 q;
varying vec4 region,warp;
uniform vec3 modelInfo[16];
uniform float seconds;
void main(){
  vec2 u=cameraPosition.xz-position.xz;
  vec2 look=u/max(length(u),.001);
  vec2 across=vec2(look.y,-look.x);
  vec3 p=position;
  float nearStem=step(1.,tile);
  float sway=sin(position.x*.513+seconds*.68+position.z*.321);
  p.xz+=across*(normal.x*(uv.x*2.-1.)+.053*uv.y*sway);
  float direction=atan(look.x,look.y)*1.27323954+8.;
  float field=floor(direction);
  region=vec4(mod(normal.y,2.)*8.+mod(field,8.),7.-floor(normal.y*.5),direction-field,nearStem);
  // The same surveyed blend used outdoors. Register the two images
  // at the tree's first fork, including the actual lean of this trunk.
  vec3 seed=modelInfo[int(normal.y+.5)];
  float actual=dot(vec2(normal.z,tile-2.*nearStem),across);
  vec2 a=vec2(cos(field*.78539816),-sin(field*.78539816));
  vec2 b=vec2(a.x+a.y,a.y-a.x)*.70710678;
  vec2 offset=vec2(dot(seed.xy,a),dot(seed.xy,b))-actual;
  warp=vec4(offset,max(.17,seed.z),actual);
  color=tint;anchor=p;q=uv;
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
  clip.z=min(clip.z,clip.w*.999997);
  gl_Position=clip;
}`;

const crownFragment=`
varying vec3 anchor,color;
varying vec2 q;
varying vec4 region,warp;
uniform sampler2D boughs;
uniform vec3 roomOrigin;
uniform vec2 basis;
uniform float late;
void main(){
  vec3 local=anchor-roomOrigin;
  vec2 off=vec2(dot(basis,local.xz),dot(vec2(-basis.y,basis.x),local.xz));
  if(off.x>14.15&&off.x<55.12&&off.y>-25.56&&off.y< -1.71&&local.y<3.62)discard;
  // Taper gently into the solid lower fork instead of clipping all
  // neighbouring sprays along a horizontal line at shoulder height.
  float split=warp.z;
  float atFork=smoothstep(.014,split,q.y);
  float canopy=smoothstep(split-.012,split+.31,q.y);
  float center=abs(q.x-.5-warp.w*atFork);
  if(region.w>.1&&q.y<split*(.913-2.48*min(.221,center)))discard;
  vec2 cell=floor(region.xy+.5);
  vec2 other=cell+vec2(mod(cell.x,8.)>6.5?-7.:1.,0.);
  vec2 extent=vec2(.0625,.125);
  float spread=1.-abs(q.x*2.-1.);
  vec2 lean=clamp(warp.xy,-.058,.058)*atFork*(1.-.431*canopy)*smoothstep(.023,.341,spread);
  vec2 shift=lean+canopy*spread*.046*vec2(region.z,region.z-1.);
  vec2 lower=vec2(.011,.007),upper=1.-lower;
  vec2 u=clamp(q+vec2(shift.x,0.),lower,upper);
  vec2 v=clamp(q+vec2(shift.y,0.),lower,upper);
  vec4 a=texture2D(boughs,(cell+u)*extent,-.686);
  vec4 b=texture2D(boughs,(other+v)*extent,-.686);
  float t=smoothstep(.178,.822,region.z+.107*canopy*sin(27.*q.y)*sin(38.*q.x));
  vec4 cut=mix(a,b,t);
  if(cut.a<(.269+.146*canopy))discard;
  vec3 hue=color*cut.rgb/max(cut.a,.04);
  hue=mix(vec3(dot(hue,vec3(.24,.68,.08))),hue,.942);
  hue*=.728+.397*q.y;
  hue=mix(hue,vec3(.741,.777,.813),min(.446,.00133*distance(cameraPosition,anchor)));
  gl_FragColor=vec4(hue*1.13+vec3(.031,.039,.046),1.);
}`;

export function windowView(parent,world,light,uniforms,compact){
  const group=new T.Group();
  group.name='Outside the north windows';
  group.renderOrder=10;
  const u={
    ...uniforms,
    sundir:light?.u?.sun||{value:new T.Vector3(...(uniforms.late.value?sundown:sunrise))},
    panorama:light?.u?.skyDome,
    garden:light?.u?.palette,
    boughs:light?.crowns?.uniforms?.crowns,
    modelInfo:light?.crowns?.uniforms?.modelInfo||{value:new Float32Array(48)},
    shadowSheet:{value:null}
  };
  const solids=new T.ShaderMaterial({
    name:'Terrace through windows',uniforms:u,side:T.DoubleSide,toneMapped:false,
    vertexShader:groundVertex,fragmentShader:groundFragment,defines:u.garden?.value?{INN_GARDEN:1}:{}
  });
  const {green,sets,trees}=promenade(group,world,solids,compact);
  const field=lakeSky(group,world,u);
  const shadows=casts(trees,sets,compact,world?.areas);
  u.shadowSheet.value=shadows;
  if(green.idx.length&&u.boughs?.value){
    const leaves=new T.ShaderMaterial({
      name:'Maples through glass',uniforms:u,side:T.DoubleSide,toneMapped:false,
      vertexShader:crownVertex,fragmentShader:crownFragment
    });
    const mesh=green.mesh(leaves,false);
    mesh.name='Terrace maples';
    mesh.renderOrder=12;
    group.add(mesh)
  }
  parent.add(group);
  return [field,shadows]
}
