// Contact receivers retain the pose texture and draped ground geometry
// from life-shadows.js and life-traffic-shadow.js. All distances are metres.
import {attribute,ivec2,positionGeometry,positionWorld,textureLoad,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,linear,litActor,live} from './actor-lighting.js';
import {surveyShadow} from './campus-shadow.js';

// The outdoor contact grids are already projected onto the ground. Sample
// the direct light per vertex just as the GLSL version does. Cafe tabletops
// keep their separate fragment-level test below.
function contact(m,u,shade){
  const up=vec3(0,1,0);
  if(!u.shadows?.value||!u.sunVP?.value||!u.blockers?.value||!u.outsideMap?.value){
    return litActor(m,u,up,shade,true)
  }
  const sunlight=surveyShadow(u,up,positionGeometry).mul(live(u.keyLight).x.oneMinus());
  const output=shade(varying(sunlight)).toVar();
  m.colorNode=output.rgb;
  m.opacityNode=output.a;
  return m
}

const gap=wgslFn(`
fn actorGap(p:vec2f,edge:vec4f)->f32{
  let a=p-edge.xy;
  let b=edge.zw-edge.xy;
  return length(a-b*saturate(dot(a,b)/max(.000001,dot(b,b))));
}`);
const tire=wgslFn(`
fn bicycleTire(ground:vec2f,hub:vec2f,axes:vec4f,late:f32)->f32{
  let det=axes.x*axes.w-axes.y*axes.z;
  if(abs(det)<.008){
    let axis=axes.xy/max(.000001,length(axes.xy));
    let span=vec2f(length(axes.xy),dot(axis,axes.zw));
    let halfLine=mix(axes.xy,axis*length(span),late);
    return actorGap(ground,vec4f(hub-halfLine,hub+halfLine))-.021;
  }
  let inv=mat2x2f(axes.w,-axes.y,-axes.z,axes.x)*(1./det);
  let q=inv*(ground-hub);
  let r=length(q);
  var scale=min(.351,abs(det)*2.8);
  if(late>0.&&r>=.0001){
    let radial=r/length(transpose(inv)*q);
    scale=mix(scale,clamp(radial,.012,1.85),late);
  }
  return abs(r-1.)*scale-.019;
}`,[gap]);
const body=wgslFn(`
fn visitorContact(p:vec2f,sun:vec3f,daylight:f32,late:f32,
  torso:vec4f,face:vec4f,thighL:vec4f,shinL:vec4f,thighR:vec4f,shinR:vec4f,
  armL:vec4f,wristL:vec4f,armR:vec4f,wristR:vec4f,shoeL:vec4f,shoeR:vec4f,
  info:vec4f,poses:texture_2d<f32>,row:i32)->f32{
  let axis=normalize(sun.xz+.000001);
  let q=p-.553*late*axis*dot(axis,p);
  let mass=min(actorGap(q,face)-.109,actorGap(q,torso)-.203);
  let legL=min(actorGap(q,thighL)-.086,actorGap(q,shinL)-.061);
  let legR=min(actorGap(q,thighR)-.086,actorGap(q,shinR)-.061);
  let arms=min(min(actorGap(q,armL),actorGap(q,wristL)),min(actorGap(q,armR),actorGap(q,wristR)));
  var shadow=1.-smoothstep(-.065,.072,min(min(mass,arms-.064),min(legL,legR)));
  let ground=vec2f(actorGap(p,shoeL),actorGap(p,shoeR));
  let closest=min(ground.x,ground.y);
  var occlusion=0.;
  if(info.z>.5){
    let hubs=textureLoad(poses,vec2i(13,row),0);
    let axes=textureLoad(poses,vec2i(14,row),0);
    let low=1.-smoothstep(.275637,.601815,sun.y);
    let tires=min(bicycleTire(p,hubs.xy,axes,low),bicycleTire(p,hubs.zw,axes/info.z,low));
    // Recover the uncompressed shoulder end for the diagonal of the frame.
    let shoulder=torso.zw+axis*dot(axis,torso.zw)*(.553*late)/(1.-.553*late);
    let frame=min(actorGap(p,hubs),actorGap(p,vec4f(hubs.xy,shoulder)))-.024;
    shadow=max(shadow,.77*(1.-smoothstep(-.026,.045,min(tires,frame))));
    occlusion=.62*(1.-smoothstep(.009,.044,closest))+.15*(1.-smoothstep(0.,.151,closest));
  }else{
    let under=1.-smoothstep(vec2f(.035),vec2f(.091),ground);
    let soft=1.-smoothstep(vec2f(.048),vec2f(.224),ground);
    let ao=.5*under*info.xy+.183*soft*(.42+.58*info.xy);
    occlusion=max(ao.x,ao.y);
  }
  let penumbra=.086*(1.-smoothstep(.02,.35,closest));
  let alpha=.51*shadow*(.07+.93*daylight);
  return (1.-(1.-alpha)*(1.-occlusion)*(1.-penumbra))*info.w;
}`,[gap,tire]);
const table=wgslFn(`
fn tabletopShadow(p:vec2f,sun:vec3f,daylight:f32,body:vec4f,head:vec4f,
  fade:f32,left:vec4f,right:vec4f,info:vec4f)->f32{
  let ray=-sun.xz/sun.y;
  let ground=p+.764*ray;
  let back=1.-smoothstep(-.08,.043,min(actorGap(ground,body)-.174,actorGap(ground,head)-.111));
  let hands=1.-smoothstep(.022,.086,min(actorGap(p,left),actorGap(p,right)));
  let cup=1.-smoothstep(.022,.054,actorGap(p,vec4f(info.xy,info.xy+.136*ray)));
  let amount=max(back,max(hands,cup))*(.117+.321*daylight);
  return (amount+.224*(1.-smoothstep(.017,.076,length(p-info.xy))))*fade;
}`,[gap]);

