// Match the GL cockpit and traffic finishes without a second scene render.
// Reflections follow world heading. Only reflections of the rider use local axes.
import {coaches,LEAF} from './bus-coach.js';
const {long}=coaches;
export const vehicleWGSL=`
// Articulation is defined by the same axles, door pivots and bellows as
// bus-paint.js. Keep the wheel and door axes rigid across the joint.
fn coachTurn(p:vec2f,a:f32)->vec2f {
  return p*cos(a)+vec2f(-p.y,p.x)*sin(a);
}
fn coachPoint(source:vec3f,axis:f32,normal:vec3f,isNormal:bool)->vec3f{
  let lengthScale=select(1.,0.,isNormal);
  var p=select(source,normal,isNormal);
  let door=abs(axis);
  let side=sign(axis);
  if(door>150.){
    let left=door>250.;
    let amount=select(obj.ride.w,obj.coach.z,left);
    p.x+=lengthScale*select(-.062,.062,left)*smoothstep(0.,.18,amount);
    p.z+=lengthScale*side*.64*smoothstep(.12,1.,amount);
  }else if(door>50.){
    let pivot=door-100.;
    let u=clamp(side*(source.z-pivot),0.,${LEAF});
    let a=obj.ride.w*1.423;
    if(isNormal){
      let q=coachTurn(p.xz,-a*side*sign(${LEAF/2}-u));
      p=vec3f(q.x,p.y,q.y);
    }else{
      p.x+=sin(a)*min(u,${LEAF}-u);
      p.z=pivot+side*(${LEAF}-(${LEAF}-u)*cos(a));
    }
  }else if(axis!=0.){
    let hub=vec2f(obj.shape.x,axis)*lengthScale;
    p=vec3f(p.x,hub+coachTurn(p.yz-hub,obj.ride.x));
    if(axis>1.){
      let at=vec2f(axis,sign(source.x)*1.06)*lengthScale;
      let q=at+coachTurn(p.zx-at,obj.bend.z);
      p=vec3f(q.y,p.y,q.x);
    }
  }
  if(obj.coach.w>.5){
    var part=saturate((${long.nose-long.fold[0]}-source.z)/${long.fold[1]-long.fold[0]});
    if(axis!=0.){part=step(1.,part);}
    let joint=vec2f(${long.nose-long.joint},0.)*lengthScale;
    p=vec3f(coachTurn(p.xy,part*obj.bend.w),p.z);
    let q=joint+coachTurn(p.zy-joint,part*obj.bend.y);
    let r=joint+coachTurn(vec2f(q.x,p.x)-joint,part*obj.bend.x);
    p=vec3f(r.y,q.y,r.x);
  }
  return p;
}
fn coachPaint(p:vec2f)->vec3f{
  if(obj.coach.w>.5){
    let white=smoothstep(-.015,.015,p.x-3.94-(3.3-p.y)*.68)*(1.-smoothstep(11.46,11.48,p.x-(3.3-p.y)*.46));
    return mix(vec3f(.066,.176,.361),vec3f(.925,.926,.916),white);
  }
  let k=p.x-(p.y-.3)*.42;
  let blue=vec3f(.108,.272,.56);
  let white=vec3f(.919,.914,.891);
  let stripe=mix(mix(blue,vec3f(.713,.075,.1),smoothstep(8.24,8.26,k)),vec3f(.85,.47,.061),smoothstep(8.59,8.61,k));
  let band=smoothstep(7.89,7.91,k)*(1.-smoothstep(8.94,8.96,k))*(1.-smoothstep(1.25,1.27,p.y));
  return mix(mix(white,stripe,band),mix(stripe,white,smoothstep(8.94,8.96,k)),smoothstep(2.41,2.43,p.y));
}
fn coachSign(uv:vec2f,id:i32)->vec3f{
  let strip=obj.coach.x;
  var size=vec2f(.4375,.125);
  var origin=vec2f(.5*floor(strip/8.+.001),.875-.125*(strip%8.));
  var at=uv;
  if(id== -22){
    let i=clamp(floor(uv.x),0.,3.);
    let digit=floor(obj.coach.y/pow(10.,3.-i)+.001)%10.;
    size.x=.03125;at.x-=i;origin=vec2f(.5+.03125*digit,0.);
  }else if(strip<0.){return vec3f(.03,.033,.036);}
  else if(id== -23){size.x=.0625;origin.x+=.4375;}
  return textureSampleGrad(detailSheet,clamped,origin+at*size,dpdx(uv)*size,dpdy(uv)*size).rgb;
}

fn riderWorld(p:vec3f,a:vec2f)->vec3f{
  return vec3f(a.x*p.x-a.y*p.z,p.y,a.y*p.x+a.x*p.z);
}
fn roadEnvironment(r:vec3f,origin:vec3f,sh:f32)->vec3f{
  let noise=paletteAt(31,r.xz*1.13+.165*r.y+origin.xz*.0189).rgb;
  let road=mix(vec3f(.191,.159,.124),vec3f(.617,.594,.554),.74*sh+.19*noise.r);
  let band=mix(road,vec3f(.084,.091,.104),smoothstep(-.493,-.072,r.y));
  let trees=mix(vec3f(.108,.101,.08),vec3f(.498,.276,.113),smoothstep(.389,.759,noise.r));
  let land=mix(band,trees,smoothstep(-.034,.061,r.y));
  let top=.18+(noise.g-.51)*.58+.079*sin(14.*r.x)+.12*(1.-sh);
  return mix(land,campusSky(r)*frame.light.rgb,smoothstep(top-.061,top+.061,r.y));
}
fn riderFinish(i:Vary,id:i32,base:vec3f,n:vec3f,view:vec3f)->vec3f{
  let a=vec2f(cos(obj.extra.w),sin(obj.extra.w));
  let normal=riderWorld(n,a);
  let pos=frame.eyeTime.xyz+riderWorld(i.world,a)-vec3f(0.,.206,0.);
  let kayak=obj.ride.x==1.;
  let legs=obj.ride.x==2.;
  var sh=sliceShadow(0u,pos,normal);
  var ao=1.;
  if(kayak&&(id==3||(i.local.y<-.21&&id<9))){sh*=1.-.81*paddleShadow(i.world,a);}
  if(legs){sh*=i.local.x;ao=i.local.y;}
  let q=reflect(-view,n);
  let r=riderWorld(q,a);
  let day=1.-frame.climate.w;
  let key=keyRadiance()*vec3f(1.32,1.14,.94)*sh;
  let fill=mix(vec3f(.119,.102,.093),vec3f(.344,.381,.423),pow(normal.y*.5+.5,2.))*(.06+.94*day);
  let lit=(fill+key*saturate(dot(normal,frame.dir.xyz))+localLights(pos,normal))*ao;
  let edge=pow(1.-saturate(dot(n,view)),5.);
  let glint=saturate(dot(r,frame.dir.xyz));
  let uv=i.uv;
  var b=base;
  if(legs&&id==25){
    let t=uv.y-obj.ride.w;
    let coverage=1.-smoothstep(.379,.962,fwidth(t));
    let joint=abs(fract(t)-.5)*2.;
    b*=.916+coverage*(.637*(1.-smoothstep(.058,.343,joint))-.492*smoothstep(.516,.898,joint));
  }
  if(legs&&id==26){
    let p=vec2f(86.-abs((uv.x-.5)*172.),uv.y*1378.);
    let px=max(.23,.55*length(fwidth(p)));
    var trim=riderLine(p.x-11.5-.0049*p.y,.79,px)*(1.-smoothstep(1051.,1256.,p.y));
    // Match the extension scale in recumbent.js.
    let mark=floor((p.y-942.)/12.+.5);
    let tick=riderLine(p.y-942.-mark*12.,1.,px)*(1.-smoothstep(2.5,4.5,p.x-select(0.,4.,i32(mark)%4==0)));
    trim=max(trim,tick*step(0.,mark)*step(mark,8.));
    let band=riderLine(p.y+1.4*p.x-1081.,5.3,px);
    b=mix(b,vec3f(.857,.845,.786),.784*trim+.682*band);
  }
  if(kayak&&id==3){
    let p=i.local.xz;
    let hatch=length(p+vec2f(0.,1.18));
    let waist=length((p+vec2f(0.,.14))/vec2f(.247,.30));
    let skirt=1.-smoothstep(.946,1.,waist);
    let grain=paletteAt(31,p*1.46).r;
    let px=clamp(fwidth(p.x),.0002,.012);
    let stripe=(1.-smoothstep(.010-px,.010+px,abs(p.x)))*smoothstep(.418,.46,-p.y);
    let rim=smoothstep(.934,.941,abs(uv.x*2.-1.));
    let rails=1.-smoothstep(.002,.008,abs(abs(uv.x*2.-1.)-.885));
    let pigment=mix(vec3f(.493,.042,.065),vec3f(.734,.085,.132),.4+.43*grain);
    b=mix(pigment,vec3f(.921,.857,.713),max(max(stripe,rim),.764*rails));
    b=mix(b,vec3f(.139,.147,.162)*(.69+.64*grain),skirt);
    b*=.49+.51*smoothstep(.111,.169,hatch);
    b*=.542+.458*smoothstep(.006,.17,abs(waist-1.));
  }
  if((id>=1&&id<=4)||id==7||id==8||id==13||id==14||id==26){
    let paint=id==3||id==14||id==26;
    let metal=select(select(1.,.36,id==4),0.,paint);
    let grain=paletteAt(31,uv*vec2f(.973,3.91)).rgb;
    let ridge=select(0.,sin(113.0973*uv.x)*(1.-smoothstep(.01,.04,fwidth(uv.x))),id==8);
    b*=.93+.128*grain.g+.119*ridge;
    let side=abs(q.x);
    let rider=smoothstep(.24,.73,q.z)*(1.-smoothstep(-.22,.51,q.y));
    let sleeves=smoothstep(.152,.411,side)*(1.-smoothstep(.675,.85,side));
    var env=roadEnvironment(r,pos,sh);
    if(kayak){env=mix(vec3f(.164,.32,.462),campusSky(r)*frame.light.rgb,smoothstep(-.09,.03,r.y));}
    env=mix(env,vec3f(.097,.128,.161),rider*(.169+.713*sleeves));
    let spec=mix(mix(vec3f(.04),b*b,metal),vec3f(1.),.79*edge);
    let power=select(97.,32.,id==7||id==8||id==13);
    return b*b*lit*(1.-metal)+spec*(env*env*(.057+.82*day)+key*1.8*pow(glint,power));
  }
  if(id==5){
    let seam=abs(uv.x-.149);
    let stitch=abs((uv.x-.149)*.134-(abs(fract(uv.y*11.5)-.5)-.25)*.0121);
    b*=paletteAt(47,uv.yx*vec2f(.938,.92)).rgb*(.46+.54*smoothstep(.003,.011,seam));
    b=mix(b,vec3f(.805,.631,.408),.77*(1.-smoothstep(.00046,.00103+fwidth(stitch),stitch)));
  }
  if((id>=9&&id<=11)||(id>=15&&id<=17)||(legs&&id>=19&&id<=24)){
    let fabric=textureSample(detailSheet,repeating,uv*select(.03125,.039,id==15));
    b=riderFabric(b,id,uv,fabric,legs);
    return b*b*lit+.022*edge*fill;
  }
  return b*b*lit+select(.012,.064,id==5)*key*pow(glint,28.);
}
fn trafficSeal(id:i32,uv:vec2f)->f32{
  if(id== -8){
    let pillar=1.-smoothstep(.046,.061,abs(uv.x+.194+.119*uv.y));
    let rear=1.-smoothstep(.011,.018,abs(uv.x+1.19+.092*uv.y));
    return max(max(pillar,rear),1.-smoothstep(.013,.057,min(uv.y,1.-uv.y)));
  }
  return select(0.,1.-smoothstep(.011,.075,min(uv.y,1.-uv.y)),id== -1);
}
`;
