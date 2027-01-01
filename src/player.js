import * as T from 'three';
import {ground,stepHeight} from './indoor-level.js';
import {standUp} from './indoor-chair.js';
import {paddleRadius,berthRadius,boatWater} from './water-access.js';
import {travelSpeed,steeringRate} from './travel-speeds.js';
import {Sailing} from './sailing.js';
import {sailingWater} from './sailing-chart.js';
import {Driving} from './car-motion.js';
import {isAfloat,boatClearance} from './sailing-rules.js';
import {sailingView} from './sailing-view.js';
import {Ride} from './ride.js';
import {bridgeBlocked,bridgeDeck,bridgeFloor} from './park-bridge.js';
import {deadEnd} from './dead-end.js';
import {HOTDOG_SEATS} from './hotdog-vehicle.js';
import {clamp,dist,mix,RAD,TAU,wrap} from './geo.js';

// A safe seat can still face a bow stop, finger pier or the water. Keep
// the requested bearing whenever there is room for the first few strokes
// or steps. Otherwise favor the smallest turn with a clear way out.
function transferHeading(w,spot,yaw,paddling){
  const step=paddling?.36:.16,reach=paddling?8.1:2.3;
  let longest=0,heading=yaw;
  for(let i=0;i<24;i++){
    const turn=15*(i%2?-(i+1)/2:i/2);
    const angle=(yaw+turn+360)%360,u=Math.sin(angle*RAD),v=-Math.cos(angle*RAD);
    let d=step;
    for(;d<=reach;d+=step){
      const x=spot.x+d*u,z=spot.z+d*v;
      if(paddling?w.collideWater(x,z,paddleRadius+.18):w.collide(x,z,.34))break
    }
    if(d>reach)return angle;
    if(d>longest){longest=d;heading=angle}
  }
  return heading
}

