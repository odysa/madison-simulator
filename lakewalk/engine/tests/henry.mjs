// node tests/henry.mjs — Library Mall to both storefronts beyond the old east edge.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD} from '../src/geo.js';
import {Street} from '../src/street.js';
import {Terrace} from '../src/terrace.js';
import {PLACES} from '../src/places.js';
import {Player} from '../src/player.js';
import {Guide} from '../src/guide.js';
import {WorldStream} from '../src/stream.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {LETTERS} from '../src/landmark-surfaces.js';

const hooks=registerHooks({load:(url,c,next)=>url.endsWith('.css')?
  {format:'module',source:'',shortCircuit:true}:next(url,c)});
const {Atlas}=await import('../src/atlas.js');
hooks.deregister();
const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
assert.deepEqual(read('henry'),readFileSync(new URL('../src/henry.json',import.meta.url)));
const h=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{}};
new Terrace(scene,world,light);
new Street(scene,world,light);
const stream=new WorldStream(scene,world,light);
const atlas=Object.assign(Object.create(Atlas.prototype),{world});
const mall=PLACES.find(p=>p.id==='library');
const shops=[
  {id:'ovation',name:'Ovation 309',x:786,z:288.4,yaw:135,pitch:0,way:880849781,door:[788.04,290.49]},
  {id:'globe',name:'The Globe',x:795.4,z:210.1,yaw:45,pitch:0,way:425416196,door:[796.32,209.18]}
];

// Cross the old player boundary and the edge of the height survey on State Street.
for(let x=617;x<=874;x++){
  const z=241+(x-618)/44;
  assert.equal(world.collide(x,z,.385),null,'blocked State Street at '+x);
  assert(!world.onLawn(x,z),'grass on State Street at '+x);
  assert(Math.abs(world.floor(x,z)-world.floor(x-1,z))<.3,'step at '+x);
}
for(let z=128;z<=384;z++)
  assert(Math.abs(world.altitude(768.001,z)-world.survey(768,z))<.002,'survey seam at '+z);
for(const [x,z] of [[788,216],[785,273]])
  assert(!world.onLawn(x,z),'grass strip along sidewalk at '+[x,z]);
stream.schedule(794,245);
for(const x of [768,896])for(const z of [0,128,256,384])
  assert(stream.jobs.some(j=>j.kind==='g'&&j.x===x&&j.z===z),'missing ground at '+[x,z]);
for(const [x,z] of [[800,127],[800,385],[875,245],[896,245]])
  assert.equal(world.collide(x,z,.302),'boundary','escaped onto terrain buffer at '+[x,z]);

for(const shop of shops){
  const {id,x,z,yaw,way,door}=shop;
  assert(!world.onLawn(x,z),'grass at '+id);
  const batch=new Batch(),b=world.buildings.find(b=>b[0]===way);
  assert(b,'missing footprint for '+id);
  batch.doors=[];
  building(batch,b,world,0);
  const entry=batch.doors.find(d=>d.name===shop.name);
  assert(entry&&Math.hypot(entry.x-door[0],entry.z-door[1])<.02,'door moved at '+id);
  const [dx,dz]=entry.facing;
  assert(Math.abs(Math.hypot(dx,dz)-1)<.001);
  assert.equal(world.collide(entry.x+1.6*dx,entry.z+1.6*dz,.33),null,'blocked entrance at '+id);
  assert.equal(world.collide(entry.x-dx,entry.z-dz,.22),'building','missing wall at '+id);
  assert(batch.tile.includes(LETTERS),'missing storefront signage at '+id);
  const mesh=batch.mesh(new T.MeshBasicMaterial({side:T.DoubleSide}));
  const ray=new T.Raycaster(new T.Vector3(x,world.floor(x,z)+1.65,z),
    new T.Vector3(Math.sin(yaw*RAD),0,-Math.cos(yaw*RAD)));
  const hit=ray.intersectObject(mesh,false)[0];
  assert(hit&&Math.hypot(hit.point.x-door[0],hit.point.z-door[1])<.5,'misaligned entrance at '+id);
  mesh.geometry.dispose();
  mesh.material.dispose();
}

// Check actual model door records, including narrow chamfers and shop rows.
// A standing point one stride beyond each threshold must be reachable.
const blockDoors=[];
for(const b of world.buildings){
  if(b.x<605||b.x>895||b.z<128||b.z>384)continue;
  const batch=new Batch();
  batch.doors=[];
  building(batch,b,world,0);
  for(const d of batch.doors){
    if(!d.name||d.x<=618||d.x>=874||d.z<128||d.z>384)continue;
    const [dx,dz]=d.facing;
    const x=d.x+1.5*dx,z=d.z+1.5*dz;
    assert.equal(world.collide(x,z,.33),null,'blocked door at '+d.name);
    assert.equal(world.collide(d.x-dx,d.z-dz,.22),'building','missing wall at '+d.name);
    assert(Math.abs(d.y-world.floor(x,z))<.42,'floating threshold at '+d.name);
    blockDoors.push({id:d.name,x,z,yaw:Math.atan2(-dx,dz)/RAD,pitch:0})
  }
}
for(const name of ['Triangle Market','The Soap Opera','Ragstock','Windsor','Lumen House','OLIV',
  'Plaza Tavern','Jazzman','ReThreads','Skylight Apartments','Sotto','Baked Wings and Things'])
  assert.equal(blockDoors.filter(d=>d.id===name).length,1,'check storefront for '+name);
assert.equal(world.collide(742.1,250.6,.33),'furniture','missing pub enclosure');
assert.equal(world.collide(740.2,251,.33),null,'pub entrance blocked');
assert.equal(world.collide(717.01,236.9,.22),'furniture','missing shelter rear screen');
for(let x=713.6;x<720.5;x+=.2)assert.equal(world.collide(x,238.51,.33),null,'bus aisle at '+x);

const stops=[mall,...shops];
const junction={id:'State and Henry',x:800,z:242,yaw:309,pitch:14};
const trips=stops.flatMap(from=>stops.filter(to=>from!==to).map(to=>[from,to]));
for(const door of blockDoors)trips.push([junction,door]);
for(const [mode,radius] of [['walk',.219],['bike',.302],['recumbent',.33]]){
  for(const [from,to] of trips){
    const state={mode},player=new Player(world,state,{step(){}},()=>{});
    const guide=new Guide(player,atlas),label=mode+' from '+from.id+' to '+to.id;
    player.relocate(from);
    state.target=to;
    assert(guide.start(),'no route for '+label);
    for(let i=0;guide.active&&i<9000;i++){
      guide.tick(.1);
      assert.equal(world.collide(state.x,state.z,radius),null,label);
      assert(world.floor(state.x,state.z)>.14,'missing ground on '+label);
    }
    assert.equal(guide.reason,'arrived',label);
    assert(Math.hypot(state.x-to.x,state.z-to.z)<.015,'missed viewpoint on '+label);
  }
}
console.log('State Street extension passed.',{doors:blockDoors.length,trips:trips.length*3});
