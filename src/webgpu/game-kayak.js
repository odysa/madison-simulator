// Cockpit geometry uses its own projection but the rider's world-space
// heading and actual eye position for the environment and shadow maps.
import {attribute,float,mix,modelNormalMatrix,positionGeometry,positionWorld,sampler,texture,
  uniformArray,uv,varying,vec3,wgslFn} from 'three/tsl';
import {reflectionSky} from './game-lake.js';
import {actorSurface,litActor,lit,live,lowSun} from './actor-lighting.js';
import {orient,softSky} from './actor-cycles.js';
import {cloth} from './actor-fabric.js';
import {actorNormal,reflectionHash} from './actor-reflections.js';
import {climateLit} from './campus-climate.js';
import {traceReflection} from './game-rays.js';

// Same joint interpolation and cuff roll as kayak-arms.js. Both arms
// share the paddle's draw, including the short cuff in dressed mode.
export const sleeves=wgslFn(`
fn paddlerPose(p:vec3f,n:vec3f,tile:f32,dressed:f32,
    left:mat4x4f,leftUpper:mat4x4f,right:mat4x4f,rightUpper:mat4x4f)->mat3x3f{
  if(tile!=10.&&tile!=11.){return mat3x3f(p,n,vec3f(0));}
  let joints=array<mat4x4f,4>(left,leftUpper,right,rightUpper);
  let id=select(2,0,p.x<0.);
  var rest=p-vec3f(sign(p.x)*.29,0.,0.);
  if(dressed>.5){rest.z+=.7*max(0.,rest.z-.008);}
  let t=smoothstep(.207,.348,rest.z);
  let elbow=joints[id]*(1.-t)+joints[id+1]*t;
  let f=smoothstep(.006,select(.104,.036,dressed>.5),rest.z);
  let cuff=mat3x3f(1.,0.,0.,0.,.913,.408,0.,-.408,.913);
  let seam=joints[id][3].xyz+cuff*rest;
  return mat3x3f(mix(seam,(elbow*vec4f(rest,1.)).xyz,f),
    normalize(mix(cuff*n,(elbow*vec4f(n,0.)).xyz,f)),vec3f(0));
}`);

const paddleShade=wgslFn(`
fn paddleShade(p:vec3f,q:vec3f,id:f32,shaft:vec3f,axis:vec3f,sun:vec3f,d:vec2f)->f32{
  if(id!=3.&&(q.y>=-.21||id>=9.)){return 1.;}
  let l=vec3f(dot(sun.xz,d),sun.y,dot(sun.xz,vec2f(-d.y,d.x)));
  let offset=p-shaft;
  let a=dot(l,axis);
  let y=clamp((dot(offset,axis)-a*dot(offset,l))/max(.0001,1.-a*a),-.90,.90);
  let toBar=y*axis-offset;
  let t=dot(toBar,l);
  let r=.016+.035*(1.-smoothstep(.032,.071,abs(abs(y)-.29)))+.057*smoothstep(.51,.71,abs(y));
  let width=.002+.011*max(0.,t);
  let gap=length(toBar-l*t)-r;
  return 1.-.81*smoothstep(0.,.055,t)*(1.-smoothstep(-width,width,gap));
}`);

