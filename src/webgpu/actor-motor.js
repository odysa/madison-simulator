// The WebGL model supplies meshes, transport state and per-machine uniforms.
// Match motorcycle-surface.js and use the sky of the current world and hour.
import {attribute,cameraPosition,float,frontFacing,modelWorldMatrix,positionGeometry,positionWorld,
  sampler,texture,uniformArray,uv,varying,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,linear,litActor,live} from './actor-lighting.js';
import {decor,liveries} from './actor-motor-paint.js';
import {litAt} from './campus-daylight.js';
import {fogged} from './campus-climate.js';
import {environment,skyAt} from './game-lake.js';

// Shared by external and first-person views. Cast metal has a directionally
// brushed finish and polished chrome carries a sharp reflection of the dome.
export const chrome=`
struct MotorEnv{sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,late:f32}
fn bikeSky(r:vec3f,env:MotorEnv,sky:texture_2d<f32>,skyS:sampler)->vec3f{
  return lakeSkybox(r,env.sun,env.turn,env.t,env.weather,env.key,env.dusk,sky,skyS);
}
fn reds(b:vec3f)->f32{return clamp(9.*(b.r-max(b.g,b.b))-.27,0.,1.);}
// 'day' is the light on something white, red comes from reds().
fn daylight(day:vec3f,b:vec3f,red:f32)->vec3f{
  let blue=min(max(day.b-day.r,0.)*10.,1.)*clamp(1.-10.*(b.g-max(b.r,b.b)),0.,1.);
  return mix(day,vec3f(dot(day,vec3f(.30,.59,.11))),(.66+.26*red)*blue);
}
// A red paint also mirrors the sky without its blue.
fn mirrored(world:vec3f,red:f32)->vec3f{return mix(world,dot(world,vec3f(.32,.58,.10))*vec3f(1.06,.98,.95),.8*red);}
// What dull metal gives back: road, then sky, without clouds or leaves in it.
fn dull(r:vec3f,sh:f32,late:f32)->vec3f{
  let sky=mix(vec3f(.84,.85,.86),vec3f(.95,.86,.76),late)*(.80+.20*sh);
  return mix(vec3f(.31,.305,.295)*(.55+.45*sh),sky,smoothstep(-.30,.42,r.y));
}
// Sky for a given softness (0 sharp, 1 only the light of that height).
fn chromeSky(r:vec3f,soft:f32,env:MotorEnv,sky:texture_2d<f32>,skyS:sampler)->vec3f{
  let v=atan2(max(0.,r.y)*mix(1.469,.7159,env.late),max(1e-5,length(r.xz)))*.63661977;
  let side=.5+.5*dot(normalize(r.xz+1e-5),normalize(env.sun.xz));
  var even=textureSampleLevel(sky,skyS,vec2f(.5,min(v,.86)),6.).rgb*(.90+.16*side);
  even=mix(even,mix(vec3f(.83,.88,.93),vec3f(.99,.84,.69),env.late),1.-smoothstep(0.,.20,v));
  // Hardly any blue of the sky is left: real chrome looks silver, not painted.
  var c=even; if(soft<=.6){c=mix(bikeSky(r,env,sky,skyS),even,.25+.75*smoothstep(.06,.5,soft));}
  return mix(c,vec3f(dot(c,vec3f(.30,.55,.15)))*1.07,mix(.95,.70,env.late));
}
// Sky, a dark line of trees, sunlit road, and the machine's own shadow under it.
fn chromeWorld(r:vec3f,soft:f32,high:f32,sh:f32,env:MotorEnv,sky:texture_2d<f32>,skyS:sampler)->vec3f{
  let a=atan2(r.z,r.x);let e=.018+soft*.55;
  let top=.060+.024*sin(3.*a+.8)+.015*sin(7.*a+2.)+.008*sin(17.*a)*(1.-smoothstep(.03,.2,soft));
  let down=max(-r.y,.02);let far=max(high,.05)*length(r.xz)/down;
  var road=mix(vec3f(.595,.592,.586),vec3f(.55,.51,.47),env.late)*(.62+.38*sh);
  // Bright toward the horizon, darker straight down: this makes a bend look round.
  road*=mix(1.18,.74,smoothstep(.02,.85,down));
  // Close to the wheels the road lies in shade.
  road*=mix(.34,1.,smoothstep(.10,.80+soft,far));
  let trees=mix(vec3f(.196,.200,.192),vec3f(.222,.210,.196),.5+.5*sin(2.*a+1.));
  let c=mix(road,trees,smoothstep(-.050-e,.012+e*.3,r.y));
  return mix(c,chromeSky(r,soft,env,sky,skyS),smoothstep(top-e,top+e,r.y));
}
fn chromeAt(b:vec3f,n:vec3f,V:vec3f,p:vec3f,uv:vec2f,high:f32,sh:f32,env:MotorEnv,sky:texture_2d<f32>,skyS:sampler)->vec3f{
  let R=reflect(-V,n);
  let soft=clamp(length(fwidth(R))*.7,0.,1.);let face=max(0.,dot(n,V));let F=pow(1.-face,5.);
  let satin=1.-smoothstep(.80,.90,max(b.r,max(b.g,b.b)));
  let light=mix(vec3f(1.,.932,.82),vec3f(1.077,.827,.587),env.late);let half_=normalize(V+env.sun);var c=vec3f(0.);
  if(satin<1.){
    c=chromeWorld(R,soft,high,sh,env,sky,skyS);
    let g=max(0.,dot(R,env.sun));let tight=1./(1.+60.*soft*soft*8.);
    c+=light*sh*(1.3*pow(g,mix(60.,700.,tight))*mix(.25,1.,tight)+.10*pow(g,18.));
  }
  if(satin>0.){
    // The light spreads across the scratches.
    let dx=dpdx(p);let dy=dpdy(p);var across=dx*dpdy(uv).x-dy*dpdx(uv).x;
    across-=n*dot(n,across);
    let l=length(across);across=select(normalize(cross(n,vec3f(0.,.8,.6))),across/l,l>1e-9);
    var s=vec3f(0.);
    for(var i=-2;i<=2;i++){
      let k=f32(i)*.21;let w=select(select(.11,.23,abs(i)==1),.32,i==0);
      s+=w*chromeWorld(reflect(-V,normalize(n+across*k)),.75,high,sh,env,sky,skyS);
    }
    let along=cross(n,across);
    let u=dot(half_,across)/.34;let v=dot(half_,along)/.10;
    s+=light*sh*(.75*exp(-u*u-v*v)*step(0.,dot(n,env.sun))+.10*max(0.,dot(n,env.sun)));
    c=mix(c,s*1.16+.04,satin);
  }
  return c*mix(b,vec3f(1.),F*.8);
}`;

