import {bridgeBlocked,bridgeFloor} from './park-bridge.js';
import {CAR,beside,seatOf} from './car-shape.js';
import {clamp,inPolygon,mix,RAD,wrap} from './geo.js';
import {onGrade} from './life-traffic.js';
import {mph,streets,unposted} from './streets.js';
import {travelSpeed} from './travel-speeds.js';

// Metres and seconds.
const PULL=4.6,ROLLING=.75,BRAKE=7.5,HANDBRAKE=9.5,REVERSE=3.6;
const OFF_ROAD=9,OFF_ROAD_DRAG=7;
const TOP=travelSpeed('car');
// Rolling off to a lower limit, a little harder than cruise() plans for.
const EASE=3;
// A thumb rarely pushes the stick straight to its rim.
const FULL_PUSH=.62;
// Tyres hold this much sideways, so fast bends are wide.
const GRIP=8;
const SHARPEST=.6,STEERING=5;
// Harder than the pedal: the car sees people from far away at speed.
const EMERGENCY=12;
const BODY_AT=[-1.43,0,1.43],BODY=.8;
const LONGEST_STEP=.12,STEEPEST=.7;
// Turn along a wall in small steps instead of stopping dead against it.
const GLANCE=[2,-2,5,-5].map(a=>a*RAD),GLANCE_LOSS=.96;
const LOWEST_LOOK=-62,HIGHEST_LOOK=45;
const LOOK_HOLD=1.4,TRAIL=4.2;
const LOT=2;
const words={
  lake:'Water’s edge · turn around',
  pier:'Piers are for walking',
  boundary:'You’ve reached the edge of the campus tour',
  bank:'Too steep to drive'
};

/** The car under the player's control. `traffic` and `people` report what is
 * moving nearby, which the campus collision map does not know. */
