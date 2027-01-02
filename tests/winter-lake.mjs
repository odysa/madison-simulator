// Winter frozen Lake Mendota: walk/bike/drive/moto on ice, Lady Liberty & Winter Carnival
// collisions & lit night torch, automatic seasonal pier removal, water-mode/fishing/audio gating,
// and clean zero-regression outside Winter. No browser required.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {conditions} from '../src/climate.js';
import {madisonDate} from '../src/madison-time.js';
import {Player} from '../src/player.js';
import {waterline} from '../src/waterfront.js';
import {shoreName,waterModesVisible} from '../src/waterfront-place.js';
import {atRod,castLane} from '../src/fishing-water.js';
import {WinterLake,WINTER_LIBERTY,WINTER_LAKE_LIGHTS,parseLibertyGLB} from '../src/winter-lake.js';
import {Outdoors} from '../src/audio.js';

const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const raw=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2));

test('conditions marks Lake Mendota frozen only in winter',()=>{
  const jan=madisonDate(2026,1,20,13);
  assert.equal(conditions({season:'winter',weather:'clear',time:'noon'},jan).frozen,true);
  assert.equal(conditions({season:'winter',weather:'clear',time:'night'},jan).frozen,true);
  assert.equal(conditions({season:'auto',weather:'clear',time:'noon'},jan).frozen,true);
  for(const season of ['spring','summer','fall']){
    assert.equal(conditions({season,weather:'clear',time:'noon'},jan).frozen,false,season+' is not frozen');
    assert.equal(conditions({season,weather:'snow',time:'noon'},jan).frozen,false,season+' snow does not freeze lake');
  }
});

test('frozen Lake Mendota allows walking, biking, driving, and motorcycling on ice while blocking non-winter',()=>{
  const iceX=45,iceZ=-14;
  // Non-winter: lake blocks land movement and floor stays below waterline.
  world.setLakeFrozen(false);
  world.setPiers(true);
  assert.equal(world.collide(iceX,iceZ,.26),'lake');
  assert.ok(world.floor(iceX,iceZ)<.14);
  assert.equal(waterModesVisible(world,{x:45,z:2.5,mode:'walk'},null,false),true);

  // Winter: lake freezes, piers hide, ice floor is 0 m and walkable/drivable.
  world.setLakeFrozen(true);
  world.setPiers(false);
  assert.equal(world.summerPiers,false);
  assert.equal(world.floor(iceX,iceZ),0);
  assert.equal(world.collide(iceX,iceZ,.26),null);
  assert.equal(world.onWater(iceX,iceZ),true);
  assert.equal(waterModesVisible(world,{x:45,z:2.5,mode:'walk'},null,true),false);
  assert.equal(shoreName(world,iceX,iceZ,'walk'),'Winter Carnival · Lake Mendota');
  assert.equal(shoreName(world,-220,-180,'walk'),'Frozen Lake Mendota');

  // Walk smoothly off Lakeside Steps right out onto the frozen ice!
  const state={mode:'walk'};
  const player=new Player(world,state,{step(){}},()=>{});
  player.relocate({x:45.2,z:2.49,yaw:0,pitch:-10});
  player.keys.add('KeyW');
  for(let i=0;i<240;i++)player.tick(1/60);
  assert.ok(state.z<waterline(state.x)-3,'Walker stepped past shoreline onto frozen lake (z='+state.z+')');
  assert.equal(state.foot,0,'Standing directly on frozen lake surface');

  // Bicycle and Hot Dog Mobile can travel across frozen Lake Mendota too.
  for(const mode of ['bike','recumbent','hotdog']){
    const s={mode};
    const p=new Player(world,s,{step(){}},()=>{});
    p.relocate({x:45,z:-10,yaw:0,pitch:0});
    p.keys.add('KeyW');
    for(let i=0;i<60;i++)p.tick(1/60);
    assert.ok(s.z<-12,`${mode} travels out onto frozen lake`);
    assert.equal(s.foot,0);
  }

  // Car driving on frozen ice treats ice as smooth drivable surface and crosses shoreline steps.
  const carState={mode:'car',x:45,z:-10,yaw:0,pitch:0,foot:0,speed:0};
  const carPlayer=new Player(world,carState,{step(){}},()=>{});
  carPlayer.driving.begin({x:45,z:-10,dx:0,dz:-1,foot:0,distance:0,braking:0,width:1.8,half:2.2});
  assert.equal(carPlayer.driving.paved(45,-10),true,'frozen lake ice is drivable at full road speed');
  assert.equal(carPlayer.driving.blocked(45,-14,0,-1,.12),null,'car can drive on frozen ice');

  // Motorcycle can mount & ride on frozen Lake Mendota in Winter.
  const motoState={mode:'walk',x:45,z:-10,yaw:0,pitch:0,foot:0,speed:0,bike:'vfour'};
  const motoPlayer=new Player(world,motoState,{step(){}},()=>{});
  assert.equal(motoPlayer.ride.mount({x:45,z:-10,yaw:0}),true,'motorcycle can mount on frozen ice');
  assert.equal(motoPlayer.ride.bar(45,-14,0),null,'motorcycle can ride on frozen ice');

  // World boundary still stops players from leaving the playable lake.
  assert.equal(world.collide(world.minX-10,-200,.26),'boundary');
  assert.equal(world.collide(0,world.minZ-10,.26),'boundary');
});

