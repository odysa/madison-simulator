// Motorcycle first-person pass. The overlay is local to the seat. It
// samples the world's sky, daylight and cascades in the rider's heading.
import {Fn,If,attribute,bool,dFdx,dFdy,frontFacing,mix,modelNormalMatrix,positionGeometry,positionWorld,
  sampler,texture,uniformArray,uv,varying,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,atlas,litActor,live,lowSun} from './actor-lighting.js';
import {chrome} from './actor-motor.js';
import {decor,liveries,gauges} from './actor-motor-paint.js';
import {orient,reflectionFill,softSky} from './actor-cycles.js';
import {cloth} from './actor-fabric.js';
import {climateLit,climateTone} from './campus-climate.js';
import {environment,reflectionSky,skyAt} from './game-lake.js';

const pose=wgslFn(`
fn seatPose(position:vec3f,normal:vec3f,rig:vec4f,dressed:vec3f,cuff:f32,glass:vec3f,aim:vec2f,
    throttle:mat4x4f,brake:mat4x4f,bars:mat4x4f)->mat3x3f{
  var p=vec4f(position,1.);
  var n=normal;
  if(rig.x==47.){
    let s=sign(p.x);
    n=vec3f(s*aim.x+(p.x-s*glass.x)*glass.z,aim.y+(p.y-glass.y)*glass.z,-1.);
  }
  if(dressed.z!=0.&&rig.x==11.){
    p+=vec4f(vec3f(-sign(p.x),1.,1.)*dressed*(1.-smoothstep(cuff-.0365,cuff-.0035,p.z)),0.);
  }
  let go=rig.yzw/255.;
  p=mix(p,throttle*p,go.z);
  n=mix(n,(throttle*vec4f(n,0.)).xyz,go.z);
  p=mix(p,brake*p,go.y);
  n=mix(n,(brake*vec4f(n,0.)).xyz,go.y);
  p=mix(p,bars*p,go.x);
  n=mix(n,(bars*vec4f(n,0.)).xyz,go.x);
  return mat3x3f(p.xyz,n,vec3f(0.));
}`);