export function visitorContact(src,walking){
  const m=actorSurface(src),u=src.uniforms,sun=live(u.sun),p=positionWorld.xz;
  const id=attribute(walking?'actor':'who','float');
  const read=i=>textureLoad(u.bodies.value,ivec2(i,id.round()));
  if(!walking){
    const info=read(15);
    m.maskNode=p.sub(info.zw).length().lessThanEqual(.522);
    return litActor(m,u,vec3(0,1,0),day=>vec4(linear(vec3(.052,.046,.039)),
      table(p,sun,day,read(0),read(1),read(12).w,read(13),read(14),info)),true)
  }
  // Carry the 13 shared pose records from vertices as in the original.
  // Only riders need the two further samples. Use integer row and column
  // independently, including on the first and last active crowd rows.
  const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
  const axis=sun.xz.add(.000001).normalize();
  const squash=v=>v.sub(axis.mul(axis.dot(v)).mul(late).mul(.553));
  const limbs=Array.from({length:13},(_,i)=>{
    const edge=read(i);
    return varying(i<10?vec4(squash(edge.xy),squash(edge.zw)):edge).setInterpolation('flat')
  });
  return contact(m,u,day=>vec4(linear(vec3(.039,.042,.059)),
    body(p,sun,day,late,...limbs,textureLoad(u.bodies.value),id.round().toInt())))
}

const swept=wgslFn(`
fn sweptVehicle(p:vec2f,a:vec2f,b:vec2f,extent:vec2f,r:f32)->f32{
  let mid=(a+b)*.5;
  let line=(b-a)*.5;
  let q=p-mid;
  let perp=vec2f(line.y,-line.x)/max(.000001,length(line));
  let d=abs(q)-abs(line)-extent;
  let edge=abs(dot(q,perp))-dot(abs(perp),extent-r)-r;
  return max(max(d.x,d.y),edge);
}`);
const vehicle=wgslFn(`
fn roadContact(local:vec2f,daylight:f32,info:vec4f,bus:bool,other:vec2f,twin:vec3f)->f32{
  let coach=info.z>2.;
  let ray=info.xy;
  let size=select(vec2f(.902,2.157),select(vec2f(1.256,5.976),vec2f(1.27,info.z%10.),bus),coach);
  let high=select(.853,select(3.076,3.21,bus),coach);
  var body=sweptVehicle(local,.211*ray,high*ray,size,.161);
  if(!coach){
    let cabin=local+vec2f(.0,.371);
    body=min(body,sweptVehicle(cabin,.792*ray,info.z*ray,vec2f(.738,1.18),.194));
  }
  if(twin.z>0.&&sweptVehicle(other,.211*twin.xy,3.21*twin.xy,vec2f(1.27,twin.z),.161)<body){
    return 0.;
  }
  let p=abs(local);
  let axle=select(vec2f(.806,1.35),vec2f(1.054,select(3.12,floor(info.z*.1)*.1,bus)),coach);
  let rubber=length((p-axle)/select(vec2f(.184,.227),vec2f(.261,.334),coach));
  let tires=1.-smoothstep(.452,1.124,rubber);
  let core=length(max(p-size+vec2f(.307,.441),vec2f(0.)));
  let ambient=.594*(1.-smoothstep(.115,.672,core));
  let direct=.504*(.06+.94*daylight)*(1.-smoothstep(-.057,.069,body));
  return (1.-(1.-ambient)*(1.-direct)*(1.-.754*tires))*info.w;
}`,[swept]);

