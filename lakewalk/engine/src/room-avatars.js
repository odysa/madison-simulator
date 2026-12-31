import * as T from 'three';
import {clamp} from './geo.js';
import {ground,level} from './indoor-level.js';
import {occupiedChair} from './indoor-chair.js';
import {IndoorShadows,indoorVisitor} from './indoor-visitors.js';
import {Footprints} from './life-shadows.js';
import {animateStudent,reachTarget,shoulderPoint} from './people.js';
import {Vehicles,pedals,spindle,crankHeight} from './room-vehicles.js';
import {Angler} from './room-angler.js';
import {bridgeFloor} from './park-bridge.js';
import {visitorFor} from './life-visitor.js';

const styles=[3,7,16,21],sideNames=[['l',-1],['r',1]];
export function crewMember(light,seat){
  return visitorFor(light,{style:styles[seat]??styles[0]})?.id||'f09'
}
const V=T.Vector3;
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const breath=actor=>actor.u.motion.value.y;
function hand(actor,side,position,swivel=0){
  const m=actor.matrices,s=side<0?'l':'r';
  const shoulder=shoulderPoint(actor,side,actor.style,breath(actor));
  reachTarget(m[s+'arm'],m[s+'fore'],shoulder,position,.31,.279,-1,swivel);
  if(!actor.ride)m[side<0?'front':'rear'].copy(m[s+'fore'])
}
function wave(actor,seconds){
  actor.wave=0;
  if(seconds<0||seconds>=1.87)return;
  // One hand leaves the bars. For a standard bicycle front and rear
  // are wheel transforms, so the gesture must leave them alone.
  const shoulder=shoulderPoint(actor,1,actor.style,breath(actor));
  const target=shoulder.add(new V(.191+.115*Math.sin(13.7*seconds),.361,.176));
  const before=new V(0,.279,0).applyMatrix4(actor.matrices.rfore);
  const amount=smooth(seconds/.29)*smooth((1.87-seconds)/.31);
  actor.wave=amount;
  hand(actor,1,before.lerp(target,amount),-1.17*amount)
}
function sit(record,time){
  const {actor,parts,travel,mode}=record;
  const reclined=mode==='recumbent';
  const {matrices:m,style}=actor;
  const effort=record.effort,stroke=record.stroke,drive=travel*1.63;
  if(reclined){
    parts.front.rotation.x=travel/.248;
    parts.rear.rotation.x=travel/.333;
    parts.drive.rotation.x=drive;
    parts.front.updateMatrix();parts.rear.updateMatrix()
  }else{
    const paddle=parts.paddle;
    paddle.position.set(.024*Math.cos(stroke)*effort,.684+.036*effort,.218+.042*effort);
    paddle.rotation.set(.043*Math.cos(stroke),.44*Math.cos(stroke)*effort,
      .601*Math.sin(stroke)*effort,'YXZ');
    paddle.updateMatrix()
  }
  const hips=reclined?new V(0,.562,-.35):new V(0,.238,-.139);
  const twist=reclined?.02*Math.sin(drive):.157*Math.cos(stroke)*effort;
  m.body.makeRotationFromEuler(actor.euler.set((reclined?-.469:.136)+.006*breath(actor),twist,0,'YXZ'))
    .setPosition(hips);
  if(parts.vest){
    parts.vest.matrix.copy(m.body);
    if(actor.visitor){
      const y=actor.visitor.shoulder[1].y/.53;
      const x=clamp(Math.abs(actor.visitor.shoulder[1].x)/.187,.97,1.12);
      parts.vest.matrix.scale(new V(x,y,x))
    }
    parts.vest.matrixWorldNeedsUpdate=true
  }
  const yaw=.054*Math.sin(.726*time+style);
  m.head.makeRotationFromEuler(actor.euler.set(.024+.023*Math.cos(time),yaw,0,'YXZ'))
    .setPosition(shoulderPoint(actor,0,style,breath(actor)));
  for(const [s,j] of sideNames){
    // The rotating pedal is at the ball of the foot. Transform the
    // shoe's local offset back to the center of the ankle.
    const ankle=reclined?
      new V(j*.137,crankHeight-j*pedals*Math.sin(drive)-.073,spindle+j*pedals*Math.cos(drive)-.086):
      new V(j*.117,.151,.672);
    reachTarget(m[s+'thigh'],m[s+'shin'],new V(j*.089,hips.y,hips.z),ankle,.459,.447,1);
    m[s+'shoe'].makeRotationX(reclined?-1.21:-1.09).setPosition(ankle);
    const wrist=reclined?new V(j*.283,.752,-.197):new V(j*.333,0,0).applyMatrix4(parts.paddle.matrix);
    hand(actor,j,wrist,-j*.255)
  }
}

