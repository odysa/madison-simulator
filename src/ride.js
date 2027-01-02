import {RAD,clamp,dist,mix,wrap} from './geo.js';
import {bridgeBlocked,bridgeDeck,bridgeFloor} from './park-bridge.js';
import {Engine} from './motorcycle-engine.js';
import {density,gravity,rider} from './motorcycle-frame.js';
import {bikeOf} from './motorcycle-garage.js';
import {Ahead,reach,room,spare} from './ride-ahead.js';
import {bodyRadius,mph,streets,unposted} from './streets.js';

// How the motorcycle rides: throttle, brakes, lean, the view from the seat and what is in its way.
// The engine pushes it, the brakes, the air and the tires hold it back, and hills do either. Every
// number is in the file of the motorcycle, see motorcycle-sport.js.
// Player hands over to it as it does to sailing.js, and still owns the position, keys and speed.
// How fast it turns, in degrees a second: slowly as tight as the bars allow, faster only as far as it
// leans, in degrees. It never turns on the spot. tight is the radius of the rear wheel's track.
export function turnRate(speed,lean=30,tight=2.42){
  const v=Math.abs(speed);
  return v?Math.min(v/tight,gravity*Math.tan(lean*RAD)/v)/RAD:0
}
const notices={
  street:'The motorcycle stays on public streets',
  boundary:'You’ve reached the edge of the campus tour',
  car:'',person:'' // plain to see
};
const obstacle='The way is blocked · Steer around or turn back';
const nobody={cars:[],people:[]};
const walkBack=.6;
// Round with the bars at the lock: with the feet near the road and no other key, and with W, once the
// turn goes on for longer than a street corner takes. In m/s.
const paddle=1.6,about=2.8;
// A turn that begins below this speed is a street corner, and W eases off for it. A faster one is a bend,
// and the rider chooses the speed. In m/s.
const town=13.4;
// Without room to roll, in degrees a second.
const shuffle=20;
// What a rider asks for in town, m/s2: pulling away, easing off, easing off in a corner.
const easy=4.2,ease=3,corner=4.5;
// S squeezes the brakes: this share of all they can do at once, and all of it a second later or so.
const touch=.35,squeeze=.8;
// Friends see a bicycle, at the motorcycle's true place and heading. A message holds no speed above
// 35 m/s. Whoever gets it works out a higher one from the places, see room-motion.js.
export const forFriends=input=>{
  const {state,player:p}=input;
  if(state.mode!=='moto')return input;
  const player=p?.forward>35?Object.create(p,{forward:{value:35}}):p;
  return {...input,player,state:{...state,mode:'bike'}}
};

// The Hot Dog Mobile, 5.7 m long, where it stands or drives. A friend at its wheel tells its speed.
export const truck=({x,z,y,yaw})=>{
  const dx=Math.sin(yaw*RAD),dz=-Math.cos(yaw*RAD);
  return {x:x-dx*.24,z:z-dz*.24,y,dx,dz,half:2.86,width:1,speed:0}
};

