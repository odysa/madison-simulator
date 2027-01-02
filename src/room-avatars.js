import {filmModels} from './film-models.js';
import * as T from 'three';
import {clamp} from './geo.js';
import {ground,level} from './indoor-level.js';
import {occupiedChair} from './indoor-chair.js';
import {IndoorShadows,indoorVisitor} from './indoor-visitors.js';
import {Footprints} from './life-shadows.js';
import {animateStudent,reachTarget,shoulderPoint} from './people.js';
import {Vehicles,pedals,spindle,crankHeight} from './room-vehicles.js';
import {Angler} from './room-angler.js';
import {SharedSnacks,finishSnack,dropSnack} from './room-snack.js';
import {Controller} from './drone-controller.js';
import {bridgeFloor} from './park-bridge.js';
import {visitorFor} from './life-visitor.js';
import {selectHeroAsset} from './hero-avatars.js';
import {characterStyle,defaultCharacter} from './characters.js';
import {seatOf} from './car-shape.js';
import {danceBeat,dancePose} from './room-dance.js';
import {Stride,footing} from './room-stride.js';

const sideNames=[['l',-1],['r',1]];
export function crewMember(light,seat){
  return visitorFor(light,{character:defaultCharacter(seat)})?.id||'f09'
}
const V=T.Vector3;
const forearmTurn=new T.Matrix4();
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
  const swing=.36*Math.sin(13.7*seconds);
  const target=shoulder.add(new V(.248+.279*Math.sin(swing),-.118+.279*Math.cos(swing),.13));
  const before=new V(0,.279,0).applyMatrix4(actor.matrices.rfore);
  const amount=smooth(seconds/.29)*smooth((1.87-seconds)/.31);
  actor.wave=amount;
  hand(actor,1,before.lerp(target,amount),.89*amount);
  // Turning the palm forward at the wrist alone would wring the cuff.
  const {rfore,rear}=actor.matrices;
  rfore.multiply(forearmTurn.makeRotationY(amount));
  if(!actor.ride)rear.copy(rfore)
}
// Pedals and the lower rim of the steering wheel, from the driver's seat.
function sitAtWheel({actor,car},time){
  const {matrices:m,style}=actor,eye=seatOf(car).eye;
  const hips=new V(0,eye-.74,-.13);
  m.body.makeRotationFromEuler(actor.euler.set(-.13+.006*breath(actor),0,0,'YXZ')).setPosition(hips);
  m.head.makeRotationFromEuler(actor.euler.set(.02,.05*Math.sin(.6*time+style)-1.1*(car.steer||0),0,'YXZ'))
    .setPosition(shoulderPoint(actor,0,style,breath(actor)));
  for(const [s,j] of sideNames){
    const ankle=new V(j*.13,.27,.63);
    reachTarget(m[s+'thigh'],m[s+'shin'],new V(j*.089,hips.y,hips.z),ankle,.459,.447,1);
    m[s+'shoe'].makeRotationX(-.62).setPosition(ankle);
    hand(actor,j,new V(j*.15,eye-.255,.395),-j*.3)
  }
}
// A bus seat has no table: hands lie in the lap or on the steering wheel.
// A stone bench seat rests hands slightly lower and closer to the thighs.
const LAP={side:.115,above:.2,ahead:.37};
const BENCH_LAP={side:.145,above:.09,ahead:.27};
function restHands(actor,{y,foot,wheel,bench}){
  const rest=bench?BENCH_LAP:LAP;
  for(const [,j] of sideNames){
    const at=wheel?new V(j*wheel.side,wheel.up,wheel.ahead):new V(j*rest.side,y-foot+rest.above,rest.ahead);
    hand(actor,j,at,bench?-j*.12:-j*.3)
  }
}
// Seen from their own eyes, a body ends at the collar.
const NO_HEAD=new T.Matrix4().makeScale(.001,.001,.001).setPosition(0,-.07,-.02);
function sit(record,time){
  if(record.mode==='car')return sitAtWheel(record,time);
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

function bearing(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b))}
export class Company{
  records=new Map();
  constructor(game,capacity){
    this.game=game;
    this.people=game.life.people;
    this.frames=new Vehicles(game.light.solid);
    this.shadows=game.interior?new IndoorShadows(game.interior.scene,capacity):new Footprints(game.scene,game.light);
    this.shadows.flush()
  }
  begin(){this.shadows.count=0;this.close=0}
  create(peer,character,mode,detail,chair){
    const style=characterStyle(character),y=chair&&(chair.foot??ground(this.game.interior??this.game.outdoorChairs,chair));
    const agent={style,character,seed:style*101+peer.seat,scale:1,idle:mode!=='walk'&&mode!=='bike',
      ride:mode==='bike',recumbent:mode==='recumbent',paddling:mode==='kayak',seated:false,coffee:false,speed:1.352,lane:0};
    if(chair)Object.assign(agent,{remoteChair:true,seated:true,idle:true,look:0,depth:chair.depth??.787,x:chair.x,z:chair.z,
      tableX:chair.tableX,tableZ:chair.tableZ,seatHeight:chair.y-y,tableHeight:Number.isFinite(chair.tableY)?chair.tableY-y:undefined});
    const actor=this.people.outfit(agent,detail);
    actor.manner.paired=false;
    actor.mesh.name=peer.name;
    const parts=this.frames.create(mode);
    if(this.game.interior){
      this.game.interior.scene.add(actor.mesh,parts.root);
      indoorVisitor(actor)
    }else this.game.scene.add(parts.root);
    const path={line:[{x:0,z:0,s:0},{x:0,z:0,s:10000}],length:10000};
    const record={mode,stride:mode==='walk'&&!chair?new Stride():null,actor,agent,chair,parts,path,travel:30,stroke:0,effort:0,heading:0,hidden:true,seat:peer.seat,character};
    if(mode==='sail'&&this.game.createFriendBoat)record.boat=this.game.createFriendBoat(actor.source?.id);
    this.records.set(peer.id,record);
    return record
  }
  draw(peer,s,since,time,dt,d,q){
    let r=this.records.get(peer.id);
    const character=s.character??peer.character??defaultCharacter(peer.seat);
    const chair=s.chair??occupiedChair(this.game.interior??this.game.outdoorChairs,s);
    if(r&&(r.mode!==s.mode||r.seat!==peer.seat||r.character!==character||r.chair!==chair)){this.remove(peer.id);r=null}
    // Keep every player visible at a crowded spawn. Spend the detailed
    // meshes on the closest players in the server's distance order.
    let quality=0;
    const film=this.game.light?.film;
    if(d<(film?filmModels.peer:q?23:12)&&this.close<(q?12:6)){
      quality=film||d<(q?9:5)?2:1;
      this.close++
    }
    if(!r)r=this.create(peer,character,s.mode,quality,chair);
    const {actor,agent,parts,mode,path,boat,stride}=r;
    const {x,z,y}=s;
    const speed=Math.hypot(s.forward,s.side),heading=(chair?.yaw??s.yaw)*Math.PI/180;
    const step=r.hidden?0:Math.hypot(r.x-x,r.z-z);
    const delta=bearing(heading,r.heading);
    const jump=r.hidden||step>Math.max(1.3,Math.abs(dt)*Math.max(22,1.5*speed))||Math.abs(delta)>.68;
    const moving=!s.paused&&(speed>.14||!jump&&step>.019);
    const dance=peer.dance;
    const beat=dance&&danceBeat(dance,mode==='walk'&&!peer.snack&&!chair&&!s.fishing&&!s.piloting,
      moving||step>.019||speed>.07,performance.now(),this.game.software);
    if(boat){
      actor.mesh.visible=false;
      boat.root.visible=true;
      boat.sync({x,z,yaw:s.yaw,speed},s.sail,time,{distance:d,still:this.game.settings?.reduce});
      return
    }
    if(mode==='hotdog'){
      // HotdogVehicle renders the seated driver and passengers inside the cab.
      actor.mesh.visible=false;parts.root.visible=false;
      return
    }
    if(!actor.crowdSource){
      const source=visitorFor(this.game.light,agent);
      if(source){
        actor.crowdSource=source;
        if(!actor.source)actor.source=source;
      }
    }
    // Honor Company.draw's 12/6 close-peer crowd budget: only promote to the
    // high-poly Hero mesh when quality > 0 (within close budget and range).
    const heroAsset=quality>0&&!s.ownEyes?selectHeroAsset(this.game.light,character,d,!!r.actor.hero):null;
    const targetSource=heroAsset||actor.crowdSource;
    if(targetSource&&actor.source!==targetSource){
      this.people.swapSource(actor,targetSource,quality);
      if(this.game.interior)indoorVisitor(actor)
    }else if(actor.detail!==quality||(actor.source&&!actor.visitor)){
      this.people.dress(actor,quality);
      if(this.game.interior)indoorVisitor(actor)
    }
    const water=mode==='kayak',driving=mode==='car',seated=mode==='recumbent'||driving||water;
    if(driving)r.car=s.car;
    if(jump)stride?.reset();
    const climb=dt&&!jump?(y-r.y)/Math.abs(dt):0;
    const reverse=s.forward<-.2&&Math.abs(s.forward)>Math.abs(s.side);
    if(!jump)r.travel+=step*(reverse?-1:1);
    if(r.travel<10||r.travel>9990)r.travel=30;
    r.heading=heading;r.hidden=false;r.x=x;r.z=z;r.y=y;
    const turn=jump?0:clamp(-delta/Math.max(.3,step),-.47,.47);
    actor.steering=agent.ride?turn:0;
    const tilt=water?.013*Math.sin(time*2.3+x):0;
    const roll=water?.022*Math.cos(time*1.78+z):agent.ride?-turn*.24:0;
    const {world}=this.game;
    const below=stride&&!s.interior&&footing(world,s,bridgeFloor(x,z,world.floor(x,z),y));
    const aloft=below?below.aloft:!!s.airborne;
    const floor=aloft||s.perched||below?.raised?{floor:()=>y}:s.interior?{floor:(u,v)=>level(this.game.interior,u,v,y)}:{floor:(X,Z)=>bridgeFloor(X,Z,world.floor(X,Z),y)};
    stride?.advance({step:jump?0:step,forward:s.forward,side:s.side,moving:moving&&!s.fishing,aloft,climb,dt,software:this.game.software,dance:beat});
    // Camera yaw remains the control and network frame. Use the visual
    // heading for the model, ground contacts, attachments and shadow.
    const facing=heading-(stride?.facing??0);
    const dx=Math.sin(facing),dz=-Math.cos(facing);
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
    // Stand first. The visitor's own stride is laid over that pose.
    if(walk){actor.walk=null;actor.idle=true}
    if(chair){
      actor.look=clamp(bearing(heading,s.yaw*Math.PI/180),-.88,.88);
      actor.dx=dx;actor.dz=dz;entry.travel=time
    }
    animateStudent(actor,entry,floor,time);
    if(s.chair||chair?.noTable)restHands(actor,s.chair||chair);
    if(s.ownEyes)actor.matrices.head.multiply(NO_HEAD);
    const gripAtRest=beat?dancePose(actor,entry,floor,dance.kind,beat,this.game.settings?.reduce):.237;
    let fist=gripAtRest;
    if(stride){
      actor.striding=stride.active;
      if(actor.striding)fist=stride.pose(actor,entry,floor,gripAtRest)
    }
    if(seated){
      r.effort+=(clamp(speed/2.4)-r.effort)*(1-Math.exp(-8*Math.abs(dt)));
      // Backing up sweeps the blade from stern to bow.
      r.stroke+=(reverse?-1:1)*Math.min(.27,Math.abs(dt))*(2.57+r.effort*1.49);
      sit(r,time);
      if(parts.paddle)parts.paddle.visible=!s.fishing&&!s.piloting
    }
    if(s.fishing&&d<86){
      r.cast??=new Angler(this.game);
      r.cast.update(actor,s,dt,hand)
    }else r.cast?.visible(false);
    actor.piloting=!!s.piloting;
    if(actor.piloting){
      r.controller??=new Controller(this.game);
      r.controller.update(actor,s,dt,seated||!!chair,hand)
    }else if(r.controller?.mesh.visible)r.controller.visible(false);
    wave(actor,this.game.software?Math.max(.32,since):since);
    // Keep all nearby hands visible, even in a crowd. Beyond six metres
    // follow the same per-frame budget as the full visitor mesh.
    if(peer.snack&&mode==='walk'&&!s.fishing&&!s.piloting&&(d<6||quality&&d<19)){
      this.snacks??=new SharedSnacks(this.game);
      this.snacks.hold(r,peer.snack,time,hand)
    }else if(r.snack)dropSnack(r);
    if(actor.visitor){
      const grip=actor.visitor.shader.uniforms.grasp.value;
      const closed=agent.ride||seated||chair?.wheel||s.fishing||s.piloting;
      grip.x=chair&&!chair.wheel&&!s.piloting?.084:closed?.962:fist;
      grip.y=(chair&&!chair.wheel&&!s.piloting?.084:closed?.962:fist)*(1-actor.wave);
      actor.visitor.update(actor,grade);
      if(r.snack)finishSnack(r)
    }
    if(mode==='recumbent'){entry.ride=true;entry.lowCycle=parts}
    if(!water&&!driving&&!s.chair&&d<72){
      if(aloft)entry.y=below?below.top:y-(s.hop||0);
      this.shadows.place(aloft?{floor:(X,Z)=>below&&!below.raised?bridgeFloor(X,Z,world.floor(X,Z),y):entry.y}:floor,entry,actor)
    }
    actor.walk=walk;actor.idle=agent.idle
  }
  hide(id){
    const r=this.records.get(id);
    if(!r)return;
    if(r.snack)dropSnack(r);
    r.hidden=true;r.actor.mesh.visible=r.parts.root.visible=false;
    if(r.boat)r.boat.root.visible=false;
    r.cast?.visible(false);r.controller?.visible(false)
  }
  remove(id){
    const r=this.records.get(id);
    if(!r)return;
    this.records.delete(id);
    if(r.snack)dropSnack(r);
    r.actor.mesh.removeFromParent();
    r.parts.root.removeFromParent();
    r.actor.shader.dispose();r.actor.visitor?.shader.dispose();
    r.cast?.dispose();r.controller?.dispose();r.boat?.dispose();
    // With no peers the next frame skips the batch. Clear the last
    // indoor contacts now, just as an empty frame would.
    if(!this.records.size){this.begin();this.end()}
  }
  end(){this.shadows.flush()}
  dispose(){
    for(const id of this.records.keys())this.remove(id);
    this.frames.dispose();this.snacks?.dispose();
    if(this.shadows instanceof IndoorShadows){this.shadows.dispose();return}
    const {day,afternoon,mesh,texture,tables}=this.shadows;
    mesh.removeFromParent();tables.mesh.removeFromParent();
    day.g.dispose();afternoon.g.dispose();mesh.material.dispose();
    texture.dispose();tables.mesh.geometry.dispose();tables.mesh.material.dispose()
  }
}