export const motionKeys=new Set(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','PageUp','PageDown']);
const GRAVITY=9.81;
// A game stretch: high enough to clear a one-metre railing.
const JUMP_HEIGHT=1.25;
// Room heights are not modelled, so a hop indoors stays in place and low.
const INDOOR_HOP=.32;
const WALK_RADIUS=.219;
const launchSpeed=height=>Math.sqrt(2*GRAVITY*height);
export class Player {
  // Reports a moving vehicle in the way. The campus collision map has none.
  traffic=()=>null;
  constructor(world,state,audio,notice){
    this.world=world;this.state=state;this.audio=audio;this.notice=notice;
    this.keys=new Set();this.speed=0;this.turn=0;this.tilt=0;this.bob=0;this.distance=0;this.gait=0;
    this.recumbentTravel=0;
    this.hotdogTravel=0;
    this.hotdogView='third';
    this.hotdogSeat=0;
    this.hotdogPose=null;
    this.hotdogBack=null;
    this.hotdogDt=0;
    this.hotdogDoorOpen=false;
    this.forward=this.side=this.stuck=0;this.pad=[0,0];this.stickBoost=false;
    this.goal=null;this.warnings={};this.touchDown();
    this.sail=new Sailing(this);this.ride=new Ride(this);this.driving=new Driving(this);
  }
  stop(){
    this.sail.stop();this.ride.reset();this.driving.stop();
    this.centerStick?.();
    this.keys.clear();this.pad=[0,0];this.goal=null;this.stickBoost=false;
    this.forward=this.side=this.speed=this.turn=this.tilt=this.bob=0;
    this.hotdogBack=null;this.hotdogDt=0;
  }
  toggleHotdogView(){
    this.hotdogView=this.hotdogView==='first'?'third':'first';
    this.hotdogBack=null;
    return this.hotdogView
  }
  // Raised feet belong to a walker only. `base` is the ground or bridge deck
  // below, which bridges need to tell their two levels apart.
  touchDown(){this.vy=this.hop=0;this.airborne=this.perched=false}
  get raised(){return this.airborne||this.perched}
  jump(){
    if(this.state.mode!=='walk'||this.chair||this.airborne)return false;
    // Travel can move the walker before the first tick at the new spot.
    if(!this.perched)this.base=this.state.foot;
    this.vy=launchSpeed(this.inside?INDOOR_HOP:JUMP_HEIGHT);
    this.airborne=true;
    return true
  }
  // Finish a jump at once, before an activity that holds the player still.
  settle(){
    if(!this.airborne)return;
    const s=this.state,before=s.foot+this.hop;
    if(!this.inside){
      const top=this.world.support(s.x,s.z,WALK_RADIUS,s.foot);
      s.foot=Math.max(this.base,top);
      this.perched=top>this.base
    }
    this.airborne=false;this.vy=this.hop=0;
    this.eye+=s.foot-before
  }
  rise(dt){
    const s=this.state,before=s.foot+this.hop,wasAirborne=this.airborne;
    if(wasAirborne)this.vy-=GRAVITY*dt;
    if(this.inside){
      if(wasAirborne)this.hop=Math.max(0,this.hop+this.vy*dt);
      if(this.hop===0&&this.vy<=0)this.airborne=false
    }else{
      this.base=bridgeFloor(s.x,s.z,this.world.floor(s.x,s.z),this.base);
      const top=this.world.support(s.x,s.z,WALK_RADIUS,s.foot);
      const floor=Math.max(this.base,top);
      if(wasAirborne){
        s.foot+=this.vy*dt;
        if(s.foot<=floor){s.foot=floor;if(this.vy<=0)this.airborne=false}
      }else if(this.perched&&floor<s.foot-.03){this.airborne=true;this.vy=0}
      else s.foot=floor;
      this.perched=!this.airborne&&top>this.base
    }
    if(wasAirborne){
      this.eye+=s.foot+this.hop-before;
      if(!this.airborne){this.vy=0;this.audio.step?.(true)}
    }
  }
  enter(room,place){
    this.stop();
    const foot=ground(room,place);
    if(room.blocked(place.x,place.z,.224,foot))return false;
    this.touchDown();
    this.chair=null;this.inside=room;
    Object.assign(this.state,{mode:'walk',x:place.x,z:place.z,yaw:place.yaw,
      pitch:place.pitch||0,foot,speed:0});
    this.eye=foot+1.65;
    this.lastNotice=0;
    this.gait=0;
    return true
  }
  relocate(place){
    this.touchDown();
    this.chair=null;this.inside=null;
    if(this.state.mode==='sail')return this.sail.launch(place);
    this.stop();
    const s=this.state,kayak=s.mode==='kayak',w=kayak?boatWater(this.world):this.world;
    let {x,z,yaw,pitch}=place;
    if(s.mode==='moto'){if(this.ride.mount(place))return;s.mode='walk'}
    if(kayak){
      const spot=w.findWater(x,z);
      if(!spot)return false;
      x=spot.x;z=spot.z;
      yaw=spot.yaw==null?yaw??s.yaw??0:transferHeading(w,spot,spot.yaw,true);
      pitch=Math.min(pitch??-4,-3);
      Object.assign(s,{x,z,yaw,pitch,speed:0,foot:0});
      this.eye=.86;this.lastNotice=0;
      return
    }
    if(w.collide(x,z,.34)||bridgeBlocked(x,z,.34,place.foot)){
      // Find a clear approach if a tree or a piece of furniture is on the pin.
      find: for(let r=.38;r<11;r+=.36)for(let a=0;a<TAU;a+=.4){
        let X=x+r*Math.cos(a),Z=z+r*Math.sin(a);
        if(!w.collide(X,Z,.46)&&!bridgeBlocked(X,Z,.46,place.foot)){x=X;z=Z;break find}
      }
    }
    Object.assign(s,{x,z,yaw,pitch,speed:0});
    s.foot=bridgeFloor(x,z,w.floor(x,z),place.foot);
    this.eye=s.foot+(s.mode==='recumbent'?1.02:s.mode==='bike'?1.62:1.71);this.lastNotice=0
  }
  // A walker can squeeze closer to a wall or a table than either cycle.
  // Use the same approach used to sit, then take a short step into the
  // aisle. Never pull a bike through a railing or to another floor.
  makeRoomForCycle(mode){
    this.settle();
    const s=this.state,w=this.world,r=mode==='recumbent'?.33:.302;
    const {x,z,foot}=this.chair?.returnTo??s;
    const blocked=(u,v,radius)=>w.collide(u,v,radius)||bridgeBlocked(u,v,radius,foot);
    if(!blocked(x,z,r))return true;
    const floor=(a,b)=>bridgeFloor(a,b,w.floor(a,b),foot);
    for(const d of [.128,.225,.37,.545,.72]){
      for(let i=0;i<16;i++){
        const a=(s.yaw+180+(i%2?-1:1)*Math.ceil(i/2)*22.5)*RAD;
        const dx=Math.sin(a),dz=-Math.cos(a),u=x+dx*d,v=z+dz*d;
        if(blocked(u,v,r+.018)||Math.abs(floor(u,v)-foot)>.145)continue;
        let clear=true;
        for(let h=.055;h<d;h+=.055){
          const X=x+dx*h,Z=z+dz*h;
          if(blocked(X,Z,.219)||Math.abs(floor(X,Z)-foot)>.145){clear=false;break}
        }
        if(!clear)continue;
        if(this.chair)standUp(this);
        s.x=u;s.z=v;s.foot=floor(u,v);
        return true
      }
    }
    return false
  }
  launchWater(refresh=false){
    const s=this.state,w=s.mode==='sail'?this.world:boatWater(this.world);
    this.touchDown();
    if(s.mode==='sail'){
      if(refresh&&!sailingWater(w).collideWater(s.x,s.z,boatClearance))return false;
      return this.sail.launch(s,true)
    }
    if(!w.collideWater(s.x,s.z,berthRadius))return false;
    const spot=w.findWater(s.x,s.z);
    if(!spot)return false;
    this.stop();
    const yaw=transferHeading(w,spot,spot.yaw??s.yaw??0,true);
    Object.assign(s,{x:spot.x,z:spot.z,yaw,foot:0,speed:0});
    this.eye=.86;this.lastNotice=0;
    return true
  }
  landShore(){
    const s=this.state,w=this.world;
    const spot=w.findLand(s.x,s.z);
    if(!spot)return false;
    this.touchDown();
    const moved=s.x!==spot.x||s.z!==spot.z;
    this.stop();
    Object.assign(s,{x:spot.x,z:spot.z,speed:0});
    if(moved)s.yaw=transferHeading(w,spot,s.yaw??spot.yaw??0,false);
    s.foot=bridgeFloor(s.x,s.z,w.floor(s.x,s.z));
    this.eye=s.foot+(s.mode==='recumbent'?1.02:s.mode==='bike'?1.62:1.71);
    this.gait=this.lastNotice=0;
    return moved
  }
  turnView(dx,dy){
    const s=this.state;
    if(s.mode==='sail')return this.sail.lookAround(dx,dy);
    if(s.mode==='moto')return this.ride.lookAround(dx,dy);
    if(s.mode==='car')return this.driving.lookAround(dx,dy);
    s.yaw=(s.yaw+dx+3600)%360;s.pitch=clamp(s.pitch+dy,-76,78);
    this.goal=null;
  }
  moveToPoint(camera,x,y){
    if(this.state.mode==='moto'||this.state.mode==='car')return;
    if(this.chair){standUp(this);return}
    const ndc=new T.Vector3(x/innerWidth*2-1,1-y/innerHeight*2,.5);
    const d=ndc.unproject(camera).sub(camera.position).normalize(),p=camera.position;
    if(this.inside){
      if(d.y>=(this.inside.upper?.53:-.018))return;
      let foot=this.state.foot;
      for(let t=.09;t<=65;t+=.09){
        const u=p.x+t*d.x,v=p.z+t*d.z;
        foot=stepHeight(this.inside,u,v,.23,foot);
        if(foot===null)return;
        if(p.y+t*d.y<=foot){
          if(t<=.36)return;
          this.goal=[u,v];return this.goal
        }
      }
      return
    }
    if(d.y>.1)return;

    const water=isAfloat(this.state.mode);
    for(let r=.45;r<95;r+=.26){
      const u=p.x+d.x*r,v=p.z+d.z*r;
      if(water){
        if(p.y+d.y*r<=.05){
          const sail=this.state.mode==='sail',chart=sail?sailingWater(this.world):boatWater(this.world);
          if(sail&&dist(u,v,this.state.x,this.state.z)<=boatClearance)return;
          if(chart.collideWater(u,v,sail?boatClearance:paddleRadius))return;
          this.goal=[u,v];return this.goal
        }
        continue
      }
      const deck=bridgeDeck(u,v);
      const floor=deck!==null&&p.y>deck?deck:this.world.floor(u,v);
      if(p.y+d.y*r<=floor+.075){
        if(this.world.collide(u,v,.2)||bridgeBlocked(u,v,.2,floor))return;
        this.goal=[u,v];return this.goal
      }
    }
  }
  tick(dt,runOnFoot=false){
    if(this.state.mode==='sail')return this.sail.tick(dt);
    if(this.state.mode==='moto')return this.ride.tick(dt);
    if(this.state.mode==='car')return this.driving.tick(dt);
    if(this.state.mode==='hotdog'&&this.hotdogSeat>0){
      // Riding as a passenger: truck pose drives position; passenger can look around freely.
      const held=(...str)=>str.some(v=>this.keys.has(v))?1:0;
      const turn=held('ArrowRight','KeyE')-held('ArrowLeft','KeyQ');
      if(turn)this.state.yaw=(this.state.yaw+dt*turn*90+360)%360;
      this.state.pitch=clamp(this.state.pitch+dt*70*(held('PageUp')-held('PageDown')),-76,78);
      this.speed=this.state.speed=0;
      this.hotdogDt=Math.min(.25,(this.hotdogDt||0)+dt);
      return 0
    }
    const s=this.state,w=this.world,bike=s.mode==='bike',recumbent=s.mode==='recumbent',kayak=s.mode==='kayak',hotdog=s.mode==='hotdog',steerMode=bike||recumbent||kayak||hotdog,keys=this.keys;
    const r=kayak?paddleRadius:hotdog?1.15:recumbent?.33:bike?.302:WALK_RADIUS;
    // Older saved positions can be under the first rows at Camp Randall.
    if(!this.inside&&!kayak&&!hotdog&&w.stadiumWall?.(s.x,s.z,r))this.relocate(s);
    const held=(...str)=>str.some(v=>keys.has(v))?1:0;
    let front=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+this.pad[1];
    let side=held('KeyD')-held('KeyA')+this.pad[0];
    let turn=held('ArrowRight','KeyE')-held('ArrowLeft','KeyQ');
    if(this.chair?.moving)front=side=0;
    if(this.chair&&(front||side))standUp(this);
    const walker=s.mode==='walk';
    if(!walker||this.chair)this.touchDown();
    if(!this.raised)this.base=s.foot;
    if(steerMode){turn+=side;side=0}
    if(front||side||turn)this.goal=null;
    if(this.goal){
      const [u,v]=this.goal,D=dist(s.x,s.z,u,v);
      const angle=wrap(Math.atan2(u-s.x,s.z-v)-s.yaw*RAD);
      if(D<.42+this.speed*.09)this.goal=null;
      else{
        turn=clamp(angle*3.4,-1,1);front=clamp(D*.56,.23,1)*Math.max(0,Math.cos(angle))
      }
    }
    if(steerMode&&!hotdog&&keys.has('Space'))front=0;
    const boost=held('ShiftLeft','ShiftRight')||this.stickBoost||(walker&&runOnFoot);
    const rawTop=this.inside?(boost?3.45:1.95):travelSpeed(s.mode,boost);
    // Driving with the gullwing door open is capped to a slow crawl (~8 mph).
    const top=hotdog&&this.hotdogDoorOpen?Math.min(rawTop,3.6):rawTop;
    // Keep eye height close to the floor profile while running up stairs.
    const eyeResponse=this.inside?.upper&&boost?14.5:12;
    const mag=Math.max(1,Math.hypot(front,side));
    front=front/mag;side=side/mag;
    if(front<0)front*=kayak?.45:hotdog?.42:recumbent?.18:bike?.39:.72;
    let moved=0,blocked=null;
    const steps=Math.max(1,Math.ceil(dt/.018),Math.ceil(Math.max(Math.hypot(this.forward,this.side),top)*dt/.15)),delta=dt/steps;
    for(let n=0;n<steps;n++){
      const speed=kayak?(keys.has('Space')?6.5:front?1.85:1.15):hotdog?(front?2.6:2.1):recumbent?(keys.has('Space')?16:front?2.4:2.8):bike?(keys.has('Space')?15:front?3.18:3.63):12.4;
      const k=1-Math.exp(-speed*delta);
      this.forward=mix(this.forward,front*top,k);
      this.side=mix(this.side,side*top,k);
      this.turn=mix(this.turn,clamp(turn,-1,1),1-Math.exp(-(kayak?8:15)*delta));
      const yawRate=steeringRate(s.mode,this.forward);
      if(Math.abs(this.turn)>.0001)s.yaw=(s.yaw+delta*this.turn*yawRate+360)%360;
      s.pitch=clamp(s.pitch+delta*70*(held('PageUp')-held('PageDown')),-76,78);
      const sin=Math.sin(s.yaw*RAD),cos=Math.cos(s.yaw*RAD);
      const dx=(sin*this.forward+cos*this.side)*delta,dz=(-cos*this.forward+sin*this.side)*delta;
      if(Math.abs(dx)+Math.abs(dz)>.00006){
        const x=s.x,z=s.z;
        const test=(u,v)=>{
          const y=this.inside?stepHeight(this.inside,u,v,.224,s.foot):s.foot;
          const reason=this.inside?y===null&&'furniture':kayak?boatWater(w).collideWater(u,v,r):(w.collide(u,v,r,walker?s.foot:undefined)||(bridgeBlocked(u,v,r,this.base)&&'bridge')||this.traffic(u,v,r));
          if(reason){blocked=reason;return false}
          s.x=u;s.z=v;s.foot=y;return true
        };
        if(!test(x+dx,z+dz)){
          // Preserve tangential movement along oblique walls or shorelines.
          let slid=false;
          for(const a of [.54,-.54,.98,-.98]){
            const c=Math.cos(a),t=Math.sin(a);
            if(test(x+(dx*c-dz*t)*c,z+(dx*t+dz*c)*c)){slid=true;break}
          }
          if(!slid){this.forward*=.68;this.side*=.68;this.goal=null}
        }
        const step=dist(x,z,s.x,s.z);
        moved+=step;
        // The rider can change direction between draws. Keep the shared odometer unsigned.
        if(recumbent)this.recumbentTravel+=this.forward<0?-step:step;
        if(hotdog)this.hotdogTravel+=this.forward<0?-step:step
      }
      // Track exact deck height independently of the camera's damped eye.
      if(walker&&!this.chair)this.rise(delta);
      else if(!this.inside)s.foot=this.base=kayak?0:bridgeFloor(s.x,s.z,w.floor(s.x,s.z),s.foot);
      const target=this.chair?this.chair.at.y+.766:this.inside?s.foot+this.hop+1.65:kayak?.86:s.foot+(hotdog?1.56:recumbent?1.02:bike?1.62:1.71);
      this.eye=mix(this.eye,target,1-Math.exp(-eyeResponse*delta));
    }
    const noWay=deadEnd(this,blocked==='wall'&&moved<.08*dt,front||side,dt,hotdog?1.15:recumbent?.33:bike?.302:WALK_RADIUS);
    if(blocked&&moved<.08*dt&&performance.now()>this.lastNotice){
      const words={
        lake:'Water’s edge · try a pier, Kayak or Sail',
        shore:'Lake Mendota only · switch to Walk or Bike for land',
        pier:'Steer around the pier',
        swim:'Stay outside the marked swim area',
        mooring:'Steer around the moored boats',
        boundary:'You’ve reached the edge of the campus tour',
        building:'Follow the wall to a public entrance',
        table:'Steer around the tables',
        wall:noWay&&'No way through here'
      };
      if(words[blocked]){this.notice(words[blocked]);this.lastNotice=performance.now()+5700}
    }
    this.distance+=moved;this.gait+=moved;
    // Integrate the oscillation phase instead of multiplying wall clock
    // by the current speed. Accelerating later must not snap the horizon.
    if(kayak)this.waveTime=(this.waveTime||0)+dt*(1.+1.67*clamp(this.speed/6.7));
    this.speed=dt?moved/dt:0;s.speed=this.speed;
    this.bob=mix(this.bob,clamp(this.speed*.49),1-Math.exp(-delta*steps*7));
    const stride=boost?1.38:.902;
    if(!steerMode&&!this.airborne&&this.gait>stride&&this.speed>.25){
      this.gait%=stride;this.audio.step(boost)
    }
    if(hotdog)this.hotdogDt=Math.min(.25,(this.hotdogDt||0)+dt);
    this.tilt=mix(this.tilt,kayak?-this.turn*clamp(this.speed/4)*.04:hotdog?-this.turn*clamp(this.speed/10)*.045:recumbent?-this.turn*clamp(this.speed/12)*.095:bike?-this.turn*clamp(this.speed/6)*.065:0,1-Math.exp(-dt*8));
    return moved
  }
  camera(cam,noMotion,zoom=1,dt=null){
    if(this.state.mode==='sail')return sailingView(this,cam,noMotion,zoom);
    if(this.state.mode==='moto')return this.ride.view(cam,noMotion,zoom);
    if(this.state.mode==='car')return this.driving.camera(cam,zoom);
    const s=this.state,phase=this.distance*Math.PI/.89,bike=s.mode==='bike',recumbent=s.mode==='recumbent',kayak=s.mode==='kayak',hotdog=s.mode==='hotdog',steerMode=bike||recumbent||kayak||hotdog;
    const b=noMotion?0:this.bob;
    if(hotdog){
      const seatIdx=clamp(this.hotdogSeat||0,0,HOTDOG_SEATS.length-1);
      const seat=HOTDOG_SEATS[seatIdx];
      const vehYaw=this.hotdogSeat>0&&this.hotdogPose?this.hotdogPose.yaw:s.yaw;
      const rad=vehYaw*RAD,sin=Math.sin(rad),cos=Math.cos(rad);
      if(this.hotdogView==='first'){
        // Seated in one of the 6 mustard/ketchup captain's chairs.
        const [lx,ey,lz]=seat;
        const cx=s.x+lx*cos-lz*sin,cz=s.z+lx*sin+lz*cos;
        const vib=noMotion?0:.004*Math.cos(phase*.76)*b;
        cam.position.set(cx,s.foot+ey+vib,cz);
        cam.rotation.set(s.pitch*RAD,-s.yaw*RAD,noMotion?0:this.tilt*.45,'YXZ');
      }else{
        // Slightly wider chase camera to frame the full 5.3 m curved Wienermobile silhouette,
        // pulling forward immediately at building walls and easing back out smoothly.
        let targetBack=7.2;
        for(let d=1.8;d<=7.2;d+=.45){
          const tx=s.x-sin*d,tz=s.z+cos*d;
          if(this.world.collide(tx,tz,.35)==='building'){targetBack=Math.max(2.6,d-.55);break}
        }
        const step=dt??this.hotdogDt??0;
        this.hotdogDt=0;
        if(noMotion||this.hotdogBack===null||targetBack<=this.hotdogBack)this.hotdogBack=targetBack;
        else if(step>0)this.hotdogBack=mix(this.hotdogBack,targetBack,1-Math.exp(-3.5*step));
        const back=this.hotdogBack;
        const cx=s.x-sin*back,cz=s.z+cos*back;
        const pitchOff=clamp(-s.pitch,-20,35)*.05;
        const ground=this.world.floor(cx,cz);
        const cy=Math.max(ground+.75,s.foot+3.15+pitchOff);
        cam.position.set(cx,cy,cz);
        cam.lookAt(s.x+sin*2.0,s.foot+1.58,s.z-cos*2.0);
      }
      const speedFov=noMotion?0:clamp(this.speed-4,0,14)*.42;
      const fov=(cam.aspect<.9?77:cam.aspect>2.1?59:66)+(this.hotdogView==='first'?4:2)+speedFov;
      cam.fov=2*Math.atan(Math.tan(fov*RAD/2)/zoom)/RAD;
      cam.near=.065+Math.max(0,Math.min(7,zoom-1))*.024;
      cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      return
    }
    const t=this.waveTime||0;
    const kSpeed=kayak?clamp(this.speed/6.7):0;
    const wobble=kSpeed*kSpeed;
    const sway=steerMode?0:Math.sin(phase)*.021*b;
    const bob=kayak?(noMotion?0:(.016+.038*wobble)*Math.sin(t*2.1)+(.010+.024*wobble)*Math.cos(t*1.45)):recumbent?.005*Math.cos(phase*.76)*b:bike?.008*Math.cos(phase*.76)*b:.029*Math.sin(phase*2)*b;
    const waveRoll=kayak&&!noMotion?(.012+.068*wobble)*Math.cos(t*1.85)+(.028*wobble)*Math.sin(t*5.2):0;
    const wavePitch=kayak&&!noMotion?(.008+.036*wobble)*Math.sin(t*2.4):0;
    // On a seat with a body to look down at, the eyes are ahead of the neck.
    const lead=this.chair?.lead||0,cos=Math.cos(s.yaw*RAD),sin=Math.sin(s.yaw*RAD);
    cam.position.set(s.x+cos*sway+sin*lead,this.eye+bob,s.z+sin*sway-cos*lead);
    cam.rotation.set(s.pitch*RAD+wavePitch,-s.yaw*RAD,noMotion?0:this.tilt+waveRoll,'YXZ');
    const speedFov=noMotion?0:recumbent?clamp(this.speed-4,0,22)*.45:clamp(this.speed-4,0,6)*.9;
    const fov=(cam.aspect<.9?77:cam.aspect>2.1?59:64)+(recumbent?5:bike?3:kayak?2:0)+speedFov;
    cam.fov=2*Math.atan(Math.tan(fov*RAD/2)/zoom)/RAD;
    // Outdoors (when not sitting in a chair) keep near at 0.25 m for ~4x better
    // 24-bit depth precision on distant building facades and windows; cockpits
    // render with their own dedicated near=0.03 camera.
    const baseNear=(!this.inside&&!this.chair)?.25:.065;
    cam.near=baseNear+Math.max(0,Math.min(7,zoom-1))*.035;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
  }
}
export function enableLook(canvas,player,{active,photo,moveTo,activity}){
  let touch=null;
  canvas.addEventListener('pointerdown',e=>{
    if(!active()||e.button!==0||document.pointerLockElement||touch)return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,d:0,start:e.timeStamp};
    canvas.classList.add('aiming');activity()
  });
  canvas.addEventListener('pointermove',e=>{
    if(!active()||document.pointerLockElement||touch?.id!==e.pointerId)return;
    let dx=e.clientX-touch.x,dy=e.clientY-touch.y;touch.x=e.clientX;touch.y=e.clientY;
    touch.d+=Math.hypot(dx,dy);
    if(touch.d>3){
      const scale=(e.pointerType==='mouse'?.169:.213)/photo();
      player.turnView(dx*scale,-dy*scale);activity()
    }
  });
  function release(e){
    if(e.pointerId!==touch?.id)return;
    if(e.type==='pointerup'&&touch.d<5&&e.timeStamp-touch.start<380&&active())moveTo(e.clientX,e.clientY);
    touch=null;canvas.classList.remove('aiming')
  }
  for(const key of ['pointercancel','pointerup','lostpointercapture'])canvas.addEventListener(key,release);
  canvas.addEventListener('dblclick',async e=>{
    if(!active()||e.pointerType==='touch'||!canvas.requestPointerLock)return;
    player.goal=null;
    try{await canvas.requestPointerLock()}catch{/* drag remains available in embedded browsers */}
  });
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement===canvas&&active()){
      player.turnView(e.movementX*.109/photo(),-e.movementY*.109/photo());activity()
    }
  });
  window.addEventListener('blur',()=>{touch=null;canvas.classList.remove('aiming')});
}
export function enablePad(el,player,activity){
  let id=null;
  const handle=el.firstElementChild;
  // A touch can stay captured while the rod or Photo hides the stick.
  // Ignore that finger until release, including the first frame back.
  player.centerStick=()=>{id=null;handle.style.transform=''};
  function clear(){
    player.pad=[0,0];player.stickBoost=false;player.centerStick()
  }
  function update(e){
    if(e.pointerId!==id)return;
    const b=el.getBoundingClientRect(),r=b.width*.37;
    if(!(r>0&&b.height>0))return clear();
    let x=(e.clientX-b.x-b.width*.5)/r,y=(e.clientY-b.y-b.height*.5)/r;
    const d=Math.hypot(x,y);
    if(!Number.isFinite(d))return clear();
    if(d<.12)x=y=0;
    x/=Math.max(1,d);y/=Math.max(1,d);
    handle.style.transform='translate('+x*r+'px,'+y*r+'px)';
    player.pad=[x,-y];player.stickBoost=d>1.38;activity()
  }
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);id=e.pointerId;update(e)});
  el.addEventListener('pointermove',update);
  for(const type of ['pointercancel','pointerup','lostpointercapture'])el.addEventListener(type,e=>{
    if(e.pointerId===id)clear()
  })
}
