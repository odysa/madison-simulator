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
import {
  WINTER_LIBERTY_VISITORS,WINTER_STROLL_PATH,WINTER_STROLL_VISITORS,
  FIRE_PITS,TENTS,POSTS,RINK,KITE_SPECS
} from '../src/winter-lake-site.js';
import {CHARACTERS} from '../src/characters.js';
import {CampusLife} from '../src/life.js';
import {crowdPresence} from '../src/people.js';
import {Promenade} from '../src/life-promenade.js';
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

test('Lady Liberty winter crowd has exact ice grounding, diverse avatars, and full clearances',()=>{
  world.setLakeFrozen(true);
  const prom=new Promenade(world);
  const validIds=new Set(CHARACTERS.map(c=>c.id));
  const usedIds=new Set();

  const lc=Math.cos(WINTER_LIBERTY.yaw),ls=Math.sin(WINTER_LIBERTY.yaw);
  const libPt=(lx,lz)=>[WINTER_LIBERTY.x+lx*lc+lz*ls,WINTER_LIBERTY.z-lx*ls+lz*lc];
  const [hx,hz]=libPt(2.35,-.30);
  const [ax,az]=libPt(-2.70,-.52);

  const totalCount=WINTER_LIBERTY_VISITORS.length+WINTER_STROLL_VISITORS.length;
  assert.ok(totalCount>=8&&totalCount<=12,`expected 8-12 winter visitors, got ${totalCount}`);

  for(const v of WINTER_LIBERTY_VISITORS){
    assert.ok(validIds.has(v.character),`${v.id} uses valid avatar preset ${v.character}`);
    assert.ok(!usedIds.has(v.character),`${v.id} uses distinct avatar preset ${v.character}`);
    usedIds.add(v.character);

    assert.equal(world.floor(v.x,v.z),0,`${v.id} stands cleanly at y=0 ice elevation`);
    assert.equal(world.onWater(v.x,v.z),true,`${v.id} stands on frozen Lake Mendota`);
    assert.equal(world.collide(v.x,v.z,.45),null,`${v.id} clears all winterObject colliders`);
    assert.equal(prom.blocked(v.x,v.z,0,-1,{idle:true}),false,`${v.id} clears Promenade checks`);

    // Outside Lady Liberty's snow aprons (generous margin so boots never sink into snow ovals).
    assert.ok(((v.x-hx)/4.0)**2+((v.z-hz)/3.0)**2>=1,`${v.id} clears Lady Liberty head snow apron`);
    assert.ok(((v.x-ax)/2.2)**2+((v.z-az)/1.8)**2>=1,`${v.id} clears Lady Liberty torch arm snow apron`);

    // Keep central Memorial Union Terrace -> Lady Liberty sightline corridor open.
    assert.ok(!(v.x>42.5&&v.x<49.5&&v.z>-29&&v.z<0),`${v.id} does not obstruct central Terrace sightline`);

    // Clear of warming fire pits & both visual and collision benches.
    for(const pit of FIRE_PITS){
      assert.ok(Math.hypot(v.x-pit.x,v.z-pit.z)>=1.75,`${v.id} clears fire pit`);
      for(const a of [-1.25,0,1.25]){
        for(const ang of [Math.PI+a,pit.yaw+Math.PI+a]){
          const bx=pit.x+Math.sin(ang)*2.55,bz=pit.z+Math.cos(ang)*2.55;
          assert.ok(Math.hypot(v.x-bx,v.z-bz)>=.95,`${v.id} clears fire pit bench`)
        }
      }
    }
    // Clear of tents, posts, rink snow berm, and kite stakes.
    for(const [px,pz] of POSTS)assert.ok(Math.hypot(v.x-px,v.z-pz)>=1.0,`${v.id} clears bunting post`);
    for(const k of KITE_SPECS)assert.ok(Math.hypot(v.x-k.ax,v.z-k.az)>=1.0,`${v.id} clears kite stake`);
    const rEll=Math.hypot((v.x-RINK.x)/RINK.rx,(v.z-RINK.z)/RINK.rz);
    assert.ok(rEll<=.86||rEll>=1.14,`${v.id} clears pond-hockey rink berm`);
  }

  for(const v of WINTER_STROLL_VISITORS){
    assert.ok(validIds.has(v.character),`${v.id} uses valid avatar preset ${v.character}`);
    assert.ok(!usedIds.has(v.character),`${v.id} uses distinct avatar preset ${v.character}`);
    usedIds.add(v.character);
  }
  for(let i=0;i<WINTER_STROLL_PATH.length-2;i+=2){
    const [ax0,az0,bx0,bz0]=[WINTER_STROLL_PATH[i],WINTER_STROLL_PATH[i+1],WINTER_STROLL_PATH[i+2],WINTER_STROLL_PATH[i+3]];
    const len=Math.hypot(bx0-ax0,bz0-az0),ux=(bx0-ax0)/len,uz=(bz0-az0)/len;
    for(let t=0;t<=1;t+=.1)for(const lat of [-.52,0,.52]){
      const px=ax0+(bx0-ax0)*t-uz*lat,pz=az0+(bz0-az0)*t+ux*lat;
      assert.equal(world.floor(px,pz),0,'stroll path stays on y=0 ice');
      assert.equal(world.collide(px,pz,.32),null,'stroll path clears all colliders');
      const rEll=Math.hypot((px-RINK.x)/RINK.rx,(pz-RINK.z)/RINK.rz);
      assert.ok(rEll<=.86||rEll>=1.14,'stroll path clears pond-hockey rink berm')
    }
  }
  world.setLakeFrozen(false);
});

