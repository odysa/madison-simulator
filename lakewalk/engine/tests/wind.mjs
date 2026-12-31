import assert from 'node:assert/strict';
import {windAt,windUniforms,updateWind} from '../src/wind.js';
import {lakeWind} from '../src/sailing-rules.js';

const game={camera:{position:{x:41,z:30}},settings:{reduce:false},light:{u:windUniforms()}};
const air=game.light.u.plantWind.value;
const speeds=[];
for(let t=0;t<180;t++){
  game.time=t;
  updateWind(game);
  const w=game.wind;
  speeds.push(w.speed);
  assert.equal(w.speed,lakeWind(41,30,t).speed);
  assert(Math.abs(Math.hypot(w.x,w.z)-w.speed)<1e-8);
  assert(w.x>0&&w.z>0);
  assert(Math.abs(Math.hypot(air.x,air.y)-air.z)<1e-8);
  assert(Math.abs(w.speed-windAt(t,41.1,30.1).speed)<.02)
}
assert(Math.max(...speeds)-Math.min(...speeds)>1);
const prev=game.wind;
game.settings.reduce=true;
updateWind(game);
assert.equal(game.wind,prev);
assert.equal(air.length(),0);
assert(game.wind.speed>0);
assert.deepEqual(windAt(7),windAt(7,0,0));
console.log('Wind field, gusts, sailing direction, shared uniforms and motion preference passed.');
