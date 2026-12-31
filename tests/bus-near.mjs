// What the tests of the buses share: the map, the lines, the stored days and
// a set of buses with a clock that the test turns.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {network} from '../src/bus-net.js';
import {readPlan} from '../src/bus-plan.js';
import {Buses} from '../src/bus-fleet.js';

export const load=n=>{
  const b=gunzipSync(readFileSync(new URL(`../public/world/${n}.gz`,import.meta.url)));
  return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
};
export const json=n=>JSON.parse(new TextDecoder().decode(load(n)));
export const world=new Campus(json('campus'),new Int16Array(load('height')));
export const net=network(json('bus-lines'),json('bus-times'));
const days=new Map();
export function duties(kind='class'){
  if(!days.has(kind))days.set(kind,readPlan(load('bus-'+kind),net).duties);
  return days.get(kind)
}
export const light={solid:new T.ShaderMaterial(),u:{},
  sun:new T.Vector3(.62,.64,.47).normalize()};
export class Clock{
  constructor(second){this.second=second;this.date='2027-01-20';this.jumped=true}
  tick(dt){if(dt){this.jumped=false;this.second+=dt}}
}
/** Buses at a second of a class day. traffic: with cars, or only the map. */
export function buses(second,traffic={world,group:{visible:false}},kind='class'){
  const b=new Buses(traffic,{clock:new Clock(second)});
  b.net=net;b.day={kind,off:[]};b.duties=duties(kind);b.date=b.clock.date;return b
}
/** The first bus after a second of the day that comes past metre s. */
export function next(l,s,from){
  let best=null;
  for(const d of duties())for(const g of d.legs)if(g.line===l&&!g.run.empty)
    for(let i=g.from+1;i<g.to;i++)if(g.s[i-1]<=s&&g.s[i]>=s&&g.t[i-1]>from&&!(g.t[i-1]>best?.t))
      best={t:g.t[i-1],d,g};
  return best
}
/** The visitor's eyes at a place. */
export const eyes=(x,z,up=1.7)=>({x,y:world.floor(x,z)+up,z});
export const dice=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