const wheels=`
fn around(r:vec3f,sh:f32,vP:vec3f,palette:texture_2d_array<f32>,paletteS:sampler,env:MotorEnv,sky:texture_2d<f32>,skyS:sampler)->vec3f{
  let a=atan2(r.z,r.x)*.63662;
  let leaves=textureSampleLevel(palette,paletteS,vec2f(a,r.y)*.88+.0189*vP.xz,31,2.4).rgb;
  let line=.16+(leaves.g-.51)*.58+.083*sin(14.*a);
  let soil=mix(vec3f(.126,.115,.105),vec3f(.536,.538,.507),.376+leaves.r*.316);
  let trees=vec3f(.117,.121,.115)+vec3f(.179,.131,.05)*leaves.b;
  let land=mix(soil,trees,smoothstep(-.274,-.015,r.y))*(.44+.53*sh);
  return mix(land,bikeSky(r,env,sky,skyS)*(.676+.27*sh),smoothstep(-.086,.072,r.y-line));
}

// The tread: long grooves that sweep from near the middle to the shoulder, thirteen on each side,
// and short ones between them. r is the share of the radius, x the place across the tire.
fn tread(turn:f32,x:f32,r:f32,e:f32)->f32{
  let step_=.15;
  let path=3.4*x-1.1*(1.-max(r,.955));let slant=mix(.52,.31,smoothstep(.980,.993,r));
  let f=abs(fract((turn*13.*step_-path)/step_+vec2f(.5,0.))*step_-.5*step_)*slant;
  let shoulder=smoothstep(.895,.925,r);
  let wide=vec2f(.0021*smoothstep(.007,.017,x)*shoulder,.0017*max(smoothstep(.003,.006,x)*(1.-smoothstep(.015,.020,x)),shoulder*(1.-smoothstep(.940,.955,r))));
  let cut=(1.-smoothstep(wide-e,wide+e,f))*min(vec2f(1.),wide/e);
  return max(cut.x,cut.y);
}
// Raised marks on the side wall that read as writing from a few steps away. They are no letters.
fn marks(turn:f32,v:f32)->f32{
  let k=fract(turn*3.)*46.;let i=floor(k);let f=fract(k);let h=fract(sin(i*12.9+4.1)*437.5);
  let ink=max(step(.18,f)*step(f,.38),max(step(.62,f)*step(f,.80)*step(.35,h),step(.18,f)*step(f,.80)*step(abs(v-(select(.88,.5,h>.6))),.10)));
  return ink*step(abs(v-.5),.5)*step(4.,i)*step(i,select(14.,15.,h>.5))*step(.12,fract(i*.143));
}
// Links side by side: round ends with a pin in each, a waist between them, every other one behind.
fn link(b:vec3f,uv:vec2f,e:f32)->vec3f{
  let t=uv.x/.0159;let k=floor(t);let f=abs(fract(t)-.5);let v=abs(uv.y);
  let a=(.5-f)*.0159;let q=length(vec2f(a,v*.0115));let behind=2.*fract(k*.5);
  let edge=.50-.17*(1.-smoothstep(.16,.42,f));let out_=smoothstep(edge-.03,edge+.05+60.*e,v+.02);
  let seam=behind*(1.-smoothstep(.0003,.0010+e,abs(q-.0055)));
  let pin=1.-smoothstep(.0017,.0023+e,q);
  let ring=1.-smoothstep(.0003,.0007+e,abs(q-.0028));
  let c=b*(1.-.24*behind*step(.0055,q))*(1.-.55*max(seam,.7*ring))*(1.+.25*pin);
  return mix(mix(c,b*.16,out_),b*.68,smoothstep(.0025,.0065,e));
}
// Noughts only, so that it is nobody's number.
fn number(uv:vec2f,e:f32)->vec3f{
  let p=(uv-.5)*vec2f(.178,.102);let q=abs(p);
  let inside=max(q.x-.0855,q.y-.0475);let line=(1.-smoothstep(.0007,.0007+e,abs(inside+.0035)));
  let x=q.x-.0075;let i=floor(x/.0220);
  let d=abs(vec2f(x-(i+.5)*.0220,p.y+.002))-vec2f(.0038,.0170);
  let o=abs(length(max(d,vec2f(0.)))+min(max(d.x,d.y),0.)-.0036)-.0019;
  let ink=(1.-smoothstep(-e,e,o))*step(0.,x)*step(i,2.);
  let bolt=1.-smoothstep(.0035,.0035+e,length(vec2f(q.x-.070,q.y-.040)));
  let c=mix(vec3f(.90,.90,.885),vec3f(.115,.135,.235),max(ink,.55*line));
  return mix(c,vec3f(.42),bolt)*(1.-.4*smoothstep(0.,e,inside));
}`;

