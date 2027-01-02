import {onDistrict} from './capitol-square.js';
import {nearPoint,pointDeck} from './progress-point.js';
import {roofHeight} from './drone-roof.js';
import {Takeoff} from './drone-launch.js';
import {ReturnFlight} from './drone-return.js';
import {clamp,mix,RAD} from './geo.js';
import {reachesWest} from './hilldale.js';

export const FEET=3.28084;
// US rules keep small drones within 400 ft of the ground.
export const CEILING=400/FEET;
export const AERIAL_REACH=1.9;
const REACH_LOW=12,REACH_HIGH=38;
export function droneReach(agl){
  const t=clamp((agl-REACH_LOW)/(REACH_HIGH-REACH_LOW),0,1);
  return Math.round((1+(AERIAL_REACH-1)*t)*10)/10
}
const CRUISE=16,FAST=38,CLIMB=9,FAST_CLIMB=16;
const GROUND_CLEARANCE=1.6,ROOF_CLEARANCE=2.4,BODY_RADIUS=.9;
const STEERING=['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','ArrowUp','ArrowDown'];
const SURVEY_MARGIN=40;
const LONGEST_STEP=.7;
const NOTICE_EVERY=5700;
const TURN_RATE=78,TILT_RATE=60;
const LOWEST_PITCH=-89,HIGHEST_PITCH=35;
// Nothing solid comes closer than the clearances above, and a distant near
// plane keeps roofs and streets from flickering when seen from high up.
const NEAR=.4;

/** A camera drone. It leaves the visitor where they stand and reads the
 * same held keys and touch stick. */
export class Drone{
  constructor(world,player){
    this.world=world;this.player=player;
    this.flying=false;this.homing=null;this.x=this.y=this.z=this.yaw=this.pitch=0;
    this.rest()
  }
  rest(){this.forward=this.side=this.lift=this.speed=0}
  launch(reduced=false){
    this.flying=true;this.homing=null;this.stickFree=false;this.nextNotice=0;
    this.rest();
    this.takeoff=new Takeoff(this);
    this.takeoff.place(this);
    if(reduced){this.takeoff.finish(this);this.takeoff=null}
  }
  land(){this.flying=false;this.takeoff=this.homing=null;this.rest()}
  returnHome(){
    this.takeoff=null;this.rest();
    this.homing=new ReturnFlight(this);
    // A stick still held from flying must be let go before it can take over.
    this.stickFree=false
  }
  takeOver(){this.homing=null;this.rest()}
  get moving(){return !!this.takeoff||!!this.homing||Math.hypot(this.forward,this.side,this.lift)>.02}
  get height(){return this.y-this.ground(this.x,this.z)}
  get reach(){return droneReach(this.height)}
  ground(x,z){return Math.max(0,this.world.floor(x,z))}
  roof(x,z,margin=0){
    const r=BODY_RADIUS+margin;
    const deck=nearPoint(x,z)?pointDeck(x,z,r):null;
    return roofHeight(this.world,x,z,r,deck===null?-Infinity:deck+1.08)
  }
  lowest(x,z,margin=0){
    return Math.max(this.ground(x,z)+GROUND_CLEARANCE,this.roof(x,z,margin)+ROOF_CLEARANCE)
  }
  inside(x,z){
    const {bounds:[x0,z0,x1,z1],east}=this.world;
    if(x<x0+SURVEY_MARGIN&&reachesWest(this.world,x,z))return true;
    return x>=x0+SURVEY_MARGIN&&(x<=x1-SURVEY_MARGIN||onDistrict(east,x,z))&&z>=z0+SURVEY_MARGIN&&z<=z1-SURVEY_MARGIN
  }
  clear(x,z){
    return this.inside(x,z)&&this.y>=this.roof(x,z)+ROOF_CLEARANCE-1e-6
  }
  turnView(dx,dy){
    if(this.homing||!dx&&!dy)return;
    this.takeoff=null;
    this.yaw=(this.yaw+dx+3600)%360;
    this.pitch=clamp(this.pitch+dy,LOWEST_PITCH,HIGHEST_PITCH)
  }
  tick(dt){
    if(!this.flying||dt<=0)return;
    const {keys,pad,stickBoost}=this.player;
    const pushed=Math.hypot(...pad)>.2;
    if(!pushed)this.stickFree=true;
    if(this.homing){
      if(!pushed||!this.stickFree){
        const {x,z}=this;
        this.homing.tick(dt,this);
        this.speed=Math.hypot(this.x-x,this.z-z)/dt;
        return
      }
      this.takeOver()
    }
    const held=(...codes)=>codes.some(code=>keys.has(code))?1:0;
    this.turnView((held('ArrowRight')-held('ArrowLeft'))*TURN_RATE*dt,
      (held('PageUp')-held('PageDown'))*TILT_RATE*dt);
    if(this.takeoff){
      if(!held(...STEERING)&&!(pushed&&this.stickFree)){
        this.takeoff.tick(dt,this);
        if(this.takeoff.done)this.takeoff=null;
        return
      }
      this.takeoff=null
    }
    const boost=held('ShiftLeft','ShiftRight')||stickBoost;
    let front=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+pad[1];
    let side=held('KeyD')-held('KeyA')+pad[0];
    const scale=(boost?FAST:CRUISE)/Math.max(1,Math.hypot(front,side));
    front*=scale;side*=scale;
    const lift=(held('KeyE')-held('KeyQ'))*(boost?FAST_CLIMB:CLIMB);
    const ease=1-Math.exp(-3.2*dt);
    this.forward=mix(this.forward,front,ease);
    this.side=mix(this.side,side,ease);
    this.lift=mix(this.lift,lift,1-Math.exp(-5*dt));
    const startX=this.x,startZ=this.z;
    const steps=Math.max(1,Math.ceil(Math.hypot(this.forward,this.side,this.lift)*dt/LONGEST_STEP));
    for(let i=0;i<steps;i++)this.step(dt/steps);
    this.speed=Math.hypot(this.x-startX,this.z-startZ)/dt
  }
  step(dt){
    const sin=Math.sin(this.yaw*RAD),cos=Math.cos(this.yaw*RAD);
    const dx=(sin*this.forward+cos*this.side)*dt,dz=(-cos*this.forward+sin*this.side)*dt;
    if(dx||dz){
      if(!this.inside(this.x+dx,this.z+dz))this.warnOfEdge();
      if(this.clear(this.x+dx,this.z+dz)){this.x+=dx;this.z+=dz}
      else if(this.clear(this.x+dx,this.z))this.x+=dx;
      else if(this.clear(this.x,this.z+dz))this.z+=dz;
      else this.forward=this.side=0
    }
    const ground=this.ground(this.x,this.z);
    const floor=this.lowest(this.x,this.z);
    this.y=clamp(this.y+this.lift*dt,floor,Math.max(floor,ground+CEILING))
  }
  warnOfEdge(){
    const now=performance.now();
    if(now<this.nextNotice)return;
    this.nextNotice=now+NOTICE_EVERY;
    this.player.notice?.('You’ve reached the edge of the campus tour')
  }
  camera(cam,zoom=1){
    cam.position.set(this.x,this.y,this.z);
    cam.rotation.set(this.pitch*RAD,-this.yaw*RAD,0,'YXZ');
    const fov=cam.aspect<.9?77:cam.aspect>2.1?59:64;
    cam.fov=2*Math.atan(Math.tan(fov*RAD/2)/zoom)/RAD;
    cam.near=NEAR;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
  }
}
