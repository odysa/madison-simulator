import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {Player} from '../src/player.js';
import {shots,begin,move} from './reel-path.mjs';
import {waterline,seats} from '../src/waterfront.js';
import * as T from 'three';

const asset=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=asset('height');
const world=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{}};
new Terrace(scene,world,light);
new Street(scene,world,light);
const state={},player=new Player(world,state,{step(){}},()=>{});
const fps=Number(process.env.FPS)||24;
for(const shot of shots){
  const start=begin(player,shot);player.relocate(start);
  const marks=new Set();
  let min=Infinity,max=0;
  for(let i=0;i<Math.round(shot.seconds*fps);i++){
    const len=move(player,shot,i,fps);
    if(i>=fps){min=Math.min(min,len*fps);max=Math.max(max,len*fps)}
    if(shot.id==='stairs')marks.add(+state.foot.toFixed(3));
  }
  const {x,z,yaw,pitch}=state;
  console.log(shot.id,...[x,z,yaw,pitch,state.foot,player.distance,min,max].map(v=>v.toFixed(3)),[...marks]);
  if(shot.id==='stairs'){
    console.log('Water clearance',(z-waterline(x)).toFixed(3));
    assert.deepEqual(Array.from(marks).slice(-3),[...seats].reverse())
  }
  assert.equal(start.x,shot.start[0]);
  assert.ok(min>=shot.speed*.938,shot.id+' obstructed');
}