const programs=new Map();
function materials(bike){
  if(programs.has(bike))return programs.get(bike);
  const surface=wgslFn(`
fn seatSurface(id:f32,n0:vec3f,p:vec3f,at:vec3f,tint:vec3f,uv:vec2f,spread:f32,lining:bool,
  palette:texture_2d_array<f32>,tiles:sampler,swatch:texture_2d<f32>,fabric:sampler)->mat3x3f{
  var albedo=tint;
  var n=n0;
  var ao=1.;
  var wear=0.;
  if(id<0.){
    let clothing=clothSurface(id+32.,p,at-vec3f(0.,1.151,0.),uv,n,albedo,palette,tiles,swatch,fabric);
    albedo=clothing[0];n=clothing[1];ao=clothing[2].x;wear=clothing[2].y;
  }else if(id==1.){
    albedo=livery(albedo,at);
    let fleck=textureSample(palette,tiles,at.xz*7.,31).g;
    n=actorNormal(p,n,fleck,.00006);
  }else if(id==6.){
    albedo=lamp(albedo,uv,at).rgb;
  }else if(id==2.){
    let grain=textureSample(palette,tiles,at.xz*5.+at.y*3.,47).rgb;
    n=actorNormal(p,n,grain.g,.00030);
    albedo*=.86+.28*grain.r;
  }else if(id==4.){
    // Rubber grip with four pads, slots and a collar.
    let slot=${bike==='sport'?'smoothstep(.10,.16,abs(fract(uv.x*16.)-.5))':'1.'};
    let a=uv.x*6.2832;
    let k=(uv.y-.15)/.215+.13*sin(a+1.);
    var dash=smoothstep(.02,.05,abs(fract(uv.x*3.+sign(at.x)*(.20-.30*(fract(k)-.5)))-.5));
    dash=max(dash,smoothstep(.30,.34,abs(fract(k)-.5)));
    let collar=1.-step(.13,uv.y);
    let fade=1.-smoothstep(.012,.05,max(fwidth(uv.y),.3*fwidth(uv.x)));
    let knob=mix(dash*smoothstep(.02,.07,abs(fract(k+.5)-.5)),slot,collar);
    n=actorNormal(p,n,knob*fade,.0011);
    albedo*=.80+.50*mix(.85,knob,fade);
    ao=1.-.30*smoothstep(.02,.10,uv.y)*(1.-smoothstep(.90,.98,uv.y));
  }else if(id==5.||id==3.||id==14.){
    let grain=textureSample(palette,tiles,uv*vec2f(.973,3.91),31).rgb;
    wear=.378*grain.r+.321*grain.g+.227*grain.b;
    n=actorNormal(p,n,wear,select(.00022,.00010,id==5.)*smoothstep(.1,.4,albedo.g)*(1.-smoothstep(.04,.16,spread)));
    albedo*=.92+.16*wear;
  }
  if(lining){albedo=vec3f(.10,.10,.106);ao=.8;}
  return mat3x3f(albedo,n,vec3f(ao,wear,0.));
}
${decor}
${liveries[bike]}`,[cloth]);
  const finish=wgslFn(`
fn seatLight(id:f32,material:mat3x3f,N:vec3f,V:vec3f,r:vec3f,sh:f32,lining:bool,
    pos:vec3f,at:vec3f,uv:vec2f,shade:vec2f,spread:f32,noise:vec3f,
    dash:texture_2d<f32>,displaySampler:sampler,canvas:vec2f,revs:f32,pace:f32,
    sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,sky:texture_2d<f32>,skyS:sampler)->vec3f{
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
  let env=MotorEnv(sun,turn,t,weather,key,dusk,late);
  let albedo=material[0];
  let cloth=id<0.;
  let wear=material[2].y;
  var ao=material[2].x;
  let fres=pow(1.-saturate(dot(V,N)),4.);
  let a=saturate(dot(sun,r));
  let red=reds(albedo);
  let face=dot(N,sun);
  let fill=mix(vec3f(.505,.554,.64),vec3f(.481,.518,.578),late)*(.91+.131*N.y+.061*face);
  let day=fill+mix(vec3f(.68,.59,.475),vec3f(.795,.589,.354),late)*pow(max(0.,face),.683)*sh;
  var c=albedo*select(daylight(day,albedo,red),day,cloth);
  let shine=mix(vec3f(1.,.89,.756),vec3f(1.075,.805,.549),late);
  if(cloth){
    c+=vec3f(.671,.757,.837)*(.019+.13*fres)*(.63+.37*N.y);
    c+=shine*wear*sh*(.224*pow(a,23.)+.113*pow(a,6.));
  }else if(!lining){
    if(id==21.){
      c=chromeAt(albedo,N,V,pos,uv,at.y,sh,env,sky,skyS);
    }else if(id==4.){
      c+=vec3f(.8,.85,.95)*.05*fres+shine*sh*.04*pow(a,10.);
    }else{
      let skyColor=bikeSky(r,env,sky,skyS);
      let soft=softSkyRider(r,late,weather,key,dusk);
      if(id==6.){
        c=mix(albedo,c,.35)+seatAround(r,sh,.2,spread,noise,skyColor,soft)*(.05+.4*fres);
      }else if(id==1.){
        c=mix(c,mirrored(seatAround(r,sh,.25,spread,noise,skyColor,soft),red),.07+.50*fres)+shine*sh*(.62*pow(a,170.)+.06*pow(a,22.));
      }else if(id==17.){
        c=gauge(textureSample(dash,displaySampler,uv).rgb,vec2f(uv.x,1.-uv.y)*canvas,revs,pace,canvas);
        c=c*(.94-.12*late)+seatAround(r,sh,.6,spread,noise,skyColor,soft)*(.030+.22*fres)+shine*.10*sh*pow(a,40.);
      }else if(id==5.){
        c=mix(c,albedo*(.05+silver(seatAround(r,sh,.45,spread,noise,skyColor,soft))*1.08),.70)+shine*(sh*(.10*pow(a,17.)+.55*pow(a,190.))+.08*fres);
      }else if(id==3.||id==14.){
        c=mix(c,albedo*(.16+silver(seatAround(r,sh,1.,spread,noise,skyColor,soft))),.62*smoothstep(.35,.65,albedo.g));
        c+=seatAround(r,sh,.7,spread,noise,skyColor,soft)*(.055+.18*fres)+shine*sh*(.16*pow(a,60.)+.05*pow(a,12.));
      }else{
        c+=seatAround(r,sh,.9,spread,noise,skyColor,soft)*(.018+.13*fres)+shine*sh*(.055*pow(a,14.)+.05*pow(a,60.));
      }
    }
  }
  if(!cloth&&id!=17.&&id!=15.&&id!=1.){ao*=mix(.42,1.,smoothstep(shade.x,shade.y,at.y));}
  c*=ao;
  return c/(1.+max(vec3f(0.),c-.87)*.87);
}
fn silver(c:vec3f)->vec3f{return mix(c,vec3f(dot(c,vec3f(.3,.59,.11))),.72);}
${chrome}
${gauges[bike]}`,[around,skyAt,reflectionFill]);
  const parts={surface,finish};
  programs.set(bike,parts);
  return parts
}

