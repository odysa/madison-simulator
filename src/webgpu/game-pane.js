// Shared by the visible pass and the reflected-ray classification pass.
// Keep the parallax projection, silhouette and mullion coverage together.
import {attribute,float,fwidth,positionWorld,texture,uniform,uv,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {reflectionHash} from './actor-reflections.js';

const live=s=>uniform(s.value).onRenderUpdate(()=>s.value);
const aperture=wgslFn(`
fn campusOpening(tile:f32,st:vec2f,opening:vec4f,n:vec3f,V:vec3f,p:vec3f,sun:vec3f,pixel:vec2f,worldPixel:vec2f)->mat4x4f{
  let id=floor(tile+.5);
  var frame=mat4x4f();
  if(id<0.){
    let height=opening.w*(255./32.);
    let q=select(vec2f(.5),vec2f(opening.x,1.-opening.y),height>.01);
    frame[0]=vec4f(q,height,select(.451,opening.z,height>.01));
    frame[1]=vec4f(select(0.,1.,id==-13.),1.,0.,1.);
    return frame;
  }
  if(id<100.&&(id<16.||id>19.)){return frame;}
  let style=select(id-16.,(id-100.)%4.,id>=100.);
  var rect=vec4f(110.,48.,292.,381.);
  if(style<.5){rect=vec4f(127.,90.,258.,312.);}
  else if(style<1.5){rect=vec4f(95.,72.,322.,337.);}
  else if(style<2.5){rect=vec4f(17.,54.,478.,360.);}
  let local=fract(st);
  var q=(vec2f(local.x,1.-local.y)*512.-rect.xy)/rect.zw;
  // Adjacent helper lanes participate in the blind and seal derivatives
  // even across a window edge. Keep their local rectangle coordinates.
  frame[0]=vec4f(q,0.,0.);
  var delta=min(q,1.-q)*rect.zw;
  var rim=min(delta.x,delta.y);
  if(style>2.5&&q.y*rect.w<rect.z*.5){
    rim=rect.z*.5-length(vec2f((q.x-.5)*rect.z,q.y*rect.w-rect.z*.5));
  }
  if(rim<0.){return frame;}
  let aa=clamp(length(pixel)*173.,.5,7.);
  let axis=vec2f(n.z,-n.x);
  let spans=clamp(worldPixel*rect.zw/(512.*max(vec2f(.000001),pixel)),vec2f(.483),vec2f(7.98));
  var shade=1.;
  frame[0]=vec4f(.5,.5,spans.y,0.);
  frame[1]=vec4f(0.,1.,1.,1.);
  if(tile>=100.&&style<2.5){
    let depth=select(select(.164,.186,tile<132.),.219,style>1.5);
    if(fract(tile+.031)<.15){
      q-=depth*vec2f(dot(V.xz,axis),-V.y)/(max(.118,abs(dot(n,V)))*spans);
      delta=min(q,1.-q)*rect.zw;
      rim=min(delta.x,delta.y);
      if(rim<0.){
        let side=delta.x<delta.y;
        let sn=select(vec3f(0.,-1.,0.),vec3f(axis.x,0.,axis.y),side)*sign(.5-select(q.y,q.x,side));
        let falloff=smoothstep(0.,.056,-rim/rect.z);
        let jamb=select(vec3f(.53,.497,.424),vec3f(.473,.259,.186),tile<132.);
        let lintel=select(vec3f(.394,.376,.336),vec3f(.692,.666,.598),q.y>1.);
        frame[2]=vec4f(select(lintel,jamb,side),.788+.213*falloff);
        frame[3]=vec4f(sn,-(.418+.406*falloff));
        return frame;
      }
    }
    let front=dot(sun,n);
    let fromSun=q+depth*vec2f(dot(sun.xz,axis),-sun.y)/(max(.117,front)*spans);
    let margin=min(fromSun,1.-fromSun)*rect.zw;
    shade-=.286*(1.-smoothstep(-aa,aa,min(margin.x,margin.y)))*smoothstep(0.,.268,front);
  }
  let width=select(3.018,2.41,style<1.5);
  let flange=select(8.147,10.18,style<1.5);
  let trim=select(vec3f(.166,.184,.182),vec3f(.793,.759,.691),style<1.5);
  let edge=1.-smoothstep(flange-aa,flange+aa,rim);
  if(edge>.99){
    let seal=mix(vec3f(.093,.098,.101),trim,smoothstep(2.,4.+aa*.46,rim))*(.768+.239*smoothstep(3.,7.,rim));
    frame[2]=vec4f(seal,shade);
    frame[3]=vec4f(n,.78);
    return frame;
  }
  var divisions=3.;
  var y=min(min(abs(q.y-.4),abs(q.y-.62)),abs(q.y-.8));
  if(style<.5){divisions=2.; y=min(min(abs(q.y-.26),abs(q.y-.73)),abs(q.y-.5)*.64);}
  else if(style<1.5){y=min(abs(q.y-.33),abs(q.y-.64));}
  else if(style<2.5){divisions=4.; y=abs(q.y-.66);}
  let x=abs(fract(q.x*divisions+.5)-.5)/divisions;
  let d=min(x*rect.z,y*rect.w);
  let bar=max(edge,1.-smoothstep(max(0.,width-aa),width+aa,d));
  shade*=(.769+.231*smoothstep(.029,.147,q.y))*(.791+.209*smoothstep(8.,23.,rim));
  let seed=windowHash(floor(st)+floor(n.xz*73.)+floor(dot(n,p)*.46));
  frame[0]=vec4f(q,spans.y,seed);
  frame[1]=vec4f(select(1.,0.,style>2.5),shade,bar,1.);
  frame[2]=vec4f(trim,.832+.23*smoothstep(0.,width+.61,d));
  frame[3]=vec4f(n,.74);
  return frame;
}`,[reflectionHash]);

export function windowPane(mesh,u,id,n,V){
  const axis=vec2(n.z,n.x.negate()),p=vec2(positionWorld.xz.dot(axis),positionWorld.y);
  const open=mesh.geometry.attributes.opening?attribute('opening','vec4'):vec4(0);
  const data=aperture(attribute('tile','float'),uv(),open,n,V,positionWorld,live(u.sun),fwidth(uv()),fwidth(p));
  const shape=data.element(0),flags=data.element(1),paint=data.element(2),frame=data.element(3);
  const height=shape.z,seed=shape.w,pane=shape.xy.clamp(0,1),registered=height.greaterThanEqual(.051).select(float(1),float(0));
  const smudge=texture(u.palette.value,p.mul(vec2(.68,.213))).depth(31).rgb.sub(.5);
  const bow=pane.sub(.5).mul(vec2(.007,-.009)).mul(registered).add(smudge.rg.mul(.0051))
    .add(vec2(seed,seed.mul(4.213).fract()).sub(.5).mul(.0037));
  const normal=n.add(vec3(bow.x.mul(axis.x),bow.y,bow.x.mul(axis.y))).normalize();
  const inside=flags.w.greaterThan(.5),mask=inside.and(flags.z.lessThanEqual(.995));
  return {pane,seed,height,smudge,normal,mask,inside,registered,axis,p,
    blinds:flags.x,shade:flags.y,bar:flags.z,paint,frame}
}

export function rayPane(mesh,u,id,n,V){
  const {mask,normal}=windowPane(mesh,u,id,n,V);
  return {mask,normal}
}
