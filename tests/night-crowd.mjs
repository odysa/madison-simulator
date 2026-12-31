// Outdoor crowd density adapts smoothly to outlook.night without affecting
// daytime behavior, paired conversations, collisions, or contact shadows.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {CampusLife} from '../src/life.js';
import {IndoorPeople} from '../src/indoor-people.js';
import {People,crowdPresence} from '../src/people.js';
import {conditions} from '../src/climate.js';
import {madisonDate} from '../src/madison-time.js';
import {PLACES} from '../src/places.js';

const data=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const campus=new Campus(JSON.parse(data('campus')),new Int16Array(data('height').buffer));
// Match the four Terrace tables used by guests() in life-promenade.js.
campus.terraceSeats=[
  {x:24.2,z:1.1,seats:[[24.2,.5,0],[24.8,1.1,1.5],[24.2,1.7,3.1]]},
  {x:45,z:5.2,seats:[[45,4.6,0],[45.6,5.2,1.5],[45,5.8,3.1]]},
  {x:35.6,z:12.8,seats:[[35.6,12.2,0],[36.2,12.8,1.5],[35.6,13.4,3.1]]},
  {x:43.9,z:25.2,seats:[[43.9,24.6,0],[44.5,25.2,1.5],[43.9,25.8,3.1]]}
];

function makeLight(night=0){
  return {
    solid:new T.ShaderMaterial(),
    u:{time:{value:0},climate:{value:new T.Vector4(0,night,0,0)}},
    sun:new T.Vector3(.654,.602,.458).normalize()
  }
}
function aimCamera(camera,place){
  const yaw=(place.yaw||0)*Math.PI/180;
  camera.position.set(place.x,campus.floor(place.x,place.z)+1.65,place.z);
  camera.rotation.set(0,-yaw,0,'YXZ');
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix()
}

test('campus-wide outdoor crowd density thins smoothly and deterministically at night',()=>{
  const allRoads=new Campus(JSON.parse(data('campus')),new Int16Array(data('height').buffer));
  allRoads.terraceSeats=campus.terraceSeats;
  allRoads.street.near=()=>allRoads.roads;
  const people=new People(new T.Scene(),allRoads,makeLight(0));
  const camera=new T.PerspectiveCamera(64,16/9,.065,11200);
  camera.position.set(100000,5,100000);
  camera.updateMatrixWorld(true);
  people.update(camera,0,.016,2);

  const walkers=[],cyclists=[];
  for(const path of people.routes)for(const a of path.agents)
    (a.ride?cyclists:walkers).push(a);
  const sitters=people.terrace.agents.filter(a=>a.seated);
  const standing=people.terrace.agents.filter(a=>!a.seated);

  assert.ok(walkers.length>1000&&cyclists.length>50&&sitters.length===6&&standing.length===2);

  // Daytime (night === 0): 100% active at full opacity.
  for(const a of [...walkers,...cyclists,...sitters,...standing])
    assert.equal(crowdPresence(a,0),1);

  // Dusk (night === 0.5): intermediate thinning, strictly monotonic per agent.
  const countAt=(list,n)=>list.filter(a=>crowdPresence(a,n)>0).length;
  const duskWalkers=countAt(walkers,.5)/walkers.length;
  const duskCyclists=countAt(cyclists,.5)/cyclists.length;
  const duskSitters=countAt(sitters,.5)/sitters.length;
  assert.ok(duskWalkers>.5&&duskWalkers<.8,duskWalkers);
  assert.ok(duskCyclists>.5&&duskCyclists<.8,duskCyclists);
  assert.ok(duskSitters>.3&&duskSitters<.9,duskSitters);

  // Full night (night === 1): crisp (0 or 1, never semi-transparent), ~25-32%
  // walkers/cyclists, ~15-20% outdoor sitters, and deterministic.
  const nightWalkers=countAt(walkers,1)/walkers.length;
  const nightCyclists=countAt(cyclists,1)/cyclists.length;
  const nightSitters=countAt(sitters,1)/sitters.length;
  assert.ok(nightWalkers>=.24&&nightWalkers<=.32,nightWalkers);
  assert.ok(nightCyclists>=.20&&nightCyclists<=.34,nightCyclists);
  assert.ok(nightSitters>=.15&&nightSitters<=.20,nightSitters);
  assert.equal(countAt(standing,1),0);

  for(const a of [...walkers,...cyclists,...sitters,...standing]){
    const atNight=crowdPresence(a,1);
    assert.ok(atNight===0||atNight===1,'Full night presence must be crisp');
    // Monotonically non-increasing as night deepens.
    let prev=1;
    for(const n of [.03,.2,.4,.6,.8,1]){
      const cur=crowdPresence(a,n);
      assert.ok(cur<=prev+1e-9,`Non-monotonic presence at night=${n}`);
      prev=cur
    }
  }

  // Paired Terrace conversationalists always leave and return together.
  const byTable=new Map();
  for(const s of sitters){
    const key=`${s.tableX},${s.tableZ}`;
    if(!byTable.has(key))byTable.set(key,[]);
    byTable.get(key).push(s)
  }
  for(const group of [standing,...byTable.values()]){
    if(group.length<2)continue;
    for(const n of [0,.2,.4,.5,.6,.8,1])
      assert.equal(crowdPresence(group[0],n),crowdPresence(group[1],n),'Paired guests split at night='+n)
  }
});

