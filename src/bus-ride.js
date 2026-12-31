import {Object3D,Vector3} from 'three';
import {clamp,dist,mix,RAD,wrap} from './geo.js';
import {gapTo} from './car-shape.js';
import {lay} from './bus-body.js';
import {coaches,seatsOf} from './bus-coach.js';
import {enough} from './bus-driver.js';

// Metres in the front part of the bus: x to its left, y up, z ahead of its
// middle. Outside the feet are on the ground.
const FLOOR=.36,OUTSIDE=1.6,INSIDE=.72;
const LEGS=.45,SEATED_EYE=.766,EYES_AHEAD=.17,STANDING_EYE=1.71;
const ROOF=3.4,REACH=2.6,PACE=1.7,TURN=3.4,SETTLE=.45,VIEW=-5;
// The driver holds the doors for someone close by, but not forever.
const WAITING=6,LONGEST_WAIT=15,OPEN=.95,LOST=40;
// In a row of resting buses the last one opens its doors this far from the pole.
const ROW=50;
// Longer than any red light. A bus that has not moved by then is blocked.
const STUCK=45,CREEP=3;
// Places to stand outside a door: metres along the curb and from the middle of
// the bus, the nearest first, and the room they need.
const ALONG_CURB=[0,-2,2,-4,4,-6,6,-9,-12],FROM_BUS=[2.4,2.9,3.6,4.5,5.6,7.6],ELBOW_ROOM=.34;
const shape=({kind})=>coaches[kind.tail?'long':'short'];
// The doors ahead of the joint, on the curb side or toward a platform in the
// middle of the street: which side, and metres ahead.
const doors=(bus,left=bus.left)=>{
  const c=shape(bus),side=left?1:-1;
  return c.doors.filter(([s,,b,kind])=>s===side&&kind!=='fold'&&b<(c.joint||c.length))
    .map(([,a,b])=>[side,c.nose-(a+b)/2])
};
// All places outside a door. p: the middle of the bus there and its heading.
const outside=(p,side,more)=>ALONG_CURB.flatMap(d=>FROM_BUS.map(w=>
  ({...more,x:p.x+p.dz*side*w+p.dx*d,z:p.z-p.dx*side*w+p.dz*d})));
// The same for a stop, where the door is when a bus stands there.
const curb=(line,o)=>doors(line,o.left).flatMap(([side,z])=>
  outside(line.at(o.s+line.kind.front-shape(line).nose+z),side,{name:o.stop.name}));

/** The real buses: get on at a stop, ride, get off at a stop. The bus keeps to
 * its route and its times. A rider is a visitor in a chair that moves. */
