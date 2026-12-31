// Exercise the actual navigation probes in addition to verify-jump's parser.
// In particular, a valid kayak transfer can still silently change the yaw.
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {Campus} from '../../engine/src/geo.js';
const read=path=>readFileSync(new URL(path,import.meta.url));
const load=id=>gunzipSync(read('../../engine/public/world/'+id+'.gz'));
const data=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(data.buffer,data.byteOffset,data.length/2));
const points=JSON.parse(read('survey-points.json'));
for(const [key,[x,z,water]] of Object.entries(points)){
  if(!water){
    assert.equal(world.collide(x,z,.34),null,key+' blocked');
    continue;
  }
  const spot=world.findWater(x,z);
  assert(spot&&Math.hypot(spot.x-x,spot.z-z)<.01&&spot.yaw==null,key+' would move or turn');
}
console.log('Verified terrain and navigable water at',Object.keys(points).length,'survey points');