test('Lady Liberty winter crowd renders only in winter and clears immediately on thaw',()=>{
  const makeLight=(night=0)=>({
    solid:new T.ShaderMaterial(),
    u:{time:{value:0},climate:{value:new T.Vector4(0,night,0,0)}},
    sun:new T.Vector3(.654,.602,.458).normalize()
  });
  const camera=new T.PerspectiveCamera(64,16/9,.065,11200);
  camera.position.set(46,1.65,-10);
  camera.rotation.set(0,0,0,'YXZ');
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();

  // 1. Non-winter (summer/spring/fall): ZERO ice visitors ever spawn, render, or collide.
  const jan=madisonDate(2026,1,20,13);
  for(const season of ['spring','summer','fall']){
    world.setLakeFrozen(conditions({season,weather:'clear',time:'noon'},jan).frozen);
    const life=new CampusLife(new T.Scene(),world,makeLight(0));
    life.update(camera,20,.016,2);
    const winterActive=[...life.people.active.keys()].filter(a=>a.winterLake);
    assert.equal(winterActive.length,0,`${season}: zero winter lake visitors active`);
    assert.equal(life.people.routes.some(r=>r.winterLake),false,`${season}: winter routes excluded`);
    assert.equal(life.around().people.filter(p=>p.z<-6).length,0,`${season}: zero people on open water`);
  }

  // 2. Winter Day: Lady Liberty & Winter Carnival visitors appear cleanly on y=0 ice.
  world.setLakeFrozen(true);
  const light=makeLight(0);
  const life=new CampusLife(new T.Scene(),world,light);
  life.update(camera,20,.016,2);
  const dayWinter=[...life.people.active.entries()].filter(([a,act])=>a.winterLake&&act.mesh.visible);
  assert.ok(dayWinter.length>=8,`Winter day shows lively crowd around Lady Liberty (got ${dayWinter.length})`);
  for(const [a,act] of dayWinter){
    assert.equal(act.mesh.position.y,0,`${a.id} grounded at y=0`);
    assert.equal(a.heroEligible,true,`${a.id} uses hero avatar LODs`);
  }

  // 3. Winter Night: torch & fire-pit pairs remain out together without splitting.
  light.u.climate.value.y=1;
  life.update(camera,20.05,.016,2);
  const nightWinter=[...life.people.active.entries()].filter(([a,act])=>a.winterLake&&act.mesh.visible);
  assert.ok(nightWinter.length>=6&&nightWinter.length<dayWinter.length,
    `Winter night keeps cozy torch/fire-pit crowd (${nightWinter.length} of ${dayWinter.length})`);
  const pairs=new Map();
  for(const a of life.people.winterLake.agents){
    if(a.pairPhase==null)continue;
    if(!pairs.has(a.pairPhase))pairs.set(a.pairPhase,[]);
    pairs.get(a.pairPhase).push(a)
  }
  for(const group of pairs.values()){
    assert.equal(group.length,2);
    for(const n of [0,.3,.5,.7,1]){
      assert.equal(crowdPresence(group[0],n),crowdPresence(group[1],n),'Winter pair never splits at night='+n)
    }
  }

  // 4. Live season switch Winter -> Summer: immediate eviction with zero stale meshes/shadows/collisions.
  world.setLakeFrozen(false);
  life.people.setLakeFrozen(false);
  assert.equal([...life.people.active.keys()].filter(a=>a.winterLake).length,0,'setLakeFrozen(false) immediately evicts winter actors');
  light.u.climate.value.y=0;
  life.update(camera,20.1,.016,2);
  assert.equal([...life.people.active.keys()].filter(a=>a.winterLake).length,0,'zero winter visitors after live thaw update');
  assert.equal(life.around().people.filter(p=>p.z<-6).length,0,'zero open-water collisions after live thaw');

  // 5. Live season switch back to Winter restores the crowd cleanly.
  world.setLakeFrozen(true);
  life.people.setLakeFrozen(true);
  life.update(camera,20.2,.016,2);
  const restored=[...life.people.active.entries()].filter(([a,act])=>a.winterLake&&act.mesh.visible);
  assert.equal(restored.length,dayWinter.length,'switching back to winter restores exact crowd');

  world.setLakeFrozen(false);
});
