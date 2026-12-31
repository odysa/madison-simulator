// Run node tests/guide.mjs for a mixed-step tour, or add --all for every pair.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Campus, dist, wrap, RAD } from '../src/geo.js';
import { PLACES } from '../src/places.js';
import { Terrace } from '../src/terrace.js';
import { Street } from '../src/street.js';
import { Player } from '../src/player.js';
import { Guide } from '../src/guide.js';
import * as T from 'three';

// Load the real routing methods in Node without the canvas UI.
const loader=registerHooks({load(url,context,next) {
  if (url.endsWith('.css')) return {format:'module',source:'',shortCircuit:true};
  return next(url,context);
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const asset=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=asset('height');
const world=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{}};
new Terrace(scene,world,light);
new Street(scene,world,light);
const atlas=Object.assign(Object.create(Atlas.prototype),{world});
const state={mode:'walk',target:null};
let steps=0;
const player=new Player(world,state,{step(){steps++}},()=>{});
const guide=new Guide(player,atlas);
const all=process.argv.includes('--all');
const times=[.011,.03,.062,.139,.015,.217,.378,.016,.088,.032];
let trips=0,total=0,topYawRate=0;
function begin(a,b,mode) {
  state.mode=mode;
  player.relocate(a);
  state.target=b;
  const route=atlas.routeTo(b,state);
  assert(guide.start(),a.id+' to '+b.id+' failed to start');
  return route.distance;
}
function simulate(a,b,mode,change=false) {
  const label=a.id+' to '+b.id+' by '+mode;
  const length=begin(a,b,mode);
  let elapsed=0,moved=0,n=0;
  const before=steps;
  while (guide.active) {
    if (change && n===70) state.mode=state.mode==='walk'?'bike':'walk';
    const dt=times[n++%times.length],{x,z,yaw}=state;
    const delta=guide.tick(dt);
    moved+=delta;
    elapsed+=dt;
    if (change || n%17===0) atlas.follow(state);
    if (world.collide(state.x,state.z,state.mode==='recumbent'?.33:state.mode==='bike' ? .302 : .219)) throw Error(label+' hit an obstacle');
    if (!Number.isFinite(delta) || delta>dt*(state.mode==='recumbent'?13.4:state.mode==='bike'?6.52:2.23)+.00001) throw Error(label+' too fast');
    if (dist(x,z,state.x,state.z)>delta+.00001) throw Error(label+' jumped');
    if (elapsed>length*1.2+40) throw Error(label+' stalled');
    topYawRate=Math.max(topYawRate,Math.abs(wrap((state.yaw-yaw)*RAD)/RAD)/dt);
  }
  assert.equal(guide.reason,'arrived',label+' stopped by '+guide.reason+' near '+state.x+', '+state.z);
  assert(dist(state.x,state.z,b.x,b.z)<.015,label+' missed the viewpoint');
  assert(Math.abs(wrap((state.yaw-b.yaw)*RAD))<.001,label+' missed final heading');
  assert(Math.abs(state.pitch-b.pitch)<.001,label+' missed final pitch');
  assert.equal(state.speed,0);
  if (!change) assert.equal(steps>before,mode==='walk',label+' footstep mismatch');
  total+=moved;
  trips++;
}

assert.equal(guide.start(),false);
for (const mode of (process.env.TRAVEL||'walk bike recumbent').split(' ')) {
  for (let i=0;i<PLACES.length;i++) {
    const a=PLACES[i];
    const targets=all ? PLACES : [PLACES[(i+1)%PLACES.length]];
    for (const b of targets) if (a!==b) simulate(a,b,mode);
    if (all) console.log(mode,a.id,'complete');
  }
}
simulate(PLACES[0],PLACES[1],'walk',true);
assert(topYawRate<110,'Abrupt turn of '+topYawRate+' degrees per second');
begin(PLACES[1],PLACES[2],'bike');
player.keys.add('KeyW');
guide.stop();
assert(player.keys.has('KeyW'));
assert.equal(guide.tick(.2),0);
begin(PLACES[2],PLACES[1],'walk');
const start={...state};
player.world=Object.create(world);
player.world.collide=(x,z,r)=>dist(start.x,start.z,x,z)>2?'obstacle':world.collide(x,z,r);
for(let i=0;i<90 && guide.active;i++) guide.tick(.21);
assert.equal(guide.reason,'blocked');
assert(dist(start.x,start.z,state.x,state.z)<=2);
console.log({trips,meters:Math.round(total),steps,topYawRate});