test('dynamic switching 0 -> 1 -> 0 updates active crowd, collisions, and shadows cleanly',()=>{
  const light=makeLight(0);
  const life=new CampusLife(new T.Scene(),campus,light);
  const {people}=life;
  const camera=new T.PerspectiveCamera(64,16/9,.065,11200);
  const terrace=PLACES.find(p=>p.id==='terrace');
  aimCamera(camera,terrace);

  const visibleOf=()=>[...people.active.entries()].filter(([,actor])=>actor.mesh.visible);
  const shadowCount=()=>people.shadows.g.drawRange.count/people.shadows.grid.indices;
  const tableShadowCount=()=>people.shadows.tables.g.drawRange.count/6;
  const closeSitters=list=>list.filter(([agent,actor])=>agent.seated&&
    Math.hypot(actor.mesh.position.x-camera.position.x,actor.mesh.position.z-camera.position.z)<23).length;

  // 1. Daytime (morning): full Terrace crowd.
  const now=madisonDate(2026,10,15,12);
  light.u.climate.value.y=conditions({season:'fall',weather:'clear',time:'morning'},now).night;
  assert.equal(light.u.climate.value.y,0);
  life.update(camera,10,.016,1);
  const dayVisible=visibleOf();
  const dayKeys=new Set(dayVisible.map(([agent])=>agent));
  const dayAround=life.around().people;
  assert.ok(dayVisible.length>=12,'Expected full daytime Terrace crowd, got '+dayVisible.length);
  assert.equal(dayAround.length,dayVisible.length);
  assert.equal(shadowCount(),dayVisible.length);
  assert.equal(tableShadowCount(),closeSitters(dayVisible));
  assert.ok(tableShadowCount()>=3,'Expected daytime Terrace table shadows');

  // 2. Switch dynamically to Night (night = 1): immediate drop, zero ghost
  // collisions or stray shadows.
  light.u.climate.value.y=conditions({season:'fall',weather:'clear',time:'night'},now).night;
  assert.equal(light.u.climate.value.y,1);
  life.update(camera,10.016,.016,1);
  const nightVisible=visibleOf();
  const nightAround=life.around().people;
  assert.ok(nightVisible.length>=1&&nightVisible.length<=Math.ceil(dayVisible.length*.4),
    `Expected late-night crowd 1..${Math.ceil(dayVisible.length*.4)}, got ${nightVisible.length}`);
  assert.equal(nightAround.length,nightVisible.length,'No ghost collisions after switching to night');
  assert.equal(shadowCount(),nightVisible.length,'No stray ground shadows after switching to night');
  assert.equal(tableShadowCount(),closeSitters(nightVisible),'Table shadows match visible night sitters');
  assert.ok(tableShadowCount()<=1,'At most one late-night Terrace sitter shadow');
  for(const [agent,actor] of people.active){
    if(!actor.mesh.visible)assert.equal(agent.slide||0,0,'Cleared slide state on hidden agent')
  }

  // After the 1.9s grace window, hidden actors are disposed from active map.
  life.update(camera,12.5,.016,1);
  assert.equal(people.active.size,visibleOf().length,'Hidden actors disposed after grace period');

  // 3. Switch dynamically back to Day (night = 0): full daytime crowd restored.
  light.u.climate.value.y=0;
  life.update(camera,10,.016,1);
  const restored=visibleOf();
  const restoredKeys=new Set(restored.map(([agent])=>agent));
  assert.deepEqual(restoredKeys,dayKeys,'Restored exact same daytime crowd');
  assert.equal(life.around().people.length,restored.length);
  assert.equal(shadowCount(),restored.length);
  assert.equal(tableShadowCount(),closeSitters(restored))
});

test('indoor NPCs stay unaffected at night',()=>{
  const light=makeLight(1);
  const people=new People(new T.Scene(),campus,light);
  const room={
    floor:0,
    scene:new T.Scene(),
    seats:[{x:0,z:-5,y:.46,yaw:0,tableY:.76},{x:0,z:-3.8,y:.46,yaw:180,tableY:.76}],
    tables:[[0,1,6,10]],
    staff:[{x:2,z:-5,y:0,yaw:180,tableY:.9}],
    attendants:[7]
  };
  const indoor=new IndoorPeople(room,people);
  const camera=new T.PerspectiveCamera(64,16/9,.065,100);
  camera.position.set(0,1.65,0);
  camera.lookAt(0,1,-5);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  indoor.tick(1,.016,camera,1);
  assert.equal(indoor.cast.length,3);
  for(const entry of indoor.cast)assert.equal(entry.actor?.mesh.visible,true);
  indoor.dispose()
});