const around=wgslFn(`
fn seatAround(r:vec3f,sh:f32,satin:f32,spread:f32,noise:vec3f,clear:vec3f,softSky:vec3f)->vec3f{
  let t=r.y+.051*(noise.r-.5);
  let sky=mix(clear,softSky,min(1.,.126+satin*satin*.874+3.*spread));
  let road=mix(vec3f(.170,.160,.150),vec3f(.62,.60,.565),.75*sh+.19*noise.r);
  let trees=mix(vec3f(.108,.101,.08),vec3f(.50,.33,.13),smoothstep(.389,.759,noise.r));
  var land=mix(road,vec3f(.084,.091,.104),smoothstep(-.493,-.072,t));
  land=mix(land,trees,smoothstep(-.034,.061,t));
  let top=.048+.2*noise.g+.166*(1.-sh);
  let soft=.017+satin*.104+spread;
  return mix(land,sky,smoothstep(top-soft,top+soft,t));
}`);

// The windscreen is its own transparent mesh so the hand and machine
// remain visible through the cut edge. Edge widths are screen antialiased.
const pane=wgslFn(`
fn windscreen(uv:vec2f,n:vec3f,V:vec3f,r:vec3f,sh:f32,sun:vec3f,late:f32,
   noise:vec3f,clear:vec3f,softSky:vec3f)->vec4f{
  let facing=saturate(dot(V,n));
  let film=pow(1.-facing,3.);
  let a=saturate(dot(sun,r));
  let q=min(uv,1.-uv);
  let line=min(q.x*.62,uv.y*.44);
  let px=fwidth(line);
  let rim=1.-smoothstep(.0032-px,.0032+px,line);
  let bevel=1.-smoothstep(.006,.016,line);
  let glare=mix(vec3f(1.,.89,.756),vec3f(1.075,.805,.549),late);
  var c=mix(seatAround(r,sh,.35,0.,noise,clear,softSky),vec3f(.90,.94,.95),.72*rim);
  c+=glare*sh*.6*pow(a,220.);
  var alpha=.060+.30*film+.20*bevel+.55*rim+.5*sh*pow(a,220.);
  let small=smoothstep(.0009,.0015,px);
  let drawn=small*(1.-smoothstep(px,1.8*px,line));
  let inner=small*(1.-smoothstep(2.4*px,3.4*px,line));
  c=mix(c,vec3f(.86,.90,.92)*(.55+.45*sh),inner);
  alpha=mix(alpha,.42,inner);
  c=mix(c,vec3f(.17,.20,.21),.9*drawn);
  alpha=mix(alpha,.72,drawn);
  if(uv.y<0.){
    let dark=max(smoothstep(.16,.18,-uv.y),smoothstep(.03,.07,fwidth(uv.y)));
    c=mix(vec3f(.62,.67,.68)*(.55+.45*sh)+glare*sh*.3*pow(a,20.),vec3f(.12,.14,.15),dark);
    alpha=.85;
  }
  return vec4f(c,min(.92,alpha));
}`,[around]);

