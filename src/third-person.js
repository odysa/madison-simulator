import {bridgeBlocked,bridgeFloor} from './park-bridge.js';
import {clamp,mix,RAD} from './geo.js';
import {level} from './indoor-level.js';
import {bikeOf} from './motorcycle-garage.js';

// Metres behind the visitor, and how far above their eyes to aim. Aiming
// high keeps the way ahead clear of the visitor's own back.
const FRAMES={
  walk:{distance:4,lift:.12},
  bike:{distance:4.7,lift:.24},
  recumbent:{distance:4.7,lift:.68},
  kayak:{distance:6.2,lift:.85},
  car:{distance:7.4,lift:1.15,own:2.7,closest:3.5},
  moto:{distance:4.4,lift:.34,own:1.3,closest:1.9}
};
// Someone who looks at their motorcycle from another side sees all of it: the camera aims at this
// height above the road and gets lower and closer. The wheel of the mouse brings it closer or takes
// it further away.
const ENGINE=.76,ASIDE=[25,60],LOWEST=13,MOTO_TILT=-5,ZOOM=[.62,1.7];
// In a bend the camera swings round a little later than the motorcycle.
const SWING=3.4,MOST_SWING=17;
const INDOORS={distance:2.4,lift:.12};
const SEATED={distance:2.6,lift:.5};
// Outside and above the roof of the bus.
const ABOARD={distance:12,lift:2.9};
const TILT=-8,STEEPEST=-70,LOWEST_ORBIT=6;
const PROBE=.12,RADIUS=.2;
// The visitor and their seat or handlebars fill the first part of the way.
const OWN_SPACE=.45,OWN_SEAT=.8;
const GROUND_CLEARANCE=.32,TALLEST_BANK=1.2;
// Room heights are not modelled. This stays below the lowest ceiling.
const INDOOR_HEIGHT=2.25;
// Closer than this the visitor would fill the picture.
const TOO_CLOSE=.95,ROOM_AGAIN=.35;
const EASE_OUT=3.5;

/** Follows behind the visitor, and steps back into their own eyes where
 * walls leave no room for it. Sailing has a chase view of its own. */