export class BusRide{
  bus=null;goal=null;near=null;known=new Map();
  frame=new Object3D();point=new Vector3();
  constructor(game,notice=()=>{}){
    this.game=game;this.notice=notice;
    game.life.traffic.riders.push(()=>this.riding)
  }
  get riding(){return !!this.bus}
  get requested(){return !!this.goal}
  get stuck(){return this.idle>=STUCK}
  get buses(){return this.game.life.traffic.buses?.near??[]}
  clear({x,z}){
    const {world}=this.game;
    return !world.roadway(x,z)&&!world.collide(x,z,ELBOW_ROOM)
  }
  // The stops of a trip where the map has a curb to stand on. Buses go on to
  // some more beyond its edge.
  stops({calls,line}){
    if(!this.known.has(calls))this.known.set(calls,calls.filter(o=>curb(line,o).some(p=>this.clear(p))));
    return this.known.get(calls)
  }
  // The stop where a bus stands with its doors open.
  at(bus,open=0){
    const {run,door,s}=bus,far=o=>Math.abs(o.s-s);
    if(!(door>open)||!run.calls.length)return null;
    const stop=run.calls.reduce((a,o)=>far(o)<far(a)?o:a);
    return far(stop)<ROW&&this.stops(run).includes(stop)?stop:null
  }
  // The same for the rider. A bus at the end of its trip opens the doors as
  // the first thing on its next one.
  get here(){
    const {bus,trip}=this;
    return bus.run===trip?this.at(bus,OPEN):bus.door>OPEN?this.last:null
  }
  get last(){return this.stops(this.trip).at(-1)}
  // Where the bus can still stop if someone asks now.
  get next(){
    const {bus,trip}=this,from=Math.max(bus.s+enough(bus)+.3*bus.speed,this.past+1);
    return bus.run===trip?this.stops(trip).find(o=>o.s>from)??this.last:this.last
  }
  world(bus,[x,y,z]){
    lay(this.frame,bus.boxes,bus.stand.bodies);
    return this.point.set(x,y,z).applyMatrix4(this.frame.matrix)
  }
  local(bus,{x,z}){
    const u=x-bus.x,v=z-bus.z;
    return [u*bus.dz-v*bus.dx,0,u*bus.dx+v*bus.dz]
  }
  /** Whether a point is in or right beside a bus. */
  blocks({x,y,z},r){
    return !this.bus&&!!this.game.life.traffic.buses?.solid().some(o=>gapTo(o,{x,z})<r&&y>o.y-1&&y<o.y+ROOF)
  }
  toDoor(bus,door){
    const p=this.world(bus,[door[0]*OUTSIDE,0,door[1]]),{x,z}=this.game.state;
    return dist(p.x,p.z,x,z)
  }
  // The nearest door that is open for someone who wants to get on.
  door(bus,open){
    const stop=this.at(bus,open);
    if(!stop||stop===this.stops(bus.run).at(-1)||bus.over||!(bus.alpha>.5))return null;
    return doors(bus).map(door=>({door,stop,away:this.toDoor(bus,door)})).sort((a,b)=>a.away-b.away)[0]
  }
  /** A bus the visitor can get on now. */
  find(){
    const {state,player}=this.game;
    if(this.bus||state.mode!=='walk'||player.chair||player.raised||player.inside)return null;
    return this.buses.find(bus=>this.door(bus,OPEN)?.away<REACH)??null
  }
  board(){
    const bus=this.find();
    if(!bus)return false;
    const {player,state}=this.game,{x,z,foot}=state,{door,stop}=this.door(bus,OPEN);
    const c=shape(bus),[seat]=seatsOf(c);
    player.stop();
    this.bus=bus;this.trip=bus.run;this.goal=null;this.boarded=this.told=stop;this.past=stop.s;this.idle=0;
    bus.ridden=true;
    this.place=[seat.x,FLOOR,c.nose-seat.d];this.rise=seat.cushion-LEGS-FLOOR;
    this.seat={x,z,y:foot+LEGS,yaw:state.yaw};
    player.chair=this.chair={at:this.seat,returnTo:{x,z,foot},moving:true};
    this.walk([this.local(bus,state),...this.way(door)],'in');
    return true
  }
  // From a door along the aisle to the seat behind the front wheel.
  way([side,z]){
    return [[side*OUTSIDE,0,z],[side*INSIDE,FLOOR,z],[0,FLOOR,z-.2],[0,FLOOR,this.place[2]],this.place]
  }
  /** Gets off now with the doors open or the bus stuck, or asks for the next
   * stop. */
  press(){
    if(this.path)return;
    if(this.stuck){
      const {name}=this.wayOut();
      this.leave();this.notice('The driver let you off · '+name,3200);return
    }
    if(this.here)return this.alight();
    this.goal=this.goal?null:this.next;
    this.notice(this.goal?'Stop requested · '+this.goal.stop.name:'Staying on the bus',2200)
  }
  alight(){
    // Only an official stop has a way out.
    if(!this.here)return;
    const spot=this.spot=this.wayOut();
    this.walk([...this.way(spot.door??doors(this.bus)[0]).toReversed(),this.local(this.bus,spot)],'out')
  }
  walk(points,way){
    let length=0;
    const path=points.map((p,i)=>({p,d:length+=i?Math.hypot(p[0]-points[i-1][0],p[2]-points[i-1][2]):0}));
    this.path={path,length,way,d:this.game.settings.reduce?length:0}
  }
  // What the button offers, or an empty text.
  get label(){
    if(!this.bus)return this.near?'Get on the bus':'';
    if(this.path)return '';
    if(this.here)return 'Get off';
    if(this.stuck)return 'Get off · '+this.wayOut().name;
    return (this.goal?'Stopping at ':'Request stop · ')+(this.goal??this.next).stop.name
  }
  /** Before the camera is placed: the bus moves first, then its rider. */
  advance(time,dt){
    const {game,bus}=this,{life:{traffic:{buses},people},player,state}=game;
    for(const v of this.buses)v.hold=false;
    if(!bus){this.wait(dt);return}
    // Travelling elsewhere empties the seat.
    if(player.chair!==this.chair){this.end();return}
    bus.hold=!!this.path;bus.asked=this.goal??this.last;
    const {x,z,dx,dz}=bus;
    buses.step(time,dt,people.active,{x:state.x,y:player.eye,z:state.z});
    // The timetable of the next day has no such bus, for example.
    if(!buses.near.includes(bus)||bus.over||dist(x,z,bus.x,bus.z)>LOST){this.leave();return}
    const turn=wrap(Math.atan2(bus.dx,-bus.dz)-Math.atan2(dx,-dz))/RAD;
    state.yaw=(state.yaw+turn+360)%360;
    this.seat.yaw=(Math.atan2(bus.dx,-bus.dz)/RAD+360)%360;
    state.speed=bus.speed;
    this.watch(dt);
    bus.inside=!game.thirdPerson.active;
    if(this.path)this.step(dt);
    else{
      this.sit(this.place,1);
      if(this.turning)this.turning=this.face(this.seat.yaw*RAD,dt)>.02&&!game.player.keys.size;
      const {here,last}=this;
      if(here)this.past=here.s;
      if(here&&here!==this.boarded&&(here===this.goal||here===last)){
        if(here===last)this.notice('Last stop · '+here.stop.name,3000);
        this.alight()
      }else if(!here&&!bus.door){
        const {next}=this;
        this.boarded=null;
        // The bus rolled past before it could stop.
        if(this.goal?.s<bus.s-ROW)this.goal=next;
        if(this.told!==next){this.told=next;this.notice('Next stop · '+next.stop.name,3000)}
      }
    }
  }
  // Counts how long the bus has stood in the street with something in its way.
  watch(dt){
    const {bus}=this,{x,z}=bus,rests=!bus.loose||bus.door>0||/plan|boarding/.test(bus.why);
    if(this.path||rests||!this.rested||dist(x,z,this.rested.x,this.rested.z)>CREEP){
      this.rested={x,z};this.idle=0;return
    }
    const before=this.stuck;
    this.idle+=dt;
    if(this.stuck&&!before)this.notice('The bus is stuck · You can get off at '+this.wayOut().name,5200)
  }
  step(dt){
    const {state}=this.game,{path,length,way}=this.path;
    const d=this.path.d=Math.min(length,this.path.d+PACE*dt);
    const i=Math.max(1,path.findIndex(o=>o.d>=d)),a=path[i-1],b=path[i];
    const t=b.d>a.d?(d-a.d)/(b.d-a.d):1,p=a.p.map((v,k)=>mix(v,b.p[k],t));
    // Sit down or get up over the last or first stretch by the seat.
    const near=way==='in'?length-d:d,seated=1-clamp(near/SETTLE);
    this.sit(p,seated,way==='in'&&!a.p[1]&&!b.p[1]||way==='out'&&!b.p[1]&&!a.p[1]);
    const {dx,dz}=this.bus,u=b.p[0]-a.p[0],v=b.p[2]-a.p[2];
    // Look forward from the seat, and along the sidewalk once outside.
    const ahead=(way==='in'?near<SETTLE*2:b===path.at(-1))?this.seat.yaw*RAD:Math.atan2(u*dz+v*dx,u*dx-v*dz);
    this.face(ahead,dt);
    state.pitch=mix(state.pitch,VIEW,1-Math.exp(-3*dt));
    if(d<length)return;
    this.path=null;
    if(way==='out')return this.leave();
    this.turning=true;
    if(this.game.settings.reduce)state.yaw=this.seat.yaw;
    this.sit(this.place,1)
  }
  // Turns toward a heading and returns what is left of the turn.
  face(heading,dt){
    const {state}=this.game,by=wrap(heading-state.yaw*RAD);
    state.yaw=(state.yaw+clamp(by,-TURN*dt,TURN*dt)/RAD+360)%360;
    return Math.abs(by)
  }
  // Puts the visitor at a point in the bus. `down` is 0 standing, 1 seated.
  sit(p,down,outside=false){
    const {state,player,world}=this.game,{x,y,z}=this.world(this.bus,p);
    const ground=outside?world.floor(x,z):Math.max(y,world.floor(x,z));
    const lift=this.rise*down;
    Object.assign(state,{x,z,foot:ground+lift});
    this.seated=down===1;
    Object.assign(this.seat,{x,z,foot:ground+lift,y:ground+lift+LEGS});
    this.chair.lead=EYES_AHEAD*down;
    player.base=state.foot;
    player.eye=mix(ground+STANDING_EYE,ground+lift+LEGS+SEATED_EYE,down)
  }
  /** A clear place on the curb: outside a door when they are open, and else at
   * the nearest stop of this trip. */
  wayOut(){
    const {bus,trip,here}=this,{vehicles}=this.game.solidTraffic,{x,z,dx,dz}=bus,away=o=>Math.abs(o.s-bus.s);
    const spots=here?doors(bus).flatMap(door=>outside({x:x+dx*door[1],z:z+dz*door[1],dx,dz},door[0],{door,name:here.stop.name})):[];
    for(const o of [...this.stops(trip)].sort((a,b)=>away(a)-away(b)))spots.push(...curb(trip.line,o));
    return spots.find(p=>this.clear(p)&&vehicles.every(v=>gapTo(v,p)>ELBOW_ROOM))??spots[0]
  }
  /** Out at the stop where the bus stands, or the nearest one if the ride is
   * cut short. Never between two stops. */
  leave(){
    const {bus,game}=this;
    if(!bus)return;
    const {x,z}=this.spot??this.wayOut(),{yaw,pitch}=game.state;
    this.end();
    game.player.relocate({x,z,yaw,pitch});
    game.state.speed=0
  }
  end(){
    const {player}=this.game,{bus}=this;
    if(player.chair===this.chair)player.chair=null;
    if(bus){bus.hold=bus.ridden=bus.inside=false;bus.asked=null}
    this.bus=this.trip=this.path=this.chair=this.seat=this.rested=this.spot=this.goal=this.boarded=null;
    this.idle=0;this.seated=false
  }
  wait(dt){
    const {state,player}=this.game,near=state.mode==='walk'&&!player.inside&&
      this.buses.find(bus=>this.door(bus,0)?.away<WAITING);
    this.held=near?(this.held||0)+dt:0;
    if(near)near.hold=this.held<LONGEST_WAIT
  }
}
