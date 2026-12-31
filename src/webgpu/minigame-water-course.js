// Regatta marks move with the hull, wind and waves. The contact rings
// remain level on the water regardless of the individual buoys' lean.
import {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,float,mix,modelWorldMatrix,
  positionGeometry,referenceAttribute,sampler,texture,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,litActor,live} from './actor-lighting.js';
import {actorNormal} from './actor-reflections.js';
import {surfaceLight} from './campus-daylight.js';
import {fogged} from './campus-climate.js';

const clothPose=wgslFn(`
fn courseFlag(pos:vec3f,normal:vec3f,tile:f32,uv:vec2f,flag:vec4f,centre:vec2f,finishGate:f32,markTime:f32)->mat3x3f{
  var local=pos;
  var n=normal;
  if(tile>2.5){
    let open=flag.z;
    let tail=select(.74+.26*abs(2.*uv.y-1.),1.,flag.x>=finishGate);
    let t=uv.x*tail;
    let phase=dot(centre,vec2f(.047,.131))-markTime*8.53;
    let along=vec2f(sin(flag.w),cos(flag.w));
    let outward=vec2f(-along.y,along.x);
    let a=vec2f(7.82,13.56)*t+vec2f(phase,1.31*phase)+vec2f(-.751,1.233)*uv.y;
    let wave=vec2f(.112,.04)*sin(a);
    let slope=vec2f(.876,.542)*cos(a);
    let swing=wave.x+wave.y;
    let reach=mix(.043,1.536,open);
    let xz=along*(.019+t*reach)+outward*(open*t*swing);
    local=vec3f(xz.x,local.y,xz.y);
    local.y-=t*(.076+.267*(1.-open)+.024*sin(phase+2.23*t));
    let side=outward-along*open*(swing+t*(slope.x+slope.y))/reach;
    n=normalize(vec3f(side.x,t*(.169*cos(a.x)-.084*cos(a.y)),side.y));
  }
  return mat3x3f(local,n,vec3f(tile,flag.xy));
}`);

const vinyl=wgslFn(`
fn vinyl(point:vec3f,axis:vec3f,local:vec3f,ink:vec3f,st:vec2f,tag:vec3f,
    finishGate:f32,range:f32,palette:texture_2d_array<f32>,tiles:sampler,
    numbers:texture_2d<f32>,ns:sampler)->mat3x3f{
  var n=axis;
  var rough=.49;
  var gloss=.66;
  var occlusion=1.;
  var color=ink;
  let end=tag.y>=finishGate;
  let paper=vec3f(1.,.98,.903);
  let navy=vec3f(.043,.093,.165);
  if(tag.x<.5){
    let height=local.y;
    let seam=min(st.x,1.-st.x);
    let weld=1.-smoothstep(.008,.025,seam);
    let edge=1.-smoothstep(.0,.034,abs(height-1.523));
    let web=(band(.157,.394,height)+band(1.255,1.51,height))*
      (1.-smoothstep(.074,.086,seam));
    let grit=textureSample(palette,tiles,st*vec2f(1.76,1.44),31).r-.5;
    let wet=1.-smoothstep(.006,.133,point.y+.069*grit);
    color=select(vec3f(1.,.664,.032),vec3f(1.,.301,.043),tag.z<0.);
    let top=band(1.316,1.507,height);
    let tape=band(.184,.233,height)+band(1.535,1.586,height);
    let stripe=select(navy,mix(navy,paper,check(vec2f(st.x*10.,(height-1.316)*2./.191))),end);
    color=mix(color,stripe,top);
    color=mix(color,paper,tape);
    color=mix(color,navy,1.-smoothstep(.12,.127,height));
    color=mix(color,color*.49,web);
    // Screen-printed cloth panel. Clamp inside its own atlas cell and
    // keep the original gradients at the borders of the stitched patch.
    let uv=vec2f((st.x-.14)/.72,(height-.328)/.907);
    let page=vec2f((tag.y%4.),1.-floor(tag.y*.25));
    let size=vec2f(.25,.5);
    let glyph=textureSampleGrad(numbers,ns,(clamp(uv,vec2f(.019),vec2f(.981))+page)*size,dpdx(uv)*size,dpdy(uv)*size).rgb;
    let panel=band(.0,1.,uv.x)*band(.0,1.,uv.y);
    color=mix(color,glyph,panel);
    let crease=weld+.58*edge;
    let wrinkle=sin(st.x*38.+grit*1.43+height*6.24)*smoothstep(1.435,1.581,height);
    let reliefHeight=.72*grit-.84*crease+.54*wrinkle+.39*(top+tape+panel)+.61*web;
    let near=1.-smoothstep(5.,23.,range);
    n=actorNormal(point,n,reliefHeight,.00263*near);
    color*=1.+grit*.153+wrinkle*.04;
    color*=mix(vec3f(1.),vec3f(.57,.683,.625),wet);
    rough=.433+.104*grit-.13*wet;
    gloss=.69+.17*wet;
    occlusion=(1.-.36*wet)*(1.-.18*crease-.31*web);
    if(height>1.615){occlusion*=.61+.39*smoothstep(.105,.36,length(local.xz));}
  }else if(tag.x<1.5){
    rough=.274;gloss=1.24;
  }else if(tag.x<2.5){
    rough=.763;gloss=.184;
  }else{
    let red=vec3f(.896,.099,.165);
    color=select(mix(red,paper,band(.19,.401,st.x)),mix(navy,paper,check(st*vec2f(6.,4.))),end);
    color=mix(color,navy,1.-smoothstep(.009,.024,st.x));
    let border=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
    color*=.82+.18*smoothstep(.008,.033,border);
    color*=.91+.17*textureSample(palette,tiles,st*vec2f(2.6,1.4),31).r;
    rough=.812;gloss=.162;
  }
  return mat3x3f(color,n,vec3f(rough,occlusion,gloss));
}
fn band(a:f32,b:f32,x:f32)->f32{
  let e=min(.19,max(.0007,.57*fwidth(x)));
  return smoothstep(a-e,a+e,x)-smoothstep(b-e,b+e,x);
}
fn check(st:vec2f)->f32{
  let aa=min(fwidth(st),vec2f(1.));
  let square=clamp(sin(st*3.141593)/max(aa*1.5,vec2f(.007)),vec2f(-1.),vec2f(1.))*(1.-aa*aa);
  return .5-.5*square.x*square.y;
}`,[actorNormal]);

