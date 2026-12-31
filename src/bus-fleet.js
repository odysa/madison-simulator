// The buses around the visitor. All buses of Madison follow the stored day
// by Madison's clock. The ones within 250 m react to people, cars and each
// other, and are drawn. The stop signs and the card at a stop belong to them.
import * as T from 'three';
import {roughly,readPlan} from './bus-plan.js';
import {BusClock,dayKind} from './bus-clock.js';
import {network} from './bus-net.js';
import {overlap,stand} from './bus-chassis.js';
import {tuneSignals} from './road-controls.js';
import {BEHIND,Bus,drive,meet,untie} from './bus-driver.js';
import {upperLevel} from './overpasses.js';
import {Coaches} from './bus-body.js';
import {StopPoles} from './bus-stops.js';
import {StopCard} from './bus-board.js';
import {unpack,clamp} from './geo.js';

const NEAR=250,GONE=270,UNSEEN=200,STEP=.1,SLOWLY=60,PATIENCE=180;
const SIGHT=[130,190,230],WHEEL=.48; // how far one sees them, by quality
const words=b=>JSON.parse(new TextDecoder().decode(b));
const far=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Two buses cannot stand there at once, unless one is on a bridge.
const crowded=(a,b)=>overlap(a,b)>-.5&&a.line.raised(a.s)===b.line.raised(b.s);

