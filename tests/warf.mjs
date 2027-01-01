// UW 487, WARF Office Building (610 Walnut St).
// Checks tower geometry, both ~9 m recessed corners at walking height,
// north entrance stairs & Walnut Street paved approach, south directory stop,
// east service ramp separation, 3DEP roof probes, shadows, streaming and drone clearance.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,dist} from '../src/geo.js';
import {Player} from '../src/player.js';
import {Guide} from '../src/guide.js';
import {Drone} from '../src/drone.js';
import {TEACHING} from '../src/destinations.js';
import {academicDoors} from '../src/directory-doors.js';
import {arrivalBlocks} from '../src/arrival-blocks.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';
import {DistantShadow} from '../src/distant-shadow.js';
import {CUT_STONE,GLASS,IRON_SASH,LETTERS,STAIR,facadeDetail} from '../src/landmark-surfaces.js';
import {
  warfId,baseY,plazaY,crownY,roofY,parapetY,shaftY,pentY,
  ptA,ptB,ptD,ptE,nwCorner,seCorner,northDoor,eastDoor,southDoor,
  northStair,eastStair,flagpoles,centerPlanter
} from '../src/warf-site.js';

const read=k=>gunzipSync(readFileSync(new URL('../public/world/'+k+'.gz',import.meta.url)));
const raw=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.length/2));
const warf=world.buildings.find(b=>b[0]===warfId);
assert(warf,'WARF building missing');
const stop=TEACHING.find(t=>t.mapId===487);
const player=mode=>new Player(world,{mode},{step(){},ring(){}},()=>{});
const drone=new Drone(world,player('walk'));

// 1. South directory stop & arrival streaming preserved intact.
assert.equal(stop.osm,warfId);
assert(dist(stop.x,stop.z,-2114.27,107.44)<.01,'south directory stop moved');
assert(dist(...academicDoors[warfId].slice(0,2),southDoor[0],southDoor[1])<.01,'south door anchor moved');
const blocks=arrivalBlocks(world,stop);
assert(blocks.some(r=>r.items.includes(warf)),'WARF missing from arrival blocks');

// 2. Recessed ~9 m x 9 m geometry & district worker streaming parity.
const nwLegNS=Math.hypot(nwCorner[0]-ptA[0],nwCorner[1]-ptA[1]);
const nwLegEW=Math.hypot(ptB[0]-nwCorner[0],ptB[1]-nwCorner[1]);
const seLegNS=Math.hypot(seCorner[0]-ptD[0],seCorner[1]-ptD[1]);
const seLegEW=Math.hypot(ptE[0]-seCorner[0],ptE[1]-seCorner[1]);
for(const leg of [nwLegNS,nwLegEW,seLegNS,seLegEW])assert(leg>8.5&&leg<9.5,'recess leg ~9m: '+leg);

const seed=districtSeed(world);
seed.buildings=[warf];
const packet=openDistrict(structuredClone(seed));
// Verify interior points of BOTH recessed corners are open in both main world and worker packet.
const nwInside=[nwCorner[0]+2.2,nwCorner[1]-2.2];
const seInside=[seCorner[0]+2.2,seCorner[1]-2.2];
assert(!world.collide(...nwInside,.37),'NW recess blocked in main world');
assert(!world.collide(...seInside,.37),'SE recess blocked in main world');
assert(packet.solid.get(...nwInside).every(o=>o.b?.[0]!==warfId||!world.collide(...nwInside,.37)));
assert(packet.solid.get(...seInside).every(o=>o.b?.[0]!==warfId||!world.collide(...seInside,.37)));

