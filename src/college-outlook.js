import * as T from 'three';
import {hoursGLSL} from './window-hours.js';
import {lakeSky} from './rathskeller-horizon.js';
import {sailMaterial} from './college-sails.js';
import {grounds,posts} from './college-grounds.js';
import {racks} from './college-courtyard.js';
import {pose,floor} from './college-plan.js';

const morning=[.654203,.601815,.458079],evening=[-.863976,.275637,.421389];

// Occlusion from the nearby trees, lamp posts and cycle parking. The
// outdoor shadow map itself stays idle for the entire visit.
function shade(trees,compact){
  const p=compact?2:3,w=216*p,h=184*p;
  const data=new Uint8Array(w*h*4);data.fill(255);
  function cast(x,z,rx,rz,opacity,slot=2,c=1,s=0){
    x=(218+x)*p;z=(56+z)*p;rx*=p;rz*=p;
    const i0=Math.max(0,Math.floor(x-rx-rz)),i1=Math.min(w,Math.ceil(x+rx+rz));
    const j0=Math.max(0,Math.floor(z-rx-rz)),j1=Math.min(h,Math.ceil(z+rx+rz));
    for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
      const a=i+.5-x,b=j+.5-z,k=((a*c+b*s)/rx)**2+((b*c-a*s)/rz)**2;
      if(k>=1)continue;
      const index=(j*w+i)*4+slot;
      data[index]=Math.min(data[index],255*(1-opacity*Math.min(1,(slot===2?1.3:3.21)*(1-k))))
    }
  }
  for(const [x,z,H] of trees){
    for(let j=0;j<2;j++){
      const [a,b,u]=j?evening:morning,d=Math.hypot(a,u);
      cast(x-a*.661*H/b,z-u*.661*H/b,H*(.284+.183*d/b),H*.32,.73,j,a/d,u/d);
      cast(x-a*.136*H/b,z-u*.136*H/b,H*(.063+.143*d/b),H*.019+.16,.65,j,a/d,u/d)
    }
    cast(x,z,.62+H*.084,.62+H*.084,.66)
  }
  for(const [u,v,n,d] of [[-29.13,68.17,2.41,.94],[6.57,40.25,1.36,.671],
    [8.21,40.18,.615,.615],[-7.119,43.198,2.43,4.81]]){
    const {x,z}=pose(u,v);cast(x,z,n,d,.59)
  }
  for(const [u,v,a] of racks){
    const {x,z}=pose(u,v);
    cast(x,z,1.59,1.22,.57,2,Math.cos(a),Math.sin(a));
    for(let j=0;j<2;j++){
      const [dx,y,dz]=j?evening:morning;
      cast(x-.485*dx/y,z-.485*dz/y,1.48+.323*j,1.006,.42,j,Math.cos(a),Math.sin(a))
    }
  }
  for(const x of [-10.371,-4.776,4.764,11.891]){
    const v=pose(x,36.581);cast(v.x,v.z,1.596,1.49,.61)
  }
  // The pool of light under each street lamp after dark.
  for(let i=0;i<w*h;i++){
    const x=(i%w+.5)/p-218,z=(Math.floor(i/w)+.5)/p-56;
    let light=0;
    for(const [a,b] of posts)light+=1/(1+((x-a)**2+(z-b)**2)/11)**1.5;
    data[i*4+3]=255*Math.min(1,light)
  }
  const map=new T.DataTexture(data,w,h);
  map.name='College Library · facing landscape';
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map
}

const vertex=`
attribute vec3 tint;
attribute float tile;
varying vec3 pos,hue,axis;
varying vec2 st;
varying float layer;
void main(){
  pos=position;axis=normal;hue=tint;st=uv;layer=tile;
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
  clip.z=min(clip.z,clip.w*.999997);
  gl_Position=clip;
}`;