export function roadContact(src,bus){
  const m=actorSurface(src),info=attribute('footprint','vec4');
  const other=bus?attribute('mate','vec2'):vec2(0),twin=bus?attribute('hull','vec3'):vec3(0);
  return contact(m,src.uniforms,day=>vec4(linear(vec3(.032,.031,.04)),
    vehicle(uv(),day,info,bus,other,twin)))
}

export function interiorContact(src){
  const m=actorSurface(src),foot=positionGeometry.xy.mul(2);
  m.colorNode=linear(vec3(.062,.024,.014));
  m.opacityNode=foot.dot(foot).smoothstep(0,1).oneMinus().mul(.47);
  return m
}

// Reuse the swept boxes and axle dimensions from motorcycle-shadow.js.
// Shadow volumes follow the same ground grid and lean/steer updates.
const outlines=new WeakMap();
function motorOutline({shadow,wheels:{front,rear},size,rest}){
  if(outlines.has(shadow))return outlines.get(shadow);
  const values=a=>a.map(v=>v.toFixed(3)).join();
  const leg=b=>b[0]>.2&&b[1]<.1;
  const box=b=>`body=min(body,motorSweep(local,ray,vec3f(${values(b.slice(0,3))}),vec3f(${values(b.slice(3,6))}),vec2f(${values(b.slice(6))})));`;
  const wheel=w=>values([w.y,w.z,w.w]);
  const shader=wgslFn(`
fn motorContact(local:vec2f,ray:vec2f,resting:f32,daylight:f32)->f32{
  let front=vec3f(${wheel(front)});
  let rear=vec3f(${wheel(rear)});
  var body=min(motorDisc(local,ray,front),motorDisc(local,ray,rear));
  ${shadow.filter(b=>!leg(b)).map(box).join('\n  ')}
  if(resting>.5){
    ${shadow.filter(leg).map(box).join('\n    ')}
  }
  let direct=.504*(.06+.94*daylight)*(1.-smoothstep(-.057,.069,body));
  let ambient=.30*(1.-smoothstep(.05,.42,length(vec2f(local.x,max(0.,abs(local.y)-${(size.wheelbase/2-.15).toFixed(3)})))));
  let contact=.72*max(motorTouch(local,vec2f(0.,front.y),vec2f(front.z+.03,.17)),
    max(motorTouch(local,vec2f(0.,rear.y),vec2f(rear.z+.03,.18)),
        .7*resting*motorTouch(local,vec2f(${values([rest[0]+.02,rest[2]+.07])}),vec2f(.10,.19))));
  return 1.-(1.-direct)*(1.-ambient)*(1.-contact);
}
fn motorSweep(local:vec2f,ray:vec2f,a:vec3f,b:vec3f,extent:vec2f)->f32{
  let low=a.xz+a.y*ray;
  let line=(b.xz+b.y*ray-low)*.5;
  let q=local-low-line;
  let across=normalize(vec2f(line.y,-line.x)+.00001);
  let r=min(.1,min(extent.x,extent.y));
  let d=vec3f(abs(q)-abs(line)-extent,abs(dot(q,across))-dot(abs(across),extent-r)-r)+r;
  return length(max(d,vec3f(0.)))-r+min(max(max(d.x,d.y),d.z),0.);
}
fn motorDisc(local:vec2f,ray:vec2f,w:vec3f)->f32{
  let e=w.x*ray+vec2f(select(w.z,-w.z,ray.x<0.),0.);
  let p=local-vec2f(0.,w.y)-w.x*ray;
  let q=vec2f((p.y-p.x*e.y/e.x)/w.x,p.x/e.x);
  let f=max(.01,length(q));
  return (f-1.)*f/max(1e-7,length(vec2f(q.y/e.x-q.x*e.y/(e.x*w.x),q.x/w.x)));
}
fn motorTouch(local:vec2f,at:vec2f,size:vec2f)->f32{return 1.-smoothstep(.45,1.12,length((local-at)/size));}`);
  outlines.set(shadow,shader);
  return shader
}

export function motorContact(src,outline){
  const u=src.uniforms,m=actorSurface(src),shape=motorOutline(outline);
  return contact(m,u,day=>vec4(linear(vec3(.032,.031,.04)),
    shape(uv(),live(u.ray),live(u.resting),day)))
}
