// Run with node tests/nick-exterior.mjs.
// Verifies Nicholas Recreation Center ("The Nick", way 1000383053) exterior
// architecture along W. Dayton St. and N. Lake St.: alternating glazed/opaque
// bays, continuous champagne-bronze horizontal fascia bands, recessed Dayton &
// Lake entrances with canopies & signage, stepped roof profile + drone clearance,
// night glazing apertures, WebGPU shader parity, and triangle budgets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {registerGlazing} from '../src/building-glazing.js';
import {roomStride} from '../src/window-programs.js';
import {Drone} from '../src/drone.js';
import {nick as nickDest} from '../src/destinations.js';
import {nickId,nickHeights} from '../src/district-nick.js';
import {
  BRONZE,CUT_STONE,ENAMEL,GLASS,IRON_SASH,LETTERS,LOUVRES,MILK_GLASS,OAK,PAVING,TERRACOTTA,
} from '../src/landmark-surfaces.js';

const load=name=>gunzipSync(readFileSync(new URL(`../public/world/${name}.gz`,import.meta.url)));
const rawH=load('height');
const world=new Campus(
  JSON.parse(load('campus')),
  new Int16Array(rawH.buffer,rawH.byteOffset,rawH.byteLength/2),
  new Uint8Array(load('backdrop')),
);
const env={altitude:(x,z)=>world.altitude(x,z),floor:(x,z)=>world.floor(x,z),street:world.street};
const b=world.buildings.find(x=>x[0]===nickId);
assert(b,'missing Nicholas Recreation Center (way 1000383053)');

// 1. All three LODs: valid finite geometry, unit normals, no reserved street tiles, within budget.
const budgets=[9800,2540,1500];
const batches=[];
for(let lod=0;lod<3;lod++){
  const m=new Batch();
  building(m,b,env,lod);
  const tris=m.idx.length/3;
  assert(tris>0&&tris<=budgets[lod],`Nick LOD ${lod} triangles ${tris} exceeds ${budgets[lod]}`);
  assert.equal(m.pos.length,m.tile.length*3,`LOD ${lod} pos/tile mismatch`);
  assert.equal(m.uv.length,m.tile.length*2,`LOD ${lod} uv/tile mismatch`);
  for(const k of ['pos','ns','uv','tile'])assert(m[k].every(Number.isFinite),`LOD ${lod} non-finite ${k}`);
  assert(m.tile.every(t=>t>-48||t<-59),`LOD ${lod} reserved street tile collision`);
  for(let i=0;i<m.ns.length;i+=3){
    const len2=m.ns[i]**2+m.ns[i+1]**2+m.ns[i+2]**2;
    assert(len2>0.95,`LOD ${lod} degenerate normal at vertex ${i/3}`);
  }
  batches.push(m);
}

// 2. Material palette & alternating glazed/opaque bay coverage on LOD 0.
const m0=batches[0];
const hasTile=tile=>m0.tile.some(t=>Math.round(t)===tile);
for(const [name,tile] of [
  ['IRON_SASH curtain wall',IRON_SASH],
  ['GLASS vestibule doors',GLASS],
  ['MILK_GLASS canopy/clerestory glow',MILK_GLASS],
  ['CUT_STONE precast concrete',CUT_STONE],
  ['ENAMEL ribbed zinc metal',ENAMEL],
  ['TERRACOTTA accent panels',TERRACOTTA],
  ['BRONZE champagne fascia bands',BRONZE],
  ['OAK entry soffits',OAK],
  ['LOUVRES rooftop mechanical screen',LOUVRES],
  ['PAVING entry threshold',PAVING],
  ['LETTERS architectural signage',LETTERS],
]){
  assert(hasTile(tile),`missing ${name} (tile ${tile})`);
}

// 3. Continuous horizontal champagne-bronze fascia bands turn all 4 sides at all 3 levels.
for(const [label,[lo,hi]] of [
  ['band1',nickHeights.band1],
  ['band2',nickHeights.band2],
  ['crown',nickHeights.crown],
]){
  let north=0,south=0,east=0,west=0;
  for(let i=0;i<m0.tile.length;i++){
    if(Math.round(m0.tile[i])!==BRONZE)continue;
    const x=m0.pos[i*3],y=m0.pos[i*3+1],z=m0.pos[i*3+2];
    if(y<lo-0.1||y>hi+0.1)continue;
    if(z<694)north++;
    if(z>743)south++;
    if(x>201)east++;
    if(x<82)west++;
  }
  assert(north>=8&&south>=8&&east>=4&&west>=8,
    `fascia ${label} missing corner turn: N=${north} S=${south} E=${east} W=${west}`);
}

// 4. Raycast recessed Dayton & Lake entrances, headroom, and signage placement.
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const mesh=m0.mesh(mat);
const ray=new T.Raycaster();
function cast(origin,dir,far){
  ray.set(new T.Vector3(...origin),new T.Vector3(...dir).normalize());
  ray.far=far;
  const hit=ray.intersectObject(mesh,false)[0];
  assert(hit,`missing surface from ${origin} dir ${dir}`);
  return {
    tile:Math.round(mesh.geometry.attributes.tile.getX(hit.face.a)),
    point:hit.point,
    dist:hit.distance,
  };
}