const finish=wgslFn(`
fn kayakFinish(id:f32,pos:vec3f,local:vec3f,st:vec2f,surface:vec3f,tint:vec3f,
    palette:texture_2d_array<f32>,tiles:sampler,swatch:texture_2d<f32>,cs:sampler)->mat3x3f{
  var base=tint;
  var n=surface;
  var ao=1.;
  var wet=0.;
  var wear=0.;
  if(id==3.){
    let p=local.xz;
    let water=dew(p*48.)+.37*dew(p.yx*103.+.371);
    wet=water*(1.-smoothstep(.002,.006,length(fwidth(p))));
    let hatch=length(p+vec2f(0.,1.18));
    let waist=length((p+vec2f(0.,.14))/vec2f(.247,.30));
    let skirt=1.-smoothstep(.946,1.,waist);
    let grain=textureSample(palette,tiles,p*1.46,31).r;
    let grit=textureSample(palette,tiles,p*7.1,31).g;
    let pixel=clamp(fwidth(p.x),.0002,.012);
    let radius=abs(p.x);
    var stripe=1.-smoothstep(.010-pixel,.010+pixel,radius);
    stripe=max(stripe,.69*(1.-smoothstep(.001,.0015+pixel,abs(radius-.016))));
    stripe*=smoothstep(.418,.46,-p.y);
    let rim=smoothstep(.934,.941,abs(st.x*2.-1.));
    let rails=1.-smoothstep(.002,.008,abs(abs(st.x*2.-1.)-.885));
    var pigment=mix(vec3f(.493,.042,.065),vec3f(.734,.085,.132),.4+.43*grain);
    pigment*=.946+.082*grit+.081*smoothstep(.04,.29,radius);
    base=mix(pigment,vec3f(.921,.857,.713),max(max(stripe,rim),.764*rails));
    base=mix(base,vec3f(.139,.147,.162)*(.69+.64*grain),skirt);
    ao*=.49+.51*smoothstep(.111,.169,hatch);
    ao*=.542+.458*smoothstep(.006,.17,abs(waist-1.));
    let x0=vec2f(-.62,-1.445);
    let x1=vec2f(-.93,-1.765);
    let along=(p.y-x0)/(x1-x0);
    let span=mix(vec2f(.215,.127),vec2f(.173,.081),saturate(along));
    var g=abs(radius-abs(mix(vec2f(.215,.127),vec2f(-.173,-.081),along)));
    g=min(min(g,abs(radius-span)),min(abs(p.y-x0),abs(p.y-x1)));
    g+=max(vec2f(0.),abs(along-.5)-.5)+max(vec2f(0.),radius-span);
    ao*=.723+.277*smoothstep(.001,.021,min(g.x,g.y));
    n=actorNormal(pos,n,.034*grain+.013*grit+wet,.00148);
  }else if(id==18.){
    let p=local.xy;
    let grain=textureSample(palette,tiles,p*4.1,31).g;
    wet=dew(p*47.2)*(1.-smoothstep(.002,.007,length(fwidth(p))));
    n=actorNormal(pos,n,.085*grain+wet,.00133);
    base*=.944+.096*grain;
  }else if(id==8.){
    var weave=sin(st.x*31.416-st.y*113.)*cos(st.x*31.416+st.y*113.);
    weave*=1.-smoothstep(.004,.028,fwidth(st.y));
    base*=.90+.23*weave;
    n=actorNormal(pos,n,weave,.00021);
    ao*=.82;
  }else if(id==4.&&length(local.yz)<.025){
    let cord=vec2f(local.x,atan2(local.y,local.z)*.0155)*198.;
    var pattern=sin(6.283*(cord.x-cord.y))*sin(3.142*(cord.x+cord.y));
    pattern*=1.-smoothstep(.35,1.4,length(fwidth(cord)));
    base*=.875+.261*pattern;
    n=actorNormal(pos,n,pattern,.00017);
  }else if((id>=9.&&id<=11.)||(id>=15.&&id<=17.)){
    return clothSurface(id,pos,local,st,n,base,palette,tiles,swatch,cs);
  }else if(id==1.||id==7.){
    let grain=textureSample(palette,tiles,st*vec2f(.97,3.9),31).rgb;
    wear=dot(grain,vec3f(.38,.32,.22));
    n=actorNormal(pos,n,wear,select(.00008,.00015,id==7.));
    base*=.94+.11*wear;
  }else{
    let fleck=textureSample(palette,tiles,st*vec2f(1.6,3.4),31).r;
    base*=.93+.12*fleck;
    n=actorNormal(pos,n,fleck,.00010);
  }
  return mat3x3f(base,n,vec3f(ao,wear,wet));
}
fn dew(p:vec2f)->f32{
  let tile=floor(p);
  let f=windowHash(tile);
  var x=fract(p)-.22-.56*vec2f(windowHash(tile+3.87),windowHash(tile-2.77));
  x.y*=.81;
  return (.34+.66*f)*(1.-smoothstep(.001,.024*f+.008,dot(x,x)))*smoothstep(.23,.47,f);
}`,[actorNormal,reflectionHash,cloth]);

