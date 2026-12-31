// Roadside scenery is batched with parked cars. Tile values denote its
// enamel finishes, crosswalk clock, signs and the food vendors' print atlas.
import {Fn,If,atan,attribute,cameraPosition,dFdx,dFdy,float,frontFacing,mix,modelWorldMatrix,positionGeometry,
  positionWorld,sampler,texture,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,atlas,linear,litActor,lit,live,lowSun} from './actor-lighting.js';
import {litAt} from './campus-daylight.js';
import {fogged} from './campus-climate.js';
import {reflectionSky} from './game-lake.js';

// signals.js signalFace, with the same two independent direction clocks.
const signal=wgslFn(`
fn signalPixels(id:f32,uv:vec2f,clock:vec4f)->vec3f{
  let footprint=length(fwidth(uv));
  if(id<20.||id>25.){return vec3f(0.);}
  let phase=select(clock.zw,clock.xy,id%2.<.5);
  var p=uv-.5;
  let aa=clamp(.175*footprint,.001,.042);
  if(id>=24.){return crossing(p*vec2f(.568,.439),phase,aa);}
  if(id>=22.){p=vec2f(-p.y,p.x);}
  p*=vec2f(1.49,.703);
  let edge=abs(p)-vec2f(.648,.255);
  let border=smoothstep(.028-aa,.04+aa,length(max(edge,vec2f(0.))));
  let idx=clamp(floor(p.x/.393+1.5),0.,2.);
  let lens=p-vec2f(.393*(idx-1.),0.);
  let light=select(select(vec3f(.019,1.072,.814),vec3f(1.35,.724,.036),idx<1.5),vec3f(1.37,.209,.055),idx<.5);
  let activeLens=1.-step(.5,abs(idx-phase.x));
  let r=length(lens);
  let rim=1.-smoothstep(.144-aa,.15+aa,r);
  let housing=1.-smoothstep(.178-aa,.188+aa,max(abs(lens.x),abs(lens.y)));
  let glass=1.-smoothstep(.0,.163,r);
  let glint=smoothstep(.055,.139,-lens.y-.28*lens.x);
  let diode=.068*cos(521.*lens.x)*cos(521.*lens.y)*(1.-smoothstep(.003,.023,footprint));
  let lit=mix(light*.134+glint*.113,light*(1.013+diode)+.12*glass,activeLens);
  let plate=mix(vec3f(.103,.11,.12),vec3f(.078),housing);
  return mix(mix(plate,vec3f(1.03,.767,.093),border),lit,rim);
}
fn signalStrip(p:vec2f,a:vec2f,b:vec2f)->f32{
  let ba=b-a;
  return length(p-a-ba*saturate(dot(p-a,ba)/dot(ba,ba)));
}
fn countdown(p:vec2f,num:f32,aa:f32)->f32{
  let q=abs(p);
  let top=p.y>.0;
  let right=select(num!=2.,num!=5.&&num!=6.,top);
  let left=select(num==0.||num==2.||num==6.||num==8.,num!=1.&&num!=2.&&num!=3.&&num!=7.,top);
  let vertical=select(left,right,p.x>.0);
  let horizontal=select(num!=1.&&num!=4.&&(top||num!=7.),num!=0.&&num!=1.&&num!=7.,q.y<.057);
  let a=select(1.,max(abs(q.x-.047),abs(q.y-.058)-.044),vertical);
  let b=select(1.,max(abs(q.y-select(.115,0.,q.y<.057)),q.x-.037),horizontal);
  return 1.-smoothstep(.007-aa,.011+aa,min(a,b));
}
fn crossing(p:vec2f,phase:vec2f,aa:f32)->vec3f{
  let go=phase.x>1.5;
  let walk=go&&phase.y>12.;
  let flash=go&&!walk;
  var d=1.;
  let red=vec3f(1.15,.232,.052);
  var color=vec3f(.053,.061,.063);
  if(p.x<.0){
    let a=p+vec2f(.135,.0);
    if(walk){
      d=length(a-vec2f(-.027,.126))-.028;
      d=min(d,signalStrip(a,vec2f(-.016,.068),vec2f(.003,-.018))-.029);
      d=min(d,signalStrip(a,vec2f(-.088,.008),vec2f(-.022,.074))-.014);
      d=min(d,signalStrip(a,vec2f(-.013,.074),vec2f(.061,.05))-.015);
      d=min(d,signalStrip(a,vec2f(.061,.05),vec2f(.079,-.004))-.014);
      d=min(d,signalStrip(a,vec2f(-.003,-.014),vec2f(-.078,-.14))-.019);
      d=min(d,signalStrip(a,vec2f(.002,-.019),vec2f(.072,-.139))-.02);
    }else if(!flash||fract(phase.y)>.4){
      d=max(abs(a.x-.012)-.072,abs(a.y+.035)-.076);
      d=min(d,signalStrip(a,vec2f(-.09,.011),vec2f(-.043,-.075))-.023);
      d=min(d,max(abs(a.x-.011)-.053,abs(a.y+.119)-.023));
      let i=clamp(floor((a.x+.065)*26.),0.,3.);
      d=min(d,signalStrip(a,vec2f(i*.038-.046,.023),vec2f(i*.038-.048,.144-abs(i-1.4)*.022))-.014);
    }
    color+=select(red,vec3f(1.16,1.17,1.13),walk)*(1.-smoothstep(-aa,aa,d));
  }else if(flash){
    let n=ceil(phase.y);
    if(p.x>.133){color+=red*countdown(p-vec2f(.198,0.),n%10.,aa);}
    else if(n>=10.){color+=red*countdown(p-vec2f(.068,0.),1.,aa);}
  }
  return color;
}`);

