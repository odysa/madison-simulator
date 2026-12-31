// Distant objects keep their original bearing even when they are farther
// than the indoor camera range. WebGL [.999997, 1] maps to [.9999985, 1].
import {Vector3} from 'three/webgpu';
import {attribute,bool,cameraPosition,cameraProjectionMatrix,highpModelViewMatrix,
  positionGeometry,uniform,uniformArray,uv,varying,vec4,wgslFn} from 'three/tsl';
import {live,skyPair,roomMaterial,roomMath} from './indoor-shared.js';

export function farVertex(point){
  const clip=cameraProjectionMatrix.mul(highpModelViewMatrix).mul(vec4(point,1));
  return vec4(clip.xy,clip.z.min(clip.w.mul(.9999985)),clip.w)
}

// Match rathskeller-window.js and college-outlook.js. The views share the
// eight neighbouring directions and each tree's individual first fork.
// They have slightly different wind, foliage density and cutout profiles.
const setTree=wgslFn(`
fn setTree(p:vec3f,n:vec3f,tile:f32,st:vec2f,eye:vec3f,t:f32,model:vec3f,inUnion:bool)->mat4x4f{
  let d=eye.xz-p.xz;
  let front=d/max(select(.0001,.001,inUnion),length(d));
  let right=vec2f(front.y,-front.x);
  let near=step(1.,tile);
  let direction=atan2(front.x,front.y)*1.27323954+8.;
  let slot=floor(direction);
  let angle=slot*.78539816;
  let along=vec2f(cos(angle),-sin(angle));
  let next=vec2f(along.x+along.y,along.y-along.x)*.70710678;
  let actual=dot(vec2f(n.z,tile-2.*near),right);
  let offset=vec2f(dot(model.xy,along),dot(model.xy,next))-actual;
  let warp=vec4f(offset,select(model.z,max(.17,model.z),inUnion),actual);
  let cell=(n.y%2.)*8.+slot%8.;
  let frame=vec4f(cell,7.-floor(n.y*.5),direction-slot,near);
  var xz=p.xz;
  if(inUnion){
    let sway=sin(p.x*.513+t*.68+p.z*.321);
    xz+=right*(n.x*(st.x*2.-1.)+.053*st.y*sway);
  }else{
    xz+=right*n.x*(st.x*2.-1.);
    xz+=vec2f(.029,.017)*sin(p.x*.38+p.z*.53+t*.787)*st.y;
  }
  return mat4x4f(vec4f(xz.x,p.y,xz.y,1.),frame,warp,vec4f(0.));
}`);
export const streets=`
fn localEye(p:vec3f,roomOrigin:vec3f,basis:vec2f)->vec3f{
  let a=p-roomOrigin;
  return vec3f(dot(a.xz,basis),a.y,dot(a.xz,vec2f(-basis.y,basis.x)));
}
// Keep overhanging branch tips, especially the maples on Park Street,
// behind the actual plane of each projecting bank of windows.
fn within(p:vec3f)->bool{
  if(p.y< -.034||p.y>7.44){return false;}
  if(p.z<.39||p.x>41.58){return false;}
  if(p.z<32.46&&p.x> -46.72){return true;}
  if(p.z<41.04&&p.x>19.62){return true;}
  if(p.z>62.46||p.x> -33.04){return false;}
  let limit=select(-42.42,-46.72,p.z<40.52||(p.z>51.87&&p.z<59.26));
  return p.x>limit;
}

fn airLight(color:vec3f,dist:f32,late:f32)->vec3f{
  let haze=mix(vec3f(.76,.841,.935),vec3f(.894,.791,.668),late);
  return mix(color,haze,min(.561,max(0.,dist-16.)*.00178));
}
`;
const maples=wgslFn(`
fn windowMaples(anchor:vec3f,color:vec3f,q:vec2f,region:vec4f,warp:vec4f,cameraPosition:vec3f,
  roomOrigin:vec3f,basis:vec2f,
  boughs:texture_2d<f32>,boughsSampler:sampler)->vec4f{
  let local=anchor-roomOrigin;
  let off=vec2f(dot(basis,local.xz),dot(vec2f(-basis.y,basis.x),local.xz));
  if(off.x>14.15&&off.x<55.12&&off.y> -25.56&&off.y< -1.71&&local.y<3.62){discard;}
  // Taper gently into the solid lower fork instead of clipping all
  // neighbouring sprays along a horizontal line at shoulder height.
  let split=warp.z;
  let atFork=smoothstep(.014,split,q.y);
  let canopy=smoothstep(split-.012,split+.31,q.y);
  let center=abs(q.x-.5-warp.w*atFork);
  if(region.w>.1&&q.y<split*(.913-2.48*min(.221,center))){discard;}
  let cell=floor(region.xy+.5);
  let other=cell+vec2f(select(1.,-7.,period(cell.x,8.)>6.5),0.);
  let extent=vec2f(.0625,.125);
  let spread=1.-abs(q.x*2.-1.);
  let lean=clamp(warp.xy,vec2f(-.058),vec2f(.058))*atFork*(1.-.431*canopy)*smoothstep(.023,.341,spread);
  let shift=lean+canopy*spread*.046*vec2f(region.z,region.z-1.);
  let lower=vec2f(.011,.007);let upper=1.-lower;
  let u=clamp(q+vec2f(shift.x,0.),lower,upper);
  let v=clamp(q+vec2f(shift.y,0.),lower,upper);
  let a=textureSampleBias(boughs,boughsSampler,(cell+u)*extent,-.686);
  let b=textureSampleBias(boughs,boughsSampler,(other+v)*extent,-.686);
  let t=smoothstep(.178,.822,region.z+.107*canopy*sin(27.*q.y)*sin(38.*q.x));
  let cut=mix(a,b,t);
  if(cut.a<(.269+.146*canopy)){discard;}
  var hue=color*cut.rgb/max(cut.a,.04);
  hue=mix(vec3f(dot(hue,vec3f(.24,.68,.08))),hue,.942);
  hue*=.728+.397*q.y;
  hue=mix(hue,vec3f(.741,.777,.813),min(.446,.00133*distance(cameraPosition,anchor)));
  return vec4f(hue*1.13+vec3f(.031,.039,.046),1.);
}
${roomMath}
`);
const foliage=wgslFn(`
fn windowFoliage(pos:vec3f,hue:vec3f,st:vec2f,frame:vec4f,lean:vec3f,cameraPosition:vec3f,roomOrigin:vec3f,basis:vec2f,
  late:f32,crowns:texture_2d<f32>,crownsSampler:sampler)->vec4f{
  if(within(localEye(pos,roomOrigin,basis))||(frame.w>.1&&st.y<.216)){discard;}
  let cell=floor(frame.xy+.5);
  let next=cell+vec2f(select(1.,-7.,period(cell.x,8.)>6.5),0.);
  let cover=smoothstep(lean.z-.01,lean.z+.33,st.y);
  let extent=1.-abs(st.x*2.-1.);
  let bend=clamp(lean.xy,vec2f(-.056),vec2f(.056))*smoothstep(.011,lean.z,st.y)*(1.-.433*cover);
  let offset=bend*smoothstep(.022,.351,extent)+.048*cover*extent*vec2f(frame.z,frame.z-1.);
  let a=leaf(cell,offset.x,st,crowns,crownsSampler);let b=leaf(next,offset.y,st,crowns,crownsSampler);
  let region=.123*sin(dot(st,vec2f(31.,14.)))*sin(st.y*27.);
  let f=smoothstep(.179,.821,frame.z+region*cover);
  let texel=mix(a,b,f);
  if(texel.a<.327||extent<.019){discard;}
  var rgb=texel.rgb/texel.a;
  rgb*=hue*(.901+.237*smoothstep(.055,.812,st.y));
  return vec4f(airLight(rgb*1.086+vec3f(.024,.027,.034),distance(pos,cameraPosition),late),1.);
}
${roomMath}
${streets}
fn leaf(cell:vec2f,x:f32,st:vec2f,crowns:texture_2d<f32>,crownsSampler:sampler)->vec4f{
  let uv=clamp(st+vec2f(x,0.),vec2f(.009,.005),vec2f(.991,.995));
  return textureSampleBias(crowns,crownsSampler,(cell+uv)*vec2f(.0625,.125),-.47);
}
`);
export function windowTrees(src,inUnion){
  const m=roomMaterial(src),u=src.uniforms;
  const n=attribute('normal','vec3'),tile=attribute('tile','float'),tint=attribute('tint','vec3');
  const models=uniformArray(Array.from({length:16},(_,i)=>new Vector3().fromArray(u.modelInfo.value,i*3)));
  const shape=models.element(n.y.add(.5).toInt());
  const pose=setTree(positionGeometry,n,tile,uv(),cameraPosition,live(u.seconds),shape,bool(inUnion));
  const p=varying(pose.element(0).xyz),cell=varying(pose.element(1)),lean=varying(pose.element(2));
  const origin=uniform(u.roomOrigin.value),basis=uniform(u.basis.value);
  m.vertexNode=farVertex(pose.element(0).xyz);
  m.fragmentNode=inUnion?
    maples(p,tint,uv(),cell,lean,cameraPosition,origin,basis,...skyPair(u.boughs)):
    foliage(p,tint,uv(),cell,lean.xyz,cameraPosition,origin,basis,live(u.late),...skyPair(u.crowns));
  return m
}