// Street fallback used while the two offscreen views are warming, or if
// the frame budget of the original game precludes real mirror renders.
const painted=wgslFn(`
fn streetBehind(r:vec3f,sh:f32,direction:vec2f,rider:vec3f,year:vec4f,
    palette:texture_2d_array<f32>,tiles:sampler,clear:vec3f,softSky:vec3f)->vec3f{
  let turn=atan2(r.z,r.x);
  let crown=textureSample(palette,tiles,vec2f(turn*1.27,.31),31).g;
  let leaf=textureSample(palette,tiles,vec2f(turn*3.1,r.y*2.6),31).rg;
  let air=mix(clear,softSky,.25);
  var wood=mix(vec3f(.17,.19,.10),vec3f(.55,.33,.12),smoothstep(.38,.66,.55*crown+.45*leaf.g));
  if(year.y>=.004){
    let value=dot(wood,vec3f(.38,.52,.1));
    wood=mix(wood,mix(vec3f(.52,.86,.27),vec3f(.78,1.08,.34),year.z)*value,year.y);
  }
  wood=mix(wood,vec3f(.46,.41,.37)*(.45+.75*dot(wood,vec3f(.33,.55,.12))),year.x);
  wood*=(.42+.9*leaf.r)*smoothstep(-.05,.05,r.y)*(.62+.38*sh);
  let ridge=.05+.17*crown+.05*(leaf.g-.5);
  let travel=r.xz*(1.12/max(.012,-r.y));
  let g=rider.xz+travel;
  let side=dot(travel,direction);
  let far=clamp(length(travel)/70.,0.,1.);
  let along=dot(g,vec2f(-direction.y,direction.x))/7.3;
  let wide=max(.03,1.6*fwidth(along));
  let px=max(.02,fwidth(side));
  if(r.y>-.012){return mix(wood,air,smoothstep(ridge-.012,ridge+.012,r.y));}
  let grit=textureSample(palette,tiles,g*.31,31).rgb;
  let seam=(1.-smoothstep(.0,wide,abs(fract(along)-.5)))*(.03/wide);
  var lane=vec3f(.31,.31,.32)*(.80+.34*grit.g)*(1.-.75*seam)*(.55+.45*sh);
  let edge=abs(side+1.2)-4.6;
  lane=mix(lane,vec3f(.52,.51,.48)*(.6+.4*sh),smoothstep(-px,px,edge));
  let verge=mix(vec3f(.21,.23,.13),vec3f(.43,.35,.17),grit.r)*(.6+.4*sh);
  let c=mix(lane,verge,smoothstep(.45-px,.45+px,edge));
  return mix(c,mix(wood,air,.35),far*far);
}`);

const behind=wgslFn(`
fn rearView(ray:vec3f,left:bool,l:mat4x4f,r:mat4x4f,meter:f32,late:f32,
    leftImage:texture_2d<f32>,leftSampler:sampler,rightImage:texture_2d<f32>,rightSampler:sampler)->vec3f{
  let v=vec4f(ray,0.);
  let q=select(r*v,l*v,left);
  let at=clamp(q.xy/max(q.w,.001)*vec2f(.5,-.5)+.5,vec2f(.004),vec2f(.996));
  var c=vec3f(0.);
  if(left){c=textureSampleLevel(leftImage,leftSampler,at,0.).rgb;}
  else{c=textureSampleLevel(rightImage,rightSampler,at,0.).rgb;}
  // Untagged render targets store linear scene energy.
  c=pow(max(c,vec3f(0.)),vec3f(1./2.2));
  c*=1.+(meter-1.)*(1.-.938*smoothstep(vec3f(.43),vec3f(.986),c));
  let y=dot(c,vec3f(.25,.67,.08));
  var s=mix(vec3f(y),c,.905);
  s*=mix(vec3f(.96,.997,1.066),vec3f(1.053,1.012,.946),smoothstep(.44,.9,y)*.89+.12);
  s*=mix(vec3f(1.),mix(vec3f(.984,.994,1.057),vec3f(1.057,1.003,.945),smoothstep(.19,.687,y)),late);
  s=max(vec3f(.0),s);
  let peak=max(s.r,max(s.g,s.b));
  if(peak>=.844){
    let range=.156;
    let end=min(vec3f(.844),s)+range*(1.-exp(-max(s-.844,vec3f(0.))/range));
    let luminant=.844+range*(1.-exp(-max(.0,peak-.844)/range));
    let hueSafe=s*(luminant/max(.001,peak));
    s=mix(hueSafe,end,.63+.257*smoothstep(.887,1.51,peak));
  }
  return s+.213*s*(1.-s)*(s*2.-.867);
}`);