export class ThirdPerson{
  active=false;
  reach=0;
  zoom=1;
  swing=0;
  constructor(game){this.game=game}
  get wanted(){
    const {settings,state,drone,fishing}=this.game;
    return !!(state.mode==='car'?!settings.driverView:settings.thirdPerson)&&state.mode in FRAMES&&!drone.flying&&!fishing?.busy
  }
  /** Moves a camera already set to the visitor's eyes. Returns true when
   * the picture jumps to or from this view. */
  place(camera,dt){
    const before=this.active;
    const {state,player}=this.game,moto=state.mode==='moto';
    // Nobody waits before an empty street while the shapes of a motorcycle load.
    this.active=this.wanted&&(moto?this.game.pilot.rider.ready(bikeOf(state.bike))&&this.circle(camera,dt):this.follow(camera,dt));
    if(moto)player.ride.outside=this.active;
    return this.active!==before
  }
  follow(camera,dt){
    const {player,state,interior}=this.game;
    const {distance,lift,own=player.chair?OWN_SEAT:OWN_SPACE,closest=TOO_CLOSE}=player.chair?.moving?ABOARD:player.chair?SEATED:interior?INDOORS:FRAMES[state.mode];
    const pitch=state.pitch+TILT,slope=clamp(pitch,STEEPEST,LOWEST_ORBIT)*RAD,yaw=(state.mode==='car'?player.driving.viewYaw:state.yaw)*RAD;
    const back=Math.cos(slope),rise=-Math.sin(slope);
    const top=player.eye+lift;
    const at=d=>({
      x:state.x-Math.sin(yaw)*back*d,z:state.z+Math.cos(yaw)*back*d,
      y:interior?Math.min(top+rise*d,state.foot+INDOOR_HEIGHT):top+rise*d
    });
    const room=this.room(at,distance,own);
    if(room<(this.active?closest:closest+ROOM_AGAIN))return false;
    // Come in at once so a wall never gets in the way, and ease back out.
    this.reach=this.active&&room>this.reach?mix(this.reach,room,1-Math.exp(-EASE_OUT*dt)):room;
    const {x,y,z}=at(this.reach);
    camera.position.set(x,interior?y:Math.max(y,this.ground(x,z)+GROUND_CLEARANCE),z);
    camera.rotation.set(Math.max(pitch,STEEPEST)*RAD,-yaw,0,'YXZ');
    camera.updateMatrixWorld(true);
    return true
  }
  // Behind the motorcycle, or all the way round it. See ride.js for how the rider looks around.
  circle(camera,dt){
    const {player,state,settings}=this.game,{ride}=player,{size,nose,tail}=ride.bike,{distance,lift,own,closest}=FRAMES.moto;
    const turned=((state.yaw-(this.heading??state.yaw))%360+540)%360-180;
    this.heading=state.yaw;
    // A jump on the map is no bend.
    this.swing=this.active&&!settings.reduce&&Math.abs(turned)<20?clamp((this.swing+turned)*Math.exp(-SWING*dt),-MOST_SWING,MOST_SWING):0;
    const look=Math.abs(ride.look),aside=clamp((look-ASIDE[0])/(ASIDE[1]-ASIDE[0])),around=aside*aside*(3-2*aside);
    const yaw=(state.yaw+ride.look-this.swing*(1-around))*RAD;
    const pitch=state.pitch+mix(MOTO_TILT,0,around),slope=clamp(pitch,STEEPEST,LOWEST)*RAD;
    const back=Math.cos(slope),rise=-Math.sin(slope),top=mix(player.eye+lift,state.foot+ENGINE,around);
    // From the side it has to fit into the width of the picture, also on a phone held upright.
    const wide=camera.aspect*Math.tan(camera.fov*RAD/2),side=Math.abs(Math.sin(ride.look*RAD));
    const whole=(nose+tail+.35)/2/wide*side+size.width/2+.9;
    const far=Math.max(closest,mix(distance,Math.max(3.1,whole*1.12),around)*this.zoom);
    const at=d=>({x:state.x-Math.sin(yaw)*back*d,z:state.z+Math.cos(yaw)*back*d,y:top+rise*d});
    const room=this.room(at,far,own);
    // One step of the search less, and never more than it asks for.
    if(room<Math.min(this.active?closest:closest+ROOM_AGAIN,far)-PROBE-.01)return false;
    this.reach=this.active&&room>this.reach?mix(this.reach,room,1-Math.exp(-EASE_OUT*dt)):room;
    const {x,y,z}=at(this.reach),high=this.above(ride.nearby.cars,x,z,Math.max(y,this.ground(x,z)+GROUND_CLEARANCE));
    camera.position.set(x,high,z);
    camera.rotation.set(Math.atan2(top-high,back*this.reach),-yaw,0,'YXZ');
    camera.updateMatrixWorld(true);
    return true
  }
  // Cars, the Hot Dog Mobile and buses come close in the next lane and from behind. The camera rises
  // over them in time.
  above(cars,x,z,y){
    for(const v of cars){
      const a=x-v.x,b=z-v.z,near=Math.max(Math.abs(a*v.dx+b*v.dz)-v.half,Math.abs(a*v.dz-b*v.dx)-v.width);
      if(near<1.7)y=Math.max(y,mix((v.y??this.game.state.foot)+(v.half>4?3.55:v.half>2.5?2.8:1.9),y,clamp((near-.3)/1.4)))
    }
    return y
  }
  // Closer below 1, further away above it.
  scale(by){this.zoom=clamp(this.zoom*by,...ZOOM)}
  ground(x,z){
    const {world,state}=this.game;
    return bridgeFloor(x,z,Math.max(0,world.floor(x,z)),state.foot)
  }
  // Walls end the search. A post or a trunk only rules out its own spot.
  room(at,distance,own){
    let clear=0;
    for(let d=own;d<=distance+1e-6;d+=PROBE){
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
    if(this.game.bus?.blocks({x,y,z},RADIUS))return 'wall';
    const hit=world.collide(x,z,RADIUS,y);
    if(!hit||hit==='lake'||hit==='boundary')return null;
    return hit==='building'||hit==='wall'?'wall':'post'
  }
}
