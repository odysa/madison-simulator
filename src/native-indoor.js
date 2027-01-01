import * as gym from './redgym-plan.js';
import * as union from './rathskeller-plan.js';
import * as college from './college-plan.js';
import {storey,ceiling} from './college-upper-plan.js';

const roomAxes=({angle,origin,floor})=>
  'vec4f('+[origin.x,floor,origin.z,angle].map(n=>n.toFixed(8)).join(',')+')';

// Probe origins, clip boxes and cells in the corresponding six-room bakes.
// Use the original room axes for lookups, independent of the outdoor sun.
export const roomProbeWGSL=`
struct RoomBox { origin:vec3f, lo:vec3f, hi:vec3f, cell:vec2f }
fn roomBox(room:i32,p:vec3f)->RoomBox{
  if(room==0){
    if(p.z< -7.778 && p.y>4.03){
      if(p.x>3.38 && p.z> -27.828 && p.z< -17.96){
        return RoomBox(vec3f(8.681,6.273,-22.894),vec3f(3.38,4.74,-27.66),vec3f(14.4,10.6,-18.),vec2f(1.));
      }
      if(p.z> -18.056){
        return RoomBox(vec3f(.35,6.296,-15.196),vec3f(-3.46,4.74,-18.06),vec3f(3.406,8.66,-7.78),vec2f(0.,1.));
      }
      return RoomBox(vec3f(.081,6.281,-33.158),vec3f(-3.48,4.74,-43.19),vec3f(3.42,15.04,-18.04),vec2f(2.,1.));
    }
    if(p.x>.994){return RoomBox(vec3f(6.434,3.983,-4.047),vec3f(.99,1.8,-7.08),vec3f(8.108,9.79,-1.047),vec2f(1.,0.));}
    if(p.y>4.693){return RoomBox(vec3f(-1.74,6.34,-4.681),vec3f(-4.19,4.74,-7.08),vec3f(.99,9.79,-1.047),vec2f(2.,0.));}
    return RoomBox(vec3f(-5.437,1.62,-4.534),vec3f(-9.31,0.,-7.12),vec3f(.99,4.52,-1.047),vec2f(0.));
  }
  if(room==1){
    if(p.x>14.23 && p.z< -1.73){
      if(p.z< -14.99){return RoomBox(vec3f(34.642,1.52,-20.498),vec3f(14.2,0.,-25.51),vec3f(54.99,3.5,-14.99),vec2f(2.,0.));}
      return RoomBox(vec3f(18.959,1.54,-9.923),vec3f(14.32,0.,-14.99),vec3f(23.696,3.5,-1.73),vec2f(2.,1.));
    }
    if(p.x< -9.02){return RoomBox(vec3f(-13.261,1.54,7.352),vec3f(-17.38,0.,-1.52),vec3f(-9.14,3.6,15.97),vec2f(1.,0.));}
    if(p.z<0.){return RoomBox(vec3f(0.,1.66,-5.142),vec3f(-9.9,0.,-9.7),vec3f(10.89,3.63,.1),vec2f(0.,1.));}
    if(p.x>8.65){return RoomBox(vec3f(11.405,1.54,7.321),vec3f(8.66,0.,0.),vec3f(16.15,3.81,14.14),vec2f(1.));}
    return RoomBox(vec3f(0.,1.52,7.17),vec3f(-8.663,0.,0.),vec3f(8.663,4.27,14.46),vec2f(0.));
  }
  if(p.x>19.54){
    if(p.z<15.79){return RoomBox(vec3f(25.167,1.562,9.356),vec3f(19.62,0.,.39),vec3f(41.58,3.181,15.79),vec2f(2.,0.));}
    return RoomBox(vec3f(33.728,1.582,26.486),vec3f(19.62,0.,15.78),vec3f(41.58,3.181,41.04),vec2f(2.,1.));
  }
  if(p.x< -19.56){
    if(p.z<16.47){return RoomBox(vec3f(-27.87,1.589,4.72),vec3f(-33.21,0.,.39),vec3f(-19.65,3.181,16.43),vec2f(1.));}
    return RoomBox(vec3f(-32.33,1.581,25.313),vec3f(-46.72,0.,16.43),vec3f(-24.25,3.181,62.46),vec2f(0.,1.));
  }
  if(p.z<11.811){return RoomBox(vec3f(.041,1.629,4.682),vec3f(-5.05,0.,.39),vec3f(14.97,3.181,11.81),vec2f(1.,0.));}
  if(p.z>23.){return RoomBox(vec3f(.183,1.594,20.30),vec3f(-4.75,0.,17.54),vec3f(4.75,3.181,32.46),vec2f(0.));}
  return RoomBox(vec3f(.183,1.594,20.30),vec3f(-14.04,0.,9.64),vec3f(15.04,3.181,22.94),vec2f(0.));
}
// The second floor of College Library has one large room, two bays and a lobby.
// Its heights count from its own floor.
fn upperBox(p:vec3f)->RoomBox{
  let top=${ceiling.toFixed(3)};
  if(p.x> -24.25&&p.z>16.43){return RoomBox(vec3f(-20.4,1.6,18.6),vec3f(-24.25,0.,16.43),vec3f(-14.04,top,20.56),vec2f(2.,1.));}
  if(p.x< -42.42){
    if(p.z<12.2){return RoomBox(vec3f(-44.6,1.6,6.4),vec3f(-46.2,0.,4.51),vec3f(-42.42,top,12.2),vec2f(1.));}
    return RoomBox(vec3f(-44.6,1.6,31.9),vec3f(-46.2,0.,23.35),vec3f(-42.42,top,40.52),vec2f(0.,1.));
  }
  if(p.z>34.){return RoomBox(vec3f(-32.4,1.6,42.6),vec3f(-42.42,0.,.39),vec3f(-24.25,top,51.66),vec2f(2.,0.));}
  if(p.z>19.){return RoomBox(vec3f(-33.5,1.6,26.1),vec3f(-42.42,0.,.39),vec3f(-24.25,top,51.66),vec2f(1.,0.));}
  return RoomBox(vec3f(-33.5,1.6,12.4),vec3f(-42.42,0.,.39),vec3f(-19.65,top,51.66),vec2f(0.));
}
fn roomReflection(room:i32,p:vec3f,r:vec3f,lod:f32)->vec3f{
  var box:RoomBox;
  if(room==3){box=upperBox(p);}else{box=roomBox(room,p);}
  let margin=select(p-box.lo,box.hi-p,r>=vec3f(0.));
  let t=max(vec3f(.055),margin)/max(abs(r),vec3f(.0001));
  let d=normalize(p+min(t.x,min(t.y,t.z))*r-box.origin);
  let uv=vec2f(.5)+vec2f(atan2(d.x,d.z),2.*asin(clamp(d.y,-1.,1.)))/6.283185;
  let pad=exp2(ceil(lod))*vec2f(.501/512.,.501/256.);
  let tap=clamp(uv,pad,vec2f(1.)-pad);
  let grid=vec2f(3.,2.);
  var c=textureSampleLevel(roomProbe,clamped,(box.cell+tap)/grid,lod).rgb;
  let seam=min(uv.x,1.-uv.x);
  if(seam<pad.x){
    let west=textureSampleLevel(roomProbe,clamped,(box.cell+vec2f(1.-tap.x,tap.y))/grid,lod).rgb;
    c=mix(west,c,.5+.5*seam/pad.x);
  }
  return c*c*8.;
}
`;
export const indoorWGSL=`
@group(1) @binding(6) var roomLight:texture_2d<f32>;
@group(1) @binding(7) var roomSun:texture_2d<f32>;
@group(1) @binding(8) var roomPrint:texture_2d<f32>;
@group(1) @binding(9) var roomProbe:texture_2d<f32>;
@group(1) @binding(10) var roomFabric:texture_2d<f32>;

${roomProbeWGSL}
fn specimen(q:vec2f,cell:vec2f)->vec3f{
  let s=vec2f(.25,.5);
  let uv=(cell+vec2f(.0078125)+fract(q)*.984375)*s;
  return textureSampleGrad(detailSheet,clamped,uv,dpdx(q)*s*.984375,dpdy(q)*s*.984375).rgb;
}
// Filter in the continuous coordinate system before offsetting courses.
// Otherwise a quad that straddles two courses selects an unrelated mip.
fn roomJoint(t:vec2f,halfWidth:vec2f,span:vec2f)->f32{
  let d=abs(fract(t+.5)-.5);
  let w=max(span,vec2f(.00001));
  let coverage=(1.-smoothstep(halfWidth,halfWidth+w*.648,d))*min(vec2f(1.),2.28*halfWidth/w);
  return max(coverage.x,coverage.y);
}
fn roomMasonry(q:vec2f,c:vec3f,room:i32,k:i32)->vec3f{
  let size=select(select(vec2f(.216,.0746),vec2f(.427,.207),room==1),vec2f(.4064,.2032),room==2);
  var t=q/size;
  let span=fwidth(t);
  t.x+=fract(floor(t.y)*.5);
  let joint=roomJoint(t,vec2f(select(.0038,.0041,room==2))/size,span);
  let face=(campusHash(floor(t))-.5)*(1.-smoothstep(.55,1.74,span.y));
  let pore=specimen(q*select(.91,1.841,room==2),vec2f(1.,0.)).g*1.68874-1.;
  if(room==2){
    return mix(c*(1.009+.054*face+.361*pore),vec3f(.88,.835,.742),.74*joint);
  }
  if(room==1){
    return mix(c*(.98+.201*face+.24*pore),vec3f(.392,.352,.29),.593*joint);
  }
  let painted=k==5;
  let variation=select(.165,.079,painted)*face+select(.353,.174,painted)*pore;
  return c*(1.+variation)*select(vec3f(1.016,1.028,1.076),vec3f(1.006,1.014,1.024),painted)
    *(1.-joint*select(.18,.12,painted));
}
fn gymBoards(q:vec2f,c:vec3f)->vec3f{
  let row=floor(q.y/.0645);
  let seed=campusHash(vec2f(row,.719));
  let len=mix(1.179,2.282,seed);
  let t=vec2f(q.x/len+seed*3.981,q.y/.0645);
  let part=campusHash(floor(t));
  let line=roomJoint(t,vec2f(.00068,.012),fwidth(q)/vec2f(len,.0645));
  let scale=vec2f(.446,1.488);
  let tap=fract((q+vec2f(seed,part)*5.649)*scale);
  let atlasScale=vec2f(.25,.5)*.984375;
  let grain=textureSampleGrad(detailSheet,clamped,vec2f(.501953125,.50390625)+tap*atlasScale,
      dpdx(q)*scale*atlasScale,dpdy(q)*scale*atlasScale).r*1.69-1.;
  return c*vec3f(.983,1.12,1.297)*(1.+1.132*grain)*(1.-.417*line+(seed-.5)*.124+(part-.5)*.148);
}
// What only the second floor of College Library has, as in college-material.js.
fn upperNoise(p:vec2f)->f32{
  var v=fract(p.xyx*vec3f(.1031,.1499,.0731));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z)-.5;
}
fn upperSwatch(q:vec2f,cell:vec2f)->vec3f{return specimen(q,cell)-.59216;}
fn upperSpan(w:vec2f)->f32{return clamp(.55*max(w.x,w.y),.00045,.14);}
// Concrete block, four inches high. Each course shifts by a third.
fn upperMasonry(q:vec2f,c:vec3f)->vec3f{
  let size=vec2f(.3048,.1016);
  var t=q/size;
  let span=fwidth(t);
  t.x+=fract(floor(t.y)/3.);
  let sand=.46*upperSwatch(q*1.841,vec2f(1.,0.))+.62*upperSwatch(q*2.73+.37,vec2f(3.,0.));
  let joint=roomJoint(t,vec2f(.0041)/size,span);
  return mix(c*(1.009+.054*upperNoise(floor(t))+.61*sand),vec3f(.88,.835,.742)*(1.+.219*sand),.74*joint);
}
// Carpet planks of a quarter by one metre with worn streaks and pale teal in
// some of them. One dark teal band crosses the room.
fn upperCarpet(q:vec2f)->vec3f{
  let size=vec2f(1.,.25);
  var t=q/size;
  let aa=upperSpan(fwidth(q));
  t.x+=.5*fract(floor(t.y)*.5)*2.;
  let id=floor(t);
  let f=fract(t);
  let a=upperNoise(id);
  let b=upperNoise(id+17.3);
  let fine=upperSwatch(vec2f(q.x*.43-b*5.,q.y*.83+a),vec2f(1.)).r;
  let pile=upperSwatch(q*2.86,vec2f(2.,0.));
  let broad=upperSwatch(vec2f(q.x*.12+a*7.,q.y*.137+b*3.),vec2f(1.)).r+.3*fine+.24*pile.r;
  let soft=min(.11,.02+5.*aa);
  let worn=smoothstep(-soft,soft,broad+.09*a);
  var c=mix(mix(vec3f(.652,.64,.63),vec3f(.672,.673,.685),b+.5),vec3f(.525,.508,.515),worn);
  let along=select(1.-f.x,f.x,a<0.);
  let teal=smoothstep(-soft,soft,mix(-.16,.03,along)-broad)*step(.03,b);
  c=mix(c,vec3f(.55,.675,.71),.82*teal);
  c=mix(c,mix(vec3f(.30,.44,.49),vec3f(.22,.35,.40),worn),step(abs(q.y-45.),.99)*step(-.36,b));
  let edge=(.5-abs(f-.5))*size;
  let seam=(1.-smoothstep(.0016-aa,.0016+aa,min(edge.x,edge.y)))*min(1.,.0016/aa);
  return c*(1.01+.6*fine+.95*pile)*(1.-.1*seam);
}
// A moulded chair back: round holes above a plain lower band. They close up at a
// distance, where they would only shimmer. Negative w marks a hole.
fn upperMesh(uv:vec2f)->vec2f{
  let tall=step(1.5,uv.x);
  let s=uv-vec2f(2.*tall,0.);
  let size=mix(vec2f(.47,.4),vec2f(.45,.545),tall);
  let u=(s-.5)*size;
  var q=u/vec2f(.0196,.017);
  let w=fwidth(q);
  let far=smoothstep(.34,.72,max(w.x,w.y));
  let low=mix(.2,.47,tall);
  let frame=length(max(abs(u)-.5*size+.045,vec2f(0.)))-.045;
  q.x+=fract(floor(q.y)*.5);
  let hole=frame>0.||(s.y>low&&frame< -.016&&length((fract(q)-.5)*vec2f(1.,.87))<.315*(1.-far));
  return vec2f(1.+.22*far*step(low,s.y),select(1.,-1.,hole));
}
// Plain triangles in five muted colours on the soft seats.
fn upperKites(uv:vec2f)->vec3f{
  let side=.098;
  var q=uv/vec2f(side,side*.866);
  q.x+=.5*q.y;
  let w=fwidth(q);
  let aa=max(w.x,w.y);
  let id=floor(q);
  var f=fract(q);
  let over=step(1.,f.x+f.y);
  f=mix(f,1.-f.yx,over);
  let n=upperNoise(id+over*7.1)+.5;
  var c=vec3f(.86,.82,.74);
  if(n<.17){c=vec3f(.69,.36,.24);}else if(n<.33){c=vec3f(.86,.62,.52);}else if(n<.49){c=vec3f(.53,.69,.75);}
  else if(n<.62){c=vec3f(.23,.42,.45);}else if(n<.75){c=vec3f(.53,.52,.33);}
  let soft=.012+.55*aa;
  let seam=(1.-smoothstep(.025-soft,.025+soft,min(min(f.x,f.y),1.-f.x-f.y)))*min(1.,.05/max(aa,.0001));
  c=mix(mix(c,vec3f(.93,.9,.84),seam),vec3f(.655,.597,.53),smoothstep(.35,.95,aa));
  return c*(1.+.6*upperSwatch(uv*2.57,vec2f(2.,0.)));
}
// Lettering, blinds and reeded glass let a part of the view through.
fn upperSheer(i:Vary,k:i32)->f32{
  if(k==46){return textureSampleBias(pondMirror,clamped,i.uv,-.6).r;}
  if(k==47){
    let rib=.5+.5*cos(i.uv.x*6.28318530718/.0127);
    return .8+.1*(1.-smoothstep(.2,.7,fwidth(i.uv.x/.0127)))*rib;
  }
  let v=normalize(frame.eyeTime.xyz-i.world);
  let cover=saturate(.13+.98*abs(v.y)/max(.05,abs(dot(v,normalize(i.normal)))));
  let x=(i.world.y-${(college.floor+storey).toFixed(4)})/.0215;
  let aa=fwidth(x);
  let slat=1.-smoothstep(.5*cover-aa,.5*cover+aa,abs(fract(x)-.5));
  return mix(slat,cover,smoothstep(.25,.6,aa));
}
// The three additive flame cards overlap. Fade their edges and vary the
// flame height in world space so no flat white rectangles cover the logs.
fn roomFlame(i:Vary)->vec4f{
  let t=frame.eyeTime.w+dot(i.world.xz,vec2f(.12,.27));
  let h=i.uv.y;
  let x=2.*i.uv.x-1.+.081*sin(4.6*t-5.1*h)*h;
  let tip=cos(12.51*x-.47*t)+.41*sin(29.*x+1.015*h-.774*t);
  let e=.48+.149*tip+.114*sin(t*7.59+x*14.)-.599*x*x-.71*h;
  let body=.79*smoothstep(-.054,.124,e)+.186*smoothstep(-.361,.053,e);
  let stream=smoothstep(.002,.033,h)*(1.-smoothstep(.54,.998,h));
  let hue=mix(vec3f(1.,.066,.004),vec3f(1.,.755,.136),smoothstep(.07,.362,e));
  return vec4f(hue,body*stream*(1.-smoothstep(.55,1.,abs(2.*i.uv.x-1.))));
}
fn interiorOpacity(i:Vary)->f32{
  if(obj.extra.z==3.){return roomFlame(i).a;}
  if(obj.extra.z!=1.){return 1.;}
  let k=i32(round(i.tile*255.));
  if(obj.extra.y>1.5&&k>=45){return upperSheer(i,k);}
  let v=normalize(frame.eyeTime.xyz-i.world);
  let grazing=pow(1.-clamp(abs(dot(v,normalize(i.normal))),0.,1.),4.);
  if(obj.extra.x==0. && i.tint.r<.246){return .714+.184*grazing;}
  return select(.115,.18+.34*(1.-smoothstep(.436,.764,i.tint.g)),obj.extra.x==0.)+.365*grazing;
}
fn interior(i:Vary)->vec3f{
  if(obj.extra.z==3.){return roomFlame(i).rgb;}
  let room=i32(obj.extra.x);
  let upper=obj.extra.y>1.5;
  let late=obj.extra.y-select(0.,2.,upper);
  let probe=select(room,3,upper);
  let axes=select(select(${roomAxes(gym)},${roomAxes(union)},room==1),${roomAxes(college)},room==2);
  let rot=mat2x2f(cos(axes.w),-sin(axes.w),sin(axes.w),cos(axes.w));
  let offset=i.world-axes.xyz-vec3f(0.,select(0.,${storey.toFixed(4)},upper),0.);
  let xz=rot*offset.xz;
  let p=vec3f(xz.x,offset.y,xz.y);
  let n=normalize(i.normal);
  let v=normalize(frame.eyeTime.xyz-i.world);
  let r=reflect(-v,n);
  let ray=rot*r.xz;
  let reflection=vec3f(ray.x,r.y,ray.y);
  let grazing=pow(1.-clamp(abs(dot(v,n)),0.,1.),4.);
  let k=i32(round(i.tile*255.));
  let sheer=upper&&obj.extra.z==1.&&k>=45;
  if(obj.extra.z==1.&&!sheer){
    if(room==0 && i.tint.r<.246){return i.tint*i.tint*.37;}
    return roomReflection(probe,p,reflection,1.15)*mix(vec3f(1.),i.tint,.23)+vec3f(.011,.015,.018);
  }
  let uv=i.uv;
  var pigment=i.tint;
  let emissive=k>=23 && k<=27;
  let print=(room==0 && (k==14 || k==20 || k==26 || k==27 || k==40)) ||
    (room==1 && (k==20 || k==27 || k==29)) || (room==2 && (k==14 || (emissive && k>=25)));
  if(print){
    var st=select(uv,uv/2048.,room==1);
    if(room==0 && k==40){st=(vec2f(1850.,1108.)+vec2f(120.,-120.)*uv)/2048.;}
    let sheet=textureSample(roomPrint,clamped,st);
    if(room==1 && k==20 && pigment.r<.31){pigment=vec3f(.838,.721,.499);}
    pigment=mix(pigment,sheet.rgb,sheet.a);
  }
  if(emissive){
    return pigment*pigment*select(select(2.25,3.78,k==23 && room!=2),1.18,print);
  }
  let metal=k==9 || (room!=2 && (k==3 || k==16 || k==18)) || (room==2 && k==19);
  let wood=k==1 || k==2 || (room==0 && (k==12 || k==13 || k==19 || k==28 || k==29)) ||
    (room==1 && (k==11 || k==12 || k==30 || k==31 || k==29)) || (room==2 && k==37);
  let axis=rot*n.xz;
  let wall=select(select(p.xy,p.xz,abs(n.y)>abs(axis.y)),p.zy,abs(axis.x)>.666);
  var polish=select(select(.009,.05,wood || k==17),.315,metal);
  var rough=select(select(.82,.41,wood || k==17),.23,metal);
  if(upper && k==6){
    pigment=upperMasonry(wall,pigment);
  }else if(upper && k==42){
    pigment=upperCarpet(p.xz);polish=.005;rough=.972;
  }else if(upper && k==43){
    let back=upperMesh(uv);
    if(back.y<0.){discard;}
    pigment*=back.x;polish=.02;rough=.58;
  }else if(upper && k==44){
    pigment=upperKites(uv);polish=.01;rough=.95;
  }else if(sheer){
    // Plain paint. upperSheer() decides how much of it covers the view.
  }else if((room==0 && (k==4 || k==5 || k==38)) || (room==1 && k==38) || (room==2 && k==6)){
    pigment=roomMasonry(wall,pigment,room,k);
  }else if(room==0 && k==19 && n.y>.921){
    pigment=gymBoards(select(p.xz,p.zx,p.z< -7.781),pigment);
    rough=.28;
  }else if(room==1 && (k==0 || k==15 || k==20)){
    let detail=specimen(wall*vec2f(.768,.831),vec2f(1.,0.))*1.68874;
    let wash=specimen(wall.yx*vec2f(.171,.143)+.326,vec2f(1.,0.))*1.68874;
    pigment*=mix(vec3f(1.),detail,select(.236,.457,k==15))*mix(vec3f(1.),wash,.174);
    if(k==0){pigment*=vec3f(1.054,1.018,.844);}
    if(k==15){polish=.046;rough=.322;}
  }else if(room==1 && k==4){
    let speck=specimen(p.xz*1.327,vec2f(3.,0.));
    let field=specimen(p.zx*.31,vec2f(1.,0.));
    pigment=mix(vec3f(.639,.636,.533),speck,.843)*vec3f(1.089,1.293,1.308)*(.852+.289*field);
    polish=.126;rough=.118;
  }else if(room==1 && k==5){
    let cork=specimen(uv*.822,vec2f(2.,0.))*1.68874;
    let t=uv/.3048;
    let tile=campusHash(floor(t));
    pigment*=mix(vec3f(.947),cork,.836)*(1.-.379*roomJoint(t,vec2f(.004),fwidth(t)))
      *(.716+.131*tile)*vec3f(.889,.91,.936);
    polish=.055;rough=.201+.089*tile;
  }else if(room==2 && (k==5 || k==28)){
    // Alternate quarry tile pairs on the Library concourse.
    let t=p.xz/.3048;
    let tile=floor(t);
    var turn=select(vec2f(2.,1.),vec2f(1.,2.),fract((tile.x+tile.y)*.5)>.25);
    if(k==28){turn=vec2f(1.);}
    let joint=roomJoint(t*turn,turn*.00755,fwidth(t)*turn);
    let id=campusHash(tile*2.+floor(fract(t)*turn))-.5;
    let scuff=specimen(p.xz*vec2f(.687,.52),vec2f(1.,0.))-.59216;
    if(k==28){
      let cafeTile=select(vec3f(.635,.478,.411),vec3f(.53,.546,.496),tile.x>=84.);
      pigment=mix(pigment,cafeTile,.782);
    }else{pigment*=vec3f(1.037,1.007,.969);}
    pigment=mix(pigment*(1.+.094*id+.216*scuff),vec3f(.411,.391,.358),.821*joint);
    polish=.042*(1.-.929*joint);rough=.467;
  }else if(room==2 && (k==4 || k==11)){
    let t=p.xz/.6096;
    let ceiling=k==11;
    let channel=roomJoint(t,vec2f(select(.0046,.0133,ceiling)),fwidth(t));
    let pores=specimen(p.xz*select(2.86,1.733,ceiling),select(vec2f(2.,0.),vec2f(1.,0.),ceiling))-.59216;
    pigment*=select(1.02,1.071,ceiling)+select(1.169,.224,ceiling)*pores-.161*channel;
    rough=.94;polish=.005;
  }else if(room==2 && k==15){
    let cap=vec2f(.00327);
    let jacket=textureSampleGrad(roomFabric,clamped,uv,clamp(dpdx(uv),-cap,cap),clamp(dpdy(uv),-cap,cap));
    let span=max(length(dpdx(uv)),length(dpdy(uv)))*2048.;
    pigment=mix(jacket.rgb,pigment,.63*smoothstep(8.,36.,span));
  }else if(room==0 && k==6){
    pigment*=textureSample(roomFabric,repeating,p.xz/.61).rgb*vec3f(1.67,1.79,1.88);
  }else if(room==1 && (k==28 || k==39)){
    pigment=specimen(uv*select(1.023,1.337,k==28),select(vec2f(0.,1.),vec2f(3.,1.),k==28));
  }else if(wood){
    let source=select(uv,wall,room==0);
    var st=select(source,source.yx,k==2 || (room==1 && (k==11 || k==30)) || (room==0 && k==29));
    if(room==0){pigment*=vec3f(.987,1.032,1.088);if(k==19){pigment*=.661;}}
    if(room==1 && k==29){st=uv/512.;}
    let grain=specimen(st*vec2f(.71,1.82),select(vec2f(0.),vec2f(2.,1.),room==0 && (k==19 || k==13)));
    pigment*=mix(vec3f(1.),grain*1.68874,.71);
  }else if(!print){
    let cell=select(vec2f(1.,0.),vec2f(1.,1.),metal);
    let grain=specimen(uv*select(1.19,3.44,metal),cell);
    pigment*=mix(vec3f(1.),grain*1.68874,.29);
  }

  // Store diffuse transport and the two solar directions in independent
  // square-root encoded charts. The third solar channel is sky exposure.
  let chart=i.local.xy/vec2f(textureDimensions(roomLight));
  let baked=textureSampleLevel(roomLight,clamped,chart,0.).rgb;
  let mask=textureSampleLevel(roomSun,clamped,chart,0.).rgb;
  let openSky=clamp(mask.b*mask.b*2.66,0.,1.);
  let direct=mix(mask.r*mask.r,mask.g*mask.g,late);
  let key=mix(vec3f(4.82,4.49,3.88),vec3f(4.79,3.25,1.83),late);
  var white:vec3f;
  if(room==0){
    white=mix(mix(vec3f(.933,1.019,1.142),vec3f(.837,.986,1.256),smoothstep(-8.166,-7.058,p.z)),
      vec3f(.973,1.,1.038),openSky);
  }else if(room==1){
    white=mix(vec3f(.896,1.015,1.216),vec3f(.978,1.018,1.091),openSky);
  }else{
    white=mix(vec3f(.955,1.008,1.099),vec3f(.974,1.019,1.044),openSky);
  }
  white*=mix(vec3f(1.),vec3f(.796,.704,.58),late*openSky);
  var energy=baked*baked*6.5*white+direct*key;
  if(room==0){
    let stair=smoothstep(-8.166,-7.058,p.z);
    let gallery=1.-smoothstep(-18.523,-17.329,p.z);
    energy*=(1.111-.291*stair+.062*gallery)*(.989-late*(.034+.056*gallery));
  }else if(room==1){
    let old=(1.-smoothstep(8.33,9.51,abs(p.x)))*smoothstep(-2.251,.566,p.z);
    let pool=1.-smoothstep(-9.45,-8.69,p.x);
    let lounge=smoothstep(13.74,14.64,p.x)*(1.-smoothstep(-2.272,-.636,p.z));
    let service=smoothstep(8.49,10.01,p.x)*smoothstep(-.65,1.21,p.z);
    let back=(1.-smoothstep(8.63,9.236,abs(p.x)))*(1.-smoothstep(.73,1.41,p.z));
    let windowBay=1.-smoothstep(-6.11,-.796,p.z);
    let backlight=back*(1.-.412*late);
    energy+=backlight*openSky*vec3f(.791,1.062,1.479)*(2.315-1.694*windowBay);
    energy*=1.-back*windowBay*select(.088,.216,k==4);
    if(k==0){
      let reveal=1.-smoothstep(.804,.938,abs(p.z));
      let curve=(1.-smoothstep(.52,.92,abs(axis.y)))*smoothstep(1.079,1.47,p.y);
      let arc=curve*reveal*backlight*(.61+.392*max(0.,-n.y));
      energy+=vec3f(.673,1.297,2.841)*arc*(.608+.956*openSky);
    }
    if((k==0 || k==5) && p.y>2.95 && old>.1){
      let rib=vec2f(abs(p.x)-4.064,p.z-select(9.552,5.188,p.z<7.37));
      let d=min(abs(rib.x),abs(rib.y));
      let bulb=exp2(-2.32*dot(rib,rib))*smoothstep(2.987,3.378,p.y);
      energy+=vec3f(1.,.761,.512)*bulb*(2.233+3.089*exp2(-56.*d*d));
    }
    energy*=(1.04-old*.238+pool*.221-lounge*.338+service*.397)*(.978-.048*late);
  }else{
    energy*=.925-.075*late;
    if(k==11){
      let brightness=dot(energy,vec3f(.23,.71,.06));
      energy=mix(energy,vec3f(brightness),.514)+vec3f(.114,.134,.149)*(1.-.713*smoothstep(.42,.911,brightness));
    }else if(k==0 && p.y>select(3.171,2.769,upper)){energy=mix(energy,vec3f(.79,.768,.719),.467);}
  }
  var color=pigment*pigment*mix(vec3f(1.),pigment,.143)*max(energy,vec3f(.011))*select(1.,.516,metal);

  if(!sheer && (polish>.015 || grazing>.33)){
    let lod=clamp(.34+6.72*rough,1.,4.);
    let sheen=roomReflection(probe,p,reflection,lod)*mix(vec3f(1.),pigment,select(0.,.82,metal));
    let lit=smoothstep(.055,1.24,dot(energy,vec3f(.23,.71,.06)));
    color+=sheen*(polish+grazing*(1.-rough)*.331)*(.26+.74*lit);
  }
  if(sheer){return color*select(1.,1.4,k==46);}
  return color;
}
`;
