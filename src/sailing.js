import {clamp,mix,RAD,wrap} from './geo.js';
import {travelSpeed,steeringRate} from './travel-speeds.js';
import {Sounding} from './sailing-board.js';
import {sailingLaunch,sailingWater} from './sailing-chart.js';
import {apparentWind,bearing,bend,boatClearance,closeHauled,cruiseWind,
  eased,idealSheet,lakeWind,pointOfSail,polarSpeed,tight} from './sailing-rules.js';

const approach=(from,to,rate,dt)=>mix(from,to,1-Math.exp(-rate*dt));
const turnToward=(h,a)=>clamp(wrap(a-h)*2.16,-1,1);
const slide=[.53,-.53,.96,-.96,1.31,-1.31].map(a=>[Math.cos(a),Math.sin(a)]);
const notices={
  boundary:'Edge of the tour · turn back toward campus',
  shore:'Shoal water · turn away or step ashore',
  pier:'Pier alongside · turn away or step ashore',
  swim:'Stay outside the swimming area',
  mooring:'Give the moored boats more room'
};

// Player owns position, camera input and linear velocity. This controller
// owns the rig and helm, including the motion between the two gunwales.
export class Sailing{
  constructor(player){
    this.player=player;
    this.time=12;this.sounding=new Sounding();
    this.wind=lakeWind(0,0,this.time);
    this.air=apparentWind(this.wind,0,0,0,-1);
    this.auto=true;this.sheet=idealSheet(this.air.angle);
    this.crew=this.air.tack;this.boom=-this.crew*eased;
    this.look=this.heel=this.rollRate=this.rudder=this.load=0;
    this.chase=this.zoomed=this.preferChase=false;this.orbitPitch=null;
    this.stop()
  }
  stop(){
    this.engaged=false;this.scull=false;this.hike=false;
    this.hold=null;this.pilot=null;
    this.irons=this.rudder=this.shiftRate=0;
    this.halted=false
  }
  launch(place,transfer=false){
    const p=this.player,s=p.state;
    const spot=sailingLaunch(p.world,place,transfer);
    if(!spot)return false;
    p.stop();
    const pitch=clamp(place.pitch??-7,-15,-6);
    Object.assign(s,spot,{foot:0,pitch,speed:0});
    this.chase=this.preferChase;
    p.eye=1.235;p.lastNotice=0;
    this.sounding.update(p.world,s.x,s.z);
    this.zoomed=false;this.orbitPitch=null;
    this.look=this.heel=this.rollRate=this.load=0;
    this.auto=true;
    this.airAt(s,0,0);
    this.crew=.744*this.air.tack;this.chaseSide=-this.air.tack;
    this.sheet=idealSheet(this.air.angle);
    this.boom=-this.air.tack*Math.min(Math.abs(this.air.angle),eased);
    return true
  }
  airAt(s,v,side){
    lakeWind(s.x,s.z,this.time,this.wind);
    apparentWind(this.wind,s.yaw*RAD,v,side,this.air.tack,this.air)
  }
  // Only five more bounded numbers are required to pose a remote boat.
  // Reuse an output object on the frame path. Network callers may keep
  // an independent copy. The surrounding player state supplies yaw/speed.
  pose(out={}){
    out.boom=this.boom;out.heel=this.heel;
    out.rudder=this.rudder;out.load=this.load;out.crew=this.crew;
    return out
  }
  camera(){
    this.chase=!this.chase;this.look=0;
    this.chaseSide=-this.air.tack;
    this.player.state.pitch=this.chase?-6:-9;
    this.orbitPitch=this.chase&&this.zoomed?this.player.state.pitch:null;
    return this.chase
  }
  // At 1× the camera orbits the whole boat. Once zoomed, keep the
  // camera height and let a vertical drag frame the sailor or masthead.
  lens(zoom){
    this.zoomed=zoom>1;
    const s=this.player.state;
    if(this.chase&&this.zoomed)this.orbitPitch??=s.pitch;
    else if(this.orbitPitch!=null){
      s.pitch=this.orbitPitch;
      this.orbitPitch=null
    }
  }
  pitch(a){
    return this.chase&&!this.zoomed?clamp(a,-70,9.33):clamp(a,-79,78)
  }
  lookAround(dx,dy){
    const s=this.player.state;
    this.look=wrap((this.look+dx)*RAD)/RAD;
    s.pitch=this.pitch(s.pitch+dy);
    this.player.goal=null
  }
  go(){this.engaged=true;this.halted=false}
  brake(){this.stop();this.halted=true;this.player.goal=null}
  setTrim(angle){this.sheet=clamp(angle,tight,eased);this.auto=false}
  tack(){
    this.go();this.player.goal=null;
    // Carry through head-to-wind even on a long tack. The target is held
    // in earth coordinates, so crossing the eye of the wind cannot flip it.
    const direction=this.air.tack;
    this.hold={heading:this.wind.from+direction*closeHauled,direction};
    this.irons=0
  }
  get viewYaw(){
    const azimuth=this.player.state.yaw+this.look+(this.chase?(this.chaseSide||1)*32:0);
    return (azimuth+720)%360
  }
  get depth(){return this.sounding.depth}
  get board(){return this.sounding.extension}
  get pace(){return this.sounding.pace}
  get point(){
    if(this.scull)return 'Sculling';
    if(!this.engaged)return this.player.speed>.15?'Slowing':'Ready';
    if(this.hold?.direction)return 'Tacking';
    return pointOfSail(this.air.trueAngle)
  }
  get trimTip(){
    if(!this.engaged)return 'Set sail';
    if(this.scull)return 'Close quarters';
    if(Math.abs(this.air.trueAngle)<34*RAD)return 'Turn away';
    if(this.auto)return 'Auto trim';
    const error=this.sheet-idealSheet(this.air.angle);
    return error>5*RAD?'Sheet in':error<-5*RAD?'Ease out':'Trimmed'
  }
  // The guide supplies a speed on its tangent for one integration step.
  // Manual control resumes immediately if route following is cancelled.
  steerCourse(speed,turn,scull=false){
    this.pilot={speed,turn,scull};
    this.engaged=true;this.auto=true;this.look=0
  }
  aim(s,angle){
    const p=this.player,goal=p.goal;
    const dx=goal[0]-s.x,dz=goal[1]-s.z;
    const d=Math.hypot(dx,dz);
    // With the sheet free, the boat coasts for about 0.45 seconds of
    // its present velocity. Aim to finish there, not a turning radius
    // short when the destination is abeam or just behind the transom.
    if(d<3.1){
      const h=angle+.114*p.turn*steeringRate('sail',p.forward)*RAD;
      const a=Math.sin(h),b=Math.cos(h);
      const x=dx-.445*(a*p.forward+b*p.side);
      const z=dz-.445*(a*p.side-b*p.forward);
      if(x*x+z*z<.343){
        this.brake();return 0
      }
    }
    this.go();
    let h=bearing(dx,dz);
    if(Math.abs(wrap(h-this.wind.from))<42*RAD){
      // Lay off to one side until the point can be fetched on the other
      // tack. For the final boat lengths use gentle rudder sculling.
      if(d<8)this.scull=true;
      else{
        const desired=wrap(h-this.wind.from);
        const sign=Math.abs(desired)>.28?Math.sign(desired):-this.air.tack;
        h=this.wind.from+closeHauled*sign
      }
    }
    return turnToward(angle,h)
  }
  heading(s,manual,dt){
    const p=this.player,yaw=s.yaw*RAD;
    // Steering by hand or toward a chosen point calls off a tack.
    if(manual||p.goal){this.hold=null;this.irons=0}
    if(manual)return manual;
    if(p.goal)return this.aim(s,yaw);
    const stuck=this.engaged&&this.auto&&Math.abs(this.air.trueAngle)<35*RAD&&p.forward<.84;
    this.irons=stuck?this.irons+dt:0;
    if(stuck&&this.irons>1.43&&!this.hold){
      // A novice can start without knowing the no-go sector. Manual
      // sheet control leaves the recovery to the sailor.
      this.hold={heading:this.wind.from-this.air.tack*closeHauled,direction:0}
    }
    if(this.hold){
      const {heading,direction}=this.hold;
      let a=wrap(heading-yaw);
      if(direction&&a*direction<0&&Math.abs(a)>2.2)a=direction*Math.PI;
      if(Math.abs(a)<1.8*RAD&&Math.abs(p.turn)<.15){
        this.hold=null;return 0
      }
      return clamp(a*2.45,-1,1)
    }
    return 0
  }
  rig(dt,hike,manualSheet){
    const {air,wind,player:p}=this;
    const a=Math.abs(air.angle),t=Math.abs(air.trueAngle);
    const ideal=idealSheet(a);
    if(manualSheet)this.setTrim(this.sheet+manualSheet*dt*43*RAD);
    if(this.auto)this.sheet=approach(this.sheet,ideal,4.46,dt);
    const pulling=this.engaged&&!this.scull;
    const opening=pulling?this.sheet:eased;
    const target=-air.tack*Math.min(a,opening);
    // Limit the boom's travel during a gybe. Cloth stays on the old
    // side briefly, loses its pressure, then fills on the new side.
    this.boom+=clamp(target-this.boom,-2.95*dt,2.95*dt)*(1-.831*Math.exp(-9.32*Math.abs(target-this.boom)));
    const set=Math.max(0,-air.tack*this.boom);
    const bite=bend(1.5*RAD,12.6*RAD,a-set);
    const stall=bend(30*RAD,43*RAD,t);
    const trim=(set-ideal)/(set>ideal?.357:.545);
    const fill=pulling&&this.boom*air.tack<=0?bite*stall/(1+trim*trim):0;
    this.load=approach(this.load,fill,fill>this.load?3.6:7.32,dt);

    // Stand before the bow reaches the eye of the wind. On a gybe the
    // sailor crosses at about the same instant as the end of the boom.
    const turn=p.turn*steeringRate('sail',p.forward)*RAD;
    const sweeping=air.tack*turn;
    const remaining=sweeping>.068?t/Math.abs(turn):1;
    const run=sweeping<-.068?(Math.PI-t)/Math.abs(turn):1;
    const close=1-bend(.236,1.216,Math.abs(this.boom));
    const early=bend(.026,.68,remaining)*(1-close*(1-bend(.023,.592,run)));
    const side=air.tack*(this.engaged?(hike?.98:.81):.744)*early;
    this.shiftRate=approach(this.shiftRate,clamp(6.14*(side-this.crew),-1.893,1.893),15.5,dt);
    this.crew=clamp(this.crew+this.shiftRate*dt,-1,1);
    const beam=Math.sin(t),effort=this.load*clamp(air.speed/cruiseWind,.35,1.38);
    this.hike=hike;
    const pressure=-air.tack*beam*effort;
    const roll=pressure*(hike?.145:.227)*(.87+.13*this.board)+.056*p.turn*clamp(p.forward/3.4);
    this.rollRate+=(27.4*(roll-this.heel)-8.15*this.rollRate)*dt;
    this.heel=clamp(this.heel+this.rollRate*dt,-.38,.38);
    const v=polarSpeed(t)*Math.pow(wind.speed/cruiseWind,.72);
    const speed=v*Math.sqrt(this.load)*(1+(hike?.119*beam:0));
    return Math.min(travelSpeed('sail',hike),speed)*this.pace
  }
  tick(dt){
    if(!(dt>0)||!Number.isFinite(dt))return 0;
    const p=this.player,s=p.state,keys=p.keys,w=sailingWater(p.world),pilot=this.pilot;
    this.pilot=null;
    const held=(a,b)=>keys.has(a)||keys.has(b)?1:0;
    const rudder=clamp(held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
      +Number(keys.has('KeyE'))-Number(keys.has('KeyQ'))+p.pad[0],-1,1);
    const front=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+p.pad[1];
    const manual=Number(keys.has('KeyX'))-Number(keys.has('KeyZ'));
    const hike=!!(held('ShiftLeft','ShiftRight')||p.stickBoost);
    if(!pilot){
      if(rudder||Math.abs(front)>.16)p.goal=null;
      if(front<-.16||keys.has('Space'))this.brake();
      else if(front>.16)this.go()
    }
    const n=Math.max(1,Math.ceil(dt/.018)),h=dt/n;
    let moved=0,blocked=null;
    for(let step=0;step<n;step++){
      this.time+=h;
      this.sounding.update(p.world,s.x,s.z,h);
      this.airAt(s,p.forward,p.side);
      this.scull=!!pilot?.scull;
      const command=pilot?.turn??this.heading(s,rudder,h);
      p.turn=pilot?command:approach(p.turn,command,7.15,h);
      const rate=steeringRate('sail',p.forward);
      s.yaw=(s.yaw+360+p.turn*rate*h)%360;
      s.pitch=this.pitch(s.pitch+70*h*(Number(keys.has('PageUp'))-Number(keys.has('PageDown'))));
      this.rudder=this.scull?.59*Math.sin(this.time*7.4):clamp(p.turn,-1,1);
      const target=this.rig(h,hike,pilot?0:manual);
      if(pilot){
        p.forward=pilot.speed;
        p.side=0
      }else{
        // Cloth pressure and heel lag after a stop. The easing cloth
        // must not accelerate a boat that has already come to rest.
        const goalSpeed=!this.engaged?0:this.scull?.75*this.pace:p.goal?Math.min(target,Math.hypot(s.x-p.goal[0],s.z-p.goal[1])*.71):target;
        const speed=goalSpeed*(1-.43*p.turn*p.turn);
        const decay=this.halted?2.18:speed>p.forward?.426:.363;
        p.forward=approach(p.forward,speed,decay,h);
        if(p.forward<.007&&speed<.007)p.forward=0;
        // Leeway is small but enough to matter over a crossing.
        const slip=-Math.sin(this.air.trueAngle)*this.load*(.032+.044*p.forward)*(1.57-.57*this.board);
        p.side=approach(p.side,this.engaged?slip:0,2.19,h);
        if(Math.abs(p.side)<.002)p.side=0
      }
      const a=s.yaw*RAD,u=Math.sin(a),v=Math.cos(a);
      const dx=h*(p.forward*u+p.side*v),dz=h*(-p.forward*v+p.side*u);
      const x=s.x,z=s.z;
      if(dx||dz){
        const reason=w.collideWater(x+dx,z+dz,boatClearance);
        if(!reason){s.x=x+dx;s.z=z+dz}
        else{
          blocked=reason;
          if(!pilot)for(const [c,k] of slide){
            const X=x+(dx*c-dz*k)*c,Z=z+(dx*k+dz*c)*c;
            if(!w.collideWater(X,Z,boatClearance)){s.x=X;s.z=Z;break}
          }
          if(s.x===x&&s.z===z){p.forward=p.side=0;this.brake()}
        }
        moved+=Math.hypot(s.x-x,s.z-z)
      }
    }
    p.distance+=moved;
    p.speed=s.speed=moved/dt;
    p.tilt=-this.heel*.37;p.bob=clamp(p.speed/3);
    p.eye=1.235;s.foot=0;
    if(blocked&&performance.now()>p.lastNotice){
      p.notice?.(notices[blocked]||'Give the shore more room');
      p.lastNotice=performance.now()+4800
    }
    return moved
  }
}
