// Movements for the offline reel. A clock independent of capture rate
// lets the three-frame preview use the same wind, rudder and lure flight.
import {random,clamp} from '../src/geo.js';
import {updateSailing} from '../src/sailing-scene.js';
import {AnglerLog} from '../src/fishing-catch.js';
import {FishingLine} from '../src/fishing-sim.js';
import {FishingView} from '../src/fishing-view.js';
import {castLane} from '../src/fishing-water.js';

const hz=120,dt=1/hz;
function ease(start,end,t){
  const u=clamp((t-start)/(end-start));
  return u*u*(3-2*u)
}

// Get up to speed before the first frame. Turn under load and hike out
// against the heel while looking back toward the Terrace and Red Gym.
function sail(g,shot){
  const {player:p,state:s,weather}=g,rig=p.sail;
  const chase=shot.id==='sail';
  if(rig.chase!==chase)rig.camera();
  rig.go();
  if(!g.sailWake)updateSailing(g,false);
  g.sailWake.reset(weather.wake);
  return (k,time)=>{
    const t=(k+1)*dt-shot.offset;
    const turn=ease(-.29,.48,t)*(1-ease(1.62,2.59,t));
    p.pad[0]=(chase?.167:.113)*turn;
    if(t>.42&&t<2.1)p.keys.add('ShiftLeft');
    else p.keys.delete('ShiftLeft');
    p.tick(dt);
    const u=.43*clamp(t/shot.seconds)+.57*ease(-.12,2.67,t);
    const bearing=chase?160.15+16.65*u:s.yaw+6.1-4.4*u;
    const tilt=chase?-9.84-1.13*u:-13.4+4.9*u;
    p.turnView(bearing-rig.viewYaw,tilt-s.pitch);
    g.sailWake.update(weather.wake,s,time)
  }
}

// Use the same press, release and strike rules as a real cast. Replaying
// the retrieve from the beginning preserves the fish size, leap and lift.
function fish(g,shot){
  const {fishing:angler,state:s,player:p,world}=g;
  const lane=castLane(world,s);
  if(!lane)throw Error('No open lane at Goodspeed');
  const f=angler.line=new FishingLine(world,{
    random:random(shot.seed),log:new AnglerLog(null),notify:angler.line.notify
  });
  const view=angler.display??=new FishingView(g);
  view.hide();
  f.late=shot.late;
  f.select('spoon');f.ready(lane);
  return k=>{
    if(k===15)f.press();
    if(k===47)f.release();
    if(f.phase==='retrieve'){
      const pull=f.age>.125&&f.age%3.23<1.94;
      if(pull&&!f.held)f.press();
      if(!pull&&f.held)f.release()
    }else if(f.phase==='strike'&&f.age>.27){f.release();f.press()}
    else if(f.hooked){
      if(f.tension>.764)f.release();
      if(f.tension<.466&&!f.held)f.press()
    }
    f.tick(dt,angler.fleet);
    view.wake.update(f,g.canvas.height,false);
    // Follow the lure, then leave the jumping fish to the left of the
    // reel. All drag angles fit the angler's normal range of motion.
    const t=f.clock;
    const yaw=lane.yaw+7.4*ease(.47,2.55,t)+11.7*ease(14,17,t)-10.7*ease(18.06,20.59,t);
    const pitch=-8+4.1*ease(.1,.82,t)-6.9*ease(.88,2.44,t)
      -14.7*ease(14.72,17.6,t)+19.3*ease(19.48,20.89,t);
    p.turnView(yaw-s.yaw,pitch-s.pitch)
  }
}

export function stage(g,shot){
  const {state:s,player:p,camera}=g;
  const [x,z,yaw,pitch]=shot.start,t0=shot.time-shot.offset;
  s.mode=shot.mode;
  p.sail.time=t0;
  g.relocate({x,z,yaw,pitch});
  if(Math.hypot(s.x-x,s.z-z)>.01)throw Error('Blocked starting point for '+shot.id);
  g.time=t0;
  p.camera(camera,false);
  g.lake.update(t0,camera);
  const step=s.mode==='sail'?sail(g,shot):fish(g,shot);
  let tick=0;
  const advance=seconds=>{
    const end=Math.round((seconds+shot.offset)*hz);
    while(tick<end){
      const now=t0+(tick+1)*dt;
      if(tick%8===0)g.lake.update(now,camera);
      step(tick++,now)
    }
  };
  advance(0);
  g.time=shot.time;
  return advance
}

// The audio pass reads these values at their actual presentation times.
export function tackle({player,state,fishing}){
  if(state.mode==='sail'){
    const s=player.sail;
    return {...s.pose(),viewYaw:s.viewYaw,depth:s.depth,distance:0,force:0,
      clock:0,spool:0,reeling:0,tension:0,hooked:false}
  }
  const f=fishing.line;
  return {load:0,phase:f.phase,clock:f.clock,age:f.age,distance:f.distance,depth:f.depth,
    force:f.force,spool:f.spool,reeling:f.reeling,tension:f.tension,hooked:f.hooked,
    jump:f.jump,lure:f.lure.id,fish:f.fish?.species.id,mm:f.fish?.mm}
}