export class Driving{
  car=null;speed=0;steer=0;look=0;trail=0;idle=0;
  street=null;limit=unposted;
  traffic=()=>null;
  people=()=>Infinity;
  constructor(player){this.player=player}
  begin(car){
    const {player}=this,s=player.state;
    this.car=car;this.street=null;this.speed=this.steer=this.look=this.trail=0;
    Object.assign(s,{x:car.x,z:car.z,yaw:(Math.atan2(car.dx,-car.dz)/RAD+360)%360,pitch:-3,speed:0});
    // A car that was left on an overpass still stands up there.
    s.foot=player.world.floor(s.x,s.z);
    s.foot=car.foot=bridgeFloor(s.x,s.z,s.foot,car.foot);
    player.eye=s.foot+seatOf(car).eye;
    this.readSign()
  }
  end(){this.car=null;this.speed=0}
  stop(){this.speed=0}
  lookAround(dx,dy){
    const s=this.player.state;
    this.look=wrap((this.look+dx)*RAD)/RAD;this.idle=0;
    s.pitch=clamp(s.pitch+dy,LOWEST_LOOK,HIGHEST_LOOK)
  }
  get viewYaw(){return this.player.state.yaw+this.look+this.trail}
  // The ground, or the deck of an overpass for a car that is up there.
  floor(x,z){
    const {world,state}=this.player;
    return bridgeFloor(x,z,world.floor(x,z),state.foot)
  }
  blocked(x,z,dx,dz,moved){
    const {world,state}=this.player;
    for(const d of BODY_AT){
      const a=x+dx*d,b=z+dz*d;
      const hit=world.collide(a,b,BODY)||world.deck(a,b)&&'pier'||bridgeBlocked(a,b,BODY,state.foot)&&'bridge';
      if(hit)return hit
    }
    const steep=world.lakeFrozen&&(world.onWater(x,z)||world.onWater(state.x,state.z))?Math.max(STEEPEST*moved+.03,.42):STEEPEST*moved+.03;
    if(Math.abs(this.floor(x,z)-state.foot)>steep)return 'bank';
    return this.traffic({x,z,dx,dz})
  }
  paved(x,z){
    const {world}=this.player;
    if(world.lakeFrozen&&world.onWater(x,z))return true;
    return !!world.roadway(x,z)||world.paved.get(x,z).some(a=>a[0]===LOT&&inPolygon(a[1],x,z))
  }
  readSign(){
    const {world,state:s}=this.player;
    this.street=streets(world).find(s.x,s.z,s.yaw,s.foot,this.street);
    this.limit=this.street?.mph??unposted
  }
  // The posted limit, or all the car can do with Shift.
  allowed(boost){
    const {world,state:s}=this.player;
    if(!this.paved(s.x,s.z))return OFF_ROAD;
    if(boost)return TOP;
    return this.street?streets(world).cruise(this.street,s.x,s.z,s.yaw,false):this.limit*mph
  }
  tick(dt){
    const {player,car}=this,{keys,pad,state:s}=player;
    if(!car||!(dt>0))return 0;
    const held=(...codes)=>codes.some(k=>keys.has(k))?1:0;
    const pedal=clamp(held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+pad[1],-1,1);
    const wheel=clamp(held('KeyD','KeyE','ArrowRight')-held('KeyA','KeyQ','ArrowLeft')+pad[0],-1,1);
    const hand=keys.has('Space'),boost=held('ShiftLeft','ShiftRight')||player.stickBoost;
    this.readSign();
    const top=this.allowed(boost),drag=top===OFF_ROAD?OFF_ROAD_DRAG:EASE;
    const free=this.people({...car,speed:Math.abs(this.speed)},this.speed<-.05||pedal<0&&this.speed<.05);
    const caution=Math.sqrt(2*EMERGENCY*Math.max(0,free));
    const steps=Math.max(1,Math.ceil(dt/.018),Math.ceil(Math.max(Math.abs(this.speed),1)*dt/LONGEST_STEP)),h=dt/steps;
    let moved=0,hit=null;
    const braking=hand||pedal*this.speed<-.1;
    for(let n=0;n<steps;n++){
      this.speed=this.pace(pedal,hand,top,drag,h);
      if(Math.abs(this.speed)>caution)this.speed=Math.sign(this.speed)*caution;
      const limit=Math.min(SHARPEST,Math.atan(GRIP*CAR.wheelbase/Math.max(1,this.speed*this.speed)));
      this.steer=mix(this.steer,wheel*limit,1-Math.exp(-STEERING*h));
      const reach=this.speed*h;
      if(Math.abs(reach)<1e-5)continue;
      const bend=reach/CAR.wheelbase*Math.tan(this.steer),yaw=s.yaw*RAD;
      const move=turn=>{
        const a=yaw+turn,dx=Math.sin(a),dz=-Math.cos(a),x=s.x+dx*reach,z=s.z+dz*reach;
        const reason=this.blocked(x,z,dx,dz,Math.abs(reach));
        if(reason){hit=reason;return false}
        Object.assign(s,{x,z,yaw:(a/RAD+360)%360,foot:this.floor(x,z)});
        this.trail-=turn/RAD;
        return true
      };
      if(!move(bend)&&!move(0)){
        if(GLANCE.some(move))this.speed*=GLANCE_LOSS;
        else{this.speed=0;continue}
      }
      moved+=reach
    }
    const a=s.yaw*RAD;
    Object.assign(car,{x:s.x,z:s.z,foot:s.foot,dx:Math.sin(a),dz:-Math.cos(a),speed:this.speed});
    car.distance+=moved;
    car.braking=mix(car.braking,braking||Math.abs(this.speed)<.05?1:0,1-Math.exp(-15*dt));
    this.settleView(dt);
    player.goal=null;player.forward=this.speed;player.side=0;
    player.speed=s.speed=Math.abs(moved)/dt;
    player.eye=mix(player.eye,s.foot+seatOf(car).eye,1-Math.exp(-14*dt));
    this.warn(hit,moved,dt);
    return Math.abs(moved)
  }
  pace(pedal,hand,top,drag,h){
    const v=this.speed,toward=(to,rate)=>v<to?Math.min(to,v+rate*h):Math.max(to,v-rate*h);
    if(hand)return toward(0,HANDBRAKE);
    if(pedal*v<-.1)return toward(0,BRAKE*Math.abs(pedal));
    if(!pedal)return toward(0,ROLLING);
    if(pedal<0)return toward(pedal*REVERSE,PULL);
    const to=Math.min(1,pedal/FULL_PUSH)*top;
    if(v>to)return toward(to,drag);
    // The pull fades toward the top speed, as it does in a real gearbox.
    return toward(to,PULL*(1.1-.7*clamp(v/TOP)))
  }
  // The view swings in behind the car after a turn, and after a look around.
  settleView(dt){
    this.trail=clamp(this.trail*Math.exp(-TRAIL*dt),-40,40);
    this.idle+=dt;
    if(this.idle>LOOK_HOLD&&Math.abs(this.speed)>2)this.look*=Math.exp(-2.4*dt)
  }
  warn(hit,moved,dt){
    const {player}=this,now=performance.now();
    if(!words[hit]||Math.abs(moved)>.08*dt||now<=player.lastNotice)return;
    player.notice(words[hit]);player.lastNotice=now+5700
  }
  /** From the driver's seat, leaning with the car. */
  camera(cam,zoom){
    const {player,car}=this,s=player.state,seat=seatOf(car);
    onGrade(player.world,car,cam);
    const slope=Math.atan(car.pitch||0),y=cam.position.y;
    const at=beside(car,seat.left,seat.ahead);
    const look=this.viewYaw*RAD;
    cam.position.set(at.x,y+seat.eye,at.z);
    cam.rotation.set(s.pitch*RAD+slope*Math.cos(look-s.yaw*RAD),-look,0,'YXZ');
    const fov=cam.aspect<.9?77:cam.aspect>2.1?59:66;
    cam.fov=2*Math.atan(Math.tan(fov*RAD/2)/zoom)/RAD;
    cam.near=.065+clamp(zoom-1,0,7)*.024;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
  }
}