const sharedView=hoursGLSL+`
uniform vec3 roomOrigin;
uniform vec2 basis;
uniform float late;
varying vec3 pos,hue;
varying vec2 st;
float sat(float x){return clamp(x,0.,1.);}
vec3 localEye(vec3 p){
  vec3 a=p-roomOrigin;
  return vec3(dot(a.xz,basis),a.y,dot(a.xz,vec2(-basis.y,basis.x)));
}
// Keep overhanging branch tips, especially the maples on Park Street,
// behind the actual plane of each projecting bank of windows.
bool within(vec3 p){
  if(p.y<-.034||p.y>7.44)return false;
  if(p.z<.39||p.x>41.58)return false;
  if(p.z<32.46&&p.x> -46.72)return true;
  if(p.z<41.04&&p.x>19.62)return true;
  if(p.z>62.46||p.x> -33.04)return false;
  float limit=p.z<40.52||p.z>51.87&&p.z<59.26?-46.72:-42.42;
  return p.x>limit;
}
vec3 airLight(vec3 color,float dist,vec3 ray){
  vec3 haze=hourAir(mix(vec3(.76,.841,.935),vec3(.894,.791,.668),late),vec3(ray.x,0.,ray.z));
  return mix(color,haze,min(.561,max(0.,dist-16.)*.00178));
}
`;