// 3. Mesh LOD budgets, finite attributes, drone clearance, 3DEP roof probes & architectural raycasts.
const material=new T.MeshBasicMaterial({side:T.DoubleSide}),ray=new T.Raycaster(),counts=[];
let closeHit;
for(let lod=0;lod<3;lod++){
  const m=new Batch();
  building(m,warf,world,lod);
  const tris=m.idx.length/3;
  counts.push(tris);
  assert(tris>0&&tris<=[2050,170,120][lod],'WARF LOD '+lod+' budget: '+tris);
  if(lod===1)assert(!facadeDetail(m,lod).landmark,'LOD 1 should use distant facade path');
  for(const a of [m.pos,m.ns,m.uv,m.tile])assert(a.every(Number.isFinite));
  for(let i=0;i<m.pos.length;i+=3){
    const x=m.pos[i],y=m.pos[i+1],z=m.pos[i+2];
    if(y>9)assert(drone.roof(x,z)>=y-.001,'drone roof clearance exposed at '+[x,y,z]);
  }
  const mesh=m.mesh(material);
  const hit=(x,y,z,dx,dy,dz)=>{
    ray.ray.origin.set(x,y,z);ray.ray.direction.set(dx,dy,dz).normalize();
    const h=ray.intersectObject(mesh,false)[0];
    if(h)return {tile:m.tile[h.face.a],y:h.point.y,d:h.distance}
  };
  // Check central penthouse peak and gravel roof across all LODs.
  assert(Math.abs(hit(-2120.2,70,82.8,0,-1,0).y-pentY)<.05,'central penthouse at LOD '+lod);
  assert(Math.abs(hit(-2130,70,76,0,-1,0).y-roofY)<.05,'main roof deck at LOD '+lod);
  if(lod===0){
    closeHit=hit;
    assert(m.tile.filter(t=>t===LETTERS).length>=12*4,'WARF signage letters missing');
    // South directory entrance glass (offset from center meeting stile onto glass leaf).
    assert.equal(hit(southDoor[0]+.45,plazaY+1.5,southDoor[1]+1.5,0,0,-1)?.tile,GLASS,'south door glass');
    // North & east recessed lobby entrance glass.
    assert.equal(hit(northDoor[0]+.45,plazaY+1.5,northDoor[1]-1.2,0,0,1)?.tile,GLASS,'north recessed door glass');
    assert.equal(hit(eastDoor[0]+1.2,plazaY+1.5,eastDoor[1]+.45,-1,0,0)?.tile,GLASS,'east recessed door glass');
    // Overhanging triangular soffits above BOTH ~9 m recessed corners at crownY (50.6 m).
    for(const pt of [nwInside,seInside]){
      const soff=hit(pt[0],plazaY+2,pt[1],0,1,0);
      assert(soff&&Math.abs(soff.y-crownY)<.05,'recess overhang soffit at '+pt);
      assert.equal(soff.tile,CUT_STONE);
    }
    // Paired upper window rows on west, south and NE diagonal crown.
    assert.equal(hit(-2140,52.9,81,1,0,0)?.tile,IRON_SASH,'west upper window row 1');
    assert.equal(hit(-2140,56.2,81,1,0,0)?.tile,IRON_SASH,'west upper window row 2');
    assert.equal(hit(-2118.6,52.9,103,0,0,-1)?.tile,IRON_SASH,'south upper window row 1');
    assert.equal(hit(-2118.6,56.2,103,0,0,-1)?.tile,IRON_SASH,'south upper window row 2');
    assert.equal(hit(-2105,52.9,66,-1,0,1)?.tile,IRON_SASH,'NE diagonal upper window row 1');
    assert.equal(hit(-2105,56.2,66,-1,0,1)?.tile,IRON_SASH,'NE diagonal upper window row 2');
    // Rooftop twin shaft enclosures and west HVAC unit.
    assert(Math.abs(hit(-2124.2,70,72.2,0,-1,0).y-shaftY)<.05,'NW rooftop shaft enclosure');
    assert(Math.abs(hit(-2110.5,70,85.8,0,-1,0).y-shaftY)<.05,'SE rooftop shaft enclosure');
    assert(Math.abs(hit(-2132.5,70,89.0,0,-1,0).y-59.78)<.05,'west rooftop HVAC unit');
    // Verify 3DEP roof probes from campus-buildings.json.
    const survey=JSON.parse(readFileSync(new URL('../scripts/campus-buildings.json',import.meta.url)));
    const probes=survey.buildings.find(r=>r[1]===warfId).at(-1);
    let errSum=0,nProbes=0;
    for(let k=0;k<probes.length;k+=3){
      const h=hit(probes[k],75,probes[k+1],0,-1,0);
      assert(h,'missed roof probe at '+[probes[k],probes[k+1]]);
      errSum+=Math.abs((h.y-baseY)-probes[k+2]);
      nProbes++
    }
    assert(errSum/nProbes<.55,'3DEP roof probe MAE too high: '+(errSum/nProbes));
  }
}

// 4. Distant shadow proxy covers lower recessed volume, crown, and rooftop penthouse.
{
  const shadow=new DistantShadow({altitude:world.altitude.bind(world),buildingsGrid:{near:()=>[warf]},treesGrid:{near:()=>[]}},{});
  shadow.rebuild(warf.x,warf.z,new T.Vector3(1,1,1),null);
  const proxy=shadow.scene.children[0].geometry;
  proxy.computeBoundingBox();
  assert(proxy.boundingBox.min.y>=3.79&&Math.abs(proxy.boundingBox.max.y-pentY)<.02,'shadow proxy bounds');
  assert(proxy.index.count<=3*200,'shadow proxy triangles');
}

