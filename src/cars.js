import {SharedCars} from './shared-cars.js';
import {Group} from 'three';
import {bridgeBlocked,bridgeFloor} from './park-bridge.js';
import {CarDrivers} from './car-driver.js';
import {CAR,beside,blockBody,bodyCircles,gapTo,overlaps,runsInto,seatOf} from './car-shape.js';
import {RAD} from './geo.js';
import {yieldGap} from './life-traffic-flow.js';
import {Horns} from './car-horns.js';
import {RedLights} from './car-red-light.js';
import {RoadShadows} from './life-traffic-shadow.js';

const REACH=1.7,SLOW_ENOUGH=2.4,LANE_END=9;
const MOST_LEFT=16,NEAR=40;
const RANGE=[92,136,158],DETAIL=24,SHADOWS=70;
const STAND=.34,PERSON=.24,ONE_LEVEL=2;
const BODY=.8,MOTORCYCLE={half:1.05,width:.4};
const SEES_PEOPLE=110;
// Asking for a car: seconds for the question, the answer and the thanks.
const ASK=1.7,ANSWER=1.8,THANKS=1.5,WALKED_OFF=4.5,ARMS_LENGTH=1,STEP_BACK=1.8;
const QUESTIONS=['Hi there! Could I borrow your car, please?','Excuse me! Mind if I drive your car for a bit?',
  'Hey, sorry to bother you! Could I take your car for a spin?'];
const ANSWERS=['Oh, you bet! Drive safe.','Sure thing! I could use the walk.','Ope, let me hop out for you!',
  'No problem at all. Go Badgers!','Of course! Enjoy the ride.'];

const fresh=(from,{dx,dz})=>({x:from.x,z:from.z,dx,dz,seed:from.seed,bus:false,
  half:CAR.half,width:CAR.width,distance:0,braking:0,speed:0});

/** Cars the player can take: parked ones, ones left behind, and ones that
 * have stopped or slowed in traffic. */