export class Buses{
  constructor(traffic,{clock=new BusClock(),read=unpack}={}){
    this.traffic=traffic;this.world=traffic.world;this.clock=clock;this.read=read;
    this.near=[];this.spare=[];this.wins=new Map();this.duties=[];this.net=this.day=null;
    this.last={x:1e9,z:1e9};this.still=0;this.unseen=UNSEEN;this.late=new Set()
  }
  // Lines and times once, then the stored day of today. If a file is missing
  // there are no buses, and all else goes on: the streets keep the stop poles
  // of the map. A pause tries again.
  async open(date){
    this.date=date;this.duties=[];
    try{
      let {net}=this;
      if(!net){
        this.asked??=this.clock.check?.()??true;
        const files=['bus-lines','bus-times'].map(n=>this.read(n));
        net=network(...(await Promise.all(files)).map(words))
      }
      const day=dayKind(date,net.calendar);
      const plan=readPlan(await this.read('bus-'+day.kind),net);
      if(this.date!==date)return;
      // only now: without a stored day the poles of the map stay
      if(!this.net){this.net=net;this.card=new StopCard(net)}
      this.day=day;this.clear();
      this.duties=plan.duties.filter(d=>!d.legs.some(l=>day.off.includes(l.route)))
    }catch(e){this.failed=true;console.warn('No buses: '+e.message)}
  }
  update(camera,time,dt,q,actors,walker=camera.position,moto){
    // whoever rides a bus has moved it already, ahead of the camera
    if(!dt||this.time!==time)this.step(time,dt,actors,walker,moto);
    this.draw(camera,q);this.card?.update(walker,this)
  }
  /** Moves the buses. walker: where the visitor is, if not at the camera,
   *  moto: the motorcycle under the visitor. */
  step(time,dt,actors,walker,moto){
    const {clock,traffic}=this;clock.tick(dt);this.time=time;
    const {second}=clock,jump=clock.jumped&&second!==this.second;this.second=second;
    // Lamps, cars and buses all read the same clock.
    tuneSignals(second-time);
    if(this.date!==clock.date||jump&&this.failed){this.failed=false;this.open(clock.date)}
    if(jump)this.clear();
    this.enter(second,walker,dt);
    const {near}=this,users=this.people(walker,dt,actors,moto);
    const cars=[...traffic.group.visible&&traffic.flow?.units||[],...this.van(dt),...this.driven];
    const waiting=this.still>1.5?this.me:null;
    const n=dt?Math.ceil(dt/STEP):0,h=dt/n;
    for(let i=1;i<=n;i++){
      const ago=dt-i*h;
      for(const b of near)b.look();
      for(const b of near){
        if(b.over)continue;
        for(const p of users)b.meets(p);
        for(const v of cars)b.follows(v)
      }
      for(let i=0;i<near.length;i++)for(let j=i+1;j<near.length;j++){
        const a=near[i],b=near[j];
        if((a.loose||b.loose)&&!a.over&&!b.over&&far(a,b)<140)meet(a,b,this.wins)
      }
      for(const b of near)if(b.stuck>3)untie(b);
      for(const b of near)if(!b.over)drive(b,second-ago,time-ago,h,waiting)
    }
    for(const b of near)this.fade(b,walker,dt);
    if(near.some(b=>b.gone))this.near=near.filter(b=>!b.gone||this.leave(b));
    for(const b of this.near){
      b.stand=stand(b,this.world,upperLevel,b.stand);b.y=b.stand.bodies[0].y;
      b.left=b.door>0&&b.line.stops.some(o=>o.left&&Math.abs(o.s-b.s)<30);
      for(const [i,o] of b.boxes.entries()){o.y=b.stand.bodies[i].y;o.speed=b.speed}
    }
  }
  /** The bodies that nobody can walk, ride or drive through. foot: only at
   *  this height, not on the bridge above or in the street below. */
  solid(foot){
    return this.near.filter(b=>!b.over&&b.alpha>.5).flatMap(b=>b.boxes)
      .filter(o=>foot===undefined||!(Math.abs(o.y-foot)>2.5))
  }
  /** What night-lights.js has to know: the front body, and the one with the
   *  tail lamps. */
  lamps(){
    return this.near.filter(b=>b.fade>.02&&b.skin).map(b=>({...b.boxes[0],bus:true,back:b.boxes.at(-1),
      ride:{z:b.fade},braking:b.braking,ridden:b.ridden}))
  }
  // The bus with the visitor in it stays. It only runs late now.
  clear(){
    const [kept]=this.near.filter(b=>b.ridden&&this.duties.includes(b.duty));
    for(const b of this.near)if(b!==kept)this.leave(b);
    if(kept)kept.loose=true;
    this.near=kept?[kept]:[];this.wins.clear();this.late.clear()
  }
  // Another bus gets its body: a new one would hold up the picture.
  leave(b){
    if(b.skin)this.spare.push(b.skin);b.skin=null;
    for(const key of this.wins.keys())
      if((key/4096|0)===b.id||key%4096===b.id)this.wins.delete(key)
  }
  // Buses that come within 250 m. A line is unfolded when its first bus does:
  // at most one in a frame.
  enter(second,at,dt){
    const known=new Set(this.near.map(b=>b.duty)),p={};let opened=false;
    for(const d of this.duties){
      if(d.begin>second)break;
      if(d.end<second||known.has(d)||!roughly(d,second,p)||far(p,at)>NEAR)continue;
      if(!p.line.x){if(opened)continue;opened=true}
      const b=new Bus(d,second);b.alpha=dt?0:1;
      // A late bus still stands there: come when it is gone, and slowly.
      if(this.near.some(o=>o.loose&&crowded(o,b))){this.late.add(d);continue}
      b.calm=this.late.delete(d)||second-d.begin<5;
      this.near.push(b);this.placed(b,at)
    }
  }
  // A bus has come to its place of the stored day. If a late one is still
  // there, that one goes to its own place too: both are out of sight.
  placed(b,at){
    b.fresh=true;
    for(const o of this.near)
      if(o!==b&&o.loose&&far(o,at)>this.unseen&&overlap(o,b)>-3&&o.toPlan(this.second))
        this.placed(o,at)
  }
  /** The visitor and the people of the game, as in the rules for cars: a
   *  drone above 3.55 m is in nobody's way. While it flies the visitor stands
   *  where the figure "You" is drawn. Someone in a car or a bus is in nobody's
   *  way: the vehicle is. */
  people(walker,dt,actors,moto){
    const {last,traffic}=this,{x,y,z}=moto??walker,list=[];
    let vx=0,vz=0;
    if(dt){
      vx=(x-last.x)/dt;vz=(z-last.z)/dt;Object.assign(last,{x,y,z});
      // faster is a jump on the map, but not on a motorcycle
      if(!(Math.hypot(vx,vz)<(moto?Math.max(30,1.3*moto.speed||0):13)))vx=vz=0
    }
    const others=traffic.others?.()??[];
    list.push(...others.filter(o=>!o.car));
    this.driven=[...new Set(others.map(o=>o.car))].filter(Boolean)
      .map(o=>({...o,speed:Math.max(0,o.speed)}));
    this.crowd??=this.traffic.group.parent?.children.find(o=>o.name==='People');
    let you=this.crowd?.children.find(o=>o.name==='You'&&o.visible)?.position;
    // the view from behind draws the visitor too
    if(you&&far(you,{x,z})<1&&y-you.y<3)you=null;
    if(traffic.aboard)this.me=null;
    else{
      if(you)list.push({x:you.x,y:you.y,z:you.z,vx:0,vz:0,radius:.59});
      if(!you||y-this.world.floor(x,z)<3.55)
        list.push({x,z,y:y-1.7,vx,vz,radius:moto?moto.radius??1.1:.59});
      this.me=you?{x:you.x,y:you.y+1.7,z:you.z}:moto?null:walker
    }
    this.still=you||vx*vx+vz*vz<.4?this.still+dt:0;
    for(const [agent,{mesh}] of actors){
      if(!mesh.visible||agent.seated)continue;
      const {x,y,z}=mesh.position,v=agent.idle?0:agent.speed,a=mesh.rotation.y;
      list.push({x,y,z,vx:v*Math.sin(a),vz:v*Math.cos(a),radius:agent.ride?.81:.45})
    }
    return list
  }
  // The Hot Dog Mobile, whoever drives it: for a bus it is one more car.
  van(dt){
    const o=this.truck??=this.traffic.group.parent?.children
      .find(o=>o.name==='Hotdog mobile');
    if(!o)return [];
    const {x,z}=o.position,a=o.rotation.y,was=this.parked,speed=was&&dt?
      Math.hypot(x-was.x,z-was.z)/dt:0;
    return [this.parked={x,z,dx:-Math.sin(a),dz:-Math.cos(a),width:1.1,
      speed:speed<20?speed:0}]
  }
  // Nothing appears or goes in sight at once, also not at the edge of the map
  // where all buses begin and end.
  fade(b,at,dt){
    const away=far(b,at),{duty}=b,{second}=this,kept=b.ridden||b.hold;
    if(kept)b.quit=false;
    if(b.over||b.quit){
      b.alpha-=dt/(away<SLOWLY?4:.6);
      if(b.alpha>0)return;
      if(b.over||!b.toPlan(second))b.gone=true;
      else if(this.near.some(o=>o!==b&&crowded(o,b))){b.gone=true;this.late.add(duty)}
      else{b.calm=true;this.placed(b,at)}
      b.quit=false;b.alpha=0;return
    }
    b.alpha=Math.min(1,b.alpha+dt/(b.calm&&away<SLOWLY?4:.4));
    if(away>GONE&&(!b.loose||far(roughly(duty,second)??b,at)>GONE))b.gone=true;
    else if(b.loose&&away>this.unseen&&far(roughly(duty,second)??b,at)>this.unseen){
      if(b.toPlan(second))this.placed(b,at);else b.gone=true
    }
    // Held up for much longer than anybody was in its way: start again, and
    // in sight only when it does not get on. Nobody holds a bus for ever.
    else if(b.late-Math.min(b.debt,PATIENCE)>90&&!kept&&
      (away>SLOWLY||b.stuck>60||b.debt>PATIENCE))b.quit=true
  }
  /** Cars see a bus as one more vehicle in each lane that it touches, and
   *  its way for the next seconds as another one. `past`: cars that are in
   *  this way already or can no longer stop before it. They drive on.
   *  Called when all cars have their places, before they move. */
  share(flow,time){
    const cars=flow.units,p={};
    const reset=!this.shared||time<this.shared||time>this.shared+2;this.shared=time;
    for(const l of flow.lanes)l.units=l.units.filter(v=>!v.guest);
    for(const b of this.near){
      if(b.over)continue;
      const f=b.s+b.kind.front,light=b.line.lights.findLast(o=>o.s<f+1),W=b.way;
      // a bus that still waits at the line has not entered the junction
      if(light!==b.behind||light&&f<light.s+.5){b.behind=light;b.entered=time}
      const spots=[],way=[],waits=b.speed<.1&&b.why&&b.why!=='car';
      for(let i=0;i<b.discs;i+=2)spots.push(b.disc[i],b.disc[i+1],0);
      const ahead=waits?0:Math.min(b.clear,clamp(4.5*b.speed,16,36));
      for(let k=BEHIND+1;(k-BEHIND)*2-b.off<=ahead;k++)
        way.push(W[k*3],W[k*3+1],W[k*3+2]);
      for(const l of flow.lanes)for(const list of [spots,way]){
        let from=1e9,to=-1e9;
        for(let i=0;i<list.length;i+=3){
          const x=list[i],z=list[i+1],wide=list[i+2],s=l.project(x,z);
          if(s<0||s>l.length)continue;
          l.at(s,p);if(Math.hypot(p.x-x,p.z-z)>2.35+wide)continue;
          from=Math.min(from,s-wide);to=Math.max(to,s+wide)
        }
        if(to<from){if(list===way)b.told.delete(l);continue}
        const s=(from+to)/2,half=(to-from)/2+1.27,q=l.at(s);
        const speed=Math.max(0,b.speed*(q.dx*b.dx+q.dz*b.dz));
        let past=b.why==='car'&&b.stuck>3?[]:null;
        if(list===way){
          // every driver decides once; when both stand the car goes
          if(!b.told.has(l))b.told.set(l,new Map());
          const told=b.told.get(l),room=1.58+Math.min(4,.48*speed);
          past=l.units.filter(v=>{
            if(v.guest)return false;
            const d=s-half-v.s-v.half;if(d<0)return true;
            if(v===b.by&&b.stuck>3)told.set(v,2);
            else if(!told.has(v))told.set(v,Number(v.speed**2/6.24+room>d));
            return told.get(v)>(v.speed>.5?0:1)
          })
        }
        l.units.push({...q,lane:l,bus:true,guest:true,s,half,width:1.27,speed,past,
          entered:b.entered??-1e6,blocked:Infinity})
      }
    }
    // Cars start at fixed places, and buses come where the clock has them.
    if(reset||this.near.some(b=>b.fresh))for(const v of cars)this.part(v,cars);
    for(const b of this.near)b.fresh=false
  }
  // Moves a car away that stands in a bus.
  part(v,cars){
    const box={boxes:[v]},{lane}=v;
    if(!this.near.some(b=>overlap(b,box)>-.4))return;
    const free=s=>s>0&&s<lane.length&&lane.units.every(o=>o===v||Math.abs(o.s-s)>o.half+v.half+3)&&
      cars.every(o=>o===v||far(o,lane.at(s))>7);
    for(let d=6;d<lane.length;d+=4)for(const s of [v.s-d,v.s+d])if(free(s)){
      v.s=s;v.speed=0;lane.at(s,v);return
    }
  }
  draw(camera,q){
    const {traffic,world}=this,{light,group:{parent:scene}}=traffic;
    const {x,z}=camera.position,sight=SIGHT[q]??190,street=traffic.surface?.street;
    this.unseen=Math.max(UNSEEN,sight+5);
    if(this.net&&street)
      (this.poles??=new StopPoles(scene,world,light,street,this.net)).update(camera,q);
    if(!this.coaches){
      if(!this.near.length)return;
      const group=new T.Group();group.name='Buses';scene.add(group);
      this.coaches=new Coaches(group,light,world)
    }
    for(const b of this.near){
      // Nobody but its passenger sees a bus from the inside, or anybody one at
      // the end of its line. Right beside it, it is as solid as it looks.
      let fade=Math.min(b.alpha,clamp((sight-Math.hypot(b.x-x,b.z-z))/15));
      if(!b.ridden)for(const o of b.boxes)for(const p of [camera.position,this.last]){
        // A drone over its roof or a bridge above or below it is not inside.
        const u=p.x-o.x,v=p.z-o.z,up=p.y-b.y;
        if(up>3.6||up<-1)continue;
        const out=Math.max(Math.abs(u*o.dx+v*o.dz)-o.half,Math.abs(v*o.dx-u*o.dz)-o.width);
        fade=Math.min(fade,clamp((out+.13)*2.76))
      }
      b.fade=fade;if(fade<=0)continue;
      b.doors={right:b.left?0:b.door,left:b.left?b.door:0};
      b.sign=b.run;b.turn=b.distance/WHEEL%(2*Math.PI);
      b.skin??=this.body(b.kind);b.skin.pose(b)
    }
    this.coaches.update(camera,q)
  }
  body(kind){
    const i=this.spare.findIndex(o=>o.size===kind);
    if(i>=0)return this.spare.splice(i,1)[0];
    const o=this.coaches.createBody(kind);o.size=kind;return o
  }
}