// NW Dayton St. main entry (x=83.2 center -> x=83.65 hits glass door leaf pane)
{
  const grade=world.altitude(83.2,684.5);
  const doorHit=cast([83.65,grade+1.5,682.0],[0,0,1],8);
  assert.equal(doorHit.tile,GLASS,`Dayton door tile=${doorHit.tile}`);
  assert(doorHit.point.z>686.5,`Dayton entry not recessed inward (hit z=${doorHit.point.z.toFixed(2)})`);
  // Overhead cantilevered canopy above entry threshold with generous headroom (> 3.2 m)
  const canopyHit=cast([83.2,grade+1.6,684.6],[0,1,0],6);
  assert(canopyHit.point.y-grade>3.2,`Dayton canopy headroom too low (${(canopyHit.point.y-grade).toFixed(2)} m)`);
}

// NE Lake St. recessed entry (Edge 12 north end, near z=700 -> z=700.35 hits glass door leaf pane)
{
  const grade=world.altitude(204.5,700.0);
  const doorHit=cast([206.0,grade+1.5,700.35],[-1,0,0],8);
  assert.equal(doorHit.tile,GLASS,`Lake door tile=${doorHit.tile}`);
  assert(doorHit.point.x<202.0,`Lake entry not recessed inward (hit x=${doorHit.point.x.toFixed(2)})`);
  const canopyHit=cast([203.8,grade+1.6,700.0],[0,1,0],6);
  assert(canopyHit.point.y-grade>3.2,`Lake canopy headroom too low (${(canopyHit.point.y-grade).toFixed(2)} m)`);
}

// Signage glyphs present on both Dayton (north) and Lake (east) faces
let northLetters=0,eastLetters=0;
for(let i=0;i<m0.tile.length;i++){
  if(Math.round(m0.tile[i])!==LETTERS)continue;
  const x=m0.pos[i*3],z=m0.pos[i*3+2];
  if(z<694)northLetters++;
  if(x>201.5)eastLetters++;
}
assert(northLetters>=100,`Dayton signage glyphs too sparse (${northLetters})`);
assert(eastLetters>=80,`Lake signage glyphs too sparse (${eastLetters})`);

// 5. Stepped roof profile & drone clearance over all volumes.
const roofProbes=[
  ['mainDeck',126.5,693.0,nickHeights.roof,0.2],
  ['gymClerestory',104.0,716.0,nickHeights.gymClerestory,0.2],
  ['mechScreen',158.0,719.0,nickHeights.mechScreen,0.2],
  ['aquaticMonitor',192.0,720.0,nickHeights.aquaticMonitor,0.2],
];
const player={state:{x:nickDest.x,z:nickDest.z,yaw:0,foot:world.floor(nickDest.x,nickDest.z),mode:'walk'},
  eye:world.floor(nickDest.x,nickDest.z)+1.7,keys:new Set(),pad:[0,0],stickBoost:false};
const drone=new Drone(world,player);
for(const [label,x,z,expected,tol] of roofProbes){
  const hit=cast([x,40,z],[0,-1,0],30);
  assert(Math.abs(hit.point.y-expected)<=tol,`${label} roof height ${hit.point.y.toFixed(2)} vs ${expected}`);
  const clearance=drone.roof(x,z);
  assert(clearance>=hit.point.y-0.12,`${label} drone roof ${clearance.toFixed(2)} below mesh ${hit.point.y.toFixed(2)}`);
}
assert(nickHeights.mechScreen>nickHeights.gymClerestory&&nickHeights.gymClerestory>nickHeights.aquaticMonitor&&
  nickHeights.aquaticMonitor>nickHeights.roof,'stepped roof heights must descend cleanly across volumes');

// 6. Night lighting apertures & window program (style 7 warm athletic/commons glow) + WebGPU LOUVRES parity.
const litMesh=registerGlazing(m0.mesh(mat),true);
const apertures=litMesh.userData.apertures||[];
assert(apertures.length>=80,`expected >= 80 night glazing apertures, got ${apertures.length}`);
const uvAttr=litMesh.geometry.attributes.uv;
let styledCount=0;
for(let i=0;i<uvAttr.count;i++){
  if(Math.round(m0.tile[i])===IRON_SASH&&Math.floor((uvAttr.getX(i)+0.01)/roomStride)===-7)styledCount++;
}
assert(styledCount>=200,`expected warm athletic window program on IRON_SASH panes, got ${styledCount}`);

const wgsl=readFileSync(new URL('../src/native-surface.js',import.meta.url),'utf8');
assert(wgsl.includes('id== -32'),'native-surface.js missing LOUVRES (-32) WebGPU parity');

// 7. Existing Dayton badminton entry & Lake sidewalk approaches stay unobstructed.
for(const pt of [[nickDest.x,nickDest.z],[83.2,682.0],[206.5,700.0],[206.5,725.0]]){
  assert.equal(world.collide(pt[0],pt[1],0.415),null,`approach blocked at ${pt}`);
}

mesh.geometry.dispose();
litMesh.geometry.dispose();
console.log('nick-exterior passed', {
  tris:batches.map(b=>b.idx.length/3),
  apertures:apertures.length,
  northLetters,eastLetters,
});
