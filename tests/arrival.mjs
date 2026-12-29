// CPU checks for turning around immediately after arrival. The renderer
// need not have time for a single background frame before the first turn.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {WorldStream} from '../src/stream.js';
import {TEACHING} from '../src/destinations.js';
import {VENUES} from '../src/dining.js';
import {INDOORS} from '../src/indoor-sites.js';
import {Player} from '../src/player.js';

const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const terrace=PLACES.find(p=>p.id==='terrace');
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:1}}};
const camera=new T.PerspectiveCamera(64,1.77,.065,11200);
function aim(p,turn=0){
  camera.position.set(p.x,world.floor(p.x,p.z)+1.71,p.z);
  camera.rotation.set(p.pitch*Math.PI/180,-(p.yaw+turn)*Math.PI/180,0,'YXZ');
  camera.updateMatrixWorld()
}
function inspect(stream,expected){
  for(const [id,job] of expected){
    const built=stream.active.get(id);
    assert(built,id+' missing from the initial scene');
    assert.equal(built.lod,job.lod,id+' wrong level of detail')
  }
  assert(!stream.jobs.some(j=>j.kind==='b'),'building left in the background queue')
}

// Exercise the actual scheduler for every starting view without paying to
// reconstruct the same district repeatedly. Ground requires a browser.
let arrivals=0;
const doors=INDOORS.flatMap(site=>site.entries),entries=[...PLACES,...TEACHING,...VENUES,...doors];
for(const q of [0,1,2]){
  // On Balanced simulate two outstanding worker replies.
  const queue=q===1?{
    completion:Promise.resolve(),
    plan(){this.stalls=2},
    take(jobs){
      if(this.stalls>0){this.stalls--;return null}
      return jobs.shift()
    }
  }:null;
  const stream=new WorldStream(new T.Scene(),world,light,q,queue);
  stream.walk.update=()=>{};
  // At takeoff the camera turns around without moving to a new district.
  // Performance must not add distant terrain, buildings or trees.
  stream.schedule(terrace.x,terrace.z);
  const walking=stream.jobs.map(job=>job.id);
  stream.setReach(1.9);
  stream.schedule(terrace.x,terrace.z);
  if(q===0)assert.deepEqual(stream.jobs.map(job=>job.id),walking);
  else assert(stream.jobs.length>walking.length);
  stream.setReach(1);
  stream.clear();
  const emitted=new Set();
  stream.build=job=>{
    assert(!emitted.has(job.id),'repeated '+job.id);
    emitted.add(job.id);
    stream.active.set(job.id,{lod:job.lod,node:null})
  };
  for(const p of entries){
    stream.clear();emitted.clear();
    const portrait=q===0;
    camera.aspect=portrait?.55:1.77;
    camera.fov=portrait?77:64;
    camera.updateProjectionMatrix();
    aim(p);
    stream.schedule(p.x,p.z,camera);
    const expected=new Map(stream.jobs.filter(j=>j.kind==='b').map(j=>[j.id,j]));
    let progress=0;
    await stream.prime(p.x,p.z,camera,value=>{
      assert(value>=progress&&value<=1);
      progress=value
    });
    assert.equal(progress,1);
    if(p===terrace){
      assert(stream.jobs.some(j=>j.kind==='g'),'keep distant terrain on the background budget');
    }
    inspect(stream,expected);
    for(const turn of [180,90,270,0]){
      aim(p,turn);
      stream.step(p.x,p.z,false,camera);
      inspect(stream,expected)
    }
    arrivals++
  }
  for(const mode of ['bike','recumbent','sail','kayak']){
    for(const p of PLACES.filter(p=>['terrace','mendota','boathouse','picnic'].includes(p.id))){
      const s={mode},player=new Player(world,s);
      assert.notEqual(player.relocate(p),false,mode+' '+p.id);
      stream.clear();emitted.clear();
      camera.aspect=q===2?2.35:q===1?.66:1.62;
      player.camera(camera,true);
      stream.schedule(s.x,s.z,camera);
      const expected=new Map(stream.jobs.filter(j=>j.kind==='b').map(j=>[j.id,j]));
      await stream.prime(s.x,s.z,camera);
      inspect(stream,expected);
      for(const turn of [170,-90,-160,90,50]){
        player.turnView(turn,0);
        player.camera(camera,true);
        stream.step(s.x,s.z,false,camera);
        inspect(stream,expected)
      }
      arrivals++
    }
  }
  stream.clear()
}

// Build the real default architecture. Keep every initial mesh across a
// stationary reversal and ensure no block is submitted twice.
const scene=new T.Scene(),stream=new WorldStream(scene,world,light,0);
const build=stream.build;
stream.build=function(job){if(job.kind==='b')build.call(this,job)};
const {x,z}=terrace;
aim(terrace);
stream.schedule(x,z,camera);
const blocks=stream.jobs.filter(j=>j.kind==='b');
const expected=new Map(blocks.map(j=>[j.id,j]));
await stream.prime(x,z,camera);
inspect(stream,expected);
const nodes=new Map();
for(const [id,{node}] of stream.active)nodes.set(id,node);
for(const turn of [180,90,270]){
  aim(terrace,turn);
  stream.step(x,z,false,camera);
  inspect(stream,expected)
}
for(const j of blocks){
  const {node}=stream.active.get(j.id);
  assert(node&&node.parent===scene,j.id+' has no building mesh');
  let triangles=0;
  node.traverse(m=>{if(m.isMesh)triangles+=m.geometry.index.count/3});
  assert(triangles>0,j.id+' empty');
  if(nodes.has(j.id))assert.equal(nodes.get(j.id),node,j.id+' was rebuilt');
  nodes.set(j.id,node)
}
assert.equal(scene.children.filter(c=>nodes.has(c.name)).length,nodes.size);
stream.clear();
assert([...nodes.values()].every(node=>!node.parent));
console.log({arrivals,blocks:nodes.size,buildings:blocks.reduce((n,j)=>n+j.items.length,0)})