const enamel=wgslFn(`
fn roadsidePaint(id:f32,uv:vec2f,pos:vec3f,n:vec3f,view:vec3f,d:f32,
  tint:vec3f,sh:f32,light:f32,front:bool,stamp:vec3f,
  palette:texture_2d_array<f32>,tiles:sampler,stop:texture_2d<f32>,ss:sampler,
  cart:texture_2d<f32>,cs:sampler,plate:texture_2d<f32>,ps:sampler)->mat3x3f{
  var base=tint;
  var normal=n;
  let near=1.-smoothstep(11.,38.,d);
  let F=pow(1.-saturate(abs(dot(n,view))),3.);
  var gloss=.0;
  var spec=.0;
  var power=44.;
  var ambient=.0;
  let dx=dpdx(uv);
  let dy=dpdy(uv);
  let p=(pos.xy+pos.z*vec2f(.28,.741))*1.11;
  let sx=dpdx(p);
  let sy=dpdy(p);
  let fiber=vec2f(uv.x*.34,uv.y*7.2+.036*sin(uv.x*4.5)+pos.y*.04);
  let fx=dpdx(fiber);
  let fy=dpdy(fiber);
  if(id<0.){
    base*=stamp;
    if(id==-20.){
      let wrinkle=sin(uv.x*17.+1.71*uv.y+1.37*sin(uv.x*5.3+uv.y*6.7));
      normal=normalize(n+vec3f(wrinkle*.093,.039*sin(uv.y*17.),wrinkle*.042));
      let freq=vec2f(3.,5.);
      base*=.95+.055*wrinkle+.096*textureSampleGrad(palette,tiles,uv*freq,31,dx*freq,dy*freq).b;
      spec=.076;
      power=13.;
    }else if(id==-12.){
      let grain=textureSampleGrad(palette,tiles,fiber,31,fx,fy).rgb;
      let slat=sin(uv.y*331.+2.*sin(uv.x*3.31+uv.y*47.)+grain.b*3.11);
      base=mix(base,tint*vec3f(.807,.543,.33),.71);
      base*=.879+slat*.052+.247*grain.g;
      spec=.176;
      power=27.;
    }
  }else if(id==0.){
    let worn=textureSampleGrad(palette,tiles,p,31,sx,sy).g;
    base*=.924+.145*worn;
    spec=(.107+.076*worn)*near;
    power=34.;
    base+=F*vec3f(.027,.031,.039);
  }else if(id==1.||id==8.){
    var rubber=.0;
    if(id==8.){
      let pillar=abs(uv.x+.194+.119*uv.y);
      let divider=abs(uv.x+1.19+.092*uv.y);
      rubber=1.-smoothstep(.053,.067,pillar);
      rubber=max(rubber,1.-smoothstep(.009,.018,divider));
      rubber=max(rubber,1.-smoothstep(.014,.061,min(uv.y,1.-uv.y)));
    }else{
      rubber=1.-smoothstep(.008,.067,min(uv.y,1.-uv.y));
    }
    base*=.71+.16*uv.y;
    base=mix(base,vec3f(.082,.085,.092),rubber);
    base+=vec3f(.016,.026,.032)*smoothstep(.09,.27,uv.y);
    gloss=(.49+.38*F)*(.91-.635*rubber);
    spec=.612;
    power=204.;
    ambient=.23;
  }else if(id==2.||id==9.||id==10.){
    gloss=.117+.423*F;
    spec=.439;
    power=141.;
    base+=vec3f(.053*pow(light,12.)*sh);
    if(id>8.){
      let x=abs(uv.x);
      let y=uv.y;
      let grille=select(.0,1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)),id==9.);
      let inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
      let low=1.-smoothstep(.246,.273,y);
      let slats=smoothstep(.6,.873,cos(y*179.));
      let masking=max(grille,max(inlet,low));
      let mesh=(.027+.069*slats+.021*sin(x*151.))*inlet+grille*(.019+.249*slats)+low*.091;
      base=mix(base,vec3f(.062,.067,.072)+mesh,masking);
      gloss=mix(gloss,.021+.141*grille*slats,masking);
      spec*=1.-.684*masking;
      if(id==10.){
        base*=1.-.37*(1.-smoothstep(.009,.023,abs(y-.536)));
        base*=1.-.21*(1.-smoothstep(.327,.376,x))*smoothstep(.531,.619,y)*(1.-smoothstep(.756,.827,y));
      }
    }
  }else if(id==3.){
    gloss=.342+.33*F;
    spec=.532;
    power=88.;
    base+=vec3f(.151*pow(light,16.)*sh);
  }else if(id==4.){
    let r=uv.y;
    if(r>.315){base*=.67+.31*smoothstep(-.66,-.46,sin(uv.x*502.65+uv.y*469.));}
    else{
      base*=.92+.21*smoothstep(.632,.973,cos(r*347.));
      let letters=smoothstep(.253,.262,r)*(1.-smoothstep(.273,.279,r));
      base+=vec3f(.024*letters*step(.5,fract(uv.x*132.)));
    }
    spec=.071;
    power=12.;
  }else if(id==5.){
    let bar=smoothstep(.786,.85,uv.y);
    let ring=1.-smoothstep(.047,.075,abs(length((uv-vec2f(.394,.44))*vec2f(4.9,1.))-.315));
    let lens=1.-smoothstep(.103,.249,abs(uv.x-.317));
    let amber=smoothstep(.788,.943,uv.x);
    if(base.g>.32){
      base*=.33+.43*lens+.49*ring+.031*sin(266.*uv.x);
      base=mix(base,vec3f(.976,.67,.24),amber);
      base=mix(base,vec3f(.928,.957,1.),bar);
      ambient=.28+.51*bar;
    }else{
      base*=.77+.13*sin(uv.y*38.)+.147*step(.42,uv.x);
      base+=vec3f(.378,.079,.042)*bar+vec3f(.39,.475,.49)*smoothstep(.36,.475,uv.y)*(1.-smoothstep(.536,.603,uv.y));
      ambient=.31;
    }
    gloss=.131+.17*F;
    spec=.701;
    power=94.;
  }else if(id==26.){
    base=select(vec3f(.568,.589,.598),textureSampleGrad(stop,ss,uv,dx,dy).rgb,front);
    spec=.13;
    power=29.;
    ambient=select(0.,.19,front);
  }else if(id==27.){
    base*=textureSampleGrad(cart,cs,uv,dx,dy).rgb;
    spec=.087;
    power=34.;
    gloss=.022+.092*F;
  }else if(id==7.){
    base*=textureSampleGrad(plate,ps,uv,dx,dy).rgb;
    spec=.176;
    power=29.;
  }else{
    base*=.94+.13*textureSampleGrad(palette,tiles,uv,31,dx,dy).r;
    spec=.039;
    power=21.;
  }
  return mat3x3f(base,normal,vec3f(gloss,spec*pow(light,power)*sh,ambient));
}`);