test('Lady Liberty and Winter Carnival collisions are active only in winter',()=>{
  world.setLakeFrozen(true);
  assert.equal(world.collide(WINTER_LIBERTY.x,WINTER_LIBERTY.z,.26),'winterObject','Lady Liberty head collides in winter');
  assert.equal(world.collide(WINTER_LIBERTY.torchX,WINTER_LIBERTY.torchZ,.26),'winterObject','Lady Liberty torch arm collides in winter');
  assert.equal(world.collide(33,-17,.26),'winterObject','West carnival fire pit collides in winter');
  assert.equal(world.collide(60,-17,.26),'winterObject','East carnival fire pit collides in winter');

  // Outside winter, winterObject obstacles vanish completely.
  world.setLakeFrozen(false);
  world.setPiers(false);
  assert.equal(world.collide(WINTER_LIBERTY.x,WINTER_LIBERTY.z,.26),'lake');
  assert.equal(world.waterways.blocked(WINTER_LIBERTY.x,WINTER_LIBERTY.z,.62),null,'boats pass freely when lake is not frozen');
});

test('fishing and open-water audio are disabled while Lake Mendota is frozen',()=>{
  world.setLakeFrozen(true);
  assert.equal(atRod(world,{x:45.2,z:2.49,foot:.45,mode:'walk'}),false);
  assert.equal(castLane(world,{x:45.2,z:2.49,yaw:0,mode:'walk'}),null);

  const audio=new Outdoors(world,true,1);
  audio.zone='game';
  audio.ctx={currentTime:0};
  audio.tracks={lake:{gain:{setTargetAtTime(){}}},grove:{gain:{setTargetAtTime(){}}}};
  audio.due={steps:Infinity,bell:Infinity,bike:Infinity,lake:Infinity,grove:Infinity};
  audio.update({x:45,z:2,mode:'walk',speed:0});
  assert.equal(audio.bed.lake,0,'lapping water audio is silenced when lake is frozen');

  world.setLakeFrozen(false);
  audio.update({x:45,z:2,mode:'walk',speed:0});
  assert.ok(audio.bed.lake>0,'lapping water audio returns when lake is unfrozen');
});