const land=`
uniform sampler2D specimens;
uniform sampler2D planeShade;
#ifdef HCW_PALETTE
precision highp sampler2DArray;
uniform sampler2DArray palette;
#endif
varying vec3 axis;
varying float layer;

float facing(vec3 p,vec2 l,vec2 h,float height){
  vec2 a=(l-p.xz)/sundir.xz,b=(h-p.xz)/sundir.xz;
  vec2 lo=min(a,b),hi=max(a,b);
  float s=max(.021,max(lo.x,lo.y)),t=min(min(hi.x,hi.y),(height-p.y)/sundir.y);
  return smoothstep(-.085,.296,t-s);
}
vec3 pigment(vec2 p,vec2 cell){
  vec2 pitch=vec2(.25,.5);
  return textureGrad(specimens,(cell+.008+fract(p)*.984)*pitch,dFdx(p)*pitch,dFdy(p)*pitch).rgb-.592;
}
vec3 paving(vec2 at,vec3 dust,float size){
  float d=.5-max(abs(fract(at.x/size)-.5),abs(fract(at.y/size)-.5));
  float joint=1.-smoothstep(.001,.015,d);
  return (1.+.486*dust-.249*joint)*vec3(.757,.734,.676);
}
// The share of a surface that shines by itself after dark.
float lit=0.;
vec3 pane(vec3 n,vec3 view,vec2 count){
  vec2 joint=abs(fract(count)-.5);
  float frame=smoothstep(.442,.489,max(joint.x,joint.y));
  float y=reflect(-view,n).y;
  vec3 blue=mix(vec3(.199,.226,.238),vec3(.49,.574,.642),sat(y+.214));
  lit=(1.-frame)*climate.y;
  return mix(hourPane(blue,floor(count)+floor(pos.xz*.021),fract(count.y)),vec3(.204,.194,.166),frame);
}
vec3 landscape(vec3 p,vec3 grit){
  // Mapped centre lines and widths along the two visible street fronts.
  float park=abs(p.x+48.+.0114*(p.z-22.)+max(23.-p.z,0.)*.181);
  float drive=abs(p.z-81.168-.018*(p.x+104.));
  if(p.x < -148.)drive=p.z<68.?abs(p.x+159.73):abs(length(p.xz-vec2(-148.,68.))-11.92);
  drive=max(drive,29.-p.z);
  park=max(park,9.-p.z);
  float road=min(park,drive);
  vec3 asphalt=vec3(.374,.374,.38)*(1.+grit*.531);
  if(road<4.11){
    float mark=1.-smoothstep(.034,.127,abs(road-.125));
    return mix(asphalt,vec3(.956,.761,.411),mark);
  }
  if(p.z>6.&&p.z<11.5&&abs(p.x+48.)<7.9)return asphalt;
  if(road<5.96||p.x> -53.&&p.x < -36.&&p.z>6.&&p.z<93.)
    return paving(p.xz,grit,1.627);
  if(p.z<1.4&&p.x> -134.&&p.x< -61.){
    // Howard Temin Path along the water, the taper by the service
    // drive and the narrower paved walk leading down from Park Street.
    float shore=abs(p.z+20.4-.242*(p.x+72.6));
    float service=p.x> -91.?abs(p.z+6.-.017*(p.x+91.)):
      abs(p.z+10.9-.824*(p.x+99.2))*.773;
    float walk=p.x> -90.?abs(p.z+9.88-.026*(p.x+90.)):
      abs(p.z+11.5-.812*(p.x+93.8))*.776;
    if(shore<2.08)return asphalt*vec3(1.19,1.151,1.148);
    if(service<2.33)return asphalt;
    if(walk<1.13&&p.x> -111.)return paving(p.xz,grit,2.323);
    if(abs(p.z-.63)<1.102&&p.x> -86.3)return paving(p.xz,grit,1.69);
  }
  if(p.z< -24.&&p.y<1.21)return vec3(.378,.361,.297)*(1.+grit*.641);
  if(p.z>32.&&p.z<81.&&p.x> -154.&&p.x< -64.&&p.y<11.11)
    return paving(p.xz,grit,1.556);
  if(abs(p.z-4.79-.017*(p.x+86.3))<1.15&&p.x> -146.)return paving(p.xz,grit,2.81);
  vec3 turf=vec3(.462,.542,.271);
  #ifdef HCW_PALETTE
    vec3 moss=texture(palette,vec3(p.xz*.274,0.)).rgb;
    turf=mix(turf,moss*vec3(.69,.778,.536),.672);
  #endif
  return turf*(.811+grit*.667);
}

void main(){
  int k=int(floor(layer+.5));
  vec3 p=localEye(pos);
  if(within(p)||pos.y<-.035)discard;
  vec3 v=normalize(cameraPosition-pos),n=normalize(axis);
  if(dot(v,n)<0.)n=-n;
  vec3 rgb=hue;
  vec2 u=abs(n.y)>.72?pos.xz:vec2(dot(pos.xz,vec2(n.z,-n.x)),pos.y);
  vec3 grain=pigment(u*.421,vec2(1,0));
  if(k==207){
    rgb=landscape(pos,grain);
  }else if(k==200||k==-9||k==-10){
    rgb=paving(p.xz,grain,1.216);
  }else if(k==202||k==-3||k==-36){
    vec2 lines=abs(fract(u/vec2(2.441,1.216))-.5);
    float seam=smoothstep(.492,.499,max(lines.x,lines.y));
    rgb*=1.+grain*.537-.148*seam;
    rgb*=1.+.324*pigment(u*vec2(4.219,.243),vec2(1,0));
  }else if(k==214){
    vec2 wall=vec2(p.x< -50.419?p.z:p.x,p.y);
    vec2 t=wall/vec2(1.211,.483);
    vec3 lime=pigment(wall*vec2(.841,1.03),vec2(1,0));
    t.x+=.5*mod(floor(t.y),2.);
    vec2 edge=(.5-abs(fract(t)-.5))*vec2(1.211,.483);
    float seam=1.-smoothstep(.0025,.008,min(edge.x,edge.y));
    float stone=sin(dot(floor(t),vec2(11.347,17.23)));
    float streak=pigment(wall*vec2(.711,.08),vec2(1,0)).b;
    float damp=smoothstep(.23,1.71,p.y+streak*.737);
    rgb*=1.+.704*lime+.059*stone-.224*seam+.561*streak;
    rgb*=mix(vec3(.563,.613,.439),vec3(.952,.972,.963),damp);
    rgb*=.843+.157*smoothstep(.016,.061,abs(fract(wall.x/3.177)-.5));
  }else if(k==215){
    vec2 l=st*2.-1.;
    l.x+=.179*l.y;
    float t=atan(l.x,l.y+.001);
    float r=.824+.217*cos(3.*t)+.091*cos(7.*t)+.035*sin(t*22.);
    if(length(l)>r)discard;
    float mid=1.-smoothstep(.016,.071,abs(l.x));
    rgb*=1.+.079*l.y+.061*mid+.69*grain;
  }else if(k==216){
    rgb*=1.+.253*cos(pos.y*331.);
  }else if(k==217){
    float width=fwidth(st.y);
    vec2 board=st*vec2(1.,.098);
    #ifdef HCW_PALETTE
      vec3 timber=texture(palette,vec3(board,44.)).rgb;
    #else
      vec3 timber=vec3(.655,.589,.488);
    #endif
    float seams=1.-smoothstep(.012,.033+.46*width,abs(fract(st.y+.5)-.5));
    seams*=1.-smoothstep(.131,.914,width);
    float salt=pigment(st*vec2(.5,.034),vec2(1,0)).r;
    rgb*=timber*(.913+.42*salt-.253*seams);
  }else if(k==203){
    rgb*=1.+1.79*pigment(p.xz*1.868,vec2(3,0));
  }else if(k==204){
    vec2 q=fract(st);
    if(q.x>.26&&q.x<.763&&q.y>.221&&q.y<.823)rgb=pane(n,v,q*vec2(4.,3.));
    else rgb*=1.+grain*.433;
  }else if(k==205||k==18||k==19||k==-1||k<=-13&&k>=-15){
    rgb=pane(n,v,st);
  }else if(k==218){
    // A street lamp, dark by day.
    lit=climate.y;rgb=mix(rgb,vec3(1.,.9,.7),lit);
  }else if(k==212){
    gl_FragColor=vec4(vec3(.994,.969,.901),1.);
    return;
  }else if(k==-38){
    // Barrel-tile ridges and the overlapping lower edges of the
    // Water Science roof. At distance the courses merge into the clay.
    vec3 along=normalize(vec3(n.z,0.,-n.x)+vec3(.000001));
    vec2 q=vec2(dot(pos,along),dot(pos,cross(n,along)))/vec2(.226,.331);
    vec2 aa=fwidth(q),r=fract(q);
    float lap=(1.-smoothstep(.031,.18,r.y))*(1.-smoothstep(.32,.84,aa.y));
    float ridge=(1.-smoothstep(.21,.91,aa.x));
    rgb*=vec3(.424,.46,.481)*(1.+grain*.597-.189*lap-.066*ridge*cos(q.x*6.2831));
    n=normalize(n+.324*ridge*sin(q.x*6.2831)*along);
  }else if(k==13){
    rgb*=vec3(.469,.483,.559)*(1.+grain*.482);
  }else if(k==7||k==-41){
    #ifdef HCW_PALETTE
      rgb*=texture(palette,vec3(u*.464,7.)).rgb*vec3(.953,.864,.799);
    #else
      rgb*=vec3(.711,.495,.371)*(1.+grain*.373);
    #endif
  }else if(k==11){
    float bark=pigment(st*vec2(.71,.61),vec2(1,0)).r;
    rgb*=1.+bark*1.47;
  }
  vec4 shadow=texture2D(planeShade,clamp((pos.xz+vec2(218.,56.))/vec2(216.,184.),0.,1.));
  float exposed=(sundir.x>0.?shadow.r:shadow.g)*hourSun();
  float ambient=1.-.53*(1.-shadow.b);
  if(pos.z> -42.&&pos.y<24.54){
    float hall=facing(pos,vec2(-151.6,6.),vec2(-62.3,39.12),26.12);
    float left=facing(pos,vec2(-152.,38.81),vec2(-116.02,68.67),37.31);
    float right=facing(pos,vec2(-90.38,39.32),vec2(-62.3,55.42),26.42);
    float south=facing(pos,vec2(-113.47,93.86),vec2(-73.5,111.81),32.76);
    float side=facing(pos,vec2(-43.09,12.08),vec2(-10.21,67.5),23.62);
    exposed*=1.-.863*max(side,max(max(hall,south),max(left,right)));
    if(p.z>32.42&&p.z<67.38&&p.x> -11.18&&p.x<17.53&&p.y<11.){
      // Clear central court. Only the gallery attached to the north
      // wall can intercept a sun ray in the opening between the wings.
      float cover=1.-smoothstep(36.6,40.68,p.z);
      float west=1.-smoothstep(-9.312,-6.924,p.x);
      float east=smoothstep(7.533,11.628,p.x-max(0.,p.z-42.83));
      float canopy=p.y<3.823?3.823:8.16;
      vec2 projected=p.xz+sundir.xz*((canopy-p.y)/sundir.y);
      float under=step(p.y,canopy)*(1.-smoothstep(38.19,38.52,projected.y));
      under*=1.-smoothstep(10.86,11.19,abs(projected.x-.82));
      ambient*=1.-.282*max(cover,.641*max(west,east));
      exposed*=1.-.887*under;
    }
  }
  if(p.z>21.&&p.z<69.59&&p.x< -42.284&&p.x> -51.7&&p.y<5.381){
    exposed*=.153+.847*smoothstep(3.32,5.39,p.y);
    ambient*=.848+.152*smoothstep(.611,4.22,p.y);
  }
  vec3 sky=mix(vec3(.674,.711,.777),vec3(.627,.628,.63),late);
  vec3 solar=mix(vec3(.836,.73,.57),vec3(1.038,.685,.409),late);
  float lambert=sat(dot(n,sundir));
  vec3 own=rgb;
  float lamps=shadow.a*(1.-smoothstep(2.5,8.5,pos.y-3.))*(.62+.38*abs(n.y));
  rgb*=sky*(.886+.111*n.y)*ambient+.857*solar*exposed*lambert;
  rgb+=vec3(.034,.043,.057)*ambient;
  rgb+=solar*exposed*.142*pow(max(0.,dot(reflect(-v,n),sundir)),52.);
  rgb*=1.132;
  rgb=min(rgb,vec3(.821))+.179*(1.-exp(min(vec3(0.),(.821-rgb)/.179)));
  rgb=mix(hourSurface(rgb,own,lamps),own,lit);
  gl_FragColor=vec4(airLight(rgb,distance(pos,cameraPosition),-v),1.);
}
`;