function flagMotion(m,u,tile){
  const t=live(u.time),q=uv(),phase=t.mul(4).sub(q.x.mul(6)).add(q.y);
  const sway=vec3(0,phase.sin().mul(.091),t.mul(3).sub(q.x.mul(8)).sin().mul(.16)).mul(q.x);
  m.positionNode=positionGeometry.add(tile.sub(21).abs().lessThan(.2).select(sway,vec3(0)))
}

function reflection(u,ray,sh,theta,leaves){
  const canopy=leaves.g.sub(.53).mul(.53).add(theta.mul(14).sin().mul(.087)).add(.17);
  const soil=mix(vec3(.13,.114,.096),vec3(.532,.541,.522),leaves.r.mul(.35).add(.36));
  const base=mix(soil,vec3(.135,.129,.121),ray.y.smoothstep(-.343,-.038));
  const land=base.add(vec3(.116,.077,.023).mul(leaves.b).mul(ray.y.smoothstep(-.12,.021))).mul(sh.mul(.515).add(.391));
  const sky=reflectionSky(u,ray).mul(sh.mul(.26).add(.68));
  return mix(land,sky,ray.y.sub(canopy).smoothstep(-.093,.069))
}
function pair(map){return [map,sampler(map)]}
const print=wgslFn(`
fn roadsidePrint(id:f32,st:vec2f,tiles:texture_2d_array<f32>,s:sampler)->vec4f{
  let dx=dpdx(st);
  let dy=dpdy(st);
  if(id>=0.){return vec4f(1.);}
  return textureSampleGrad(tiles,s,st,i32(clamp(-id,0.,75.)),dx,dy);
}`);

