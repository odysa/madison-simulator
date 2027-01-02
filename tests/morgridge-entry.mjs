// Exercise the actual door approach, including the height directly over the garden.
import assert from 'node:assert/strict';
import {VenuePlan} from '../src/venue-plan.js';
import {plan} from '../src/morgridge-plan.js';
import {extra} from '../src/morgridge-people.js';
import {freeChairs} from '../src/indoor-chair.js';
import {ground} from '../src/indoor-level.js';
import {resolveDestination} from '../src/destinations.js';
import {approach,findSite,entrance,stepOut,validateInterior} from '../src/indoor-sites.js';

const walk=new VenuePlan(plan),site=findSite('morgridge');
const room=validateInterior({...site,...walk.visit(),...extra({walk})});
assert.equal(entrance({...resolveDestination('uw-729'),foot:room.floor})?.i,0);
for(const [i,door] of site.entries.entries()){
  const action=entrance({...door,foot:room.floor});
  assert.equal(action?.site,site);
  assert.equal(action.i,i);
  const spot=approach(room,i);
  assert.equal(ground(room,spot),site.floor);
  assert(!room.blocked(spot.x,spot.z,.36,ground(room,spot)));
  assert.equal(stepOut(room,i).yaw,(door.yaw+180)%360)
}
const occupied=room.readers.length+room.tables.length*2;
assert.equal(freeChairs(room).length,room.seats.length-occupied);
console.log('Three entrances on the lobby floor and',freeChairs(room).length,'free seats')