const treeVertex=`
attribute vec3 tint;
attribute float tile;
varying vec3 pos,hue;
varying vec2 st;
varying vec4 frame;
varying vec3 lean;
uniform float seconds;
uniform vec3 modelInfo[16];
void main(){
  vec2 delta=cameraPosition.xz-position.xz;
  vec2 front=delta/max(.0001,length(delta)),right=vec2(front.y,-front.x);
  float t=atan(front.x,front.y)*1.27323954+8.;
  float slot=floor(t);
  float angle=slot*.78539816;
  vec2 axis=vec2(cos(angle),-sin(angle));
  vec2 next=vec2(axis.x+axis.y,axis.y-axis.x)*.70710678;
  float nearTree=step(1.,tile);
  vec3 model=modelInfo[int(normal.y+.5)];
  float dx=dot(vec2(normal.z,tile-2.*nearTree),right);
  lean=vec3(dot(model.xy,axis)-dx,dot(model.xy,next)-dx,model.z);
  float cell=mod(normal.y,2.)*8.+mod(slot,8.);
  frame=vec4(cell,7.-floor(normal.y*.5),t-slot,nearTree);
  pos=position;
  pos.xz+=right*normal.x*(2.*uv.x-1.);
  pos.xz+=vec2(.029,.017)*sin(position.x*.38+position.z*.53+seconds*.787)*uv.y;
  st=uv;
  hue=tint;
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  clip.z=min(clip.z,clip.w*.999997);
  gl_Position=clip;
}`;

