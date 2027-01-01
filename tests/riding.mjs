// The real map with a motorcycle on it, and someone to steer. Shared by the riding tests.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,RAD,clamp,wrap} from '../src/geo.js';
import {Player} from '../src/player.js';
import {streets} from '../src/streets.js';

const load=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
export const w=new Campus(JSON.parse(load('campus')),new Int16Array(load('height').buffer)),net=streets(w);
export const notes=[];
export function rider(x,z,yaw,mode='moto',around,bike){
  const s={mode,bike,x:0,z:0,yaw:0,pitch:0,foot:0,speed:0},p=new Player(w,s,{step(){}},text=>notes.push(text));
  if(around)p.ride.around=around;
  p.relocate({x,z,yaw});
  // Most tests do not wait for the starter, see motorcycle-performance.mjs.
  p.ride.engine.running=true;p.ride.engine.reset();
  return [s,p]
}
// Stick is no key but a thumb that pushes the stick halfway up. That holds the posted limit.
const push=(p,keys)=>{
  p.keys.clear();for(const k of keys.split(' '))if(k&&k!=='Stick')p.keys.add(k);
  const up=keys.includes('Stick')?.55:0;
  if(up||p.thumb)p.pad=[p.pad[0],up];
  return p.thumb=up
};
export function hold(p,keys,seconds,each,dt=1/60){
  push(p,keys);
  for(let t=0;t<seconds;t+=dt){p.tick(dt);if(each?.(t)===false)break}
}
// The way straight on from a piece of street, in its right-hand lane.
export function course(s,way,length){
  const points=[];let d=0;
  while(d<length){
    const off=(s.way?0:s.half/2)*way,n=Math.ceil(s.length/4);
    for(let i=0;i<=n;i++){const f=(way>0?i:n-i)/n*s.length;points.push([s.a+s.u*f-s.v*off,s.b+s.v*f+s.u*off])}
    d+=s.length;
    const next=onward(s,way);
    if(!next)break;
    [s,way]=next
  }
  return points
}
export function onward(s,way,oneWay=true){
  let next=null,most=.5;
  for(const [p,end] of s.ends[way>0?1:0]){
    const q=end?-1:1,k=way*q*(s.u*p.u+s.v*p.v)+(p.name===s.name?.6:0)-(oneWay&&p.way&&p.way!==q?2:0);
    if(p!==s&&k>most){most=k;next=[p,q]}
  }
  return next
}
export const bearing=([[a,b],[c,d]])=>Math.atan2(c-a,b-d)/RAD;
// Ride at the limit, or with these keys, and steer along a line as a visitor would. Returns false at its end.
export function steer(p,line,run,dt,keys='Stick'){
  const s=p.state;
  while(run.i<line.length-1&&Math.hypot(line[run.i][0]-s.x,line[run.i][1]-s.z)<5+s.speed)run.i++;
  const [x,z]=line[run.i];
  // A thumb that goes far aside is at the rim. In a fast bend that would open the throttle.
  const up=push(p,keys),aside=up&&p.forward>13?.7:1;
  p.pad=[clamp(4*wrap(Math.atan2(x-s.x,s.z-z)-s.yaw*RAD),-aside,aside),up];
  p.tick(dt);
  return run.i<line.length-1
}