export class Ride{
  // around() lists the cars, people and friends nearby. The game sets it once its traffic exists.
  // news is true until ride-panel.js has named the street, or said that none is near. beer stays true
  // for the rest of the visit.
  constructor(player){this.player=player;this.ahead=new Ahead(this);this.over=0;this.outside=false;this.around=()=>nobody;this.beer=this.news=false;this.spot=null;this.limit=this.look=this.rest=0;this.reset()}
  get net(){return streets(this.player.world)}
  // The chosen one, see motorcycle-garage.js.
  get bike(){return bikeOf(this.player.state.bike)}
  // Of the chosen one. A new one has to be started first.
  get engine(){
    const {bike}=this;
    if(this.motor?.bike!==bike){this.motor=new Engine(bike);this.motor.start()}
    return this.motor
  }
  // A pause or a photo keeps the side from which the rider looks at the motorcycle.
  reset(){
    this.street=null;this.nearby=nobody;
    this.aim=this.pace=this.held=this.into=this.side=this.press=this.stuck=this.loose=0;this.stop=null;this.reverse=this.back=this.scraped=this.round=this.wedged=false;
    this.bars=this.still=0;this.way=1;
    this.lean=this.brake=this.lever=this.wish=this.grab=this.tuck=this.grade=this.scrub=0;this.most=30;
    this.motor?.reset()
  }
  // Friends count like everyone else. One who rides is as solid as a narrow car.
  scan(){
    const {cars,people,friends=[]}=this.around(),all={cars:[...cars],people:[...people]};
    for(const {x,z,y,yaw,forward,side,mode} of friends){
      const dx=Math.sin(yaw*RAD),dz=-Math.cos(yaw*RAD);
      if(mode==='walk')all.people.push({x,z,y,vx:dx*forward-dz*side,vz:dz*forward+dx*side});
      else all.cars.push({x,z,y,dx,dz,half:1,width:.35,speed:forward})
    }
    return all
  }
  // Who is about on this level. Nobody on a bridge above or a street below is in the way. Whoever stands
  // on the ground further up or down a hill is. All of them count on the street ahead, and those that are
  // returned close by.
  lookout(){
    const {state:{x,z,foot},forward,world}=this.player,{cars,people}=this.scan(),close=80+Math.abs(forward);
    const level=({x:a,z:b,y=foot})=>{
      const d=Math.hypot(a-x,b-z),up=Math.abs(y-foot),deck=bridgeDeck(a,b);
      if(deck===null)return up<2.5+.05*d||d>20&&up<.15*d&&Math.abs(y-world.floor(a,b))<1.5;
      // At a bridge, whoever is on the level that the way of the rider takes there.
      const over=this.ahead.over(a,b);
      return over===null?up<2.5:over===Math.abs(y-deck)<Math.abs(y-world.floor(a,b))
    },here=({x:a,z:b})=>Math.hypot(a-x,b-z)<close;
    this.ahead.look();
    const all={cars:cars.filter(level),people:people.filter(level)};
    this.ahead.survey(all.cars,all.people);
    return {cars:all.cars.filter(here),people:all.people.filter(here)}
  }
  // Every way onto the motorcycle ends here, in the nearest clear lane. Out of reach, nothing changes.
  mount({x,z,yaw}){
    const p=this.player,s=p.state,spot=this.spot=this.berth(x,z,s.mode==='sail'?p.sail.viewYaw:yaw??s.yaw);
    this.news=true;
    if(!spot)return false;
    p.stop();p.touchDown();this.look=this.rest=0;
    if(s.mode!=='moto')this.engine.start();
    p.chair=null;this.limit=spot.street.mph;
    Object.assign(s,{mode:'moto',x:spot.x,z:spot.z,yaw:spot.yaw,pitch:-4,speed:0,foot:spot.foot});
    p.eye=spot.foot+this.bike.eye.y;p.lastNotice=0;
    return true
  }
  // Back on foot, keep looking the same way.
  leave(){this.player.state.yaw=this.viewYaw;this.news=false;this.look=this.rest=0;this.reset()}
  tick(dt){
    const p=this.player,s=p.state,w=p.world,{keys}=p,{eye}=this.bike;
    const held=(...names)=>names.some(k=>keys.has(k))?1:0;
    const front=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+p.pad[1];
    const turn=held('ArrowRight','KeyE')-held('ArrowLeft','KeyQ')+(held('KeyD')-held('KeyA')+p.pad[0]);
    this.begin(keys.has('Space')?0:front,turn,held('ShiftLeft','ShiftRight')||p.stickBoost,dt);
    p.base=s.foot;
    let moved=0,blocked=null,ahead=null,asked=0,kerb=false;const before=s.yaw;
    // Short steps also for the highest speed that this frame can reach.
    const fast=Math.abs(p.forward)+12*dt;
    const steps=Math.max(1,Math.ceil(dt/.018),Math.ceil(fast*dt/.15)),delta=dt/steps;
    // The one place that moves the motorcycle. It keeps the rider and both wheels on a public street.
    const test=(x,z,yaw=s.yaw)=>{
      const reason=this.bar(x,z,yaw);
      if(reason){blocked=reason;return false}
      s.x=x;s.z=z;s.yaw=yaw;return true
    };
    for(let n=0;n<steps;n++){
      const lost=Math.min(this.scrub,60*delta);this.scrub-=lost;
      const was=p.forward-lost*Math.sign(p.forward);p.forward=this.wedged?0:this.drive(was,delta);
      p.turn=mix(p.turn,clamp(turn,-1,1),1-Math.exp(-7*delta));
      const angle=this.turning(p.turn,p.forward,delta)+(this.wedged?p.turn*shuffle*delta:0);
      if(Math.abs(angle)>1e-6&&!this.swing(test,s.yaw+angle))kerb=true;
      asked+=angle;
      s.pitch=clamp(s.pitch+delta*70*(held('PageUp')-held('PageDown')),-76,78);
      const {x,z,foot}=s,go=(was+p.forward)/2*delta,u=Math.sin(s.yaw*RAD)*go,v=-Math.cos(s.yaw*RAD)*go;
      if(Math.abs(u)+Math.abs(v)>.00006&&!test(x+u,z+v)){
        ahead=blocked;
        // A rider who turns round stops at the kerb. The next try goes the other way.
        let slid=blocked==='street'&&!this.round&&this.slide(test,x+u,z+v,delta);
        // Slip along whatever else is in the way.
        if(!slid&&blocked!=='street'&&!this.round)slid=[.54,-.54,.98,-.98].some(a=>{
          const c=Math.cos(a),t=Math.sin(a);
          return test(x+(u*c-v*t)*c,z+(u*t+v*c)*c)
        });
        if(!slid){p.forward*=.68;this.scrub=0}
      }
      const way=dist(x,z,s.x,s.z);moved+=way;
      s.foot=p.base=bridgeFloor(s.x,s.z,w.floor(s.x,s.z),s.foot);
      // The slope of the last two meters. A step in the ground is none.
      if(way>1e-4)this.grade=mix(this.grade,clamp((s.foot-foot)/way*Math.sign(go),-.2,.2),1-Math.exp(-way/2));
      p.eye=mix(p.eye,s.foot+eye.y,1-Math.exp(-12*delta))
    }
    // The street lets it turn hardly at all, however much the rider steers.
    if((kerb||blocked==='street')&&Math.abs(p.turn)>.5&&wrap((s.yaw-before)*RAD)/RAD*Math.sign(asked)<.4*Math.abs(asked))this.scraped=true;
    this.stuck=ahead&&moved<.7*dt?this.stuck+dt:0;
    // Between two curbs the rider goes on round backward, and forward again, as often as it takes.
    // In a corner of the kerb there may be no room either way. There they shuffle round until there is.
    if(this.loose>0){
      const ahead=d=>this.net.outside(s.x+d*Math.sin(s.yaw*RAD),s.z-d*Math.cos(s.yaw*RAD),s.yaw,s.foot)<=0;
      this.loose=Math.max(1,this.loose-Math.abs(wrap((s.yaw-before)*RAD)/RAD));
      if(this.loose===1&&ahead(1)&&ahead(2)&&ahead(3))this.loose=0
    }
    this.still=this.round&&moved<.3*dt&&!(this.wedged&&Math.abs(asked)>1e-4&&!kerb)?this.still+dt:0;
    if(this.wedged){
      if(this.free(this.way))this.wedged=false;
      else if(this.free(-this.way)||this.still>.4){this.way=-this.way;this.wedged=false;this.still=0}
    }else if(this.still>.4){
      if(this.free(-this.way))this.way=-this.way;else this.wedged=true;
      this.still=this.stuck=0
    }
    this.steer(turn,dt);
    // Explain it also to a rider who keeps steering into a closed street.
    if(ahead==='street'&&[[3,0],[-3,0],[0,3],[0,-3]].some(([a,b])=>w.collide(s.x+a,s.z+b,0)==='boundary'))ahead='boundary';
    const notice=ahead&&(notices[ahead]??obstacle);
    if(notice&&!this.round&&(moved<.08*dt||this.stuck>.4||this.press===1)&&performance.now()>p.lastNotice){
      p.notice(notice);p.lastNotice=performance.now()+5700
    }
    p.distance+=moved;
    p.speed=s.speed=dt?Math.min(moved/dt,Math.abs(p.forward)):0; // without a push off the kerb
    p.bob=mix(p.bob,clamp(p.speed*.49),1-Math.exp(-7*dt));
    p.tilt=mix(p.tilt,-this.lean*RAD*.42,1-Math.exp(-8*dt));
    this.settleView(dt);
    return moved
  }
  // Its rider flies the drone. It stands where it is and idles.
  wait(dt){this.engine.update({},dt)}
  // From the seat. The motorcycle leans about its own length, whichever way the rider looks.
  view(cam,still,zoom){
    if(!this.outside)this.look=clamp(this.look,-150,150);
    const p=this.player,s=p.state,look=this.look*RAD,lean=still?0:p.tilt,fast=Math.max(0,p.speed-26);
    const bob=still?0:.003*Math.cos(this.road*Math.PI/.89*.76)*p.bob-this.low;
    cam.position.set(s.x,p.eye+bob,s.z);
    cam.rotation.set(s.pitch*RAD+lean*Math.sin(look),-s.yaw*RAD-look,lean*Math.cos(look),'YXZ');
    const fov=(cam.aspect<.9?77:cam.aspect>2.1?59:64)+5+(still?0:clamp(p.speed-4,0,22)*.45+5*(1-Math.exp(-fast/30)));
    cam.fov=2*Math.atan(Math.tan(fov*RAD/2)/zoom)/RAD;
    cam.near=.065+clamp(zoom-1,0,7)*.024;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
  }
  // Once per frame, from the keys or the touch stick.
  begin(front,turn,boost,dt){
    const {cornering,lean,braking}=this.bike;
    const p=this.player,s=p.state,v=p.forward;
    // A thumb that holds the stick to one side is rarely quite level. Near a stand that is no throttle.
    if(front>0&&front<.35*Math.abs(turn)&&Math.abs(v)<paddle+.3)front=0;
    const back=front<-.2;
    // Space brakes as hard as the tires allow, like S with Shift or a stick pulled past its rim.
    const hard=p.keys.has('Space')||back&&boost;
    this.street=this.net.find(s.x,s.z,s.yaw,s.foot,this.street)??this.street;
    this.limit=this.street?.mph??unposted;
    this.nearby=this.lookout();
    // How long the rider has been steering into the edge of the street, up to a second.
    this.press=clamp(this.press+(this.scraped?dt:-dt));this.scraped=false;
    // S brakes. Once the motorcycle stands, a second press walks it back.
    if(!back)this.reverse=false;
    else if(!this.back)this.reverse=p.speed<.1&&Math.abs(v)<1;
    this.back=back;
    this.held=Math.abs(turn)>.6&&Math.sign(turn)===this.side?this.held+dt:0;
    // The speed at which the turn began, or at which the throttle came back in it.
    if(!this.held||front<=.05||boost)this.into=Math.abs(v);
    this.side=Math.sign(turn);
    // How far the brakes are pulled, 0 to 1. A stick may ask for less than all of it.
    this.lever=hard?1:back?Math.min(clamp(-front*1.5-.2),Math.max(touch,this.lever+dt*(1-touch)/squeeze)):0;
    // aim is the speed to hold, or null for a shut throttle. stop is what S or Space ask of the brakes, m/s2.
    let aim=null;
    this.pace=this.glance=0;this.stop=null;this.slow=ease;
    if(this.reverse)aim=-walkBack;
    else if(hard){this.stop=braking*2;this.pace=-1}
    else if(back)this.stop=this.lever*braking;
    else if(front>.05){
      // W opens the throttle, and so does a stick pushed all the way up. Halfway holds the posted limit,
      // and less than that a part of it. In a fast bend the stick may point aside, as long as it is at its
      // rim. Shift, or a stick past its rim, keeps the throttle open in a street corner too.
      const pull=Math.min(1,front*2),bend=this.into>=town,eases=this.held>.35&&!bend;
      const open=front>.9||bend&&Math.hypot(front,turn)>.9;
      if(pull===1&&(boost||open&&!eases)){aim=Infinity;this.pace=1}
      else{
        aim=this.street?this.net.cruise(this.street,s.x,s.z,s.yaw):unposted*mph;
        // At 25 mph no motorcycle gets round a street corner. To turn round, it slows down further,
        // until it is on the smallest circle it has.
        if(this.held>.35)aim=Math.min(aim,this.held>2.5?about:cornering);
        aim*=pull;
        // Keep up with an aim that falls toward a sign or the end of the street.
        if(this.held>.35||aim<this.aim)this.slow=corner
      }
    }
    // With the nose against something, a rider who steers away from it goes round like that too, until
    // the way is clear. Then the throttle has it again.
    if(aim>0&&this.held>.8&&this.stuck>.8)this.loose=30;
    else if(aim===null&&!this.round||Math.abs(turn)<.3||hard||back)this.loose=0;
    this.round=(aim===null||this.loose>0)&&!hard&&!back&&Math.abs(turn)>.3&&Math.abs(v)<paddle+.3;
    if(this.round)aim=paddle*(this.way>0?1:-.6)*Math.min(1,Math.abs(turn)/.9);else{this.way=1;this.wedged=false}
    this.aim=aim;
    // A tire that brakes hard has less left for the bend. Nobody drags a knee round a street corner.
    const full=Math.min(lean[1],44+.5*Math.abs(p.forward));
    this.most=(lean[0]+(full-lean[0])*clamp((this.held-.6)*2))*(1-.3*clamp(2*this.lever-1));
    this.brake=mix(this.brake,clamp(this.grab/braking),1-Math.exp(-dt*20))
  }
  // The speed after a moment. Backward and out of it the rider pushes with the feet.
  drive(v,delta){
    if(this.reverse||this.aim<0||v<0){
      this.engine.turn(0,0,delta);this.engine.push(0);this.wish=this.grab=0;
      return v+clamp((this.aim??0)-v,-2*delta,2*delta)
    }
    // Looking ahead takes the longest. About sixty times a second is enough at any speed.
    if((this.glance-=delta)<0){this.safe=this.clear(v);this.glance=.016}
    // Where the way ends, the engine idles and its rider only pushes on, until there is a way again.
    if(this.stuck>.5&&this.aim>0){
      this.engine.turn(0,0,delta);this.engine.push(0);this.wish=this.grab=0;
      return Math.min(v+easy*delta,walkBack,this.safe)
    }
    const n=Math.ceil(delta/.004);
    for(let i=0;i<n;i++)v=this.step(v,this.safe,delta/n);
    return v
  }
  // What a bend leaves of the grip, 0 to 1.
  get left(){return Math.sqrt(Math.max(.2,1-(Math.tan(this.lean*RAD)/this.bike.side)**2))}
  // One small step: what the rider wants, what engine, tires and brakes give, what air and hill take.
  step(v,safe,dt){
    const {engine,left,bike:{braking,ride:b}}=this,heavy=b.mass+rider,weight=heavy*gravity,down=(b.down??0)*v*v;
    // Held by its own electronics at the top, it goes up through the gears and rolls on.
    this.topped=b.cap&&(v>b.cap-.3||this.topped&&v>b.cap-3);
    // The gears follow the brakes, but not when they only help to roll off. Right behind a car nobody
    // rides at high revs.
    const slows=this.grab/braking;
    engine.turn(v,slows>(this.stop?.1:.3)?-slows:this.stop||this.topped||safe<v+1.5?0:this.pace,dt);
    // Behind the screen with an open throttle, upright otherwise.
    this.tuck=mix(this.tuck,this.pace>0?1:0,1-Math.exp(-dt*4));
    const against=.5*density*mix(b.air[1],b.air[0],this.tuck)*v*v+weight*(b.roll[0]+b.roll[1]*v*v+this.grade);
    const mass=heavy+b.wheels+engine.inertia;
    // The rear tire pushes until it slides or the front wheel lifts. A bend takes its share of the grip.
    const lift=b.lift*(weight*b.front+.6*down)*b.base/b.height;
    const hold=b.grip*left*(weight*(1-b.front)+.4*down)/(1-b.grip*b.height/b.base);
    // want is for the throttle, firm for the brakes, both in m/s2. With no key the rider only shuts the
    // throttle, and brings it to a stand once it is slow.
    // Whatever is ahead comes first.
    const room=Math.min((safe-v)*12,safe<.6?-1.5:99);
    let want=-99,firm=99;
    if(this.aim===null)firm=v<4&&!this.stop?-1.2:99;
    else if(this.pace>0)want=b.cap?(b.cap-v)*2:99;
    else{
      const to=clamp((this.aim-v)*6,-this.slow,easy)-this.wish;
      firm=want=this.wish=Math.min(this.wish+clamp(to,-40*dt,14*dt),Math.max(room,-this.slow));
      // Well above the aim the throttle is shut, however much the air takes.
      if(want<.1-this.slow)want=-99
    }
    if(this.pace||this.aim===null)this.wish=0;
    want=Math.min(want,room);firm=Math.min(firm,room);
    const push=Math.min(engine.push(mass*want+against),lift,hold),free=(push-against)/mass;
    // The brakes add to what air, engine and hill take.
    if(this.stop)firm=Math.min(firm,free-this.stop);
    const grab=clamp(free-firm,0,Math.max(0,braking*left+Math.min(0,push)/mass));
    this.grab+=clamp(grab-this.grab,-braking*dt*8,braking*dt/b.brake[1]);
    return Math.max(0,v+(free-this.grab)*dt)
  }
  // It turns by leaning, and takes longer to tip into a bend the faster it goes. It comes up more
  // easily. In a street corner the bars do most of it.
  turning(turn,v,delta){
    const fast=Math.abs(v),{tight}=this.bike,rate=turn*turnRate(v,this.most,tight),[calm,quick]=this.bike.ride.tip;
    const more=(Math.atan(v*rate*RAD/gravity)/RAD-this.lean)*(1-Math.exp(-delta*16));
    const tip=delta*(more*this.lean<0?1.7:1)*(calm+(quick-calm)*Math.exp(-fast/25))/(1+(fast/90)**2);
    this.lean+=clamp(more,-tip,tip);
    this.bend=mix(rate,gravity*Math.tan(this.lean*RAD)/Math.max(fast,1)/RAD*Math.sign(v),clamp((fast-5)/10));
    return this.bend*delta
  }
  // The angle of the bars for everyone who sees them, in radians and positive to the left. In a bend it
  // is what the bend needs: less when the machine leans, hardly any when it is fast. At a stand the
  // bars follow the keys to the lock.
  steer(turn,dt){
    const {player:{forward:v},bike:{tight,size:{wheelbase,rake,lock}}}=this,fast=Math.abs(v);
    const bend=v?clamp(wheelbase*(this.bend||0)*RAD/v,-wheelbase/tight,wheelbase/tight):0;
    const need=Math.atan(bend*Math.cos(this.lean*RAD)/Math.cos(rake)),held=turn*lock*(this.aim<0||v<-.05?-1:1);
    this.bars=mix(this.bars,-clamp(mix(held,need,clamp(fast*2-.2)),-lock,lock),1-Math.exp(-9*dt))
  }
  // The speed from which the motorcycle can still stop for whatever is ahead, see ride-ahead.js.
  clear(v){return this.ahead.clear(v)}
  // For people and drivers: place, heading, speed, how far it reaches, and the distance of a point
  // from a motorcycle of usual width. far and way are the street it has to see ahead, on() finds a
  // place there. lead is how far ahead the street has to be complete.
  get body(){
    const {bike,ahead}=this,{nose,tail,half}=bike,{state:s,speed,forward,eye:y}=this.player,u=Math.sin(s.yaw*RAD),v=-Math.cos(s.yaw*RAD);
    return {x:s.x,y,z:s.z,u,v,speed,radius:Math.max(nose,tail)+.05,gap:(a,b)=>reach(bike,a*u+b*v,b*u-a*v)-half+.4,
      far:forward>12?ahead.far:0,way:ahead.way,on:(x,z)=>ahead.on(x,z,8),
      lead:[u,v].map(k=>k*Math.max(0,forward-21)*.9)}
  }
  // Why the motorcycle can't be at this spot, or null. If it ever stands off the street, any step
  // that leads back is fine. If someone is too close already, any step that is no closer to them is.
  onFrozenIce(x,z){
    const w=this.player.world;
    if(!w.lakeFrozen)return false;
    if(w.onWater(x,z))return true;
    // Allow smooth shore entry/exit between Lakeshore Path / Park Street / Terrace and frozen Lake Mendota.
    return z<16&&x>-1400&&x<240&&w.floor(x,z)<1.35&&!w.deck(x,z)
  }
  refuse(x,z,yaw){
    const {bike}=this,s=this.player.state;
    const off=this.onFrozenIce(x,z)?0:this.net.outside(x,z,yaw,s.foot);
    const curOff=this.onFrozenIce(s.x,s.z)?0:this.net.outside(s.x,s.z,s.yaw,s.foot);
    if(off>0&&!(off<curOff))return 'street';
    const u=Math.sin(yaw*RAD),w=-Math.cos(yaw*RAD),U=Math.sin(s.yaw*RAD),W=-Math.cos(s.yaw*RAD);
    for(const it of [...this.nearby.cars,...this.nearby.people]){
      const gap=spare(bike,it,x,z,u,w);
      if(gap<0&&gap<spare(bike,it,s.x,s.z,U,W)-1e-6)return it.half?'car':'person'
    }
    return null
  }
  // Where it is after a turn. It turns about the rear wheel, which follows the front one on a tighter
  // track. on is how far it has gone on from there.
  pivot(yaw,on=0){
    const {x,z,yaw:was}=this.player.state,half=this.bike.size.wheelbase/2,[a,b]=[was*RAD,yaw*RAD];
    return [x-half*Math.sin(a)+(half+on)*Math.sin(b),z+half*Math.cos(a)-(half+on)*Math.cos(b)]
  }
  // Whatever keeps it from being there, or null.
  bar(x,z,yaw){
    const {world:w,base}=this.player;
    return w.collide(x,z,bodyRadius)||(bridgeBlocked(x,z,bodyRadius,base)?'bridge':this.refuse(x,z,yaw))
  }
  // Is there room to go on round, forward or backward?
  free(way){
    const yaw=this.player.state.yaw+this.side*.3/this.bike.tight/RAD;
    return !this.bar(...this.pivot(yaw,way*.3),yaw)
  }
  // Turn, and push away from the kerb if a wheel meets it. Between a kerb and a wall, shuffle.
  swing(test,yaw){
    const s=this.player.state,{x,z}=s;
    // In town it does not turn further into the kerb beside it, which would only push it back, again and
    // again. Faster it runs into it, at a cost.
    if(this.player.speed>.5&&this.player.speed<8&&!this.round){
      const over=to=>this.net.outside(...this.pivot(to,.3),to,s.foot),most=over(yaw);
      if(most>0&&most>over(s.yaw))return false
    }
    const [X,Z]=this.pivot(yaw);
    yaw=(yaw%360+360)%360;
    if(test(X,Z,yaw)||test(x,z,yaw))return true;
    for(let n=0;n<(this.player.speed<1?17:1);n++){
      const d=n?n<9?.07:.2:0,a=n*Math.PI/4;
      const p=this.net.settle(x+d*Math.sin(a),z-d*Math.cos(a),yaw,s.foot,.35);
      if(p&&test(p.x,p.z,yaw))return true
    }
    return false
  }
  // Follow the kerb. The front wheel turns along it and the scrape costs speed.
  slide(test,u,v,delta){
    const p=this.player,s=p.state,{x,z}=s,step=Math.hypot(u-x,v-z),sign=Math.sign(p.forward)||1;
    const to=this.net.settle(u,v,s.yaw,s.foot,step+.001);
    if(!to)return false;
    const dx=to.x-x,dz=to.z-z,go=Math.hypot(dx,dz);
    const along=(dx*Math.sin(s.yaw*RAD)-dz*Math.cos(s.yaw*RAD))*sign;
    if(along<step*.05||!test(to.x,to.z))return false;
    const angle=wrap(Math.atan2(dx*sign,-dz*sign)-s.yaw*RAD);
    if(p.forward>0&&go>.0001)this.swing(test,s.yaw+clamp(angle/RAD*(1-Math.exp(-delta*7)),-150*delta,150*delta));
    // It is no rail: the faster and the steeper into it, the more speed it takes, over a moment.
    const rest=Math.max(0,Math.abs(p.forward)-this.scrub);
    this.scrub+=rest*(1-Math.exp(-delta*(7+.011*rest*rest)*Math.abs(Math.sin(angle))));
    return true
  }
  // Looking around never steers. The eyes return to the road after a moment of riding.
  lookAround(dx,dy){
    const s=this.player.state;
    // From outside they go all the way round the motorcycle, see third-person.js.
    this.look=this.outside?(this.look+dx+540)%360-180:clamp(this.look+dx,-150,150);
    s.pitch=clamp(s.pitch+dy,-60,this.outside?20:60);this.rest=0
  }
  // The road under the wheels, for all that shakes with it. From 45 mph on it shakes no faster, only
  // stronger. A picture could not follow.
  get road(){return this.player.distance-this.over}
  // How far the head goes down behind the screen, in meters: with an open throttle at speed.
  get low(){return .045*this.tuck*clamp((this.player.speed-30)/25)}
  settleView(dt){
    const {state:s,keys,speed}=this.player;
    this.over+=Math.max(0,speed-20.2)*dt;
    this.rest=keys.has('PageUp')||keys.has('PageDown')?0:this.rest+dt;
    if(this.rest<(this.outside?3:1.2)||speed<2)return;
    const k=1-Math.exp(-dt*2.4);
    this.look=Math.abs(this.look)<.05?0:mix(this.look,0,k);
    s.pitch=mix(s.pitch,-4,k)
  }
  get viewYaw(){return (this.player.state.yaw+this.look+360)%360}
  // The nearest clear lane, away from people and from cars that are close or on their way there.
  // This is the only rule for getting on, and null means that the motorcycle stays away.
  berth(x,z,yaw){
    const w=this.player.world;
    if(w.lakeFrozen&&w.onWater(x,z)&&!w.collide(x,z,bodyRadius)){
      return {x,z,yaw:((yaw??0)%360+360)%360,foot:0,street:{mph:25}}
    }
    const {cars,people}=this.scan(),{nose,tail,half}=this.bike,clear=Math.max(nose,tail)+half+.55;
    return this.net.berth(x,z,yaw,(X,Z,angle)=>people.some(p=>Math.hypot(p.x-X,p.z-Z)<clear)||cars.some(c=>{
      const f=(X-c.x)*c.dx+(Z-c.z)*c.dz,o=Math.abs((Z-c.z)*c.dx-(X-c.x)*c.dz);
      return room(this.bike,c,X,Z,Math.sin(angle*RAD),-Math.cos(angle*RAD))<2||f>0&&f<c.half+3+c.speed*1.8&&o<c.width+1.2
    }))
  }
  // For the dash: the brakes from 0 to 1, and the limit in miles per hour.
  get values(){return {brake:this.brake,limit:this.limit}}
}
