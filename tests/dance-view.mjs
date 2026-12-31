// Exercise the actual landmark colliders and indoor circulation plans,
// then project the skinned bodies. This test does not need a GPU.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {People} from '../src/people.js';
import {CHARACTERS} from '../src/characters.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {DronePilot} from '../src/drone-pilot.js';
import {DANCES,DANCE_MS} from '../src/room-dance.js';
import {danceView,frameDance} from '../src/dance-view.js';
import {bridgeDeck,bridgeBlocked} from '../src/park-bridge.js';
import {findSite} from '../src/indoor-sites.js';
import {roomModel as tavern} from '../src/rathskeller-room.js';
import {collegeModel} from '../src/college-model.js';
import {roomModel as armory} from '../src/redgym-room.js';
import * as hall from '../src/rathskeller-plan.js';
import * as library from '../src/college-plan.js';
import * as gym from '../src/redgym-plan.js';
import {parts,position} from './visitor-skin.mjs';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const raw=load('visitors'),visitors=decodeVisitors(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
new Terrace(scene,world,light);new Street(scene,world,light);
const state={mode:'walk',pitch:-3},player={eye:0,hop:0},drone={flying:false},friends={gestures:{}};
const game={state,player,scene,world,light,drone,friends,thirdPerson:{active:false},life:{people:new People(scene,world,light)}};
const camera=new T.PerspectiveCamera(63,16/9,.065,1120);
const pilot=new DronePilot(game);
let clock=3500;
const original=globalThis.performance;
globalThis.performance={now:()=>clock};
globalThis.innerHeight=720;

function stand(p){
  Object.assign(state,{x:p.x,z:p.z,yaw:p.yaw,foot:p.y??game.interior?.floor??world.floor(p.x,p.z)});
  player.eye=state.foot+1.65
}
function verify(p){
  stand(p);
  const view=danceView(game);
  if(!view)return 0;
  const {interior}=game;
  assert(view.reach>=1.6&&view.reach<3.5);
  for(let i=1;i<=80;i++){
    const x=state.x+(view.x-state.x)*i/80,z=state.z+(view.z-state.z)*i/80;
    const hit=interior?interior.blocked(x,z,.11,state.foot):
      world.collide(x,z,.11,state.foot)||bridgeBlocked(x,z,.11,state.foot);
    assert(!hit,JSON.stringify({hit,state,view,x,z}))
  }
  return view.reach
}
const results={};
for(const p of PLACES)results[p.id]=verify(p);
console.log(results);
assert(PLACES.every(p=>results[p.id]>0));
// Looking straight across North Park bridge needs a side shot, clear of both rails.
const bridge={x:-54,z:251.45,yaw:8};
bridge.y=bridgeDeck(bridge.x,bridge.z);
assert(bridge.y>10&&verify(bridge)>2.4);

function gesture(kind='step',ms=1350){
  friends.gestures.pose={kind,started:clock-ms}
}
function draw(photo=false){
  const cut=pilot.camera(camera,photo);
  pilot.update(camera,clock*.001,.017,1);
  return cut
}
for(const [slug,model,plan] of [['union',tavern,hall],['college',collegeModel,library],['redgym',armory,gym]]){
  const stage=model().stage;
  const room=game.interior={...findSite(slug),scene:new T.Scene(),blocked:(...p)=>stage.blocked(...p),floorAt:plan.redGymFloor};
  const places=[plan.spawn,...plan.exits,...plan.counters||[],...room.arrivals||[]];
  if(slug==='redgym')places.push(gym.pose(-2,-19,0),gym.pose(3.5,-6.1,90,0,gym.floor+.565*2.51));
  const lengths=places.map(p=>verify(p));
  console.log(slug,lengths);
  assert(lengths[0]>0);
  stand(plan.spawn);
  gesture();assert(draw());
  assert(pilot.dancing&&pilot.head);
  assert(pilot.company.records.get('pilot').actor.mesh.parent===room.scene);
  assert(pilot.company.shadows.mesh.visible);
  const held=pilot.company;
  friends.gestures.pose=null;
  assert(draw());
  assert(!pilot.head&&held.records.size===0&&!held.shadows.mesh.visible);
  game.interior=null;draw();assert.equal(held.shadows.mesh.parent,null)
}
stand(PLACES[0]);
const sealed={scene:new T.Scene(),floor:state.foot,blocked:(x,z)=>Math.hypot(state.x-x,state.z-z)>.75};
game.interior=sealed;
gesture();
const before=camera.matrixWorld.clone();
draw();
assert(!pilot.dancing&&!pilot.head&&camera.matrixWorld.equals(before),'no room to place a camera');
game.interior=null;
friends.gestures.pose=null;
draw();

// Keep the avatar on the original foot position. Only the camera moves.
stand(PLACES[1]);
const saved={...state};
const path=danceView(game);
const spot=path=>new T.Vector3((state.x+path.x)*.5,state.foot,(state.z+path.z)*.5);
const visitor={mesh:{visible:true,position:spot(path)}};
game.life.people.active.set(-1,visitor);
assert.notEqual(danceView(game)?.angle,path.angle,'ignored a student in front of the camera');
game.life.people.active.delete(-1);
for(const {kind} of DANCES){
  gesture(kind,0);assert(draw());
  const view=pilot.shot;
  assert(pilot.dancing&&pilot.head&&pilot.company.records.has('pilot'));
  assert.deepEqual(state,saved);
  clock+=900;
  assert(!draw()&&pilot.shot===view,'recomputed a lens position mid-gesture');
  assert(pilot.head.clone().project(camera).z<1);
  clock+=DANCE_MS-900;
  assert(draw()&&!pilot.head&&!pilot.dancing,'did not restore first person');
  assert.equal(pilot.company.records.size,0)
}
gesture();draw();assert(draw(true)&&!pilot.head);
for(const [object,key,value] of [[player,'chair',{}],[player,'airborne',true],[game,'fishing',{busy:true}],
    [state,'mode','sail'],[state,'mode','kayak'],[state,'mode','bike'],[state,'mode','recumbent']]){
  const was=object[key];
  object[key]=value;gesture();
  assert(!draw()&&!pilot.head&&!pilot.dancing,'showed an overlapping avatar');
  object[key]=was
}
gesture();draw();
state.x+=38;assert(draw()&&!pilot.head,'kept an old shot after teleporting');
state.x=saved.x;
friends.gestures.pose=null;
drone.flying=true;Object.assign(drone,camera.position);
draw();
assert(pilot.head&&!pilot.dancing);
assert(pilot.company.records.get('pilot').actor.piloting);
camera.position.set(state.x,player.eye,state.z);
draw();assert(!pilot.head);
drone.flying=false;draw();
assert.equal(pilot.company.records.size,0);
assert.deepEqual(state,saved);

const limits={};
const tight={...game,interior:{floor:state.foot,blocked:(x,z)=>Math.hypot(state.x-x,state.z-z)>1.69}};
const fallback=danceView(tight);
assert(fallback&&fallback.reach<1.69);
for(const [aspect,height] of [[16/9,720],[390/844,844],[568/320,320]]){
  camera.aspect=aspect;innerHeight=height;
  const close=camera.clone();frameDance(close,fallback,height);
  assert(new T.Vector3(1,1,-1).unproject(close).distanceTo(close.position)<.161);
  let lo=1,hi=-1,wide=0;
  for(const {id} of CHARACTERS)for(const {kind} of DANCES){
    game.character=id;
    gesture(kind,0);
    draw();
    const actor=pilot.company.records.get('pilot').actor;
    // All fingers, soles and hair for the default profile, then a sample
    // from each of the other silhouettes over the same beat sequence.
    const ends=parts(actor,13,14,5,10,2).filter((_,i)=>id===CHARACTERS[0].id||i%11===0);
    for(let i=0;i<24;i++){
      clock+=197;draw();
      assert(pilot.head&&pilot.company.records.get('pilot').character===id);
      for(const index of ends){
        const v=position(actor,index,true),p=v.clone().project(camera);
        lo=Math.min(lo,p.y);hi=Math.max(hi,p.y);wide=Math.max(wide,Math.abs(p.x));
        const q=v.project(close);
        assert(Math.abs(q.x)<1&&Math.abs(q.y)<1,'clipped in a narrow aisle')
      }
    }
  }
  limits[height]={lo,hi,wide};
  assert(lo>-.94&&hi<.94&&wide<.93)
}
console.log('Skin NDC bounds',limits);
friends.gestures.pose=null;draw();
globalThis.performance=original;
console.log('Indoor and outdoor shots, drone and self transitions passed')
