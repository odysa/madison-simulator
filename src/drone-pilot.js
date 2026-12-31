import {Vector3} from 'three';
import {Company} from './room-avatars.js';
import {dist} from './geo.js';
import {beside,seatOf} from './car-shape.js';
import {DANCES,DANCE_MS} from './room-dance.js';
import {danceView,frameDance} from './dance-view.js';
import {MotorcyclePilot} from './motorcycle-pilot.js';
import {disguised} from './prop-hunt.js';

const NEAREST=.7,FARTHEST=185;

/** One local avatar shared by the drone, dance and third-person cameras. */
export class DronePilot{
  dancing=false;
  head=null;
  crown=new Vector3();
  constructor(game){this.game=game;this.id='pilot';this.rider=new MotorcyclePilot(game)}
  camera(camera,photo){
    const {game}=this,{player,interior,state,drone}=game;
    const prior=this.shot;
    if(this.space!==interior){
      // Outdoor and indoor contacts use different scenes and materials.
      this.company?.dispose();this.company=null;
      this.space=interior;this.gesture=this.shot=null
    }
    let dance=game.friends?.gestures?.pose;
    if(dance){
      const age=performance.now()-dance.started;
      const waving=dance.kind==='wave';
      if(photo||drone.flying||game.snack?.active||state.mode!=='walk'||player.chair||player.airborne||game.fishing?.busy||
          !(age>=0&&age<(waving?1900:DANCE_MS))||!waving&&!DANCES.some(d=>d.kind===dance.kind))dance=null
    }
    if(dance!==this.gesture){
      this.gesture=dance;
      this.shot=dance?danceView(game):null;
      if(dance&&!this.shot)game.toast?.('No room for a full-body view here.',1850,'Hand')
    }
    // A fast-travel render can arrive before normal input has resumed.
    // Never use a portrait from the previous side of campus.
    const from=this.shot?.origin;
    if(from&&(dist(from.x,from.z,state.x,state.z)>.12||Math.abs(from.foot-state.foot)>.16))this.shot=null;
    this.dancing=!!this.shot;
    if(this.dancing)frameDance(camera,this.shot);
    return !!(prior||this.shot)&&prior!==this.shot
  }
  update(camera,time,dt,q){
    const {state,player,drone,character,interior,bus}=this.game;
    // Whoever hides as a chair, a lamp or a planter is only that, see prop-hunt.js.
    const room=this.game.friends?.room,hidden=disguised(room?.hunt,room?.id);
    this.head=hidden?this.rider.show(false)||null:this.rider.update(camera,time,dt,q);
    // A sailor is already drawn aboard with both hands on the boat.
    const following=this.game.thirdPerson.active&&!this.dancing&&state.mode!=='moto';
    const seated=bus?.seated&&!following&&!this.dancing;
    const shown=this.dancing||following||seated||drone.flying&&state.mode!=='sail'&&state.mode!=='moto';
    if(!shown||hidden){
      if(this.company?.records.size)this.company.remove(this.id);
      return
    }
    this.company??=new Company(this.game,1);
    const {company,id}=this,{yaw,foot,mode}=state;
    const car=mode==='car'?player.driving.car:null,seat=car&&seatOf(car);
    const {x,z}=car?beside(car,seat.left,seat.ahead):state;
    const d=Math.hypot(dist(x,z,camera.position.x,camera.position.z),camera.position.y-player.eye);
    company.begin();
    if(d<NEAREST&&!seated||d>FARTHEST)company.hide(id);
    else{
      const wave=this.gesture?.kind==='wave';
      company.draw({id,name:'You',seat:0,dance:wave?null:this.gesture,snack:following?this.game.snack?.presence:undefined},
        {x,z,y:foot+player.hop,yaw,mode,character,car,forward:bus?.path?1.4:following?player.forward:0,side:following?player.side:0,paused:false,interior:interior?.id||0,
          perched:player.raised||!!bus?.riding,chair:bus?.seated?bus.seat:undefined,ownEyes:seated,airborne:player.airborne,hop:player.hop,piloting:drone.flying?drone:null},wave?(performance.now()-this.gesture.started)*.001:Infinity,time,dt,d,q);
      const {actor}=company.records.get(id);
      actor.mesh.updateMatrix();
      this.head=this.crown.set(0,.234,0).applyMatrix4(actor.matrices.head).applyMatrix4(actor.mesh.matrix)
    }
    company.end()
  }
}
