// Fly the drone over the real campus data without a renderer.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {Campus} from '../src/geo.js';
import {Drone,CEILING,AERIAL_REACH,droneReach} from '../src/drone.js';

const read=name=>gunzipSync(readFileSync(new URL(`../public/world/${name}.gz`,import.meta.url)));
const raw=read('height');
const world=new Campus(JSON.parse(read('campus')),
  new Int16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),new Uint8Array(read('backdrop')));
const pilot=(x,z,yaw=0)=>{
  const player={state:{x,z,yaw,foot:Math.max(0,world.floor(x,z)),mode:'walk'},eye:Math.max(0,world.floor(x,z))+1.71,keys:new Set(),pad:[0,0],stickBoost:false};
  return {player,drone:new Drone(world,player)}
};
const fly=(drone,seconds,check=()=>{})=>{for(let t=0;t<seconds;t+=1/30){drone.tick(1/30);check()}};
const terrace=[49.2,6.67];
const away=({state,eye},drone)=>Math.hypot(drone.x-state.x,drone.z-state.z,drone.y-eye);
const inView=({state,eye},drone)=>{
  const dx=state.x-drone.x,dz=state.z-drone.z,yaw=drone.yaw*Math.PI/180,pitch=drone.pitch*Math.PI/180;
  const ahead=(Math.sin(yaw)*dx-Math.cos(yaw)*dz)*Math.cos(pitch)+(eye-.35-drone.y)*Math.sin(pitch);
  return ahead/Math.hypot(dx,dz,eye-.35-drone.y)>.99
};

