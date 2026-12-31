// node tests/library.mjs — Memorial Library's State Street entrance and arcade.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Street} from '../src/street.js';
import {Player} from '../src/player.js';
import {building} from '../src/architecture.js';
import {Batch} from '../src/mesh.js';
import {GLASS,PAINTED_SASH} from '../src/landmark-surfaces.js';

// Use the game's pathfinder without loading the map UI stylesheet.
const loader=registerHooks({load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,context);
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
new Street(new T.Scene(),world,{solid:new T.ShaderMaterial(),u:{}});
const atlas=Object.assign(Object.create(Atlas.prototype),{world});
const west={x:169.9,z:219.6},east={x:206.3,z:220.2};
for(const mode of ['walk','bike'])for(const [a,b] of [[west,east],[east,west]]){
  const route=atlas.routeTo(b,{...a,mode});
  assert(route.path.length>1&&Math.abs(route.distance-36.41)<.05,
    mode+' from '+a.x+' detoured around the arcade: '+route.distance);
}
// Drive the player in both directions as well. Each mode has its own radius.
for(const mode of ['walk','bike','recumbent'])for(const [a,b] of [[west,east],[east,west]]){
  const state={mode},player=new Player(world,state,{step(){}},()=>{});
  const yaw=Math.atan2(b.x-a.x,a.z-b.z)*180/Math.PI;
  player.relocate({...a,yaw,pitch:0});
  player.keys.add('KeyW');
  const remaining=()=>Math.hypot(b.x-state.x,b.z-state.z);
  for(let i=0;i<1800&&remaining()>.12;i++)player.tick(1/90);
  assert(remaining()<=.12,mode+' from '+a.x+' stopped at '+[state.x,state.z]);
}
// Sample the mapped footway and the paving beyond its 2.3 m width.
for(let i=0;i<=329;i++){
  const x=171.5+i/10,z=219.6+.6*i/329;
  assert.equal(world.collide(x,z,.385),null,'blocked arcade at '+x);
  for(const dz of [-1.35,0,1.35])assert(!world.onLawn(x,z+dz),'grass under arcade at '+[x,z+dz]);
}
// The two locations reported in #5. Reach the glass from the pavement,
// then cross the covered path without entering the library itself.
assert.equal(world.collide(150.5,217.2,.32),null,'blocked main approach');
assert.equal(world.collide(150.5,216.8,.32),'building','missing revolving door');
assert.equal(world.collide(187.95,219.9,.32),null,'blocked covered walk');
assert.equal(world.collide(188,216,.219),'building','open library interior');
for(let i=0;i<=8;i++)
  assert.equal(world.collide(171.95+3.99*i,220.65+.073*i,.219),'building','missing pier '+i);
assert.equal(world.collide(147.5,215.67,.219),'building','south door jamb');
for(const [x,z] of [[149,216.4],[151.75,216.4],[146.1,214.6],[156.7,214.3]]){
  assert.equal(world.collide(x,z,.219),null,'blocked vestibule approach at '+x);
  assert(!world.onLawn(x,z),'grass at south entrance');
}
assert.equal(world.collide(120.8,179.034,.219),'wall','west stair rail');
assert.equal(world.floor(122.28,181.544),4.94,'west landing');
for(let x=119.1;x<122.4;x+=.05){
  assert.equal(world.collide(x,181.544,.219),null);
  assert(Math.abs(world.floor(x+.05,181.544)-world.floor(x,181.544))<.075);
}

const library=world.buildings.find(b=>b[0]===101606146);
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const triangles=[];
for(let lod=0;lod<3;lod++){
  const batch=new Batch();
  building(batch,library,world,lod);
  triangles.push(batch.idx.length/3);
  const mesh=batch.mesh(material),ray=new T.Raycaster(),tag=' at LOD '+lod;
  function hit(x,y,z,dx,dy,dz){
    ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
    return ray.intersectObject(mesh,false)[0];
  }
  const west=hit(100,17,181.544,1,0,0);
  assert(west&&batch.tile[west.face.a]===PAINTED_SASH,'missing upper west window'+tag);
  // The smooth walking surface should stay within half a step of the treads.
  if(!lod)for(let i=0;i<=210;i++){
    const x=122.06-i/100,z=181.544;
    const tread=hit(x,5.7,z,0,-1,0);
    const surface=Math.max(tread?.point.y??0,world.altitude(x,z));
    assert(Math.abs(world.floor(x,z)-surface)<.075,'west steps at '+x);
  }
  // Sample between mullions on the revolving door.
  const door=hit(150.59,5,220,0,0,-1);
  assert(door&&Math.abs(door.point.z-216.8)<.1&&batch.tile[door.face.a]===GLASS,'missing south door'+tag);
  const canopy=hit(150.4,5,217.2,0,1,0);
  assert(canopy&&canopy.point.y>6&&canopy.point.y<7.2,'missing entrance canopy'+tag);
  const eye=[187.95,world.floor(187.95,219.9)+1.71,219.9];
  for(const dx of [-1,1])assert((hit(...eye,dx,0,0)?.distance??Infinity)>16,'blocked sightline'+tag);
  const ceiling=hit(...eye,0,1,0),wall=hit(...eye,0,0,-1);
  assert(ceiling&&ceiling.distance>.6&&ceiling.distance<4,'missing arcade ceiling'+tag);
  assert(wall&&Math.abs(wall.point.z-217.9)<.5,'misaligned arcade wall'+tag);
  const upper=hit(187.95,13,225,0,0,-1);
  assert(upper&&Math.abs(upper.point.z-221.4)<.6&&batch.tile[upper.face.a]<100,'missing solid upper wall'+tag);
  mesh.geometry.dispose();
}
material.dispose();
assert(triangles[0]>triangles[1]&&triangles[1]>triangles[2]);
console.log('Memorial Library entrance, arcade and routes passed.',{triangles});