function resetGait(walk){
  if(walk)for(const leg of [walk.left,walk.right])leg.next=leg.here=null
}
function bearing(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b))}
export class Company{
  records=new Map();
  constructor(game){
    this.game=game;
    this.people=game.life.people;
    this.frames=new Vehicles(game.light.solid);
    this.shadows=game.interior?new IndoorShadows(game.interior.scene):new Footprints(game.scene,game.light);
    this.shadows.flush()
  }
  begin(){this.shadows.count=0}
  create(peer,mode,detail,chair){
    const style=styles[peer.seat],y=chair&&ground(this.game.interior??this.game.outdoorChairs,chair);
    const agent={style,seed:style*101+peer.seat,scale:1,idle:mode!=='walk'&&mode!=='bike',
      ride:mode==='bike',recumbent:mode==='recumbent',paddling:mode==='kayak',seated:false,coffee:false,speed:1.352,lane:0};
    if(chair)Object.assign(agent,{remoteChair:true,seated:true,idle:true,look:0,depth:chair.depth??.787,x:chair.x,z:chair.z,
      tableX:chair.tableX,tableZ:chair.tableZ,seatHeight:chair.y-y,tableHeight:chair.tableY-y});
    const actor=this.people.outfit(agent,detail);
    actor.manner.paired=false;
    actor.mesh.name=peer.name;
    const parts=this.frames.create(mode);
    if(this.game.interior){
      this.game.interior.scene.add(actor.mesh,parts.root);
      indoorVisitor(actor)
    }else this.game.scene.add(parts.root);
    const path={line:[{x:0,z:0,s:0},{x:0,z:0,s:10000}],length:10000};
    const record={mode,actor,agent,chair,parts,path,travel:30,stroke:0,effort:0,heading:0,hidden:true,seat:peer.seat};
    if(mode==='sail'&&this.game.createFriendBoat)record.boat=this.game.createFriendBoat(actor.source?.id);
    this.records.set(peer.id,record);
    return record
  }
  draw(peer,s,since,time,dt,d,q){
    let r=this.records.get(peer.id);
    const chair=occupiedChair(this.game.interior??this.game.outdoorChairs,s);
    if(r&&(r.mode!==s.mode||r.seat!==peer.seat||r.chair!==chair)){this.remove(peer.id);r=null}
    const quality=d<(q?9:5)?2:d<(q?23:12)?1:0;
    if(!r)r=this.create(peer,s.mode,quality,chair);
    const {actor,agent,parts,mode,path,boat}=r;
    const {x,z,y}=s;
    const speed=Math.hypot(s.forward,s.side),heading=(chair?.yaw??s.yaw)*Math.PI/180;
    const dx=Math.sin(heading),dz=-Math.cos(heading);
    if(boat){
      actor.mesh.visible=false;
      boat.root.visible=true;
      boat.sync({x,z,yaw:s.yaw,speed},s.sail,time,{distance:d,still:this.game.settings?.reduce});
      return
    }
    if(actor.detail!==quality){
      this.people.dress(actor,quality);
      if(this.game.interior)indoorVisitor(actor)
    }
    const water=mode==='kayak',seated=mode==='recumbent'||water;
    const step=r.hidden?0:Math.hypot(r.x-x,r.z-z);
    const delta=bearing(heading,r.heading);
    const jump=r.hidden||step>Math.max(1.3,Math.abs(dt)*22)||Math.abs(delta)>.68;
    if(jump)resetGait(actor.walk);
    const reverse=s.forward<-.2&&Math.abs(s.forward)>Math.abs(s.side);
    if(!jump)r.travel+=step*(reverse?-1:1);
    if(r.travel<10||r.travel>9990){r.travel=30;resetGait(actor.walk)}
    const moving=!s.paused&&(speed>.14||!jump&&step>.019);
    r.heading=heading;r.hidden=false;r.x=x;r.z=z;
    const turn=jump?0:clamp(-delta/Math.max(.3,step),-.47,.47);
    actor.steering=agent.ride?turn:0;
    const tilt=water?.013*Math.sin(time*2.3+x):0;
    const roll=water?.022*Math.cos(time*1.78+z):agent.ride?-turn*.24:0;
    const {world}=this.game;
    const floor=s.interior?{floor:(u,v)=>level(this.game.interior,u,v,y)}:{floor:(X,Z)=>bridgeFloor(X,Z,world.floor(X,Z),y)};
    const grade=water||d>65?0:clamp(floor.floor(x+.5*dx,z+.5*dz)-floor.floor(x-.5*dx,z-.5*dz),-.265,.265);
    const root=actor.mesh;
    root.visible=true;root.position.set(x,y+(water?.013*Math.cos(time*1.6+z):0),z);
    root.rotation.set(water?tilt:agent.ride||seated?-Math.atan(grade):0,Math.atan2(dx,dz),roll,'YXZ');
    parts.root.visible=true;
    parts.root.position.copy(root.position);
    parts.root.quaternion.copy(root.quaternion);
    const {travel}=r;
    const [a,b]=path.line;
    a.x=x-dx*travel;a.z=z-dz*travel;
    b.x=x+dx*(path.length-travel);b.z=z+dz*(path.length-travel);
    const entry={x,z,y,d,dx,dz,travel,grade,fade:1,ride:agent.ride,agent,steer:0,path};
    const walk=actor.walk;
    if(walk&&(!moving||s.fishing)){
      actor.walk=null;actor.idle=true;
      resetGait(walk)
    }
    if(chair){
      actor.look=clamp(bearing(heading,s.yaw*Math.PI/180),-.88,.88);
      actor.dx=dx;actor.dz=dz;entry.travel=time
    }
    animateStudent(actor,entry,floor,time);
    if(seated){
      r.effort+=(clamp(speed/2.4)-r.effort)*(1-Math.exp(-8*Math.abs(dt)));
      r.stroke+=Math.min(.27,Math.abs(dt))*(2.57+r.effort*1.49);
      sit(r,time);
      if(parts.paddle)parts.paddle.visible=!s.fishing
    }
    if(s.fishing&&d<86){
      r.cast??=new Angler(this.game);
      r.cast.update(actor,s,dt,hand)
    }else r.cast?.visible(false);
    wave(actor,since);
    if(actor.visitor){
      const grip=actor.visitor.shader.uniforms.grasp.value;
      const closed=agent.ride||seated||s.fishing;
      grip.x=chair?.084:closed?.962:actor.walk?.grip===-1?.831:.237;
      grip.y=(chair?.084:closed?.962:actor.walk?.grip===1?.831:.237)*(1-actor.wave);
      actor.visitor.update(actor,grade)
    }
    if(mode==='recumbent'){entry.ride=true;entry.lowCycle=parts}
    if(!water&&d<72)this.shadows.place(floor,entry,actor);
    actor.walk=walk;actor.idle=agent.idle
  }
  hide(id){
    const r=this.records.get(id);
    if(!r)return;
    r.hidden=true;r.actor.mesh.visible=r.parts.root.visible=false;
    if(r.boat)r.boat.root.visible=false;
    r.cast?.visible(false)
  }
  remove(id){
    const r=this.records.get(id);
    if(!r)return;
    this.records.delete(id);
    r.actor.mesh.removeFromParent();
    r.parts.root.removeFromParent();
    r.actor.shader.dispose();r.actor.visitor?.shader.dispose();
    r.cast?.dispose();r.boat?.dispose();
    if(!this.records.size)this.end()
  }
  end(){this.shadows.flush()}
  dispose(){
    for(const id of this.records.keys())this.remove(id);
    this.frames.dispose();
    if(this.shadows instanceof IndoorShadows){this.shadows.dispose();return}
    const {day,afternoon,mesh,texture,tables}=this.shadows;
    mesh.removeFromParent();tables.mesh.removeFromParent();
    day.g.dispose();afternoon.g.dispose();mesh.material.dispose();
    texture.dispose();tables.mesh.geometry.dispose();tables.mesh.material.dispose()
  }
}