test('WinterLake decodes sculpted Lady Liberty GLB, builds Carnival, and ignites torch brightly at night',()=>{
  const glbBytes=readFileSync(new URL('../public/art/lady-liberty.glb',import.meta.url));
  const parsed=parseLibertyGLB(glbBytes);
  assert.ok(parsed.bodyGeometry.attributes.position.count>4000,'Lady Liberty body mesh has high-detail sculpted geometry');
  assert.ok(parsed.flameGeometry&&parsed.flameGeometry.attributes.position.count>200,'Lady Liberty sculpted torch flame primitive is present');
  assert.ok(parsed.imageSlice&&parsed.imageSlice.mimeType==='image/webp'&&parsed.imageSlice.bytes.byteLength>20000,'embedded WebP patina texture is present');
  assert.ok(parsed.bodyGeometry.boundingBox.min.y<=-0.4,'statue base extends below y=0 ice plane for gap-free immersion');
  assert.ok(parsed.flameGeometry.boundingBox.max.y>=7.5,'sculpted torch flame rises ~8 m above Lake Mendota ice');
  parsed.bodyGeometry.dispose();
  parsed.flameGeometry.dispose();

  world.setLakeFrozen(false);
  const scene=new T.Scene();
  const light={solid:new T.ShaderMaterial(),u:{climate:{value:new T.Vector4(0,0,0,0)},dusk:{value:new T.Vector4(0,1,0,0)}}};
  const winter=new WinterLake(scene,world,light);
  winter.libertyFlameMat=new T.MeshStandardMaterial({emissive:new T.Color(0xffe09a),emissiveIntensity:.76});
  assert.equal(winter.group.visible,false,'hidden outside winter');

  world.setLakeFrozen(true);
  winter.update(12,new T.PerspectiveCamera(),0);
  assert.equal(winter.group.visible,true,'visible in winter');
  assert.equal(winter.flameAura.visible,false,'daylight shows clean sculpted flame without night aura');
  const dayEmissive=winter.libertyFlameMat.emissiveIntensity;

  winter.update(12,new T.PerspectiveCamera(),1);
  const nightEmissive=winter.libertyFlameMat.emissiveIntensity;
  assert.ok(nightEmissive>dayEmissive*3,`sculpted torch flame ignites strongly at night (day=${dayEmissive}, night=${nightEmissive})`);
  assert.equal(winter.flameAura.visible,true,'flickering night flame aura activates at dusk/night');
  assert.ok(WINTER_LAKE_LIGHTS[0].power>1,'Lady Liberty torch exports warm night light source');

  winter.libertyFlameMat.dispose();
  winter.dispose();
  assert.equal(scene.children.length,0);
  world.setLakeFrozen(false);
});

test('thawing Lake Mendota recovers a player standing on ice back to shore',()=>{
  world.setLakeFrozen(true);
  const state={mode:'walk'};
  const player=new Player(world,state,{step(){}},()=>{});
  player.relocate({x:45,z:-24,yaw:0,pitch:0});
  assert.equal(state.foot,0);

  world.setLakeFrozen(false);
  assert.ok(world.floor(state.x,state.z)<.14);
  const moved=player.landShore();
  assert.equal(moved,true,'landShore returns player from open water to shore');
  assert.ok(world.floor(state.x,state.z)>=.14,'recovered player stands on dry shore');
  assert.equal(world.collide(state.x,state.z,.26),null,'recovered player is clear of obstacles');
});

test('Summer piers toggle is removed from Settings UI while shaders wire frozen Lake Mendota on WebGL 2 and WebGPU',()=>{
  const ui=readFileSync(new URL('../src/interface.js',import.meta.url),'utf8');
  assert.doesNotMatch(ui,/Summer piers/,'redundant Summer piers Settings row is removed');
  assert.doesNotMatch(ui,/data-do="piers"/,'piers toggle button is removed from Settings');

  const weather=readFileSync(new URL('../src/weather.js',import.meta.url),'utf8');
  const nativeWater=readFileSync(new URL('../src/native-water.js',import.meta.url),'utf8');
  assert.match(weather,/smoothstep\(\.5,\.95,foliageYear\.x\)/,'WebGL 2 lake shader freezes in winter');
  assert.match(nativeWater,/smoothstep\(\.5,\.95,frame\.foliageYear\.x\)/,'WebGPU lake shader freezes in winter');
});