// The first twelve boats use the same courses and phase as college-sails.
// Negative indices belong to the fixed fleet. Both share the water clock.
const sailPose=wgslFn(`
fn sailPose(p:vec3f,normal:vec3f,tile:f32,berth:vec4f,delta:vec3f,seconds:f32,mirrored:bool)->mat3x3f{
  var t=seconds;
  var axis=normal;
  var pos=p;
  if(tile<0.){
    t-=tile;
    pos.y+=.021*sin(t*1.42);
  }else{
    t+=delta.x;
    let angle=seconds*delta.z+delta.x;
    let c=cos(angle);
    let s=.52*sin(angle);
    let drift=delta.y*turn(vec2f(sin(angle),.52*c),-berth.w);
    let a=berth.w+select(0.,atan2(s,c),delta.y>.1);
    var heel=select(0.,.041+.036*delta.z*delta.y*length(vec2f(s,c)),delta.y>.1);
    heel+=.033*sin(t*1.07);
    let trim=.018*cos(t*1.34);
    pos=orientation(p,a,heel,trim);
    pos+=vec3f(berth.x+drift.x,.033*sin(t*1.62)+.023*sin(t*2.71),berth.y+drift.y);
    axis=orientation(normal,a,heel,trim);
  }
  if(mirrored){
    pos.y=-abs(pos.y);
    pos+=vec3f(.072,0.,.093)*sin(1.732*t+.732*pos.x+3.121*pos.z)*max(-pos.y,.2);
  }
  return mat3x3f(pos,axis,vec3f(0.));
}
fn turn(p:vec2f,angle:f32)->vec2f{
  let s=sin(angle);
  let c=cos(angle);
  return vec2f(c*p.x-s*p.y,s*p.x+c*p.y);
}
fn orientation(p:vec3f,yaw:f32,heel:f32,trim:f32)->vec3f{
  let xy=turn(p.xy,trim);
  let yz=turn(vec2f(xy.y,p.z),heel);
  let xz=turn(vec2f(xy.x,yz.y),-yaw);
  return vec3f(xz.x,yz.x,xz.y);
}`);

