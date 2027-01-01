// Engine, clutch and gearbox of the motorcycle. ride.js moves it with their push, and its sound and
// its dash follow them. The gearbox shifts by itself, as a rider would, so there is nothing to learn.
//   const engine=new Engine(bike);                  // bike from motorcycle-garage.js
//   engine.turn(speed,pace,dt);                     // a small step: gear, clutch, revs. m/s and s
//   engine.push(force);                             // open the throttle for this push of the rear
//                                                   // wheel, in N. Returns what comes of it
//   engine.update({speed,throttle,brake,pace},dt);  // both, where the speed is given
// pace is 0 in town, 1 with an open throttle and below 0 on the brakes, down to -1 for all they can do.
// To read: rpm, gear (0 neutral), load (0 shut to 1 wide open), clutch (0 open to 1 closed), cut (1
// while a shift cuts the spark), limiting, running (false while the starter turns), speed, and
// flap (1 open) in the silencer.
import {clamp,mix} from './geo.js';
import {growth} from './motorcycle-frame.js';

// Straight between the points of a table, level beyond its ends.
const at=(table,x)=>{
  let i=1;while(i<table.length-1&&x>table[i][0])i++;
  const [a,b]=table[i-1],[c,d]=table[i];
  return mix(b,d,clamp((x-a)/(c-a)))
};
// Seconds between two shifts in town, so that a steady speed never hunts between two gears.
const settle=.4;
// Seconds until a rider who opens the throttle also goes down a gear, until one who lets go of throttle
// or brakes goes up again, and that a foot needs for one gear down.
const roll=.4,relax=.7,click=.12;
// The first of these once a gear down has just turned out to be for nothing, until they stay on the throttle.
const patience=1.2;