{
  const {player,drone}=pilot(...terrace),before={...player.state};
  drone.launch();assert(inView(player,drone)&&away(player,drone)<3.2,'it opens on the visitor');
  fly(drone,4,()=>assert(inView(player,drone)));
  assert(drone.takeoff===null&&away(player,drone)>6&&away(player,drone)<9);
  player.keys.add('KeyE');fly(drone,4);player.keys.clear();
  player.keys.add('KeyW');player.keys.add('ShiftLeft');
  fly(drone,5);
  assert(Math.hypot(drone.x-before.x,drone.z-before.z)>100);
  assert.deepEqual(player.state,before,'the visitor stays put');
  drone.land();assert(!drone.flying)
}
{
  const {player,drone}=pilot(...terrace);
  drone.launch(true);player.keys.add('KeyE');fly(drone,20);
  assert(Math.abs(drone.height-CEILING)<.01);
  player.keys.clear();player.keys.add('KeyQ');fly(drone,30);
  assert(drone.height>=1.59&&drone.y>world.floor(drone.x,drone.z))
}
// A tall roof blocks a low approach and is a floor for a high one.
{
  const hall=world.buildings.find(b=>b[1]==='Van Hise Hall'),top=hall[3]+hall[4];
  const {player,drone}=pilot(hall.x-hall.r-25,hall.z,90);
  drone.launch(true);drone.yaw=90;player.keys.add('KeyW');
  fly(drone,12,()=>assert(drone.y>=drone.roof(drone.x,drone.z)+2.39));
  assert(drone.x<hall.x,'the tower stops the drone');
  Object.assign(drone,{x:hall.x,z:hall.z,y:top+20});
  player.keys.clear();player.keys.add('KeyQ');fly(drone,10);
  assert(drone.y>=top+2.39)
}
// At the ceiling every edge of the survey is within reach, and holds.
{
  const [x0,z0,x1,z1]=world.bounds;
  for(const [yaw,distance] of [[0,d=>d.z-z0],[90,d=>x1-d.x],[180,d=>z1-d.z],[270,d=>d.x-x0]]){
    const {player,drone}=pilot(...terrace,yaw);
    drone.launch(true);drone.yaw=yaw;drone.y=drone.ground(drone.x,drone.z)+CEILING;
    player.keys.add('KeyW').add('ShiftLeft');fly(drone,130);
    assert(distance(drone)<45,`edge at ${yaw}°: ${distance(drone)}`);
    assert(drone.inside(drone.x,drone.z))
  }
}
console.log('Drone flight: launch, ceiling, roofs and all four edges pass');
// Called back, it clears every roof on the way and stops above the visitor.
for(const [x,z] of [[-2200,300],[500,300],[-300,1000],[60,-900],[49.2,6.67]]){
  const {player,drone}=pilot(...terrace);
  drone.launch(true);Object.assign(drone,{x,z,y:Math.max(drone.ground(x,z)+6,drone.roof(x,z)+3)});
  drone.returnHome();
  const {homing}=drone;
  assert(homing.duration<18,`return takes ${homing.duration}`);
  let last=drone.y;
  while(!homing.done){
    drone.tick(1/60);
    assert(drone.y>=Math.max(drone.ground(drone.x,drone.z)+1,drone.roof(drone.x,drone.z)+2),`clear at ${drone.x}, ${drone.z}`);
    assert(Math.abs(drone.y-last)<1.6);last=drone.y
  }
  assert(away(player,drone)<3.2&&inView(player,drone),'it stops in front of the visitor, facing them')
}
// Steering cuts the opening short. A stick held since before launch does not.
{
  const {player,drone}=pilot(...terrace);
  player.pad=[0,1];drone.launch();drone.tick(.1);assert(drone.takeoff);
  player.pad=[0,0];drone.tick(.1);player.pad=[0,1];drone.tick(.1);assert(!drone.takeoff);
  player.pad=[0,0];drone.launch();drone.tick(.1);player.keys.add('KeyE');drone.tick(.1);assert(!drone.takeoff);
  player.keys.clear();drone.launch();drone.turnView(4,0);assert(!drone.takeoff)
}
// From anywhere people walk, the opening keeps out of walls and trunks.
{
  let faced=0,count=0;
  for(let x=-900;x<500;x+=23)for(let z=-20;z<700;z+=29){
    if(world.collide(x,z,.3))continue;
    const {player,drone}=pilot(x,z,(x*7+z*13)%360);
    count++;drone.launch();
    if(away(player,drone)>2.4&&inView(player,drone))faced++;
    fly(drone,4,()=>assert(drone.y>=drone.lowest(drone.x,drone.z)-1e-6,`clear at ${x}, ${z}`))
  }
  assert(faced/count>.97,`${faced} of ${count} launches face the visitor`);
  console.log(`Drone opening: ${faced} of ${count} launches face the visitor`)
}
{
  const {player,drone}=pilot(...terrace);
  drone.launch(true);drone.x-=300;player.pad=[0,1];
  drone.returnHome();drone.tick(.1);assert(drone.homing,'a held stick does not cancel');
  player.pad=[0,0];drone.tick(.1);player.pad=[0,1];drone.tick(.1);
  assert(!drone.homing&&drone.flying,'a fresh push takes over')
}
console.log('Drone return: clears roofs, reaches the visitor, can be taken over');
// The edge of the map says so, but not on every frame.
{
  const {player,drone}=pilot(...terrace),notices=[];
  player.notice=text=>notices.push(text);
  drone.launch(true);
  Object.assign(drone,{x:world.bounds[0]+45,y:90,yaw:270});
  fly(drone,1);assert.equal(notices.length,0,'quiet until the edge is reached');
  player.keys.add('KeyW');fly(drone,3);
  assert.equal(notices.length,1);assert(/edge of the campus/.test(notices[0]));
  assert(drone.inside(drone.x,drone.z));
  drone.launch(true);Object.assign(drone,{x:world.bounds[0]+45,y:90,yaw:270});fly(drone,3);
  assert.equal(notices.length,2,'a new flight warns again')
}
console.log('Drone edge: warns at the edge of the map');

