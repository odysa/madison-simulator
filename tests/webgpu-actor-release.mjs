// Exercise actual avatar lifetimes without a browser or a graphics adapter.
// The engine may retain a draw per pass even after a mesh leaves the scene.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {makeStore} from './webgpu-release-driver.mjs';
import {decodeVisitors} from '../src/visitor-library.js';
import {People} from '../src/people.js';
import {Company} from '../src/room-avatars.js';
import {Angler} from '../src/room-angler.js';
import {Controller} from '../src/drone-controller.js';
import {HuntProps} from '../src/hunt-props.js';
import {SailingBoat} from '../src/sailing-boat.js';
import {StopPoles} from '../src/bus-stops.js';

const bytes=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0,terraceSeats:[]};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),lights=new T.EventDispatcher();
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
const game={scene,world,light,time:0,terrace:{paint:new T.ShaderMaterial(),depth:new T.ShaderMaterial()},
  life:{street:{surface:light.solid},people:new People(scene,world,light)}};
const store=makeStore(),passes=[{buildKey:0},{buildKey:1}];
function record(mesh){
  for(const pass of passes)store.get(mesh,mesh.material,scene,camera,lights,pass,null)
}
let disposed=0;
function watch(shared){
  shared.addEventListener('dispose',()=>{disposed++})
}
for(const paint of [light.solid,game.terrace.paint,game.terrace.depth])watch(paint);
const remaining={};
function check(name,active){
  const pending=[...store._renderObjects].filter(draw=>draw.object!==active);
  remaining[name]=pending.length;
  assert.equal(disposed,0,name+' disposed a shared resource');
  if(active)assert.equal(store._renderObjects.size-pending.length,passes.length,name+' lost live draws');
  // Isolate the next section when running against a previous revision.
  for(const draw of pending)draw.dispose()
}

const team=new Company(game,4);
const guest={id:1,name:'Visitor',seat:1};
const at={x:0,y:0,z:1,mode:'walk',interior:0,yaw:180,forward:0,side:0};
function pose(mode){
  team.begin();team.draw(guest,{...at,mode},Infinity,game.time+=.2,1/60,3,2);team.end();
  return team.records.get(guest.id)
}
guest.snack={kind:'bowl',bite:0};
const first=pose('walk').snack;
const sibling=new T.Mesh(first.mesh.geometry,first.mesh.material);
scene.add(sibling);record(sibling);
watch(sibling.geometry);watch(sibling.material);
const peerDraw=[...store._renderObjects];
for(let i=0;i<6;i++){
  guest.snack={kind:i%2?'beer':'bowl',bite:0};
  const {snack}=pose('walk');
  record(snack.mesh);
  if(i%2===0){
    guest.snack.bite=1;pose('walk');
    game.time+=.47;pose('walk');
    assert.ok(snack.tool?.visible,'eating spoon');
    record(snack.tool)
  }
  team.hide(guest.id);
  assert.equal(snack.mesh.parent,null);
  assert.ok(!snack.tool?.parent)
}
assert.ok(peerDraw.every(draw=>store._renderObjects.has(draw)),'sibling retains draws');
check('food',sibling);
sibling.removeFromParent();sibling.dispose();
delete guest.snack;

// Alternating riding modes recreates the peer's parts and keeps their
// geometries and material in the room-wide cache for other riders.
let firstWheel;
for(let i=0;i<4;i++){
  const {parts}=pose(i%2?'kayak':'recumbent');
  if(!i){firstWheel=parts.front.geometry;watch(firstWheel)}
  else if(i===2)assert.equal(parts.front.geometry,firstWheel);
  parts.root.children.forEach(record)
}
team.remove(guest.id);
check('rides');
team.dispose();
assert.equal(disposed,3,'room-wide food and wheel geometry released with room');
disposed=0;

for(let i=0;i<3;i++){
  const cast=new Angler(game),controller=new Controller(game);
  record(cast.rod);record(cast.line);record(controller.mesh);
  cast.dispose();controller.dispose()
}
check('gear');

const props=new HuntProps(game);
for(let i=0;i<3;i++){
  const prop=props.show('guest',i+1,at);
  record(prop);
  props.prune(new Set());
  assert.equal(prop.parent,null)
}
check('props');props.dispose();

const stops=[0,400].map((x,i)=>({x,z:0,i,id:'000'+(i+1),routes:['80'],calls:[{line:{stops:[{}]},n:0}],
  sign:{x,y:0,z:0,dx:0,dz:1}}));
const poles=new StopPoles(scene,world,light,{drop(){}},{stops});
for(let i=0;i<5;i++){
  poles.update({position:{x:i%2*400,z:0}});
  record(poles.mesh)
}
poles.update({position:{x:1000,z:0}});
check('signs');poles.dispose();

const boat=new SailingBoat(scene,light);
record(boat.seal);watch(boat.seal.material);watch(boat.seal.geometry);
for(let i=0;i<3;i++){
  const other=new SailingBoat(scene,light,{remote:true});
  record(other.seal);
  other.dispose()
}
check('boat masks',boat.seal);
for(let i=0;i<3;i++){
  const {crew}=boat;
  crew.holdController(0);
  record(crew.controller);record(crew.vest);
  boat.setVisitor(i%2?'f09':'m04')
}
check('crew switches',boat.seal);
boat.dispose();
assert.equal(disposed,2,'boat seal released with last boat');
assert.equal(store._renderObjects.size,0);
console.table(remaining);
for(const [name,n] of Object.entries(remaining))assert.equal(n,0,name+' retained draws')
