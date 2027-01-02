// Replay the mapped bike trail with the real collision grid at 60 Hz.
// Follow the open Terrace aisle and ride through and around Hasler Lab.
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Player} from '../src/player.js';
import {Street} from '../src/street.js';
import {Roadside} from '../src/roadside.js';
import {AlumniPark} from '../src/alumni-park.js';
import {Terrace} from '../src/terrace.js';
import {terraceRoute} from '../src/life-promenade.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{}};
new Terrace(scene,w,light);
new Street(scene,w,light);
new AlumniPark(scene,w,light);
new Roadside(scene,w,light);

const roads=w.roads.filter(r=>r[3]==='Howard Temin Lakeshore Path');
const covered=new Set();
function part(start,kind){
  const road=roads.find(([k,,,,p])=>p[0]===start&&(kind===undefined||kind===k));
  assert(road,'missing section at '+start);
  covered.add(road);
  const p=start===145.8?terraceRoute(road[4]):road[4];
  return Array.from({length:p.length/2},(_,i)=>p.slice(i*2,i*2+2))
}
function route(inland){
  const east=part(145.8);
  // Bridge the gap in the map under the lab or turn south before it.
  const fork=east.findIndex(([x])=>x===-197.9);
  assert(fork>0);
  const branch=inland?[...east.slice(0,fork+1),...part(-197.2)]:
    [...east,...part(-279.6,0).reverse()];
  const kind=inland?0:4;
  return [...part(207.6),...branch,...part(-279.6,4),...part(-1231.7),
    ...part(-1731.1),...part(-1741.7),...part(-1752.1,kind),...part(-2045.4),
    ...part(-2069.1,kind),...part(-3002.3).reverse()]
}
function ride([[x,z],...waypoints]){
  const state={mode:'bike'},player=new Player(w,state,{step(){},ring(){}},()=>{});
  player.relocate({x,z,yaw:0,pitch:0});
  player.keys.add('KeyW');
  let metres=0,ticks=0,maxStep=0;
  assert.equal(state.x,x);
  assert.equal(state.z,z);
  for(const [u,v] of waypoints){
    let budget=1600;
    while(Math.hypot(u-state.x,v-state.z)>.1){
      assert(--budget>0,'blocked at '+[state.x,state.z]+' toward '+[u,v]);
      state.yaw=Math.atan2(u-state.x,state.z-v)*180/Math.PI;
      const {x,z,foot}=state;
      player.tick(1/60);
      ticks++;
      metres+=Math.hypot(x-state.x,z-state.z);
      const step=Math.abs(state.foot-foot);
      if(!(step<.016))assert.fail('vertical step '+step+' m at '+[x,z]);
      maxStep=Math.max(maxStep,step)
    }
  }
  assert(metres>3800,'short ride '+metres);
  console.log({metres,ticks,maxStep})
}
for(const inland of [false,true]){
  w.setPiers(!inland);
  const path=route(inland);
  ride(path);
  ride(path.reverse())
}
assert.equal(covered.size,roads.length);