// Build one program per model, not one per held, parked and remote machine.
const programs=new Map();
function enamel(bike){
  if(programs.has(bike))return programs.get(bike);
  const shader=wgslFn(`
fn motorEnamel(id:i32,n:vec3f,V:vec3f,p:vec3f,vL:vec3f,tint:vec3f,uv:vec2f,lining:bool,
    eye:vec3f,sh:f32,day:vec3f,dye:vec3f,stripe:vec3f,axles:vec4f,stop:f32,
    palette:texture_2d_array<f32>,paletteS:sampler,
    sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,sky:texture_2d<f32>,skyS:sampler)->mat4x4f{
  let env=MotorEnv(sun,turn,t,weather,key,dusk,(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z));
  var b=tint;
  if(id==21){
    let metal=chromeAt(select(b,b*.22,lining),n,V,p,uv,vL.y,sh,env,sky,skyS);
    return mat4x4f(vec4f(metal,1.),vec4f(0.),vec4f(0.),vec4f(0.));
  }
  let near=1.-smoothstep(5.,16.,distance(eye,p));
  var coat=0.;var spec=.08;var power=24.;var glow=0.;var opacity=1.;
  let e=.5*length(fwidth(p)); // about a pixel
  if(id==1||id==14||id==19||id==20){ // enamel
    coat=.075;spec=.32;power=70.;
    if(id==1&&!lining){b=livery(b,vL);}
    if(id==14||id==20){coat=.045;spec=.30;power=46.;}
    ${bike==='sport'?'if(id==20){b=rimPaint(b,uv);}':''}
    if(id==19){
      // The opening for the eyes. The shield is drawn on its own.
      let a=atan2(vL.x,vL.z-.012);let y=vL.y;
      var q=abs(vec2f(a*.13,y-.090))-vec2f(.128,.040);
      let port=length(max(q+.022,vec2f(0.)))+min(max(q.x,q.y)+.022,0.)-.022;
      if(port<0.){discard;}
      let band=smoothstep(.0,.0015,port-.006);var x=abs(vL.x);
      // A stripe on each side, from the back of the crown to the chin.
      let q2=vL.zy-vec2f(.004,.075);
      let d=dot(q2,vec2f(.77,.64));let t=dot(q2,vec2f(.64,-.77));var wide=.012+.07*(t+.14);
      let side=smoothstep(.055,.060,x)*step(-.20,t);
      b=mix(mix(dye,stripe,side*within(d,-wide,wide*.55)),vec3f(.91,.92,.93),side*within(d,wide*.55+.006,wide*.55+.011));
      b=mix(vec3f(.05),b,band);
      b=mix(b,vec3f(.055,.057,.063),1.-smoothstep(-.084,-.080,y));
      coat=.05*band;spec=.42;
    }
  }else if(id==2){spec=.10;power=16.;coat=.012;} // moulded plastic
  else if(id==3){spec=.17+.22*step(.35,b.r);power=26.;coat=.015+.09*step(.35,b.r);} // cast metal
  else if(id==4){spec=.05;power=10.;}
  else if(id==5){spec=.6;power=54.;coat=.30;b*=.80;} // bare metal
  else if(id==18){ // tire, uv.y is the share of its radius
    // A tire that measures v on a wheel of .3 m stays below .5.
    var r=select(uv.y,uv.y/.3,uv.y<.5);let x=abs(vL.x);
    spec=.05;power=8.;b*=.74;
    // The edge of the tread, then a ridge that guards the rim, with marks between them.
    let fine=max(.004,e*3.3);
    if(r>.87){
      // Grooves point one way in front and the other way behind. The sides take turns.
      let turn=(select(uv.x,-uv.x,vL.z>0.))+step(0.,vL.x)*.0385;
      b*=(1.-.72*tread(turn,x,r,e)*near)*(1.-.30*(1.-smoothstep(.002,.002+fine,abs(r-.893)))*near);
    }else {b*=1.+(.42*(1.-smoothstep(.003,.003+fine,abs(r-.806)))+.30*marks(uv.x,(r-.832)/.036)*(1.-smoothstep(.0015,.004,e)))*near;}
    b*=.94+.10*smoothstep(.90,1.,r);
  }else if(id==9){ // seat
    spec=.07;power=8.;
    ${bike==='sport'?'b*=1.-.55*gap(vL.zy,vec2f(-.592,.80),vec2f(-.578,1.))*near;':''}
  }else if(id==10){ // radiator
    let line=abs(fract(vL.y*110.)-.5)*2.;var w=clamp(e*220.,.08,1.);
    b*=mix(.34+.72*smoothstep(.62-w,.62+w,line),.62,smoothstep(.45,1.,w));spec=.05;
  }else if(id==11&&b.g<.2){ // the slotted ring of the wheel speed sensor
    let w=clamp(e*160.,.05,1.);let slot=1.-smoothstep(.30-w,.30+w,abs(fract(uv.x*48.)-.5)*2.);
    b=mix(b,vec3f(.60),.8*slot*withinAt(uv.y,e,.037,.049));spec=.12;
  }else if(id==11){ // drilled brake disc
    let light=dot(b,vec3f(.333));let r=uv.y;
    // Small holes in slanted rows of three and two by turns. Brighter discs have fewer.
    let grid=select(vec3f(.01275,.0653,42.),vec3f(.0162,.07242,30.),light>.85);
    let row=floor((r-grid.y)/grid.x+.5);let group=uv.x*grid.z+row*.34;let along=(fract(group)-.5)*6.28318*r/grid.z;
    var q=length(vec2f(along,r-grid.y-row*grid.x));
    let wide=select(.0028,.0031,light>.85);
    var hole=(1.-smoothstep(wide-e,wide+e,q))*min(1.,wide/e);
    hole*=1.-step(1.,2.*fract(floor(group)*.5))*step(1.,2.*fract(row*.5));
    // Every disc is bright steel, also one with a dark tint. It is brushed round the axle, so light
    // stands in it as two fans that stay where they are while the wheel turns.
    let out_=vL.yz-(select(axles.zw,axles.xy,vL.z>0.));let dx=dpdx(vL.yz);let dy=dpdy(vL.yz);
    let round_=normalize((dpdx(p)*(out_.x*dy.y-out_.y*dy.x)+dpdy(p)*(dx.x*out_.y-dx.y*out_.x))*(dx.x*dy.y-dx.y*dy.x)+vec3f(1e-20));
    let h=dot(normalize(V+sun),round_);var v=dot(normalize(V+vec3f(0.,1.,0.)),round_);
    b=mix(vec3f(light),b,.3)*.55+vec3f(.375,.372,.365);
    b*=.835+.20*pow(max(0.,1.-v*v),10.)+.42*pow(max(0.,1.-h*h),46.)*sh;
    b*=1.-.78*hole*near-.07*(1.-near);
    spec=.16*(1.-hole);power=20.;coat=.22*(1.-hole*near);
  }else if(id==13){b=link(b,uv,e);spec=.2;coat=.10;}
  else if(id==12){b=number(uv,max(e,.0002));spec=.2;power=40.;
  }else if(id==6){var q=lamp(b,uv,vL);b=q.rgb;glow=max(.05,q.w);spec=.8;power=240.;coat=.10*(1.-q.w);
  }else if(id==7){ // tail lamp: red behind clear glass, and the reflectors
    if(b.b>.5){
      let u=abs(uv.x);let v=uv.y;let core=withinAt(v,fwidth(v),.30+.10*u,.74-.12*u)*(1.-smoothstep(.86,.90,u));
      // Smoked at the rim, a bright reflector behind the middle.
      var clear=1.-smoothstep(.15,.62,abs(v-.5));
      let fold=smoothstep(.49,.53,v);
      let cut=smoothstep(.30,.42,abs(fract(u*2.6+v*1.4)-.5));
      clear*=.35+.65*cut;
      b=mix(mix(vec3f(.30,.31,.33),vec3f(.68,.70,.73),clear*(.75+.25*fold)),vec3f(.86,.05,.04)*(.80+.20*fold),core);glow=.12+.6*core;
    }else {glow=.25;}
    // On it is brighter than anything in the sun.
    let lit=stop*step(b.g*2.,b.r);
    b=mix(b,vec3f(1.45,.20,.13),lit*.85);glow=mix(glow,1.,lit);
    spec=.5;power=120.;coat=.08;
  }else if(id==8){ // turn signals: clear behind, smoked in the fairing
    b=mix(b,vec3f(.74,.42,.16),.14*step(.6,b.g));glow=.08;spec=.6;power=170.;coat=.10;
  }else if(id==15){coat=.90;spec=.9;power=400.;b=vec3f(.45,.47,.49);}
  else if(id==17){coat=.07;spec=.7;power=240.;}
  else if(id==16){
    let q=min(uv,1.-uv);
    let trim=1.-smoothstep(.006,.020,min(q.x,q.y*1.3));
    var facing=abs(dot(n,V));let film=pow(1.-facing,3.);
    b=mix(vec3f(.60,.66,.69),vec3f(.90,.94,.95),trim);
    opacity=.10+.34*film+.30*trim;coat=.35+.5*film;spec=.9;power=300.;glow=.3;
    if(uv.y<0.){b=mix(vec3f(.66,.72,.73),vec3f(.15,.18,.19),smoothstep(.16,.18,-uv.y));opacity=.75;} // the cut edge
  }
  if(lining&&id!=16&&id!=15){b=mix(vec3f(.052,.053,.056),b,select(.06,.8,id==14||id==3||id==5));coat=0.;spec=.03;}
  let R=reflect(-V,n);
  let facing=1.-abs(dot(n,V));var F=facing*facing;let red=reds(b);F*=F;
  let glint=max(0.,dot(R,sun));
  coat*=1.+(select(7.*F,0.,id==5||id==15||id==11));
  var c=mix(b*daylight(day,b,red),b,glow);
  if(coat>.002){
    // Metal colors what it mirrors. Plastic and satin paint show no more than light and dark. A mirror
    // seen from outside shows a pale sky, wherever it points.
    var world=dull(R,sh,env.late)*(select(vec3f(1.),b*1.7,id==5||id==11||id==13));
    if(id==15){world=mix(mix(vec3f(.75,.775,.795),vec3f(.70,.74,.785),uv.y),vec3f(.86,.75,.64),env.late)*(.80+.18*sh)*(.86+.12*uv.y+.10*R.z*R.z);}
    if(id==1||(id>15&&id<20)||(id>5&&id<9)){world=mirrored(around(R,sh,p,palette,paletteS,env,sky,skyS),red);}
    c=mix(c,world,min(.96,coat));
  }
  c+=spec*pow(glint,power)*sh*mix(vec3f(1.,.932,.82),vec3f(1.077,.827,.587),env.late)*(1.-glow*.6);
  let nightGlow=select(vec3f(0.),b*glow,id==6||id==7||id==8);
  let alpha=min(1.,opacity+spec*pow(glint,power)*select(0.,1.,id==16));
  return mat4x4f(vec4f(c,alpha),vec4f(nightGlow,0.),vec4f(0.),vec4f(0.));
}
${chrome}
${decor}
${wheels}
${liveries[bike]}`,[skyAt]);
  programs.set(bike,shader);
  return shader
}

export function motorMaterial(src,bike){
  const u=src.uniforms,m=actorSurface(src);
  const move=uniformArray(u.moves.value,'mat4').element(attribute('joint','float').round().toInt());
  m.positionNode=move.mul(vec4(positionGeometry,1)).xyz;
  const transformed=modelWorldMatrix.mul(move.mul(vec4(attribute('normal','vec3'),0))).xyz;
  const exterior=varying(transformed).normalize();
  const n=frontFacing.select(exterior,exterior.negate());
  const view=cameraPosition.sub(positionWorld).normalize(),palette=texture(u.palette.value);
  const id=attribute('tile','float').round().toInt(),color=attribute('tint','vec3');
  const paint=enamel(bike);
  return litActor(m,u,n,sh=>{
    const day=litAt(u,vec3(1),n,sh,positionWorld,float(0));
    const result=paint(id,n,view,positionWorld,positionGeometry,color,uv(),frontFacing.not(),
      cameraPosition,sh,day,live(u.dye),live(u.stripe),live(u.axles),live(u.stop),
      palette,sampler(palette),...environment(u)).toVar();
    const c=result.element(0);
    return vec4(linear(fogged(u,c.rgb,n,result.element(1).rgb)),c.a)
  },true)
}