const arm=wgslFn(`
fn rearArm(color:vec3f,p:vec3f,sh:f32,glass:vec3f,aim:vec2f,onBars:bool,bars:mat4x4f,
    eyes:vec3f,sleeve:vec3f,shoulder:vec4f,elbow:vec4f,wrist:vec4f,palm:vec4f,fingers:vec4f,
    direction:vec2f,sun:vec3f,late:f32,tone:vec3f,palette:texture_2d_array<f32>,tiles:sampler)->vec3f{
  let s=sign(p.x);
  var at=p;
  var n=vec3f(s*aim.x+(p.x-s*glass.x)*glass.z,aim.y+(p.y-glass.y)*glass.z,-1.);
  if(onBars){
    at=(bars*vec4f(at,1.)).xyz;
    n=(bars*vec4f(n,0.)).xyz;
  }
  let o=vec3f(s*at.x,at.yz);
  let d=reflect(normalize(at-eyes),normalize(n))*vec3f(s,1.,1.);
  var c=rearLimb(color,o,d,shoulder,elbow,sleeve,s,sh,direction,sun,late,tone,palette,tiles);
  c=rearLimb(c,o,d,elbow,wrist,sleeve,s,sh,direction,sun,late,tone,palette,tiles);
  return rearLimb(c,o,d,palm,fingers,vec3f(.170,.174,.188),s,sh,direction,sun,late,tone,palette,tiles);
}
fn rearLimb(c:vec3f,o:vec3f,d:vec3f,a:vec4f,b:vec4f,dye:vec3f,side:f32,sh:f32,dir:vec2f,
    sun:vec3f,late:f32,tone:vec3f,palette:texture_2d_array<f32>,tiles:sampler)->vec3f{
  let u=b.xyz-a.xyz;
  let w=o-a.xyz;
  let e=dot(u,d);
  let f=dot(w,d);
  let k=clamp((dot(u,w)-e*f)/(dot(u,u)-e*e),0.,1.);
  let gap=w+d*(k*e-f)-k*u;
  let r=mix(a.w,b.w,k);
  let q=length(gap)/r;
  let n=normalize(gap/r-d*sqrt(max(0.,1.-q*q)));
  let fold=textureSample(palette,tiles,vec2f(k*.34+a.w*7.,atan2(n.y,n.z)*.11),31).g;
  let world=vec3f(-dir.x*side*n.x+dir.y*n.z,n.y,-dir.y*side*n.x-dir.x*n.z);
  let face=dot(world,sun);
  let fill=mix(vec3f(.505,.554,.64),vec3f(.481,.518,.578),late)*(.91+.131*n.y+.061*face);
  let direct=mix(vec3f(.68,.59,.475),vec3f(.795,.589,.354),late)*pow(max(0.,face),.683)*sh;
  var cloth=dye*(.62+.76*fold)*(fill+direct);
  cloth+=vec3f(.671,.757,.837)*(.019+.13*q*q*q*q)*(.63+.37*n.y);
  return mix(c,cloth*tone,1.-smoothstep(r-.0022,r+.0022,q*r));
}`);

