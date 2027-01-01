// Where to watch from. Keeps the shuttle under the top edge, half a second
// ahead of its flight, and your feet and landing spot above the bottom edge.
import * as T from 'three';
import {clamp,mix} from './badminton-flight.js';
import {V,ease} from './badminton-strokes.js';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),RAD=Math.PI/180;
export class Camera{
  constructor(){
    this.lens=new T.PerspectiveCamera(42,1,.1,90);
    this.eye=V(0,3.8,11.8);this.look=V(0,1.1,-1.4);this.fov=42;
    this.kick=this.punch=this.orbit=this.time=0;this.top=-.6;this.cut=true
  }
  shake(kick,punch){this.kick=kick;this.punch=punch}
  // Behind the menu the camera drifts around two computer players.
  drift(dt,aspect){
    this.orbit+=dt*.05;
    const r=aspect<1?17:14.6,t=.62+Math.sin(this.orbit)*.42;
    return {
      eye:V(-Math.sin(t)*r*.92,3.1+Math.sin(this.orbit*.7)*.5,Math.cos(t)*r*.82),
      look:V(aspect>1.2?-1.7:0,aspect<1?.2:1.25,-.6),fov:aspect<1?58:44
    }
  }
  // Two players share the view from beside the net.
  beside(m,aspect){
    const w=Math.max(1,1.62/aspect),{b}=m;
    return {
      eye:V(11.2*w,4.3+(w-1)*3,0),
      look:V(-1.2,1.15+clamp((b.y-4)*.25,0,.7),clamp(b.z*.06,-.4,.4)),fov:46
    }
  }
  // Lower than this and the net hides the other half of the court.
  behind(m,aspect){
    const {b}=m,[p]=m.players,high=clamp((b.y-3.4)/3.6),tall=clamp((1.15-aspect)/.55);
    const x=clamp(p.x*.42+b.x*.1,-1.9,1.9),back=clamp(p.z-4.3,0,3.2)*mix(.95,.6,tall);
    return {
      eye:V(x,mix(5.35,7.6,tall)+back*.12+high*.15,mix(11.7,14,tall)+back),
      look:V(x*.55+b.x*.07,mix(.35,-.4,tall)+high*mix(.75,1.5,tall)-back*.12,mix(-1.2,-.8,tall)),
      fov:mix(aspect>2?37:39,57,tall)+high*mix(7,3,tall)
    }
  }
  fit(m,shot,side,aspect,dt){
    const {eye,look}=shot;
    const pitch=(x,y,z)=>Math.atan2(y-eye.y,Math.hypot(x-eye.x,z-eye.z));
    let top=-9,low=9;
    if(m.phase==='rally'||m.phase==='point'){
      top=pitch(m.b.x,m.b.y,m.b.z);
      for(const q of m.path)if(q.t>m.time&&q.t<m.time+.5)top=Math.max(top,pitch(q.x,q.y,q.z))
    }
    for(const p of side?m.players:[m.players[0]])low=Math.min(low,pitch(p.x,.02,p.z+(side?0:.15)));
    if(!side&&m.phase==='rally'&&m.turn===0&&!m.dead&&m.land?.z>0)
      low=Math.min(low,pitch(m.land.x,0,Math.min(m.land.z+.25,7.4)));
    // Rise quickly with the shuttle and settle slowly after it.
    this.top=top>this.top?mix(this.top,top,1-Math.exp(-dt*9)):
      mix(this.top,Math.max(top,-.6),1-Math.exp(-dt*2.4));
    const up=.8,down=.9;
    let half=Math.min(Math.max(shot.fov*RAD/2,(this.top-low)/(up+down)),(aspect<1?37:33)*RAD);
    let tilt=clamp(pitch(look.x,look.y,look.z),Math.min(this.top-half*up,low+half*down),low+half*down);
    tilt=Math.max(tilt,Math.min(this.top-half*up,low+half*down));
    look.y=eye.y+Math.tan(tilt)*Math.hypot(look.x-eye.x,look.z-eye.z);
    shot.fov=half*2/RAD
  }
  update(m,dt,{menu=false,side=false,replay=null,still=false}){
    const {lens}=this,{aspect}=lens,k=1-Math.exp(-dt*5);
    this.time+=dt;
    if(replay){
      this.eye.copy(replay.eye);this.look.copy(replay.look);this.fov=replay.fov
    }else{
      const shot=menu?this.drift(dt,aspect):side?this.beside(m,aspect):this.behind(m,aspect);
      if(!menu)this.fit(m,shot,side,aspect,dt);
      // A new view starts in place. It never flies in from the last one.
      if(this.cut){
        this.cut=false;
        this.eye.copy(shot.eye);this.look.copy(shot.look);this.fov=shot.fov
      }
      this.eye.lerp(shot.eye,k);this.look.lerp(shot.look,k);this.fov+=(shot.fov-this.fov)*k
    }
    this.kick*=Math.exp(-dt*9);this.punch*=Math.exp(-dt*6);
    const s=still?0:this.kick*.055,t=this.time*46;
    lens.position.set(this.eye.x+Math.sin(t)*s,this.eye.y+Math.cos(t*1.31)*s,this.eye.z);
    lens.lookAt(this.look);
    lens.fov=this.fov-(still?0:this.punch*2.6);
    lens.updateProjectionMatrix();lens.updateMatrixWorld()
  }
}

// The replay stands low beside the court. It watches the player jump, then
// follows the shuttle over the net and turns to keep it in the frame.
export function courtside(shot,p,side,near,aspect){
  const by=Math.sign(shot.contact.z)||1,c=shot.contact,go=ease((near+.02)/.4),tall=aspect<1;
  const eye=V(side*mix(4.3,5.1,go),mix(1.05,1.35,go),mix(c.z-by*3.4,-by*1.5,go));
  const look=V(mix(c.x,p.x,go*(tall?1:.75)),mix(Math.min(2,c.y*.72),Math.max(.6,p.y),go*.8),
    mix(c.z,p.z,go*(tall?1:.8)));
  const fov=tall?mix(60,66,go):mix(36,46,go);
  const to=p.clone().sub(eye),at=look.clone().sub(eye);
  const yaw=v=>Math.atan2(v.x,v.z),tilt=v=>Math.atan2(v.y,Math.hypot(v.x,v.z));
  const v=fov*RAD/2,h=Math.atan(Math.tan(v)*aspect);
  const past=(a,limit)=>a>limit?a-limit:a<-limit?a+limit:0;
  const dy=past(wrap(yaw(to)-yaw(at)),h*.72),dt=past(tilt(to)-tilt(at),v*.68);
  if(dy||dt){
    const d=at.length(),a=yaw(at)+dy,b=tilt(at)+dt;
    look.set(eye.x+Math.sin(a)*Math.cos(b)*d,eye.y+Math.sin(b)*d,eye.z+Math.cos(a)*Math.cos(b)*d)
  }
  return {eye,look,fov}
}