export function buoy(src){
  const u=src.uniforms,m=actorSurface(src);
  const matrix=referenceAttribute('instanceMatrix','mat4'),end=live(u.finishGate);
  const pose=clothPose(positionGeometry,attribute('normal','vec3'),attribute('tile','float'),
    uv(),attribute('pennant','vec4'),matrix.element(3).xz,end,live(u.markTime));
  const toWorld=modelWorldMatrix.mul(matrix);
  const point=toWorld.mul(vec4(pose.element(0),1));
  m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(point);
  const local=varying(pose.element(0)),tag=varying(pose.element(2)).round();
  const p=varying(point.xyz),normal=varying(toWorld.mul(vec4(pose.element(1),0)).xyz).normalize();
  const delta=cameraPosition.sub(p),axis=normal.dot(delta).lessThan(0).select(normal.negate(),normal);
  const palette=texture(u.palette.value),numbers=texture(u.numbers.value);
  const mat=vinyl(p,axis,local,attribute('tint','vec3'),uv(),tag,end,
    delta.length(),palette,sampler(palette),numbers,sampler(numbers)).toVar();
  const color=mat.element(0),n=mat.element(1),params=mat.element(2);
  m.campusDisplay=true;
  return litActor(m,u,axis,shade=>{
    const cloth=tag.x.greaterThan(2.5).select(float(.56),float(0));
    const direct=surfaceLight(u,color,n,shade,params.x,params.y,params.z,p);
    const through=cloth.mul(shade).mul(n.dot(live(u.sun)).negate().max(0));
    return fogged(u,direct.add(color.mul(through)),n,vec3(0),p)
  },false,p)
}

export function waterline(src){
  const m=actorSurface(src);
  const center=referenceAttribute('instanceMatrix','mat4').element(3).xz;
  const offset=varying(positionGeometry.xz);
  const xz=center.add(positionGeometry.xz);
  m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(xz.x,.0156,xz.y,1));
  const t=live(src.uniforms.markTime).add(varying(center.dot(vec2(.081,.407))));
  const ripple=offset.dot(vec2(6.3,9.7)).sub(t.mul(4.3)).sin().add(offset.dot(vec2(19,-8)).add(t.mul(5.1)).sin().mul(.53));
  const d=offset.length().add(ripple.mul(.021));
  const rim=d.sub(.734).abs().smoothstep(0,.067).oneMinus().mul(.32).mul(ripple.smoothstep(-1,.73));
  m.campusDisplay=true;
  m.colorNode=mix(vec3(.041,.141,.174),vec3(.79,.864,.874),rim.mul(3.1));
  m.maskNode=cameraPosition.y.greaterThanEqual(0);
  m.opacityNode=d.smoothstep(.678,1.14).oneMinus().mul(.43);
  return m
}