const foliage=`
uniform sampler2D crowns,planeShade;
varying vec4 frame;
varying vec3 lean;
vec2 twig;
vec4 leaf(vec2 cell,float x){
  vec2 uv=clamp(twig+vec2(x,0.),vec2(.009,.005),vec2(.991,.995)),k=vec2(.0625,.125);
  return textureGrad(crowns,(cell+uv)*k,dFdx(st)*k*.72,dFdy(st)*k*.72);
}
// The street trees stand a few steps from the desks, closer than their
// pictures were made for. Lay pointed leaves over the picture there. Each
// takes the color at its middle. Returns the way to it and its shade.
vec3 single(vec2 p){
  vec2 k=vec2(168.,204.),q=p*k,c=floor(q);
  vec3 best=vec3(0.,0.,.7);
  float top=0.;
  for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){
    vec2 id=c+vec2(i,j);
    float a=hourHash(id),b=hourHash(id+31.7),h=fract(a*7.3+b*3.1);
    vec2 d=q-id-.1-.8*vec2(a,b);
    float t=a*19.+b*7.;
    vec2 e=vec2(d.x*cos(t)+d.y*sin(t),d.y*cos(t)-d.x*sin(t));
    float side=abs(e.y)/max(.001,.46*(1.-e.x*e.x));
    if(abs(e.x)<1.&&side<1.&&h>top){top=h;best=vec3(-d/k,.86+.3*b+.07*sign(e.y)-.1*side);}
  }
  return best;
}
void main(){
  if(within(localEye(pos))||frame.w>.1&&st.y<.216)discard;
  vec2 cell=floor(frame.xy+.5);
  vec2 next=cell+vec2(mod(cell.x,8.)>6.5?-7.:1.,0.);
  float cover=smoothstep(lean.z-.01,lean.z+.33,st.y);
  float extent=1.-abs(st.x*2.-1.);
  vec2 bend=clamp(lean.xy,-.056,.056)*smoothstep(.011,lean.z,st.y)*(1.-.433*cover);
  vec2 offset=bend*smoothstep(.022,.351,extent)+.048*cover*extent*vec2(frame.z,frame.z-1.);
  float close=cover*(1.-smoothstep(.16,.5,fwidth(st.y)*226.));
  float shade=1.;
  twig=st;
  if(close>.01){
    // The trunk and the branches stay as they are. They have little color.
    vec4 bark=leaf(cell,offset.x);
    close*=smoothstep(.13,.23,max(bark.r,max(bark.g,bark.b))-min(bark.r,min(bark.g,bark.b))+max(0.,.15-bark.a)*2.);
    vec3 s=single(st);twig+=s.xy*close;shade=mix(1.,s.z,close);
  }
  vec4 a=leaf(cell,offset.x),b=leaf(next,offset.y);
  float region=.123*sin(dot(st,vec2(31.,14.)))*sin(st.y*27.);
  float f=smoothstep(.179,.821,frame.z+region*cover);
  vec4 texel=mix(a,b,f);
  if(texel.a<.327||extent<.019)discard;
  vec3 rgb=texel.rgb/texel.a;
  rgb*=shade*hue*(.901+.237*smoothstep(.055,.812,st.y));
  float lamps=texture2D(planeShade,clamp((pos.xz+vec2(218.,56.))/vec2(216.,184.),0.,1.)).a*(1.-smoothstep(3.,10.,pos.y-3.));
  rgb=hourSurface(rgb*1.086+vec3(.024,.027,.034),rgb,lamps);
  gl_FragColor=vec4(airLight(rgb,distance(pos,cameraPosition),pos-cameraPosition),1.);
}`;