export class Engine{
  constructor(bike){
    this.bike=bike;this.gears=bike.engine.ratios.length;this.up=[-1,...bike.engine.shift].map(v=>v/3.6);
    this.running=true;this.reset()
  }
  // Getting on: the starter turns for a second.
  start(){this.running=false;this.whirr=1;this.reset()}
  reset(){
    this.gear=this.load=this.clutch=this.cut=this.speed=this.open=0;
    this.slip=true;this.wanted=this.limiting=this.blip=false;
    this.gap=this.hold=this.since=this.rest=this.pull=this.time=this.opened=this.calm=0;this.done=-1;this.kick=-9;this.wait=roll;this.drive=1;
    this.rpm=this.turns=this.running?this.bike.engine.idle:0;this.flap=this.bike.engine.flap?0:1
  }
  // Revs in a gear while the clutch holds.
  revs(v,gear){return v*this.bike.perMeter[gear]/(1+growth*v*v)}
  // Turning the crank faster takes push, as if this much more weight had to move, in kg. The dyno
  // has already taken off what it takes in the gear of its run.
  get inertia(){
    const {bike:{engine:{ratios,inertia:[crank,dyno]},ride:{radius}},gear,speed:v}=this;
    return this.slip||!gear?0:crank*(ratios[gear-1]**2-ratios[dyno-1]**2)/(radius*(1+growth*v*v))**2
  }
  turn(speed,pace,dt){
    const {idle,clutch:[launch,ramp,bite],flap}=this.bike.engine,v=Math.abs(speed),last=this.speed;
    this.speed=v;this.pace=pace;this.dt=dt;this.time+=dt;
    if(!this.running){
      this.rpm=mix(this.rpm,300+40*Math.sin(this.time*25),1-Math.exp(-dt*12));
      if((this.whirr-=dt)>0)return;
      this.running=true
    }
    this.pull=mix(this.pull,clamp((v-last)/dt,-9,9),1-Math.exp(-dt*7));
    this.hold=Math.max(0,this.hold-dt);
    this.rest=v<.3&&!this.wanted?this.rest+dt:0;
    this.choose(v,last,pace,dt);
    // No drive while it shifts.
    const off=Math.min(this.gap,dt);this.gap-=off;if(off&&!this.gap)this.done=this.time;this.drive=1-off/dt;
    const geared=this.revs(v,this.gear),shifting=off>0;
    // Pulling away, the clutch slips at steady revs until the wheel has caught up.
    if(geared<idle*1.1&&!this.slip||!this.gear){this.slip=true;this.since=0}
    const held=pace>0?launch:idle*1.35+200;
    if(this.slip&&geared>=held)this.slip=false;
    this.since=this.slip&&this.wanted?this.since+dt:0;
    this.bite=!this.slip?1:this.since?Math.min(1,bite+(1-bite)*this.since/ramp):0;
    this.clutch=shifting&&!this.quiet?0:this.bite;
    this.turns=!this.slip?geared:this.since?held:Math.max(idle,geared);
    const lope=this.gear?0:14*Math.sin(this.time*6.3)+9*Math.sin(this.time*15.1);
    this.rpm=mix(this.rpm,this.turns+lope,1-Math.exp(-dt*(shifting?3/this.span:this.slip?12:60)));
    this.cut=shifting&&!this.blip?1:0;
    if(flap)this.flap=mix(this.flap,clamp((this.rpm-flap[0])/(flap[1]-flap[0])),1-Math.exp(-dt*9))
  }
  choose(v,last,pace,dt){
    const {gears,up,gear}=this,{best,redline}=this.bike.engine;
    if(this.rest>1.4||!gear&&this.rest){this.gear=0;return}
    // After a jump to a new speed, find the gear at once.
    if(!gear||v<.3||Math.abs(v-last)>2){
      let g=1;while(g<gears&&v>up[g])g++;
      if(g!==gear){this.gear=g;this.gap=this.hold=0}
      return
    }
    this.opened=pace>0?this.opened+dt:0;
    // Taps that hold a speed do not keep it from going up.
    this.calm=pace<0||this.opened>this.wait?0:pace?this.calm:this.calm+dt;
    if(this.gap)return;
    const revs=this.revs(v,gear),lower=this.revs(v,gear-1);
    if(pace>0){
      if(gear<gears&&revs>=best)this.shift(gear+1);
      // First with the gear that is in. Then down to where it pulls hardest, one after the other, but
      // into first only from low revs.
      else if(this.opened>this.wait&&gear>1&&lower<=best*(gear>2?.85:.56)){this.kick=this.time;this.wait=roll;this.shift(gear-1)}
      return
    }
    if(this.hold)return;
    const slow=gear>1&&v<up[gear-1]*.72;
    // On the brakes only down, the harder the earlier. First waits until it nearly stands.
    if(pace<0){if(slow||gear>2&&lower<redline*(.28-.22*pace))this.shift(gear-1);return}
    // Out of the highest revs, and up as it gets faster.
    const late=1+.6*clamp((this.pull-2.5)/3);
    if(gear<gears&&this.calm>relax&&(revs>.6*redline||(this.pull>-1.5||v>up[gear]*1.2)&&v>up[gear]*late)){if(this.time-this.kick<4)this.wait=patience;this.shift(gear+1)}
    else if(slow)this.shift(gear-1)
  }
  shift(gear){
    const {gap,quick}=this.bike.engine;
    // The clutch stays in for a second gear down right after the first.
    const down=gear<this.gear,more=down&&this.blip&&this.time-this.done<.05;
    this.blip=down;this.quiet=quick&&!down;
    this.gap=this.span=down?Math.max(click,gap*(more?.4:1)):gap;
    this.hold=this.pace<0?this.gap+.1:settle;this.gear=gear;this.slip=false
  }
  // What the rear wheel gets with a throttle wide open and shut, in N. Shut, the engine brakes.
  // Close to idle that ends, because the fuel comes back.
  get ends(){
    const {gear,gears,turns:n,bike:{engine:{idle,limiter,ratios,torque,shut,fuel:[,back],gearCut},ride:{radius}}}=this;
    const most=limiter[gear<gears?0:1],k=ratios[gear-1]/radius/(1+growth*this.speed**2);
    this.limiting=n>=most||this.limiting&&n>most*.985;
    const least=this.slip?0:-k*at(shut,n)*clamp((n-idle)/(back-idle));
    if(this.limiting)return [least,least];
    return [k*this.bite*at(torque,n)*(gearCut?.gears.includes(gear)?at(gearCut.share,n):1),least]
  }
  push(force){return this.give(force>0,(full,least)=>(force-least)/Math.max(1,full-least))}
  give(wanted,hand){
    this.wanted=wanted;
    if(!this.running||!this.gear){this.open=this.load=0;return 0}
    const {dt,pace,drive}=this,[full,least]=this.ends,to=clamp(hand(full,least));
    // The hand takes a moment, longer in town. It lets go for a shift.
    if(drive<1)this.open=pace>0?to:0;
    else this.open=clamp(to,this.open-dt/.06,this.open+dt/(pace>0?.08:.2));
    this.load=mix(this.load,drive===1||this.quiet?this.open:this.blip?.35:0,1-Math.exp(-dt*40));
    return mix(least,full,this.open)*drive
  }
  update({speed=0,throttle=0,brake=0,pace=0}={},dt=0){
    dt=Math.min(dt,.1);
    if(!dt)return this;
    const from=this.speed,to=Math.abs(speed),n=Math.abs(to-from)>2?1:Math.ceil(dt/.01);
    for(let i=1;i<=n;i++){
      this.turn(mix(from,to,i/n),brake>.7?-1:pace,dt/n);
      this.give(throttle>.03&&brake<=.2,()=>brake>.2?0:throttle)
    }
    return this
  }
}