export function streetMaterial(src){
  const u=src.uniforms,m=actorSurface(src),tile=attribute('tile','float'),id=tile.negate().round();
  flagMotion(m,u,tile);
  const base=attribute('tint','vec3');
  const normal=varying(modelWorldMatrix.mul(vec4(attribute('normal','vec3'),0)).xyz).normalize();
  const n=id.equal(26).and(frontFacing.not()).select(normal.negate(),normal);
  const dir=cameraPosition.sub(positionWorld),view=dir.normalize(),ray=view.negate().reflect(n);
  const glint=ray.dot(live(u.sun)).max(0),late=lowSun(u);
  const map=texture(u.palette.value);
  const stamp=print(id,uv(),...pair(map)).toVar();
  m.maskNode=id.greaterThanEqual(0).or(stamp.a.greaterThanEqual(.41));
  m.maskShadowNode=m.maskNode;
  const stop=atlas(u,'stopPlate'),cart=atlas(u,'cartPrint'),plate=atlas(u,'wisconsin');
  const lens=id.greaterThanEqual(20).and(id.lessThanEqual(25));
  return litActor(m,u,n,sh=>Fn(()=>{
    // Resolve each kind once before the shared night-light and fog
    // operations. A signal face is emissive regardless of the sunlight.
    const color=vec3(0).toVar(),surface=vec3(0).toVar(),glow=vec3(0).toVar();
    If(lens,()=>{
      const face=signal(id,uv(),live(u.campusSignals)).toVar();
      color.assign(face);
      const intensity=face.r.max(face.g).smoothstep(.6,.95);
      glow.assign(face.mul(intensity).mul(face.r.min(face.g).lessThan(.5).select(float(.7),float(0))))
    }).Else(()=>{
      const layers=enamel(id,uv(),positionWorld,n,view,dir.length(),base,sh,glint,frontFacing,
        stamp.rgb,...pair(map),...pair(stop),...pair(cart),...pair(plate)).toVar();
      const rgb=layers.element(0),params=layers.element(2);
      surface.assign(layers.element(1));
      color.assign(mix(litAt(u,rgb,surface,sh),rgb,params.z));
      const theta=atan(ray.z,ray.x).mul(.63662);
      const st=vec2(theta,ray.y).mul(.784).add(positionWorld.xz.mul(.014));
      const dx=dFdx(st).toVar(),dy=dFdy(st).toVar();
      If(params.x.greaterThan(0),()=>{
        const leaves=map.sample(st).depth(31).grad(dx,dy).rgb;
        color.assign(mix(color,reflection(u,ray,sh,theta,leaves),params.x))
      });
      color.addAssign(mix(vec3(1,.932,.82),vec3(1.077,.827,.587),late).mul(params.y))
    });
    return linear(fogged(u,color,surface,glow))
  })())
}

export function streetSign(src,bus){
  const m=actorSurface(src),u=src.uniforms,tile=attribute('tile','float');
  const tint=attribute('tint','vec3'),printed=tile.greaterThan(.5);
  const n=attribute('normal','vec3').normalize(),view=cameraPosition.sub(positionWorld).normalize();
  const shine=view.negate().reflect(n).dot(live(u.sun)).max(0);
  if(bus){
    const stamp=atlas(u,'plates',uv());
    const base=printed.select(stamp.rgb,tint);
    return litActor(m,u,n,sh=>linear(fogged(u,litAt(u,base,n,sh).add(shine.pow(30).mul(.12).mul(sh)),n)))
  }
  flagMotion(m,u,tile);
  const signs=atlas(u,'signs',uv());
  m.maskNode=printed.not().or(signs.a.greaterThanEqual(.46));
  m.maskShadowNode=m.maskNode;
  const q=vec2(positionWorld.x.add(positionWorld.z),positionWorld.y);
  const wear=texture(u.palette.value,q.mul(1.7)).depth(37).rgb.mul(.2).add(.87)
    .mul(texture(u.palette.value,q.mul(.43)).depth(31).r.mul(.1).add(.95));
  const color=tint.mul(printed.select(signs.rgb,wear));
  const rim=view.dot(n).max(0).oneMinus();
  const reflect=printed.select(tile.greaterThan(2.5).select(float(.51),
    tile.greaterThan(1.5).select(float(.24),float(.36))),float(.06));
  return litActor(m,u,n,sh=>{
    const ink=mix(lit(u,color,n,sh),color,reflect).add(vec3(.066,.078,.084).mul(rim.mul(rim))).add(shine.pow(54).mul(.14));
    return linear(fogged(u,ink,vec3(0)))
  })
}