function layer(parent,name,b,material,order=0){
  if(!b.idx.length)return;
  const obj=b.mesh(material,false);
  obj.name='College Library · '+name;
  obj.renderOrder=order;
  // Some rays are much longer than the indoor depth range. The land
  // and tree shaders limit clip Z without shortening these sightlines.
  obj.frustumCulled=false;
  parent.add(obj);
  return obj
}

// The library is higher up the bank and about 140 m west of the
// Union. Keep the shared lake and sky shader but take the skyline from
// the library's own windows. Bank texture channels store the elevation,
// haze distance and depression angle to the waterline in each bearing.
function skyline(group,world,uniforms){
  const map=lakeSky(group,null,uniforms);
  const dem=world?.backdrop;
  if(!dem||dem.length<213*225)return map;
  const {data,width}=map.image;
  const p=pose(-4.41,1.774),eye=floor+1.461;
  for(let i=0;i<width;i++){
    const angle=((i+.5)/width-.5)*2*Math.PI;
    const u=Math.sin(angle),v=-Math.cos(angle);
    let nearest=Infinity,summit=.0021;
    for(let r=369;r<9600;r+=Math.max(20,.008*r)){
      const x=Math.round((8960+p.x+u*r)/64),z=Math.round((10112+p.z+v*r)/64);
      if(x<0||x>=213||z<0||z>=225)break;
      const h=dem[x+213*z];
      if(h===255)continue;
      if(r<nearest)nearest=r;
      // The raster represents bare earth. Allow a continuous 13 m
      // tree line, in keeping with the campus horizon at the water.
      summit=Math.max(summit,(h+13-eye)/r)
    }
    if(!Number.isFinite(nearest))continue;
    data[4*i]=Math.min(255,Math.round(255*summit/.088496));
    data[4*i+1]=Math.min(255,Math.round(255*nearest/8250));
    data[4*i+2]=Math.min(255,Math.round(255*eye/nearest/.02672))
  }
  map.needsUpdate=true;
  return map
}

