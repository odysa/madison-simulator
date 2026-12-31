// City traffic uses the original per-vehicle controls, route textures,
// geometry groups and projection grids from life-traffic-surface / bus-paint.
import {Vector3} from 'three/webgpu';
import {Fn,If,atan,attribute,cameraPosition,dFdx,dFdy,mix,modelWorldMatrix,positionGeometry,positionWorld,
  sampler,texture,uniform,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {vehicles} from '../bus-chassis.js';
import {reflectionMap} from '../landmark-reflections.js';
import {actorSurface,atlas,linear,litActor,live,visible} from './actor-lighting.js';
import {wallProbe,reflectionHash} from './actor-reflections.js';
import {probe} from './campus-daylight.js';
import {climateTone,fogged} from './campus-climate.js';
import {reflectionSky} from './game-lake.js';
import {rayInfluence,traceReflection} from './game-rays.js';

const bus=vehicles.long;
const joint=bus.front+bus.base+bus.joint;
// bus-coach.js. The fold spans 9.1 to 10.7 metres behind the bumper.
// Axis codes above 50 encode folding and sliding passenger door leaves.
const motion=wgslFn(`
fn roadMotion(pos:vec3f,normal:vec3f,axis:f32,ride:vec4f,shape:vec4f,
  coach:vec4f,bend:vec4f,isCoach:bool)->mat3x3f{
  var p=pos;
  var n=normal;
  let door=abs(axis);
  let side=sign(axis);
  if(isCoach&&door>150.){
    let left=step(250.,door);
    let opening=mix(ride.w,coach.z,left);
    p.x+=(left*2.-1.)*.062*smoothstep(0.,.18,opening);
    p.z+=side*.64*smoothstep(.12,1.,opening);
  }else if(door>select(5.,50.,isCoach)){
    let center=door-select(10.,100.,isCoach);
    let leaf=select(.68,.54,isCoach);
    let u=clamp(side*(p.z-center),0.,leaf);
    let s=sin(ride.w*1.423);
    let c=cos(ride.w*1.423);
    p.x+=s*min(u,leaf-u);
    p.z=center+side*(leaf-(leaf-u)*c);
    let h=s*side*sign(.5*leaf-u);
    n=vec3f(c*n.x+h*n.z,n.y,-h*n.x+c*n.z);
  }else if(axis!=0.){
    let hub=vec2f(shape.x,axis);
    let wheel=trafficRotation(ride.x);
    p=vec3f(p.x,hub+wheel*(p.yz-hub));
    n=vec3f(n.x,wheel*n.yz);
    if(isCoach&&axis>1.){
      let pivot=vec2f(axis,sign(p.x)*1.06);
      let steer=trafficRotation(bend.z);
      p=vec3f(pivot+steer*(p.zx-pivot),p.y).yzx;
      n=vec3f(steer*n.zx,n.y).yzx;
    }
  }
  if(isCoach&&coach.w>.5){
    var part=saturate((${(joint*.5-9.1).toFixed(4)}-pos.z)/1.6);
    if(axis!=0.){part=step(1.,part);}
    let hinge=vec2f(${(-joint*.5).toFixed(4)},0.);
    let twist=trafficRotation(part*bend.w);
    p=vec3f(twist*p.xy,p.z);
    n=vec3f(twist*n.xy,n.z);
    let pitch=trafficRotation(part*bend.y);
    p=vec3f(p.x,hinge+pitch*(p.zy-hinge)).xzy;
    n=vec3f(n.x,pitch*n.zy).xzy;
    let yaw=trafficRotation(part*bend.x);
    p=vec3f(hinge+yaw*(p.zx-hinge),p.y).yzx;
    n=vec3f(yaw*n.zx,n.y).yzx;
  }
  return mat3x3f(p,n,vec3f(0.));
}
fn trafficRotation(a:f32)->mat2x2f{
  let s=sin(a);
  let c=cos(a);
  return mat2x2f(c,s,-s,c);
}`);

const paint=wgslFn(`
fn busLivery(p:vec2f,longBus:bool)->vec3f{
  let mid=busOver(p.x-3.94-(3.3-p.y)*.68)*(1.-busOver(p.x-11.47-(3.3-p.y)*.46));
  let k=p.x-(p.y-.3)*.42;
  let high=busOver(p.y-2.42);
  let blue=vec3f(.108,.272,.56);
  let white=vec3f(.919,.914,.891);
  let band=(1.-high)*busOver(1.262-p.y);
  var stripes=mix(blue,vec3f(.713,.075,.1),busOver(k-8.25));
  stripes=mix(stripes,vec3f(.85,.47,.061),busOver(k-8.6));
  let inside=busOver(k-7.9)*(1.-busOver(k-8.95));
  let lower=mix(white,stripes,inside*band);
  return select(mix(lower,mix(stripes,white,busOver(k-8.95)),high),
    mix(vec3f(.066,.176,.361),vec3f(.925,.926,.916),mid),longBus);
}
fn busOver(edge:f32)->f32{
  let w=max(.0025,.7*fwidth(edge));
  return smoothstep(-w,w,edge);
}`);
const lettering=wgslFn(`
fn busLettering(signs:texture_2d<f32>,ss:sampler,st:vec2f,id:f32,coach:vec4f)->vec3f{
  let dx=dpdx(st);
  let dy=dpdy(st);
  var uv=st;
  var start=vec2f(0.);
  var scale=vec2f(1.);
  if(id==22.){
    let i=clamp(floor(uv.x),0.,3.);
    scale=vec2f(.03125,.125);
    uv.x-=i;
    start=vec2f(.5+.03125*(floor(coach.y/pow(10.,3.-i)+.001)%10.),0.);
  }else if(id==11.||id==23.){
    if(coach.x<0.){return vec3f(.03,.033,.036);}
    scale=vec2f(select(.4375,.0625,id==23.),.125);
    start=vec2f(.5*floor(coach.x/8.+.001),.875-.125*floor((coach.x+.001)%8.));
    if(id==23.){start.x+=.4375;}
  }else{return vec3f(1.);}
  return textureSampleGrad(signs,ss,start+uv*scale,dx*scale,dy*scale).rgb;
}`);

const nearby=wgslFn(`
fn roadReflection(base:vec3f,soil:vec3f,sky:vec3f,p:vec3f,ray:vec3f,shape:vec4f,gloss:f32,
  sun:vec3f,late:f32,quality:f32,season:vec4f,tone:vec3f,
  walls:texture_2d<f32>,trees:texture_2d<f32>,crowns:texture_2d<f32>,cs:sampler)->vec3f{
  if(gloss<=.001||shape.y<=.5||shape.z<=.5||ray.y<=-.31||ray.y>=.83){return base;}
  let origin=vec2f(${reflectionMap.ox}.,${reflectionMap.oz}.);
  let pitch=${reflectionMap.S}.;
  let direction=normalize(ray.xz);
  let detail=select(.28,1.,quality>.5);
  let pavement=mix(soil,sky,smoothstep(-.047,.189,ray.y));
  var outdoor=reflectedWall(pavement,p,ray,direction,detail,sun,late,origin,pitch,walls);
  let extent=vec2i(textureDimensions(trees));
  for(var i=0;i<2;i++){
    if(i==0&&quality<=.5){continue;}
    let d=select(8.47,17.6,i==0);
    let cell=vec2i(floor((p.xz+direction*d-origin)/pitch));
    if(any(cell<vec2i(0))||any(cell>=extent)){continue;}
    let tree=textureLoad(trees,cell,0);
    let height=abs(tree.w);
    if(height<1.){continue;}
    let center=tree.xz+(vec2f(cell)+.5)*pitch+origin;
    let delta=center-p.xz;
    let along=dot(delta,direction);
    if(along<.644){continue;}
    let side=dot(delta,vec2f(-direction.y,direction.x));
    let y=p.y+along*ray.y/max(.106,length(ray.xz))-tree.y;
    let uv=vec2f(.5+side/(height*select(.891,.616,tree.w<0.)),y/height);
    let edge=min(uv,1.-uv);
    if(min(edge.x,edge.y)<.019){continue;}
    let variation=windowHash(floor(center*31.));
    let idx=select(floor(variation*2.99),3.,tree.w<0.);
    let offset=vec2f(idx%2.,1.-floor(idx*.5));
    let texel=textureSampleLevel(crowns,cs,(offset+uv)*.5,clamp(log2(2.34*along/height),1.,4.));
    let pigment=mix(vec3f(.696,.241,.061),vec3f(.943,.679,.165),variation);
    let green=mix(vec3f(.52,.86,.27),vec3f(.78,1.08,.34),season.z)*dot(pigment,vec3f(.38,.52,.1));
    let tint=select(mix(pigment,green,season.y),vec3f(.142,.229,.156),tree.w<0.);
    var canopy=texel.rgb*mix(vec3f(.303,.266,.212),tint,smoothstep(.189,.328,uv.y));
    let bare=select(season.x,0.,tree.w<0.);
    let twig=vec3f(.46,.41,.37)*(.45+.75*dot(canopy,vec3f(.33,.55,.12)));
    canopy=mix(canopy,twig,bare*bare)*tone;
    outdoor=mix(outdoor,canopy*(.458+uv.y*.643),.867*smoothstep(.071,.649,texel.a)*(1.-.72*bare));
  }
  return mix(base,outdoor,.869);
}`,[wallProbe,reflectionHash]);

// Paint, glass and reflective trim are sparse features of the same body.
// Return the lighting inputs together, so the wear, stripe and lamp math
// runs once even for bodywork using all reflection and weather channels.
const finish=wgslFn(`
fn roadFinish(id:f32,uv:vec2f,base:vec3f,n:vec3f,v:vec3f,glint:f32,visibility:f32,
  ride:vec4f,shape:vec4f,body:vec3f,isCoach:bool,livery:vec3f,label:vec3f,
  plate:texture_2d<f32>,ps:sampler,signs:texture_2d<f32>,ss:sampler,
  palette:texture_2d_array<f32>,tiles:sampler,late:f32,sun:vec3f,field:vec3f)->mat3x3f{
  let dx=dpdx(uv);
  let dy=dpdy(uv);
  var sh=visibility;
  var b=base;
  let F=pow(1.-saturate(abs(dot(n,v))),3.);
  var gloss=0.;
  var power=72.;
  var spec=.065;
  var emission=0.;
  var opacity=1.;
  if(id==1.||id==8.||id==13.||id==19.){
    var rubber=0.;
    if(id==8.){
      let pillar=abs(uv.x+.194+.119*uv.y);
      rubber=1.-smoothstep(.046,.061,pillar);
      rubber=max(rubber,1.-smoothstep(.011,.018,abs(uv.x+1.19+.092*uv.y)));
      rubber=max(rubber,1.-smoothstep(.013,.057,min(uv.y,1.-uv.y)));
    }else if(id==1.){rubber=1.-smoothstep(.011,.075,min(uv.y,1.-uv.y));}
    b*=.596+.11*uv.y;
    b=mix(b,vec3f(.068,.071,.074),rubber);
    gloss=(.46+.49*F)*(1.-.85*rubber);
    emission=.36;
    spec=.71;
    power=183.;
    if(id==13.||id==19.){
      let sunshade=smoothstep(.819,.94,uv.y);
      gloss=min(.976,gloss+.243-.176*sunshade);
      b=mix(b,vec3f(.03,.046,.067),sunshade);
    }
    if(shape.y>.5){
      let tint=select(select(.466,.547,id==19.),.413+.321*smoothstep(.86,.96,uv.y),id==13.);
      opacity=mix(tint+(1.-tint)*F,.996,rubber);
      if(dot(n,v)<0.){
        gloss=.04;
        opacity=select(max(.759,opacity),.31,isCoach);
        spec=0.;
      }
    }
  }else if(id==2.||id==9.||id==10.||id==12.||id==20.){
    gloss=.135+.448*F;
    spec=.445;
    power=166.;
    b*=body;
    if(shape.w>.5){emission=.065;}else{gloss*=.881;}
    b+=vec3f(.056*pow(glint,13.)*sh);
    if(id==20.){
      b=livery+.05*pow(glint,13.)*sh;
    }else if(id==12.){
      let line=.683-.169*smoothstep(-2.64,2.029,uv.x)+.195*smoothstep(1.,5.,uv.x);
      let y=uv.y-line;
      b=mix(vec3f(.089,.256,.437),b,smoothstep(-.004,.004,y));
      b=mix(b,vec3f(.194,.591,.605),1.-smoothstep(.042,.05,abs(y+.009)));
      b=mix(b,vec3f(.562,.718,.243),1.-smoothstep(.022,.031,abs(y-.087)));
      b=mix(vec3f(.074,.096,.107),b,smoothstep(.249,.274,uv.y));
      b*=.91+.09*smoothstep(.265,.628,uv.y);
    }else if(id>8.){
      let x=abs(uv.x);
      let y=uv.y;
      let grille=select(.0,1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)),id==9.);
      let inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
      let low=1.-smoothstep(.246,.273,y);
      let slats=smoothstep(.6,.873,cos(y*179.));
      let masking=max(grille,max(inlet,low));
      let fins=(.027+.069*slats+.021*sin(x*151.))*inlet+grille*(.019+.249*slats)+low*.091;
      b=mix(b,vec3f(.062,.067,.072)+fins,masking);
      gloss=mix(gloss,.021+.141*grille*slats,masking);
      spec*=1.-.684*masking;
      if(id==10.){b*=1.-.351*(1.-smoothstep(.009,.023,abs(y-.536)));}
    }
  }else if(id==3.){
    gloss=.34+.339*F;
    spec=.517;
    power=97.;
    b+=vec3f(.15*pow(glint,16.)*sh);
  }else if(id==4.||id==17.){
    let r=uv.y*select(1.,.678,id==17.);
    if(r>.311){
      b*=.702+.289*smoothstep(-.66,-.46,sin(uv.x*502.65+r*469.));
    }else{
      b*=.92+.21*smoothstep(.632,.973,cos(r*347.));
      let lettering=smoothstep(.253,.262,r)*(1.-smoothstep(.273,.279,r));
      b+=vec3f(.024*lettering*step(.5,fract(uv.x*132.)));
    }
    spec=.073;
    power=16.;
  }else if(id==5.||id==16.){
    let bar=smoothstep(.79,.86,uv.y);
    if(b.g>.32){
      let ring=1.-smoothstep(.034,.087,abs(length((uv-vec2f(.394,.44))*vec2f(select(2.4,4.9,id==5.),1.))-.315));
      let lens=1.-smoothstep(.106,.239,abs(uv.x-.317));
      b*=.398+.412*lens+.49*ring+.039*sin(163.*uv.x);
      b=mix(b,vec3f(.987,.688,.247),smoothstep(.841,.943,uv.x));
      b=mix(b,vec3f(.928,.957,1.),bar);
      emission=.29+.51*bar+.21*lens;
    }else{
      b*=.72+.17*sin(uv.y*46.)+.147*step(.42,uv.x);
      b+=vec3f(.334,.06,.019)*bar+vec3f(.39,.475,.49)*smoothstep(.36,.475,uv.y)*(1.-smoothstep(.536,.603,uv.y));
      b+=vec3f(.489,.072,.011)*ride.y;
      emission=.36+.63*ride.y;
    }
    gloss=.13+.17*F;
    spec=.617;
    power=97.;
  }else if(id==15.){
    let brake=select(0.,ride.y,b.g<.26);
    b+=vec3f(.503,.064,.026)*brake;
    emission=.33+.566*brake;
    spec=.489;
  }else if(id==7.){
    b*=textureSampleGrad(plate,ps,uv,dx,dy).rgb;
    spec=.167;
  }else if(id==22.){
    spec=.2;
  }else if(id==11.||id==18.||id==23.){
    if(isCoach){b=label;}
    else{b*=textureSampleGrad(signs,ss,uv,dx,dy).rgb;}
    if(id==11.||isCoach){
      emission=.958;
      spec=.058;
    }else{
      spec=.279;
      gloss=.116+.28*F;
    }
  }else if(id==14.){
    sh*=.216;
    b*=select(.76,select(select(.43,1.4,shape.w>1.5),.83,b.r>.7&&b.b<.3),isCoach);
    spec=.029;
  }else{
    b*=.918+.13*textureSampleGrad(palette,tiles,uv,31,dx,dy).r;
  }
  let face=dot(n,sun);
  let fill=mix(vec3f(.505,.554,.64),vec3f(.481,.518,.578),late)*(.91+.131*n.y+.061*face);
  let direct=mix(vec3f(.68,.59,.475),vec3f(.795,.589,.354),late)*pow(max(0.,face),.683)*sh;
  let color=mix(b*(fill*sqrt(field)+direct),b,emission);
  var glow=b*emission*select(.7,1.35,ride.y>.01||b.g>.32);
  if(isCoach){
    if(id==14.){glow=base*vec3f(.5,.48,.42);}
    else if(shape.y<.5&&(id==13.||id==19.)){glow=vec3f(.38,.36,.3);}
  }
  return mat3x3f(color,glow,vec3f(gloss,spec*pow(glint,power)*sh,opacity));
}`);

const around=wgslFn(`
fn roadBackdrop(ray:vec3f,a:f32,sky:vec3f,sh:f32,leaves:vec3f)->mat3x3f{
  let skyLine=.18+(leaves.g-.51)*.58+.083*sin(14.*a);
  let soil=mix(vec3f(.126,.115,.105),vec3f(.536,.538,.507),.376+leaves.r*.316);
  let trees=vec3f(.117,.121,.115)+vec3f(.179,.131,.05)*leaves.b;
  let land=mix(soil,trees,smoothstep(-.274,-.015,ray.y))*(.44+.53*sh);
  let above=sky*(.676+.27*sh);
  return mat3x3f(mix(land,above,smoothstep(-.086,.072,ray.y-skyLine)),soil,above);
}`);
// Reflection proxies must follow opening doors, steering and the bus joint.
export function trafficPose(m,u,coach=!!u.coach,settings=coach?live(u.coach):vec4(0),ride=live(u.ride),shape=live(u.shape)){
  const posed=motion(positionGeometry,attribute('normal','vec3'),attribute('axis','float'),
    ride,shape,settings,coach?live(u.bend):vec4(0),coach).toVar();
  m.positionNode=posed.element(0);
  return varying(modelWorldMatrix.mul(vec4(posed.element(1),0)).xyz).normalize()
}
export function trafficMaterial(src){
  const u=src.uniforms,m=actorSurface(src),coach=!!u.coach;
  const settings=coach?live(u.coach):vec4(0),ride=live(u.ride),shape=live(u.shape);
  const n=trafficPose(m,u,coach,settings,ride,shape);
  const view=cameraPosition.sub(positionWorld).normalize(),ray=view.negate().reflect(n);
  const sun=live(u.sun),glint=ray.dot(sun).max(0);
  const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
  const id=attribute('tile','float').negate().round(),base=attribute('tint','vec3');
  const palette=texture(u.palette.value),signs=atlas(u,'signs'),plate=atlas(u,'wisconsin');
  const label=coach?lettering(signs,sampler(signs),uv(),id,settings).toVar():vec3(0);
  const livery=coach?paint(uv(),settings.w.greaterThan(.5)):vec3(0);
  const tint=new Vector3(),body=uniform(tint).onRenderUpdate(()=>tint.fromArray(u.bodyColor.value));
  const angle=atan(ray.z,ray.x).mul(.63662);
  const st=vec2(angle,ray.y).mul(.88).add(positionWorld.xz.mul(.0189));
  const fade=visible(ride.z,true);
  m.maskNode=coach?fade.and(id.notEqual(22).or(label.r.greaterThanEqual(.5))):fade;
  const mapped=u.wallGrid?.value&&u.treeGrid?.value;
  const canopy=mapped&&atlas(u,'canopyAtlas');
  return litActor(m,u,n,sh=>Fn(()=>{
    const surface=finish(id,uv(),base,n,view,glint,sh,ride,shape,body,coach,livery,label,
      plate,sampler(plate),signs,sampler(signs),palette,sampler(palette),late,sun,probe(u,n)).toVar();
    const params=surface.element(2),color=surface.element(0).toVar();
    // Wheels and cabin fabrics never consult the sky or the surveyed
    // reflection grids. Compute gradients before the divergent branch.
    const dx=dFdx(st).toVar(),dy=dFdy(st).toVar();
    If(params.x.greaterThan(.001),()=>{
      const noise=palette.sample(st).depth(31).grad(dx,dy).rgb;
      const ref=around(ray,angle,reflectionSky(u,ray),sh,noise).toVar();
      let env=ref.element(0);
      if(mapped){
        env=nearby(env,ref.element(1),ref.element(2),positionWorld,ray,shape,params.x,
          sun,late,live(u.highQuality),live(u.foliageYear),climateTone(u),
          texture(u.wallGrid.value),texture(u.treeGrid.value),canopy,sampler(canopy))
      }
      if(u.rayReflection?.value){
        const radius=positionWorld.sub(cameraPosition).length().smoothstep(12,20).oneMinus();
        const amount=rayInfluence(u,positionWorld,1).mul(radius).mul(params.x.smoothstep(.038,.211))
          .mul(shape.y.greaterThan(.5).select(1,0));
        const facing=n.dot(view).greaterThan(0).select(n,n.negate());
        env=traceReflection(u,env,positionWorld,facing,ray,amount)
      }
      color.assign(mix(color,env,params.x))
    });
    color.addAssign(mix(vec3(1,.932,.82),vec3(1.077,.827,.587),late).mul(params.y));
    return vec4(linear(fogged(u,color,n,surface.element(1))),params.z)
  })(),true)
}
