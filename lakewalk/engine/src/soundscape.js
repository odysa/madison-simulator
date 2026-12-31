import {RAD,clamp,dist,inPolygon,closest} from './geo.js';
import {academicDoors} from './directory-doors.js';

// East, south, audible radius and occupancy. No murmur at arbitrary facades.
const hubs=[
  [41.15,30.75,24,1], [1.15,62.56,16,.72], [25.48,60.01,16,.8], // Union
  [-104.43,41.04,11,.34], [121.19,106.77,14,.54], // Library and Red Gym
  ...[38953076,38856035,39201159,153060482,153660099,38855397,39201161,39201158]
    .map(id=>[...academicDoors[id].slice(0,2),14,.58])
];
export function panAt(s,x,z,look=0){
  const a=((s.yaw||0)+look)*RAD;
  return .85*((x-s.x)*Math.cos(a)+(z-s.z)*Math.sin(a))/Math.max(3,dist(x,z,s.x,s.z))
}
export function activity(hour){
  return clamp((hour-6)/3)*clamp((22-hour)/4)
}
export function voices(s,hour){
  let strength=0,x=0,z=0,weight=0;
  for(const [a,b,r,count] of hubs){
    const f=clamp(1-dist(a,b,s.x,s.z)/r);
    const w=count*f*f*(3-2*f);
    strength=Math.max(strength,w);
    weight+=w;x+=a*w;z+=b*w
  }
  return {level:.38*activity(hour)*strength,pan:weight?panAt(s,x/weight,z/weight):0,
    cutoff:1150+4100*strength}
}
// Only the upwind stretch of open lake contributes to shore wash.
export function lakeLevel(poly,s,afloat,speed,from){
  if(!(speed>3)||!Number.isFinite(from)||!poly?.[0])return 0;
  const bank=afloat?{...s,dist:0}:closest(poly[0],s.x,s.z,true);
  if(bank.dist>=16)return 0;
  let fetch=0;
  for(const d of [4,16,38,70,115]){
    if(!inPolygon(poly,bank.x+Math.sin(from)*d,bank.z-Math.cos(from)*d))break;
    fetch=d
  }
  return .51*clamp((speed-3)/3.6)*Math.sqrt(fetch/115)*(1-bank.dist/16)**2
}
export function perch(grid,s,previous){
  let pick,best=0;
  for(const t of grid.near(s.x,s.z,28)){
    const [x,z,h]=t;
    if(h<5||((Math.round(x*41)^Math.round(z*137))&7)!==0)continue;
    const score=(28-dist(x,z,s.x,s.z))*(t===previous?.28:1)*(.48+Math.random());
    if(score>best){best=score;pick=t}
  }
  return pick
}
const phrases=[[.06,2,.88],[1.5,1.87,.5],[3.55,1.82,.97],[6.53,1.98,.45]];
export function birds(mix,s,look){
  const a=mix.ctx,t=a.currentTime,c=mix.climate,h=mix.hour??12;
  const day=clamp((h-5)*1.5)*clamp(20-h)*(1-(mix.night||0));
  const level=mix.indoor?0:day*clamp(1-1.6*((c?.rain||0)+(c?.snow||0)));
  if(mix.bird){
    const {position:[x,z],gain,pan}=mix.bird;
    gain.gain.setTargetAtTime(level*clamp(1-dist(s.x,s.z,x,z)/32),t,.09);
    pan?.pan.setTargetAtTime(panAt(s,x,z,look),t,.09);
    return
  }
  if(!level||!mix.world.treesGrid||t<(mix.nextBird??1.5))return;
  mix.nextBird=t+2;
  const position=perch(mix.world.treesGrid,s,mix.lastTree);
  if(!position)return;
  if(!mix.buffers.perch){
    mix.loadingPerch??=mix.decode('perch').then(b=>{mix.buffers.perch=b}).catch(()=>{});
    return
  }
  const index=((mix.lastPhrase??-1)+1+Math.floor(Math.random()*3))%4;
  const [offset,len,amp]=phrases[index];
  mix.lastPhrase=index;mix.lastTree=position;
  mix.nextBird=t+(h<10?6:9)+Math.random()*8;
  const source=a.createBufferSource(),env=a.createGain(),gain=a.createGain(),pan=a.createStereoPanner?.();
  source.buffer=mix.buffers.perch;
  source.playbackRate.value=.93+.13*Math.random();
  const end=t+len/source.playbackRate.value;
  env.gain.setValueAtTime(0,t).linearRampToValueAtTime(amp,t+.06)
    .setValueAtTime(amp,end-.14).linearRampToValueAtTime(0,end);
  gain.gain.value=level*clamp(1-dist(s.x,s.z,position[0],position[1])/32);
  source.connect(env).connect(gain).connect(pan||mix.mix);
  if(pan){pan.pan.value=panAt(s,position[0],position[1],look);pan.connect(mix.mix)}
  mix.bird={position,gain,pan};
  source.onended=()=>{
    source.disconnect();env.disconnect();gain.disconnect();pan?.disconnect();mix.bird=null
  };
  source.start(t,offset,len)
}

// Wind through trees belongs to the nearby canopy. Combine softly, with
// an upper bound so a grove never gets louder just from overlapping loops.
export function canopyLevel(grid,s){
  if(!grid)return 0;
  let sum=0;
  for(const [x,z,h] of grid.near(s.x,s.z,22)){
    const a=clamp(1-dist(x,z,s.x,s.z)/22);
    sum+=a*a*(3-2*a)*clamp(h/13)
  }
  return 1-Math.exp(-.7*sum)
}

export function cycleLevels(speed,effort,ground,wet){
  const v=clamp(speed/9),moving=clamp((speed-.12)/1.35);
  const soft=ground==='grass',deck=ground==='boards';
  return {
    drive:moving*(.012+.027*clamp(effort))*(.56+.44*v),
    rate:.87+.21*v+.043*clamp(effort),
    roll:moving*(.021+.049*Math.sqrt(v))*(soft?.79:deck?1.12:1+.23*wet),
    cutoff:soft?560:deck?920:1050+1370*v+660*wet
  }
}