function street(u,pos,at,sh,r,d,late,palette,onBars){
  const left=at.x.greaterThan(0),shown=live(u.rearShown);
  const real=left.select(shown.x,shown.y);
  const eyes=uniformArray(u.rearView.value,'mat4'),limbs=uniformArray(u.limbs.value,'vec4');
  const tone=climateTone(u),picture=vec3(0).toVar();
  const rearL=atlas(u,'rearLeft'),rearR=atlas(u,'rearRight');
  If(real.lessThan(1),()=>{
    const ray=r.normalize();
    const color=painted(ray,sh,d,live(u.rider),live(u.foliageYear),palette,sampler(palette),
      reflectionSky(u,ray),softSky(u,ray,late));
    picture.assign(climateLit(u,color,vec3(0),vec3(0),pos))
  });
  If(real.greaterThan(0),()=>{
    const color=behind(r,left,eyes.element(0),eyes.element(1),live(u.meter),late,
      rearL,sampler(rearL),rearR,sampler(rearR));
    picture.assign(mix(picture,color,real))
  });
  const jacket=arm(picture,at,sh,live(u.glass),live(u.aim),bool(onBars),live(u.bars),
    live(u.eyes),live(u.sleeve),...u.limbs.value.map((_,i)=>limbs.element(i)),d,live(u.sun),
    late,tone,palette,sampler(palette));
  const q=uv().sub(.5).abs();
  const c=mix(jacket,vec3(.70,.76,.82).mul(tone),.06)
    .mul(q.x.max(q.y).smoothstep(.43,.50).mul(.35).oneMinus());
  return c.div(c.sub(.87).max(0).mul(.87).add(1))
}
const noise=(palette,r)=>palette.sample(r.xz.mul(1.13).add(r.y.mul(.165))).depth(31).rgb;

export function motorView(src,bike,isPane){
  const u=src.uniforms,m=actorSurface(src),d=live(u.direction),rider=live(u.rider);
  const pos=rider.add(orient(d,positionWorld)).sub(vec3(0,.2,0));
  const view=positionWorld.negate().normalize(),V=orient(d,view),late=lowSun(u);
  const palette=texture(u.palette.value),normal=attribute('normal','vec3');
  if(isPane){
    const raw=varying(modelNormalMatrix.mul(normal).normalize()).normalize();
    const n=orient(d,view.dot(raw).lessThan(0).select(raw.negate(),raw));
    const r=V.negate().reflect(n);
    return litActor(m,u,n,sh=>{
      const windscreen=pane(uv(),n,V,r,sh,live(u.sun),late,noise(palette,r),reflectionSky(u,r),softSky(u,r,late)).toVar();
      return vec4(climateLit(u,windscreen.rgb,n,vec3(0),pos),windscreen.a)
    },true,pos,rider)
  }
  const rig=attribute('rig','vec4'),dressed=live(u.dressed),id=rig.x.round().sub(32);
  const body=pose(positionGeometry,normal,rig,dressed,live(u.cuff),live(u.glass),live(u.aim),
    live(u.throttle),live(u.brake),live(u.bars)).toVar();
  m.positionNode=body.element(0);
  m.maskNode=id.notEqual(-22).or(dressed.z.equal(0));
  const raw=varying(modelNormalMatrix.mul(body.element(1)).normalize()).normalize();
  const n=frontFacing.select(raw,raw.negate());
  const spread=dFdx(n).abs().add(dFdy(n).abs()).length().mul(.9).min(.35);
  const {surface,finish}=materials(bike),fabric=texture(u.swatch.value),dash=texture(u.dash.value);
  const detail=surface(id,n,positionWorld,positionGeometry,attribute('tint','vec3'),uv(),spread,
    frontFacing.not(),palette,sampler(palette),fabric,sampler(fabric)).toVar();
  const N=orient(d,detail.element(1)),r=V.negate().reflect(N);
  const onBars=!!src.userData.mirrorsOnBars;
  return litActor(m,u,orient(d,n),sh=>Fn(()=>{
    const color=vec3(0).toVar();
    If(id.equal(15).and(frontFacing),()=>{
      color.assign(street(u,pos,positionGeometry,sh,r,d,late,palette,onBars))
    }).Else(()=>{
      const c=finish(id,detail,N,V,r,sh,frontFacing.not(),pos,positionGeometry,uv(),live(u.shade),spread,
        noise(palette,r),dash,sampler(dash),live(u.canvas),live(u.revs),live(u.pace),...environment(u)).toVar();
      const glow=id.equal(17).select(c.mul(.5),vec3(0));
      color.assign(id.equal(15).select(c,climateLit(u,c,N,glow,pos)))
    });
    return color
  })(),false,pos,rider)
}
