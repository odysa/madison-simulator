// Poses for twelve strokes, timed from contact at 0. Local space faces +Z with
// the right hand on -X. Each pose gives the center of the strings q, the shaft
// d, the palm p, the elbow e and the other hand, then the torso and hip height.
import * as T from 'three';
import {clamp,mix} from './badminton-flight.js';

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
// Right, up and forward.
export const L=(r,u,f)=>V(-r,u,f);
// Shoulder height.
export const S=1.4;
export const READY={q:L(.16,1.22,.6),d:L(-.12,.74,.66),p:L(-1,0,.1),e:L(.7,-.7,-.1),yaw:0,pitch:.26,roll:0,
  twist:-.1,hip:.8,left:L(-.3,1.08,.36)};
export const pose=o=>({...READY,...o});
export const OVER=new Set(['clear','drop','smash']);
export const LOW=new Set(['net','lift','push']);
// C is the contact point. The racket arm is on -X, so anything left of the
// body is a backhand.
export function strokes(type,C,power,lean,back=C.x>.02){
  const c=C,at=(r,u,f)=>c.clone().add(L(r,u,f)),big=mix(.75,1.1,power);
  if(OVER.has(type)){
    const smash=type==='smash',soft=type==='drop',f=smash?.42:soft?.2:.12;
    // Raise the right shoulder and lean away, further for a shuttle on the left.
    const roll=-.1-clamp(c.x*.95,-.1,.42),coil=-.95*big;
    // With the shuttle far in front, shorten the backswing past the head.
    const cut=clamp((c.z-.55)/.7),near=(v,r,u,f)=>v.lerp(at(r,u,f),cut);
    return [
      [-.5,pose({q:L(.36,S+.28,-.1),d:L(.1,.9,-.2),p:L(-.8,.1,.5),e:L(.95,-.1,-.3),yaw:-.62,twist:coil*.45,
        pitch:.02,hip:.85,left:L(-.2,S+.12,.46)})],
      [-.3,pose({q:L(.4,S+.34,-.26),d:L(.14,.9,-.4),p:L(-.8,.1,.55),e:L(.95,.05,-.35),yaw:-.78*big,
        twist:coil*.75,pitch:-.1,roll:roll*.3,hip:.8,left:L(-.14,S+.4,.42)})],
      [-.14,pose({q:near(L(.38,S+.3,-.4),.2,.05,-.95),d:L(.18,.82,-.55),p:L(-.8,.1,.55),e:L(.95,.2,-.3),
        yaw:-.68*big,twist:coil*.8,pitch:-.18,roll:roll*.6,hip:.82,left:L(-.12,S+.44,.38)})],
      [-.066,pose({q:near(L(.3,S,-.55),.16,-.12,-.72),d:L(.12,-.55,-.8),p:L(-.85,.3,-.2),e:L(.8,.65,.15),
        yaw:-.32*big,twist:coil*.35,pitch:-.14,roll,hip:.89,left:L(-.28,S+.1,.38)})],
      [-.026,pose({q:c.clone().add(L(.12,-.3,-.42)),d:L(.12,.55,-.8),p:L(-.3,.5,.55),e:L(.75,.5,.5),
        yaw:-.06,twist:-.1,pitch:-.03,roll,hip:.935,left:L(-.3,S-.16,.22)})],
      [0,pose({q:c.clone(),d:L(lean*.4+c.x*.35,.95,f),p:L(-.04,-f*.6,1),e:L(.8,.2,.55),yaw:.1,twist:.14,
        pitch:smash?.12:.05,roll,hip:.95,left:L(-.26,S-.34,.12)})],
      [soft?.09:.055,pose({q:at(-.08,soft?-.2:-.42,soft?.34:.6),d:L(-.1,soft?.5:.1,1),
        p:L(-.1,-.9,soft?.4:.2),e:L(.85,.1,.4),yaw:.28,twist:.28,pitch:smash?.42:.2,roll:roll*.5,hip:.91,
        left:L(-.26,S-.42,.04)})],
      [soft?.2:.15,pose({q:L(-.3,soft?1.05:.62,.62),d:L(-.5,soft?0:-.72,.6),p:L(-.4,-.7,-.5),e:L(.8,-.1,.5),
        yaw:.42,twist:.34,pitch:smash?.46:.26,hip:.84,left:L(-.34,1.05,-.06)})],
      [.44,READY]]
  }
  if(type==='drive'||type==='kill'||type==='block'&&c.y>1.05){
    const s=back?-1:1,soft=type==='block'?.35:1,up=c.y>1.6?.5:.1;
    return [
      [-.3,pose({q:L(.42*s,Math.max(1.05,c.y-.05),.42),d:L(.6*s,.5,.5),p:L(back?.75:-.75,0,back?-.6:.6),
        e:L(.7,-.5,back?.5:-.2),yaw:back?.35:-.3,twist:back?.35:-.35,pitch:.2,hip:.78})],
      [-.08,pose({q:at(.22*s*soft,.02,-.42*soft),d:L(.72*s,.35,-.45*soft+.2),p:L(back?.7:-.7,0,back?-.6:.7),
        e:L(.8,-.2,back?.7:.1),yaw:back?.42:-.35,twist:back?.5:-.45,pitch:.2,hip:.76})],
      [0,pose({q:c.clone(),d:L(.62*s,.42+up,.5),p:L(back?.12:-.1,0,back?-1:1),e:L(.8,-.25,.5),yaw:back?.2:
        -.05,twist:back?.2:0,pitch:.26,hip:.77,left:L(-.45,1.1,-.1)})],
      [.09,pose({q:at(-.3*s*soft,.03,.4*soft),d:L(.05*s,.3,.95),p:L(back?-.6:-.7,-.1,back?-.7:.5),
        e:L(.8,-.3,.4),yaw:0,twist:back?-.1:.25,pitch:.28,hip:.78})],
      [.32,READY]]
  }
  if(type==='short'||type==='flick'){
    return [
      [-.6,pose({q:L(-.02,1.0,.54),d:L(-.62,-.25,.6),p:L(.3,.1,-.95),e:L(.9,.35,.2),yaw:.1,twist:0,
        pitch:.12,hip:.9,left:c.clone().add(L(-.05,.05,-.03))})],
      [-.09,pose({q:L(-.02,1.0,.44),d:L(-.66,-.32,.5),p:L(.3,.1,-.95),e:L(.9,.4,.2),yaw:.1,twist:.05,
        pitch:.12,hip:.9,left:c.clone().add(L(-.05,.05,-.03))})],
      [0,pose({q:c.clone(),d:L(-.6,-.25,.7),p:L(.15,-.2,-.95),e:L(.9,.35,.3),yaw:.08,pitch:.12,hip:.9,
        left:c.clone().add(L(-.12,.1,-.05))})],
      [.12,pose({q:at(-.02,type==='flick'?.35:.1,.14),d:L(-.35,.35,.8),p:L(.1,-.5,-.85),e:L(.9,.2,.3),
        yaw:.05,pitch:.14,hip:.88,left:L(-.32,1.05,.36)})],
      [.4,READY]]
  }
  if(type==='long')return [
      [-.6,pose({q:L(.62,1.0,-.12),d:L(.55,.2,-.75),p:L(-.4,-.2,.9),e:L(.6,-.5,-.6),yaw:-.55,twist:-.4,
        pitch:.06,hip:.9,left:c.clone().add(L(-.05,.05,-.03))})],
      [-.12,pose({q:L(.58,.78,-.34),d:L(.4,-.35,-.8),p:L(-.4,-.3,.9),e:L(.5,-.5,-.7),yaw:-.5,twist:-.4,
        pitch:.1,hip:.88,left:c.clone().add(L(-.05,.05,-.03))})],
      [0,pose({q:c.clone(),d:L(.25,-.75,.6),p:L(-.2,.45,.9),e:L(.6,-.6,-.4),yaw:-.05,twist:-.05,pitch:.14,
        hip:.9,left:L(-.3,1.12,.4)})],
      [.12,pose({q:at(-.4,.85,.12),d:L(-.35,.75,.5),p:L(-.6,.5,-.3),e:L(.75,.1,.5),yaw:.2,twist:.2,
        pitch:.02,hip:.92,left:L(-.36,1.05,.2)})],
      [.26,pose({q:L(-.45,1.75,.1),d:L(-.7,.6,-.3),p:L(-.4,.6,-.6),e:L(.7,.3,.6),yaw:.25,twist:.3,
        pitch:-.02,hip:.93})],
      [.5,READY]];
  // Low and near the net: a lunge with the arm stretched out.
  const s=back?-1:1,lift=type==='lift'||type==='push',k=lift?big:.35,low=clamp((1.1-c.y)/1.1);
  const reach=L(s*clamp(Math.abs(c.x)*.9,.12,.6),-.25-.35*low+.5*clamp((c.y-1.1)/.5),.82),
    rise=.2*clamp((c.y-1)/.55);
  return [
    [-.32,pose({q:L(.34*s,1.02,.62),d:L(.4*s,.25,.8),p:L(back?.4:-.4,.35,back?-.7:.75),e:L(.55,-.7,-.2),
      yaw:back?.25:-.25,twist:back?.35:-.2,pitch:.26,hip:.78,left:L(-.55,1.05,-.25)})],
    [-.09,pose({q:at(.16*s*k,-.12*k,-.4*k),d:reach.clone().add(L(.2*s,-.25*k,-.3*k)),
      p:L(back?.2:-.2,.5,back?-.8:.85),e:L(.55,-.7,-.3),yaw:back?.32:-.28,twist:back?.4:-.2,pitch:.3,
      hip:.66+rise,left:L(-.62,1.05,-.4)})],
    [0,pose({q:c.clone(),d:reach,p:L(0,lift?.55:.8,back?-.8:.7),e:L(.55,-.75,-.2),yaw:back?.25:-.2,
      twist:back?.2:-.05,pitch:.3,hip:.64+rise,left:L(-.62,1.05,-.42)})],
    lift?[.13,pose({q:at(-.42*s,.85*big,.1),d:L(-.35*s,.85,.4),p:L(back?.3:-.6,.3,back?-.5:-.3),
      e:L(.7,-.2,.4),yaw:back?.05:-.05,twist:back?-.15:.25,pitch:.16,hip:.68+rise*.7,
      left:L(-.55,1.05,-.2)})]:
      [.13,pose({q:at(-.02,.08,.07),d:reach.clone().add(L(0,.25,.1)),p:L(0,.9,back?-.5:.4),
        e:L(.55,-.75,-.2),yaw:back?.22:-.18,pitch:.3,hip:.65+rise,left:L(-.6,1.05,-.38)})],
    [.45,READY]]
}
export const KEYS=['q','d','p','e','left'],NUMS=['yaw','pitch','roll','twist','hip'];
// Cubic curves between the poses keep the racket head on an arc.
export function sample(frames,t){
  if(t<=frames[0][0])return frames[0][1];
  const n=frames.length-1;if(t>=frames[n][0])return frames[n][1];
  let i=0;while(t>frames[i+1][0])i++;
  const [ta,a]=frames[i],[tb,b]=frames[i+1],[tz,z]=frames[Math.max(0,i-1)],[tc,c]=frames[Math.min(n,i+2)];
  const h=tb-ta,u=(t-ta)/h,u2=u*u,u3=u2*u,A=2*u3-3*u2+1,B=u3-2*u2+u,D=-2*u3+3*u2,E=u3-u2,out={};
  const m0=1/Math.max(1e-4,tb-tz),m1=1/Math.max(1e-4,tc-ta);
  for(const k of KEYS){
    const r=V();
    for(const x of ['x','y','z'])r[x]=A*a[k][x]+B*h*(b[k][x]-z[k][x])*m0+D*b[k][x]+E*h*(c[k][x]-a[k][x])*m1;
    out[k]=r
  }
  for(const k of NUMS)out[k]=A*a[k]+B*h*(b[k]-z[k])*m0+D*b[k]+E*h*(c[k]-a[k])*m1;
  return out
}