export async function outlook(group,world,light,u,compact,owned){
  const crowns=light?.crowns?.uniforms?.crowns;
  const modelInfo=light?.crowns?.uniforms?.modelInfo;
  const {scenery,court,trees,water,trail,cast,start,end}=await grounds(world,compact,!!(crowns?.value&&modelInfo?.value));
  const shadeMap=shade(cast,compact);
  owned.push(shadeMap);
  const uniforms={
    ...u,planeShade:{value:shadeMap},crowns,modelInfo,
    panorama:light?.u?.skyDome,palette:light?.u?.palette
  };
  const program=(name,vertexShader,fragmentShader,extra)=>new T.ShaderMaterial({
    name,uniforms,vertexShader,fragmentShader,side:T.DoubleSide,
    toneMapped:false,...extra
  });
  const buildings=program('View along Park Street',vertex,sharedView+land,
    {defines:uniforms.palette?.value?{HCW_PALETTE:1}:{}});
  const landView=layer(group,'landscape',scenery,buildings);
  layer(group,'court',court,buildings);
  const sailsMesh=layer(group,'sailboats',water,sailMaterial(uniforms));
  if(trees.idx.length)layer(group,'October foliage',trees,
    program('Window foliage',treeVertex,sharedView+foliage),12);
  owned.push(skyline(group,world,uniforms));

  let reflection=null;
  if(!compact&&trail.idx.length){
    reflection=new T.Group();
    reflection.renderOrder=-1;
    group.add(reflection);
    layer(reflection,'reflections',trail,sailMaterial(uniforms,true))
  }
  if(start){
    const geometry=landView.geometry;
    let summer;
    function syncPiers(){
      const frozen=!!world.lakeFrozen;
      if(sailsMesh)sailsMesh.visible=!frozen;
      if(reflection)reflection.visible=!frozen;
      if(summer===!!world.summerPiers)return;
      summer=!!world.summerPiers;
      if(summer)geometry.setDrawRange(0,end);
      else geometry.setDrawRange(start,geometry.index.count-start)
    }
    syncPiers();
    return syncPiers
  }
}