export class Cars{
  list=[];bike={...MOTORCYCLE};current=null;boarding=null;near=null;
  constructor(game){
    this.game=game;this.shared=new SharedCars(this);
    this.group=new Group();this.group.name='Player cars';game.scene.add(this.group);
    this.drivers=new CarDrivers(game,this);
    this.board=()=>{};this.honked=()=>{};this.say=()=>{};
    const honk=horn=>{game.audio?.hornNearby(horn);this.honked(horn)};
    this.horns=new Horns(this,honk,()=>game.audio?.quiet?.());
    this.redLights=new RedLights(game.world,honk);
    const {driving}=game.player,{traffic}=game.life;
    driving.traffic=at=>this.trafficAt(at);
    driving.people=(car,backwards)=>this.roomAhead(car,backwards);
    traffic.others=()=>this.roadUsers();
    traffic.motorcycle=()=>this.motorcycle();
    traffic.riders.push(()=>!!this.current)
  }
  get flow(){const {traffic}=this.game.life;return traffic.group.visible?traffic.flow:null}
  find(){
    const {state,player,life}=this.game;
    if(state.mode!=='walk'||this.boarding||player.raised||player.chair||player.inside)return null;
    let best=null,reach=REACH;
    const offer=(kind,item,body)=>{
      const d=gapTo(body,state);
      if(d<reach){reach=d;best={kind,item}}
    };
    for(const o of life.street.parkedCars(state.x,state.z,REACH+CAR.half))
      offer('parked',o,{...CAR,x:o.x,z:o.z,dx:-Math.sin(o.a),dz:Math.cos(o.a)});
    if(!this.game.friends?.room||this.game.friends.room.closed)for(const car of this.list)if(!car.remote&&this.level(car.foot))offer('left',car,car);
    for(const v of this.flow?.units??[])
      if(!v.bus&&!v.around&&v.speed<SLOW_ENOUGH&&v.s>LANE_END&&v.lane.length-v.s>LANE_END)offer('traffic',v,v);
    return best
  }
  // Not on an overpass above the player, or on the street below it.
  level(y){return y===undefined||Math.abs(y-this.game.state.foot)<ONE_LEVEL}
  /** Starts getting into the nearest car. Returns what kind it was. */
  take(){
    const found=this.near=this.find();
    if(!found)return null;
    const {kind,item}=found,{life}=this.game;
    this.near=null;
    if(kind==='traffic'){
      item.held=true;
      this.boarding={unit:item,age:0};
      this.say(QUESTIONS[item.seed%QUESTIONS.length]);
      return kind
    }
    let car=item;
    if(kind==='parked'){
      life.street.remove(item);
      car=fresh(item,{dx:-Math.sin(item.a),dz:Math.cos(item.a)})
    }else this.unblock(car);
    if(kind!=='left')this.list.push(car);
    this.boarding={car};this.game.force=true;
    this.sitDown();
    return kind
  }
  // Ask, hear the answer, wait for the driver to step out, then get in.
  handOver(dt){
    const b=this.boarding,{state}=this.game,body=b.unit??b.car;
    const here=state.mode==='walk'&&gapTo(body,state)<WALKED_OFF;
    b.age+=dt;
    if(b.unit){
      if(!here||!this.flow?.units.includes(b.unit))return this.callOff();
      if(b.age>=ASK&&!b.answered){
        b.answered=true;
        this.say(ANSWERS[b.unit.seed%ANSWERS.length],()=>this.drivers.mouth(b.car??b.unit))
      }
      if(b.age<ASK+ANSWER)return;
      const {unit}=b,car=b.car=fresh(unit,unit);
      if(this.shared.claim?.found.item===unit)this.shared.claim.car=car;
      this.flow.release(unit);unit.held=false;
      if(unit.mesh)unit.mesh.visible=false;
      car.distance=unit.distance;car.braking=1;
      this.list.push(car);this.game.force=true;
      b.unit=null;b.age=0;b.wait=this.drivers.getOut(car);
      return
    }
    this.stepBack(dt);
    if(b.age<b.wait)return;
    if(!here)return this.callOff();
    this.sitDown();
    this.say('Thank you!');this.thanks=THANKS
  }
  callOff(){
    const b=this.boarding;
    this.boarding=null;this.say('');
    if(b?.unit)b.unit.held=false;
    else if(b?.car)b.car.solid=blockBody(this.game.world,b.car)
  }
  // Make room at the door for the driver.
  stepBack(dt){
    const {state:s,world}=this.game,d=this.drivers.list.at(-1);
    const x=s.x-d.x,z=s.z-d.z,away=Math.hypot(x,z);
    if(s.mode!=='walk'||away>=ARMS_LENGTH||away<.01)return;
    const step=Math.min(STEP_BACK*dt,ARMS_LENGTH-away)/away,p={x:s.x+x*step,z:s.z+z*step};
    if(world.collide(p.x,p.z,.219,s.foot)||this.moving().some(v=>runsInto(v,p,s,PERSON)))return;
    s.x=p.x;s.z=p.z
  }
  sitDown(){
    const {car}=this.boarding;
    this.boarding=null;this.current=car;
    this.game.player.touchDown();
    this.game.player.driving.begin(car);
    this.board(car)
  }
  unblock(car){
    for(const o of car.solid??[])this.game.world.clearCircle(o);
    car.solid=null
  }
  // The driver's door first, then the other side, then either end.
  doorstep(car){
    const {world,state}=this.game,ahead=seatOf(car).ahead;
    for(const [left,along] of [[1.42,ahead],[-1.42,ahead],[1.42,-1.2],[-1.42,-1.2],[1.8,ahead],[-1.8,ahead],[0,-2.9],[0,2.9]]){
      const p=beside(car,left,along);
      if(world.collide(p.x,p.z,STAND)||bridgeBlocked(p.x,p.z,STAND,state.foot)||this.occupied(p,STAND,car))continue;
      if(Math.abs(bridgeFloor(p.x,p.z,world.floor(p.x,p.z),state.foot)-state.foot)<.7)return p
    }
    return null
  }
  /** Leaves the car where it stands. False when no door can open. */
  leave(force=false){
    const car=this.current;
    if(!car)return true;
    const {player,state,world}=this.game,spot=this.doorstep(car);
    if(!spot&&!force)return false;
    player.stop();player.driving.end();
    Object.assign(car,{speed:0,braking:0,steer:0});
    this.current=null;
    if(spot){
      Object.assign(state,{x:spot.x,z:spot.z,speed:0});
      state.foot=bridgeFloor(spot.x,spot.z,world.floor(spot.x,spot.z),state.foot);
      player.eye=state.foot+1.71
    }
    car.solid=blockBody(world,car);
    this.tidy();
    return true
  }
  tidy(){
    const {x,z}=this.game.state;
    const away=car=>Math.hypot(car.x-x,car.z-z);
    const spare=this.list.filter(c=>!c.remote&&c!==this.current&&away(c)>NEAR).sort((a,b)=>away(b)-away(a));
    while(this.list.length>MOST_LEFT&&spare.length)this.discard(spare.shift())
  }
  discard(car){
    this.unblock(car);
    car.mesh?.removeFromParent();for(const m of car.mesh?.material??[])m.dispose();
    this.list.splice(this.list.indexOf(car),1)
  }
  occupied(p,r,except){
    return this.moving().some(v=>v!==except&&gapTo(v,p)<r)
  }
  // Everything on wheels that the collision map does not hold.
  moving(){
    const {life:{traffic},state}=this.game;
    return [...this.flow?.units??[],...traffic.buses?.solid(state.foot)??[],
      ...this.list.filter(c=>!c.solid&&c!==this.current)]
  }
  trafficAt({x,z,dx,dz}){
    // Read the heading from the player: a frame moves in several steps.
    const s=this.game.state,a=s.yaw*RAD,u=Math.sin(a),w=-Math.cos(a);
    for(const v of this.moving()){
      if(Math.hypot(v.x-x,v.z-z)>v.half+CAR.half+1)continue;
      // Whole outlines, corners too. Once something has driven into the car,
      // only moves that go deeper are stopped, so it can always get away.
      const now={...CAR,x:s.x,z:s.z,dx:u,dz:w};
      if(!overlaps(now,v)){
        if(overlaps({...CAR,x,z,dx,dz},v))return 'traffic';
        continue
      }
      if([-1.43,0,1.43].some(d=>runsInto(v,{x:x+dx*d,z:z+dz*d},{x:s.x+u*d,z:s.z+w*d},BODY)))return 'traffic'
    }
    return null
  }
  // The car brakes by itself for anyone standing in its way.
  roomAhead(car,backwards){
    const sign=backwards?-1:1,v={...car,dx:car.dx*sign,dz:car.dz*sign};
    let room=Infinity;
    const person=(x,z,radius)=>{room=Math.min(room,yieldGap(v,{x,z,vx:0,vz:0,radius},SEES_PEOPLE))};
    for(const [agent,{mesh}] of this.game.life.people.active)
      if(mesh.visible&&!agent.seated&&this.level(mesh.position.y))person(mesh.position.x,mesh.position.z,agent.ride?.8:.45);
    for(const d of this.drivers.list)person(d.x,d.z,.4);
    return room
  }
  // The same object every time, because drivers remember who they wait for.
  motorcycle(){
    const {x,z,yaw,mode,speed}=this.game.state,a=yaw*RAD;
    return mode==='moto'?Object.assign(this.bike,{x,z,dx:Math.sin(a),dz:-Math.cos(a),speed}):undefined
  }
  roadUsers(){
    const users=[];
    for(const car of this.list){
      const speed=car.remote||car===this.current?car.speed:0;
      for(const {x,z,radius} of bodyCircles(car))users.push({x,z,radius,vx:car.dx*speed,vz:car.dz*speed,car,mine:car===this.current})
    }
    for(const d of this.drivers.list)users.push({x:d.x,z:d.z,radius:.4,vx:0,vz:0});
    return users
  }
  /** Once per frame, after the traffic has moved. */
  update(camera,time,dt,q){
    this.shared.update(this.game.friends?.room);
    const mine=this.current??this.motorcycle();
    this.horns.update(time,dt,mine);
    this.redLights.update(time,mine,this.flow?.units??[]);
    const {game}=this;
    if(this.boarding)this.handOver(dt);
    else if(this.thanks>0&&(this.thanks-=dt)<=0)this.say('');
    this.drivers.update(camera,time,dt,q);
    this.talk?.update(camera);
    if(!this.list.length)return;
    const {traffic}=game.life,{x,z}=camera.position,range=RANGE[q]||136;
    traffic.prepareFinish();
    this.shadows??=new RoadShadows(this.group,game.light);
    const outside=game.thirdPerson.active||game.drone.flying;
    for(const car of this.list){
      const mine=car===this.current,d=Math.hypot(car.x-x,car.z-z);
      if(d>range){if(car.mesh)car.mesh.visible=false;continue}
      const detail=mine||d<DETAIL+(car.detail?3:0);
      if(car.detail!==detail||!car.mesh)traffic.model(car,detail,this.group);
      traffic.pose(car,1);
      // The windows are too dark to look out through from the driver's seat.
      car.mesh.material[1].visible=!mine||outside;
      if(d<SHADOWS)this.shadows.place(game.world,car,1)
    }
    this.shadows.flush()
  }
  /** Back to the start of a visit. */
  reset(){
    this.callOff();this.near=null;this.thanks=0;this.redLights.reset();
    // mode() first detaches the driver, then releases their reservation.
    if(!this.current)this.shared.release();
    this.drivers.clear()
  }
}
