import assert from 'node:assert/strict';
import {weatherAt,weatherPosition,advanceClimate,profiles} from '../src/climate.js';
import {voices,lakeLevel,panAt,perch} from '../src/soundscape.js';

for(const [i,p] of profiles.entries()){
  assert.equal(weatherPosition(p.id),i);
  assert.deepEqual(weatherAt(p.id),weatherAt(i))
}
assert.equal(weatherAt(5.5).rain,.5);
assert.equal(weatherAt(5.5).snow,.17);
assert.equal(weatherAt('variable',90).fog,.007);
const game={settings:{weather:'sunny'},time:12};
advanceClimate(game,0);
game.settings.weather='snow';
advanceClimate(game,.2);
assert(game.climate.snow>0&&game.climate.snow<.5);
assert.equal(game.climate.rain,0);
advanceClimate(game,5);
assert(game.climate.snow>.999);
const s={x:41.15,z:30.75,yaw:0},lake=[[-200,0,200,0,200,-200,-200,-200]];
assert(voices(s,12).level>.3);
assert.equal(voices(s,23).level,0);
assert.equal(voices({x:1400,z:0},12).level,0);
assert(panAt(s,50,30)>0&&panAt(s,50,30,180)<0);
const bank={x:0,z:1};
assert.equal(lakeLevel(lake,bank,false,3,0),0);
assert.equal(lakeLevel(lake,bank,false,7,Math.PI),0);
assert(lakeLevel(lake,bank,false,7,0)>.4);
assert.equal(lakeLevel(lake,s,false,10,0),0);
assert.deepEqual(perch({near:()=>[[0,0,2],[8,0,7],[0,64,22]]},bank),[8,0,7]);
console.log('Weather blending, daylight, directional sound, tree spacing and sheltered water passed')