// 5. North stairs, east stairs, paving (zero grass bleed), and east service ramp separation.
for(const x of [-2109.5,-2108.0,-2103.5,-2102.0]){
  let prevY;
  for(let z=51.0;z<=71.5;z+=.25){
    const y=world.floor(x,z);
    if(prevY!==undefined)assert(Math.abs(y-prevY)<.085,'north approach grade kink at '+[x,z]);
    prevY=y;
    assert(!world.onLawn(x,z),'grass bleed on north approach at '+[x,z]);
    assert(!world.collide(x,z,.35),'north approach blocked at '+[x,z]);
    if(z>northStair.zToe+.08&&z<northStair.zTop-.08){
      const tread=closeHit(x,y+.25,z,0,-1,0);
      assert.equal(tread?.tile,STAIR,'missing north stair tread at '+[x,z]);
      assert(tread.y>world.altitude(x,z)-.01,'terrain above north tread at '+[x,z]);
      assert(Math.abs(tread.y-y)<.12,'north stair eye-height mismatch at '+[x,z]);
    }
  }
}
for(const z of [76.5,82.0]){
  let prevY;
  for(let x=-2088.0;x>=-2099.0;x-=.25){
    const y=world.floor(x,z);
    if(prevY!==undefined)assert(Math.abs(y-prevY)<.085,'east approach grade kink at '+[x,z]);
    prevY=y;
    assert(!world.onLawn(x,z),'grass bleed on east steps at '+[x,z]);
    assert(!world.collide(x,z,.35),'east steps blocked at '+[x,z]);
    if(x>eastStair.xTop+.08&&x<eastStair.xToe-.08){
      const tread=closeHit(x,y+.25,z,0,-1,0);
      assert.equal(tread?.tile,STAIR,'missing east stair tread at '+[x,z]);
      assert(tread.y>world.altitude(x,z)-.01,'terrain above east tread at '+[x,z]);
    }
  }
}
// Handrails, planters, flagpoles and retaining cheeks must block collision.
for(const rx of northStair.rails)assert.equal(world.collide(rx,61.8,.22),'wall','north handrail '+rx);
for(const rz of eastStair.rails)assert.equal(world.collide(-2093.6,rz,.22),'wall','east handrail '+rz);
assert.equal(world.collide(centerPlanter[0],centerPlanter[1],.22),'wall','center plaza planter');
for(const [fx,fz] of flagpoles)assert.equal(world.collide(fx,fz,.22),'wall','flagpole');
// East service ramp (south of z=91) must stay separate and untouched.
assert(world.altitude(-2090,96)<2.7,'east service ramp altered at (-2090,96)');
assert(world.altitude(-2092,98)<2.4,'east service ramp altered at (-2092,98)');
assert.equal(world.collide(-2095.6,88.0,.22),'wall','east plaza retaining curb south of east steps');

// 6. Walking, cycling and recumbent traversal: Walnut walk -> north stairs -> both recesses,
//    east plaza steps, and south directory stop + Guide arrival.
const modes=[['walk',.219],['bike',.302],['recumbent',.33]];
for(const [mode,r] of modes){
  const p=player(mode),s=p.state;
  function drive(x,z,u,v,door=false){
    p.relocate({x,z,yaw:Math.atan2(u-x,z-v)*180/Math.PI,pitch:0});
    p.keys.add('KeyW');
    const len=dist(x,z,u,v);
    for(let k=0;k<1600;k++){
      p.tick(1/60);
      assert(!world.collide(s.x,s.z,r),mode+' collided at '+[s.x,s.z]);
      if(dist(x,z,s.x,s.z)>len-.05||door&&dist(s.x,s.z,u,v)<r+.04)break
    }
    const gap=dist(s.x,s.z,u,v);
    assert(gap<(door?r+.06:.22),mode+' stopped at '+[s.x,s.z]+' before '+[u,v]);
    p.stop()
  }
  // Walnut Street north approach -> north stairs -> upper plaza -> NW recessed corner.
  drive(-2103.5,51.0,-2103.5,67.0);
  drive(-2103.5,67.0,nwInside[0],nwInside[1]);
  drive(nwInside[0],nwInside[1],-2103.5,67.0);
  drive(-2103.5,67.0,-2103.5,51.0);
  // Upper plaza -> SE recessed corner & east steps round trip.
  drive(-2101.0,79.5,seInside[0],seInside[1]);
  drive(-2101.0,76.8,-2089.0,76.8);
  drive(-2089.0,76.8,-2101.0,76.8);
  // South directory stop -> south entrance doors.
  drive(stop.x,stop.z,southDoor[0],southDoor[1],true);
}

// Jump landing check inside NW recess and at south directory stop.
for(const pt of [nwInside,seInside,[stop.x,stop.z]]){
  const p=player('walk');
  p.relocate({x:pt[0],z:pt[1],yaw:0,pitch:0});
  assert(!world.onLawn(pt[0],pt[1]),'lawn at '+pt);
  p.jump();
  for(let i=0;i<121;i++)p.tick(1/60);
  assert(!p.airborne&&Math.abs(p.state.foot-world.floor(pt[0],pt[1]))<.015);
}

// Guide routing to preserved south directory stop.
const loader=registerHooks({load(url,ctx,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,ctx)
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const atlas=Object.assign(Object.create(Atlas.prototype),{world});
for(const [mode] of modes){
  const p=player(mode),s=p.state,g=new Guide(p,atlas);
  p.relocate({x:-2114.2,z:121.0,yaw:0,pitch:0});s.target=stop;
  const route=atlas.routeTo(stop,s);
  assert(route.distance<25&&g.start(),mode+' route to WARF south stop');
  for(let i=0;i<500&&g.active;i++)g.tick(.066);
  assert.equal(g.reason,'arrived');
  assert(dist(s.x,s.z,stop.x,stop.z)<.02)
}

console.log('WARF Office Building',counts,'recesses, stairs, roof probes, shadow, streaming and directory OK');
