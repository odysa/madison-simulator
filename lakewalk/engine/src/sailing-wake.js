import * as T from 'three';
import {clamp,RAD} from './geo.js';

// Borrow the water shader's four paddle stamps while sailing. The marks
// follow the stern in world space, so the wake bends through a tack and
// broken water stays behind the boat when the skipper luffs to a stop.
export class SailingWake{
  constructor(){
    this.a=new T.Vector3();this.b=new T.Vector3();this.c=new T.Vector3();
    this.track=Array.from({length:4},()=>new T.Vector4());
    this.since=0
  }
  reset(wake){
    this.since=0;
    for(const mark of this.track)mark.set(0,0,0,0);
    wake.u.bladeWaves.value=wake.marks;
    wake.u.sailShadeU.value.w=0;
    // A kayak may already have written its next stroke this frame.
    if(wake.u.boatState.value.y>1.5)wake.u.boatState.value.set(0,0)
  }
  // Project the three moving corners along the real sun vector. The
  // inverse affine map lets the water shader test the sail footprint
  // with two dot products. No extra scene render or shadow texture.
  shadow(u,boat){
    const U=u.sailShadeU.value,V=u.sailShadeV.value,sun=boat?.light.sun;
    if(!sun||sun.y<.02){U.w=0;return}
    const {position,across,up}=boat.fabric;
    const {a,b,c}=this;
    const project=(p,index)=>{
      p.fromBufferAttribute(position,index).applyQuaternion(boat.root.quaternion);
      p.addScaledVector(sun,-(p.y+boat.root.position.y)/sun.y)
    };
    project(a,0);project(b,across);project(c,(across+1)*up);
    b.sub(a);c.sub(a);
    const det=b.x*c.z-b.z*c.x;
    if(Math.abs(det)<.17){U.w=0;return}
    U.set(c.z/det,-c.x/det,(a.z*c.x-a.x*c.z)/det,.55*clamp((Math.abs(det)-.17)/4.2));
    V.set(-b.z/det,b.x/det,(a.x*b.z-a.z*b.x)/det,
      .011+.073*Math.hypot(b.x,b.z,c.x,c.z)/Math.abs(det))
  }
  update(wake,s,time,still=false,boat=null){
    const {u}=wake;
    const a=s.yaw*RAD,c=Math.cos(a),v=Math.sin(a);
    const speed=clamp(s.speed/4.19);
    u.boatPose.value.set(s.x,s.z,v,-c);
    // y=0..1 stays reserved for the kayak.
    u.boatState.value.set(1,2+speed);
    u.bladeWaves.value=this.track;
    this.shadow(u,boat);
    const x=s.x-1.58*v,z=s.z+1.58*c,marks=this.track,last=marks[0];
    const d=(last.x-x)**2+(last.y-z)**2;
    if(d>16||time<this.since||still){
      for(const m of marks)m.set(x,z,time,0);
      this.since=time;
      return
    }
    if(speed<.055||time-this.since<.514&&d<4.54||d<.044)return;
    for(let i=3;i>0;i--)marks[i].copy(marks[i-1]);
    last.set(x,z,time,speed);
    this.since=time
  }
}

export const sailingSurface=`
// A short displacement hull has a broader shoulder than a kayak. Shade
// the contact patch even at anchor. Shape the bow wave along the actual
// immersed profile, with a second divergent train behind the transom.
uniform vec4 sailShadeU,sailShadeV;
float canvasShadow(vec2 delta,vec2 chop){
  if(sailShadeU.w<.001)return 0.;
  vec3 d=vec3(delta,1.);
  float u=dot(d,sailShadeU.xyz),h=dot(d,sailShadeV.xyz);
  float leech=1.-u-h+.176*h*(1.-h);
  float rim=min(min(u,h),leech)+.009*chop.y;
  float panel=smoothstep(-sailShadeV.w,sailShadeV.w,rim);
  return sailShadeU.w*panel*(1.-smoothstep(411.,484.,dot(delta,delta)));
}
vec4 sailingSurface(vec2 p,vec2 v,vec2 f,vec2 s,vec2 chop,float t){
  float speed=boatState.y-2.;
  float aft=1.63-v.y;
  float halfBeam=.608*sqrt(max(0.,1.-pow(min(1.,abs((aft-1.81)*.55)),2.)));
  halfBeam*=.76+.24*smoothstep(-.1,1.48,aft);
  float edge=abs(v.x)-halfBeam;
  float reach=smoothstep(-.28,.15,aft)*(1.-smoothstep(3.14,3.73,aft));
  float shade=reach*(1.-smoothstep(-.087,.471,edge));
  shade+=(1.-shade)*canvasShadow(p-boatPose.xy,chop);
  float foam=0.;
  vec2 n=vec2(0.);
  if(aft>-.38&&speed>.012){
    float flow=sqrt(speed);
    float rim=edge+.081*chop.x+.035*chop.y;
    float wave=exp(-9.68*abs(rim-.087))*reach;
    float bow=1.-smoothstep(.3,2.6,aft);
    vec2 across=s*sign(v.x);
    n+=wave*flow*(across*(.152+.111*bow)+.153*chop);
    foam+=wave*speed*(.185+.328*bow+.294*abs(chop.y));
    float trail=abs(v.x)-.35355*aft-.17+.177*chop.x;
    float envelope=exp(-3.96*abs(trail))*smoothstep(.13,1.31,aft)*(1.-smoothstep(3.,9.52,aft));
    float crest=trail*mix(31.,15.,speed)+1.36*chop.y;
    n+=.201*speed*envelope*(across+.35355*f)*cos(crest);
    foam+=.168*speed*envelope*smoothstep(.08,.9,sin(crest));
  }
  if(aft>1.86||speed<.23){
    vec2 from=boatPose.xy-1.58*f;
    vec2 outward=s;
    float nearest=6.1,age=0.,strength=0.;
    float stamp=speed>.055?t:bladeWaves[0].z;
    for(int i=0;i<4;i++){
      vec4 mark=bladeWaves[i];
      if(mark.w<.02||t-mark.z>2.84)break;
      vec2 segment=mark.xy-from;
      float u=clamp(dot(p-from,segment)/max(.001,dot(segment,segment)),0.,1.);
      vec2 delta=p-from-u*segment;
      float d2=dot(delta,delta);
      if(d2<nearest){
        nearest=d2;
        age=t-mix(stamp,mark.z,u);strength=mark.w;
        outward=delta*inversesqrt(max(.001,d2));
      }
      from=mark.xy;stamp=mark.z;
    }
    if(strength>0.){
      float d=sqrt(nearest)+.128*chop.y+.053*chop.x;
      float spread=d-.26-.33*age;
      float fade=strength*(1.-smoothstep(.05,2.18,age));
      float limb=exp(-6.38*abs(spread));
      float froth=(1.-smoothstep(.03,.415+.197*age,d))*(1.-smoothstep(.2,1.6,age));
      n+=fade*(.152*limb*outward*sin(31.*spread)+.372*froth*chop);
      foam+=fade*(.198*limb+froth*(.256+.451*abs(chop.x)));
    }
  }
  return vec4(n,foam,shade);
}`;
