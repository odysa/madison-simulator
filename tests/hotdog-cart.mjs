// node tests/hotdog-cart.mjs — hidden single-server Hot Dog Truck behind Fugu.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {FriendMotion} from '../src/room-motion.js';
import {Player} from '../src/player.js';
import {HotdogVehicle,HOTDOG_IDLE_RETURN_MS,HOTDOG_SEATS} from '../src/hotdog-vehicle.js';
import {DANCES,HIDDEN_DANCES,danceBeat,dancePose} from '../src/room-dance.js';
import {HOTDOG_AUDIO_RANGE,HOTDOG_SPAWN,hotdogMix,synthesizeJingle,synthesizeHorn} from '../src/hotdog-audio.js';
import {origin as fuguOrigin} from '../src/fugu-plan.js';
import {MODES,WIRE_MODES,sample,validSample,pose} from '../src/room-wire.js';

const file=k=>gunzipSync(readFileSync(new URL('../public/world/'+k+'.gz',import.meta.url)));
const height=file('height');
const world=new Campus(JSON.parse(file('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));

// 1. Spawn location behind Fugu (411 W. Gilman St.) is open and clear.
assert.equal(HOTDOG_AUDIO_RANGE,50);
const fuguDist=Math.hypot(HOTDOG_SPAWN.x-fuguOrigin.x,HOTDOG_SPAWN.z-fuguOrigin.z);
assert(fuguDist>20&&fuguDist<40,'Expected spawn behind Fugu alley, got '+fuguDist);
assert.equal(world.collide(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z,1.2),null,'Hot dog truck spawn blocked behind Fugu');
const spawnY=world.floor(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z);
assert(spawnY>4&&spawnY<8,'Unexpected ground elevation behind Fugu: '+spawnY);

// 2. 50 m spatial audio mix: audible up to 50 m, silent beyond 50 m, directional pan & indoor muffle.
const m0=hotdogMix(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z,0,false);
const m20=hotdogMix(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z+20,0,false);
const m45=hotdogMix(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z+45,0,false);
const m50=hotdogMix(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z+50,0,false);
const m80=hotdogMix(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z+80,0,false);
assert(m0.gain>.20,'Expected strong gain at truck');
assert(m20.gain>.05&&m20.gain<m0.gain,'Expected audible rolloff at 20 m');
assert(m45.gain>.005&&m45.gain<m20.gain,'Expected faint audible signal at 45 m');
assert.equal(m50.gain,0,'Expected silence at 50 m');
assert.equal(m80.gain,0,'Expected silence at 80 m');

const mIndoor=hotdogMix(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z+10,0,true);
const mOutdoor=hotdogMix(HOTDOG_SPAWN.x,HOTDOG_SPAWN.z+10,0,false);
assert(mIndoor.gain<mOutdoor.gain*.25&&mIndoor.cutoff<=680,'Expected indoor lowpass muffling');

// Player facing north (yaw=0): truck to the east (+X) pans right (+), west (-X) pans left (-).
const panRight=hotdogMix(HOTDOG_SPAWN.x-15,HOTDOG_SPAWN.z,0,false);
const panLeft=hotdogMix(HOTDOG_SPAWN.x+15,HOTDOG_SPAWN.z,0,false);
assert(panRight.pan>.5,'Expected right pan when truck is east of north-facing player');
assert(panLeft.pan<-.5,'Expected left pan when truck is west of north-facing player');

// 3. Procedural jingle and novelty horn synthesize bounded non-silent audio buffers.
const mockCtx={
  createBuffer(ch,len,rate){
    const data=new Float32Array(len);
    return {numberOfChannels:ch,length:len,sampleRate:rate,duration:len/rate,getChannelData:()=>data};
  }
};
const jingle=synthesizeJingle(mockCtx);
assert(Math.abs(jingle.duration-8)<.01,'Expected 8 s looping jingle');
let jPeak=0;for(const v of jingle.getChannelData(0))jPeak=Math.max(jPeak,Math.abs(v));
assert(jPeak>.7&&jPeak<=.95,'Unexpected jingle peak: '+jPeak);

const horn=synthesizeHorn(mockCtx);
assert(horn.duration>1.2&&horn.duration<1.6,'Unexpected horn duration: '+horn.duration);
let hPeak=0;for(const v of horn.getChannelData(0))hPeak=Math.max(hPeak,Math.abs(v));
assert(hPeak>.7&&hPeak<=.98,'Unexpected horn peak: '+hPeak);

// 4. HotdogVehicle 3D mesh, translucent windshield glass, lazy/culled interior + single-server sync.
const scene=new T.Scene();
const truck=new HotdogVehicle(scene,world,{u:{}});
assert.equal(truck.wheels.length,4);
assert.equal(truck.frontPivots.length,2);
assert(truck.windshield&&truck.windshield.material.transparent,'Expected translucent curved windshield glass');
assert.equal(truck.interior,null,'Interior must be lazy-built only when inside or door open');
assert(truck.near({x:HOTDOG_SPAWN.x+1.5,z:HOTDOG_SPAWN.z,mode:'walk'}));
assert(!truck.near({x:HOTDOG_SPAWN.x+10,z:HOTDOG_SPAWN.z,mode:'walk'}));

// When a remote player on the server is driving, another walker can ride as a passenger (not driver).
truck.syncRemote([{id:'peer-2',mode:'hotdog',x:510,y:5.2,z:280,yaw:90,interior:0}],null);
assert.equal(truck.occupiedBy,'peer-2');
assert(!truck.near({x:510,z:280,mode:'walk'}),'Occupied server truck must not allow second driver');
assert.equal(truck.nearRole({x:510,z:280,mode:'walk'}),'passenger','Walkers near occupied truck can ride as passenger');
assert.equal(truck.pose.x,510);
assert.equal(HOTDOG_SEATS.length,6,'Expected 6 captain chairs (driver + 5 passengers)');

// Gullwing door toggles open/closed via Z key and gates boarding.
assert.equal(truck.doorOpen,false);
assert.equal(truck.canBoard({x:510,z:280,mode:'walk'}),null,'Cannot board while gullwing door is closed');
assert.equal(truck.toggleDoor(),true);
assert.equal(truck.canBoard({x:510,z:280,mode:'walk'}),'passenger','Can board once gullwing door is open');
assert.equal(truck.toggleDoor(),false);

// When remote driver exits, truck remains parked at server coordinates and becomes boardable.
truck.syncRemote([], [0, 51000, 28000, 520, 900]);
assert.equal(truck.occupiedBy,null);
assert(truck.near({x:511,z:280,mode:'walk'}));

// 5-minute unattended auto-return brings parked truck back behind Fugu.
assert.equal(HOTDOG_IDLE_RETURN_MS,5*60*1000);
assert.equal(truck.checkIdleReturn(1000),false);
assert.equal(truck.checkIdleReturn(1000+4*60*1000),false);
assert.equal(truck.checkIdleReturn(1000+5*60*1000),true);
assert(Math.hypot(truck.pose.x-HOTDOG_SPAWN.x,truck.pose.z-HOTDOG_SPAWN.z)<.01,'Expected auto-return to Fugu alley');

// 5. Player driving physics, 3rd-person default, C-key 1st-person toggle, and Space horn non-braking.
const state={x:HOTDOG_SPAWN.x,z:HOTDOG_SPAWN.z,yaw:HOTDOG_SPAWN.yaw,pitch:-6,foot:spawnY,mode:'hotdog',speed:0};
const player=new Player(world,state,{step(){}},()=>{});
assert.equal(player.hotdogView,'third');
const cam=new T.PerspectiveCamera(65,16/9,.1,1000);

player.camera(cam,true,1);
const thirdDist=Math.hypot(cam.position.x-state.x,cam.position.z-state.z);
assert(thirdDist>=2.5&&thirdDist<8.2,'Expected third-person chase camera behind truck, got '+thirdDist);

assert.equal(player.toggleHotdogView(),'first');
player.camera(cam,true,1);
const firstDist=Math.hypot(cam.position.x-state.x,cam.position.z-state.z);
assert(firstDist<1.5,'Expected first-person cab camera inside truck, got '+firstDist);
truck.update(player,.016,false);
assert.equal(truck.driver.visible,false,'Driver silhouette must hide in first-person cab view');
assert(truck.interior&&truck.interior.visible,'Interior must render in first-person cab view');

assert.equal(player.toggleHotdogView(),'third');
truck.update(player,.016,false);
assert.equal(truck.driver.visible,true,'Driver silhouette must show in third-person view');
assert.equal(truck.interior.visible,true,'Interior must stay visible while occupied nearby so riders do not float');

// Parked/unoccupied truck with door closed culls interior; distant occupied truck (>26 m) also culls.
const walkerState={x:HOTDOG_SPAWN.x+2,z:HOTDOG_SPAWN.z,yaw:0,pitch:0,foot:spawnY,mode:'walk',speed:0};
const walker=new Player(world,walkerState,{step(){}},()=>{});
truck.update(walker,.016,false,[],[0,Math.round(HOTDOG_SPAWN.x*100),Math.round(HOTDOG_SPAWN.z*100),Math.round(spawnY*100),Math.round(HOTDOG_SPAWN.yaw*10)]);
assert.equal(truck.interior.visible,false,'Interior must cull when parked with door closed');
walkerState.x=HOTDOG_SPAWN.x+40;
truck.update(walker,.016,false,[{id:'peer-2',mode:'hotdog',x:HOTDOG_SPAWN.x,y:spawnY,z:HOTDOG_SPAWN.z,yaw:HOTDOG_SPAWN.yaw,interior:0}],null);
assert.equal(truck.interior.visible,false,'Interior must cull when occupied truck is far away (>26 m)');
truck.update(player,.016,false);

// Driving forward while pressing Space (horn) still accelerates smoothly.
player.keys.add('KeyW');
player.keys.add('Space');
for(let i=0;i<20;i++)player.tick(.05);
assert(player.hotdogTravel>1,'Expected hot dog truck to drive forward smoothly');

// Driving with gullwing door open is capped to slow crawl speed (~3.6 m/s).
{
  const sOpen={x:HOTDOG_SPAWN.x,z:HOTDOG_SPAWN.z,yaw:HOTDOG_SPAWN.yaw,pitch:-6,foot:spawnY,mode:'hotdog',speed:0};
  const pOpen=new Player(world,sOpen,{step(){}},()=>{});
  truck.doorOpen=true;
  truck.update(pOpen,.016,false);
  assert.equal(pOpen.hotdogDoorOpen,true,'HotdogVehicle syncs open door state to player');
  pOpen.keys.add('KeyW');
  pOpen.keys.add('ShiftLeft');
  for(let i=0;i<40;i++)pOpen.tick(.05);
  assert(pOpen.forward<=3.65,'Open-door driving speed must stay capped to slow crawl, got '+pOpen.forward);
  truck.doorOpen=false;
  truck.update(pOpen,.016,false);
  assert.equal(pOpen.hotdogDoorOpen,false);
}

// Hidden "jntm" dance gesture is hidden from public DANCES menu but accepted by danceBeat.
assert(!DANCES.some(d=>d.kind==='jntm'),'jntm dance must remain hidden from public Gestures menu');
assert(HIDDEN_DANCES.includes('jntm'),'jntm registered in HIDDEN_DANCES');
assert(danceBeat({kind:'jntm',started:100},true,false,600,false)>0,'danceBeat accepts hidden jntm dance');
assert.equal(typeof dancePose,'function');

// Chase camera pulls in immediately at walls and eases back out without >2.5 m snaps.
{
  let blocked=false;
  const wallWorld={
    collide:()=>blocked?'building':null,
    floor:()=>0
  };
  const s={x:0,z:0,yaw:0,pitch:-6,foot:0,mode:'hotdog',speed:0};
  const p=new Player(wallWorld,s,{step(){}},()=>{});
  const c=new T.PerspectiveCamera(65,16/9,.1,1000);
  p.camera(c,false,1,.016);
  assert(Math.abs(c.position.z-7.2)<.01,'starts at full 7.2 m chase distance');
  blocked=true;
  p.camera(c,false,1,.016);
  assert(c.position.z<3.0,'pulls in immediately when wall is behind truck');
  const tight=c.position.z;
  blocked=false;
  p.camera(c,false,1,1/60);
  const delta=c.position.z-tight;
  assert(delta>0&&delta<.5,`expected smooth ease-out delta, got ${delta}`);
  for(let i=0;i<180;i++)p.camera(c,false,1,1/60);
  assert(Math.abs(c.position.z-7.2)<.05,'converges smoothly back to 7.2 m');
  // noMotion snaps immediately for Photo Mode / reduced motion.
  blocked=true;p.camera(c,false,1,1/60);
  blocked=false;p.camera(c,true,1,1/60);
  assert(Math.abs(c.position.z-7.2)<.01,'noMotion snaps directly to unobstructed target');
}

// RayWorld anchors BVH rebuilds to vehicle state in hotdog mode (immune to 7.2 m
// trailing camera swing) and allows relaxed hysteresis while driving < 8 m/s.
{
  const {registerHooks}=await import('node:module');
  const hooks=registerHooks({load:(url,ctx,next)=>url.endsWith('?worker&url')?
    {format:'module',source:"export default ''",shortCircuit:true}:next(url,ctx)});
  const {RayWorld}=await import('../src/ray-world.js');
  hooks.deregister();
  const s={x:10,z:20,foot:5,mode:'hotdog',speed:5};
  const cam=new T.PerspectiveCamera(65,16/9,.1,1000);
  const game={
    state:s,camera:cam,q:1,compact:false,software:false,settings:{rays:'on'},
    drone:{flying:false},kayak:{afloat:false},
    light:{u:{rayHeader:{value:new T.Vector4()},rayMoving:{value:new T.Vector2()},rayAtlas:{value:null}}}
  };
  const rays=new RayWorld(game);
  let runs=0;
  rays.run=()=>{runs++;rays.stats={totalMs:40}};
  cam.position.set(10,8,27.2);
  rays.update();
  assert.equal(runs,1);
  assert.deepEqual(rays.requested.point.toArray(),[10,6.6,20],'anchored to hotdog vehicle state');
  // Swinging the 7.2 m chase camera 180° around a stationary truck triggers 0 rebuilds.
  cam.position.set(10,8,12.8);
  rays.update();
  assert.equal(runs,1,'camera lever-arm swing must not trigger BVH rebuild');
  // Slow hotdog driving (< 8 m/s) uses relaxed q=1 hysteresis (90 = 9.48 m > 8.5 m).
  s.x=18.5;
  rays.update();
  assert.equal(runs,1,'slow hotdog driving keeps relaxed BVH hysteresis (< 9.48 m)');
  // Fast hotdog driving (>= 8 m/s) tightens headroom back to 58 (7.61 m < 8.5 m).
  s.speed=10;
  rays.update();
  assert.equal(runs,2,'fast hotdog driving reverts to tight BVH headroom');
}

// 6. Wire protocol supports hidden mode=5 ('hotdog') while keeping public MODES unchanged.
assert(!MODES.includes('hotdog'),'Hotdog must stay hidden from public MODES');
assert.equal(WIRE_MODES[5],'hotdog');
const frame=sample(1,state,player,0,0,false,false,null);
assert.equal(frame[5],5);
assert(validSample(frame),'Hotdog mode frame must pass validSample');
assert.equal(pose(frame).mode,'hotdog');

// 7. The remote driver crosses north between two public-world packets.
// The passenger's own heading remains independent of the cabin.
const motion=new FriendMotion(),driver={id:'7',motion};
const packet=(seq,x,yaw)=>sample(seq,{...state,x,z:280,foot:5,yaw},{forward:10,side:0},0,0,false,false,null);
motion.receive(packet(1,510,359),1000,true);
motion.receive(packet(2,511,1),1100,true);
const server=[7,51100,28000,500,10];
truck.syncRemote([driver],server,1162); // Public motion reads 112 ms behind.
assert.equal(truck.pose.x,510.5);
assert.equal(truck.pose.yaw,0);
truck.syncRemote([driver],server,1900); // Late-packet prediction has eased to a stop.
const held={...truck.pose};
truck.syncRemote([driver],server,4000);
assert.deepEqual(truck.pose,held,'Lost packets must not let the cabin drift');

player.hotdogSeat=1;
player.hotdogView='first';
state.yaw=123;
truck.update(player,.016,false,[driver],server);
player.camera(cam,true,1);
assert.equal(state.yaw,123);
assert.equal(cam.rotation.y,-123*Math.PI/180);
const seat=truck.group.localToWorld(new T.Vector3(...HOTDOG_SEATS[1]));
assert(cam.position.distanceTo(seat)<1e-8,'Camera must move with the passenger seat');
truck.syncRemote([driver],[0,51200,28000,500,10]);
assert.equal(truck.occupiedBy,null);
assert.equal(truck.pose.x,512,'Stale motion must not override a parked server vehicle');

console.log('hotdog-cart tests passed');
