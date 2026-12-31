import {bridgeBlocked,bridgeFloor} from './park-bridge.js';
import {clamp,mix,RAD} from './geo.js';
import {level} from './indoor-level.js';

// Metres behind the visitor, and how far above their eyes to aim. Aiming
// high keeps the way ahead clear of the visitor's own back.
const FRAMES={
  walk:{distance:4,lift:.12},
  bike:{distance:4.7,lift:.24},
  recumbent:{distance:4.7,lift:.68},
  kayak:{distance:6.2,lift:.85}
};
const INDOORS={distance:2.4,lift:.12};
const SEATED={distance:2.6,lift:.5};
const TILT=-8,STEEPEST=-70,LOWEST_ORBIT=6;
const PROBE=.12,RADIUS=.2;
// The visitor and their seat or handlebars fill the first part of the way.
const OWN_SPACE=.45,OWN_SEAT=.8;
const GROUND_CLEARANCE=.32,TALLEST_BANK=1.2;
// Room heights are not modelled. This stays below the lowest ceiling.
const INDOOR_HEIGHT=2.25;
// Closer than this the visitor would fill the picture.
const TOO_CLOSE=.95,ROOM_AGAIN=1.3;
const EASE_OUT=3.5;

/** Follows behind the visitor, and steps back into their own eyes where
 * walls leave no room for it. Sailing has a chase view of its own. */
export class ThirdPerson{
  active=false;
  reach=0;
  constructor(game){this.game=game}
  get wanted(){
    const {settings,state,drone,fishing}=this.game;
    return !!settings.thirdPerson&&state.mode in FRAMES&&!drone.flying&&!fishing?.busy
  }
  /** Moves a camera already set to the visitor's eyes. Returns true when
   * the picture jumps to or from this view. */
  place(camera,dt){
    const before=this.active;
    this.active=this.wanted&&this.follow(camera,dt);
    return this.active!==before
  }
  follow(camera,dt){
    const {player,state,interior}=this.game;
    const {distance,lift}=player.chair?SEATED:interior?INDOORS:FRAMES[state.mode];
    const pitch=state.pitch+TILT,slope=clamp(pitch,STEEPEST,LOWEST_ORBIT)*RAD,yaw=state.yaw*RAD;
    const back=Math.cos(slope),rise=-Math.sin(slope);
    const top=player.eye+lift;
    const at=d=>({
      x:state.x-Math.sin(yaw)*back*d,z:state.z+Math.cos(yaw)*back*d,
      y:interior?Math.min(top+rise*d,state.foot+INDOOR_HEIGHT):top+rise*d
    });
    const room=this.room(at,distance);
    if(room<(this.active?TOO_CLOSE:ROOM_AGAIN))return false;
    // Come in at once so a wall never gets in the way, and ease back out.
    this.reach=this.active&&room>this.reach?mix(this.reach,room,1-Math.exp(-EASE_OUT*dt)):room;
    const {x,y,z}=at(this.reach);
    camera.position.set(x,interior?y:Math.max(y,this.ground(x,z)+GROUND_CLEARANCE),z);
    camera.rotation.set(Math.max(pitch,STEEPEST)*RAD,-yaw,0,'YXZ');
    camera.updateMatrixWorld(true);
    return true
  }
  ground(x,z){
    const {world,state}=this.game;
    return bridgeFloor(x,z,Math.max(0,world.floor(x,z)),state.foot)
  }
  // Walls end the search. A post or a trunk only rules out its own spot.
  room(at,distance){
    let clear=0;
    for(let d=this.game.player.chair?OWN_SEAT:OWN_SPACE;d<=distance+1e-6;d+=PROBE){
      const p=at(d),hit=this.obstacle(p);
      if(hit==='wall')break;
      if(!hit)clear=d
    }
    return clear
  }
  obstacle({x,y,z}){
    const {world,interior,state}=this.game,{foot}=state;
    if(interior)return interior.blocked(x,z,RADIUS,foot)||Math.abs(level(interior,x,z,foot)-foot)>TALLEST_BANK?'wall':null;
    if(bridgeBlocked(x,z,RADIUS,foot)||this.ground(x,z)>y+TALLEST_BANK)return 'wall';
    const hit=world.collide(x,z,RADIUS,y);
    if(!hit||hit==='lake'||hit==='boundary')return null;
    return hit==='building'||hit==='wall'?'wall':'post'
  }
}