const sails=wgslFn(`
fn windowSails(pos:vec3f,axis:vec3f,hue:vec3f,st:vec2f,cameraPosition:vec3f,sundir:vec3f,late:f32,seconds:f32,
  mirrored:bool)->vec4f{
  let d=pos-cameraPosition;
  if(mirrored){
    let water=cameraPosition.xz-d.xz*cameraPosition.y/d.y;
    let chop=sin(water.x*2.71+water.y*6.37-1.428*seconds)+
    .72*cos(water.x*1.023+water.y*14.448+2.546*seconds);
    if(hue.r<.001){
      let edge=abs(st.y-.5);
      let curl=1.-smoothstep(.038,.174,abs(edge-.408+.037*chop));
      let stern=(1.-smoothstep(.05,.322,st.x))*(1.-smoothstep(.037,.381,edge));
      let foam=max(curl*(1.-st.x),stern)*(.267+.152*chop);
      return vec4f(.926,.934,.871,max(0.,foam));
    }else{
      let alpha=.297*(1.-smoothstep(1.,12.,-pos.y))*(1.+.41*chop);
      return vec4f(hue,alpha);
    }
  }else{
    if(pos.y< -.013){discard;}
    let v=-normalize(d);var n=normalize(axis);
    if(dot(v,n)<0.){n=-n;}
    let sun=mix(vec3f(1.,.941,.829),vec3f(1.127,.79,.48),late);
    let scatter=smoothstep(1.72,4.528,pos.y);
    let incidence=dot(n,sundir);
    let through=mix(max(0.,incidence),abs(incidence),scatter*.562);
    var color=hue*(vec3f(.691,.736,.812)+(.116+.681*through)*sun);
    color+=sun*.227*pow(max(0.,dot(reflect(-v,n),sundir)),42.);
    color*=.728+.317*smoothstep(-.06,.52,pos.y);
    let air=mix(vec3f(.834,.91,.992),vec3f(.932,.854,.791),late);
    return vec4f(mix(color,air,min(.391,length(d)*.00078)),1.);
  }
}

`);
export function windowBoats(src){
  const u=src.uniforms,m=roomMaterial(src),tile=attribute('tile','float');
  const k=tile.add(.5).toInt().clamp(0,11);
  const berth=uniformArray(u.courses.value).element(k),delta=uniformArray(u.speeds.value).element(k);
  const t=live(u.seconds),mirrored=bool(!!src.defines.HCW_WATER_IMAGE);
  const pose=sailPose(positionGeometry,attribute('normal','vec3'),tile,berth,delta,t,mirrored);
  m.vertexNode=farVertex(pose.element(0));
  m.fragmentNode=sails(varying(pose.element(0)),varying(pose.element(1)),
    attribute('tint','vec3'),uv(),cameraPosition,live(u.sundir),live(u.late),t,mirrored);
  return m
}