// A shared matte and four satin finishes use the same sky panorama. Only
// the polished gelcoat, paddle blades and bright metal accept a traced hit.
const paint=wgslFn(`
fn kayakPaint(id:f32,light:vec3f,surface:mat3x3f,view:vec3f,env:vec3f,r:vec3f,
    sun:vec3f,late:f32,sh:f32,pos:vec3f,eyeY:f32,t:f32)->vec3f{
  let n=surface[1];
  let ao=surface[2].x;
  let wear=surface[2].y;
  let wet=surface[2].z;
  let fres=pow(1.-saturate(dot(view,n)),4.);
  let a=saturate(dot(sun,r));
  let tint=mix(vec3f(1.,.89,.756),vec3f(1.075,.805,.549),late);
  var c=light;
  if(id==3.||id==18.){
    c=mix(c,env,.094+.41*fres+.29*wet)+tint*sh*(select(.68,.59,id==3.)*pow(a,108.)+1.4*wet*pow(a,43.));
    c+=vec3f(.068,.082,.097)*wet;
  }else if(id==1.||id==7.){
    c=mix(c,surface[0]*(.05+env*1.12),select(.65,.90,id==1.))+tint*sh*.75*pow(a,120.);
  }else if((id>=9.&&id<=11.)||(id>=15.&&id<=17.)){
    c+=vec3f(.67,.76,.84)*(.02+.13*fres)*(.63+.37*n.y)+tint*wear*sh*.20*pow(a,20.);
  }else if(id==4.){
    c+=env*(.07+.18*fres)+tint*sh*.16*pow(a,72.);
  }else{
    c+=vec3f(.90,.92,.97)*(.05*pow(a,28.)+.07*fres);
  }
  if(id==18.&&abs(eyeY-.86)<.175){
    let depth=pos.y+.011*sin(pos.x*2.04+pos.z*1.33-t*4.89);
    let lip=1.-smoothstep(.002,.012,abs(depth));
    c=mix(c*.47+vec3f(.021,.097,.138),c,smoothstep(-.058,.018,depth));
    c+=vec3f(.143,.173,.179)*lip;
  }
  c*=ao;
  return c/(1.+max(vec3f(0.),c-.87)*.87);
}`);

export function kayakMaterial(mesh,src){
  const u=src.uniforms;
  if(!u.shaft||!u.axis||!u.dressed||!u.rider||!u.joints||!mesh.geometry.attributes.tile)return null;
  const m=actorSurface(src),tile=attribute('tile','float'),id=tile.add(.5).floor();
  const joints=uniformArray(u.joints.value,'mat4'),dressed=live(u.dressed);
  const pose=sleeves(positionGeometry,attribute('normal','vec3'),tile,dressed,
    ...u.joints.value.map((_,i)=>joints.element(i))).toVar();
  m.positionNode=pose.element(0);
  m.maskNode=id.notEqual(10).or(dressed.lessThanEqual(.5));
  const local=varying(pose.element(0)),n=varying(modelNormalMatrix.mul(pose.element(1)).normalize()).normalize();
  const palette=texture(u.palette.value),swatch=texture(u.swatch.value);
  const surface=finish(id,positionWorld,local,uv(),n,attribute('tint','vec3'),
    palette,sampler(palette),swatch,sampler(swatch)).toVar();
  const d=live(u.direction),sun=live(u.sun),rider=live(u.rider),late=lowSun(u);
  const view=positionWorld.negate().normalize(),pos=rider.add(orient(d,positionWorld)).sub(vec3(0,.2,0));
  const normalAt=orient(d,surface.element(1)),r=orient(d,view).negate().reflect(normalAt);
  const tint=palette.sample(r.xz.mul(1.13).add(r.y.mul(.165))).depth(31).r;
  const satin=id.equal(1).select(float(.16),id.equal(3).select(float(.18),
    id.equal(18).select(float(.24),id.equal(7).select(float(.75),float(.70)))));
  const exposure=paddleShade(positionWorld,local,id,live(u.shaft),live(u.axis),sun,d);
  return litActor(m,u,orient(d,n),visibility=>{
    const sh=visibility.mul(exposure);
    const sky=mix(reflectionSky(u,r),softSky(u,r,late),satin.mul(.183).add(.126));
    const lake=mix(vec3(.11,.21,.31),vec3(.32,.49,.62),sh.mul(.55).add(tint.mul(.2)));
    const edge=satin.mul(.1).add(.06);
    const horizon=r.y.add(tint.sub(.5).mul(.051)).smoothstep(edge.negate(),edge);
    const amount=satin.lessThan(.36).select(satin.oneMinus(),float(0));
    const env=traceReflection(u,mix(lake,sky,horizon),positionWorld,r,r,amount);
    const direct=lit(u,surface.element(0),normalAt,sh);
    const color=paint(id,direct,surface,view,env,r,sun,late,sh,pos,rider.y,live(u.time));
    return climateLit(u,color,normalAt,vec3(0),pos)
  },false,pos,rider)
}