// Descend onto real ridges and fly from low wings towards the tower.
// Use the meshes themselves as the reference, not the packed heights.
{
  const {player,drone}=pilot(...terrace);
  const ray=new T.Raycaster(),material=new T.MeshBasicMaterial({side:T.DoubleSide});
  for(const [id,x,z,low] of [
    [153060483,-165.43,435.2,[-180.5,452.7,90]], // Grainger's Brooks wing
    [153640727,-296.2,504.54,[-281,485,180]],    // Grand Central
    [101606150,174,304,[186,315,270]],          // Extension
    [37516017,-1260.26,241.35],                 // Stock Pavilion
    [153630414,262,598],                        // Witte
    [153640720,-245,566]                        // Educational Sciences
  ]){
    const b=world.buildings.find(o=>o[0]===id);
    let high=-Infinity,wing=-Infinity;
    for(let lod=0;lod<3;lod++){
      const batch=new Batch();
      building(batch,b,world,lod);
      const mesh=batch.mesh(material),p=batch.pos;
      for(let i=0;i<p.length;i+=3){
        assert(drone.roof(p[i],p[i+2])>=p[i+1]-.001,'roof vertex '+[id,lod,p[i],p[i+2]])
      }
      const surface=(u,v)=>{
        ray.set(new T.Vector3(u,150,v),new T.Vector3(0,-1,0));
        return ray.intersectObject(mesh,false)[0]?.point.y??-Infinity
      };
      high=Math.max(high,surface(x,z));
      if(low)wing=Math.max(wing,surface(low[0],low[1]));
      mesh.geometry.dispose()
    }
    assert(high>b[3]+b[4]+2.4,'check an actual raised roof '+id);
    drone.rest();Object.assign(drone,{x,z,y:high+9,flying:true});
    player.keys.add('KeyQ');fly(drone,2);player.keys.clear();
    assert(drone.y>=high+2.399&&drone.y<high+3.6,'descending '+id);
    if(!low)continue;
    const [u,v,yaw]=low;
    assert(Number.isFinite(wing)&&wing<b[3]+b[4]-8);
    assert(drone.roof(u,v)>=wing-.001&&drone.roof(u,v)<wing+.4,'low wing '+id);
    drone.rest();Object.assign(drone,{x:u,z:v,yaw,y:wing+3});
    player.keys.add('KeyW').add('ShiftLeft');
    fly(drone,1,()=>assert(drone.y>=drone.roof(drone.x,drone.z)+2.399));
    player.keys.clear();
    const moved=Math.hypot(drone.x-u,drone.z-v);
    assert(moved>1.5&&moved<6,'fly over the wing and stop at the high wall '+id)
  }
  material.dispose()
}

// Return over the lantern spire, Luther's pinnacles and Grand Central.
// The last pilot is right beside the wall, less than a metre away.
for(const [x,z,a,b,yaw,peak] of [
  [-209,445.85,-32,445.85,270,39.76],[-293.5,404,-293.5,480,0,47.54],
  [-296.2,477,-296.2,541,0,53.51],[-312,479.02,-312,480,0,18.99]
]){
  const {drone}=pilot(a,b,yaw);
  Object.assign(drone,{x,z,y:drone.lowest(x,z),flying:true});
  drone.returnHome();
  assert(drone.homing.cruise>=peak+2.399);
  while(!drone.homing.done){
    drone.tick(.021);
    assert(drone.y>=drone.roof(drone.x,drone.z)+2.399,'return '+[drone.x,drone.y,drone.z])
  }
}
console.log('Drone roofs: three mesh levels, low wings and return flights pass');

// Altitude-scaled reach stays at walking range below 12 m AGL, ramps smoothly
// in 0.1 steps up to AERIAL_REACH by 38 m AGL, and holds full aerial reach above.
{
  assert.equal(droneReach(0),1);
  assert.equal(droneReach(6),1);
  assert.equal(droneReach(12),1);
  let prev=1;
  for(let h=12;h<=38;h+=.5){
    const r=droneReach(h);
    assert(r>=prev&&r<=AERIAL_REACH,`monotonic reach at ${h} m: ${r} < ${prev}`);
    assert(Math.abs(r*10-Math.round(r*10))<1e-9,`0.1 quantization at ${h} m: ${r}`);
    prev=r
  }
  assert.equal(droneReach(38),AERIAL_REACH);
  assert.equal(droneReach(CEILING),AERIAL_REACH);
  const {drone}=pilot(...terrace);
  drone.launch(true);
  assert.equal(drone.reach,1,'low launch hover keeps walking reach');
  drone.y=drone.ground(drone.x,drone.z)+45;
  assert.equal(drone.reach,AERIAL_REACH,'high altitude reaches full AERIAL_REACH');
}
console.log('Drone altitude-scaled reach passes');
