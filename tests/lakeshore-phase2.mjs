// Run with node tests/lakeshore-phase2.mjs.
// Verifies Lakeshore Phase 2 architectural geometry, materials, roof silhouettes,
// WebGPU/WebGL 2 shader parity (SEAM_ROOF + TILE_ROOF), and triangle budgets
// for Elizabeth Waters, Kronshage complex + Holt Center, Dejope, and Elm Drive halls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {CUT_STONE,ENAMEL,GLASS,IRON_SASH,OAK,PAVING,PAINTED_SASH,GLASS_BLOCK,LOUVRES,LETTERS} from '../src/landmark-surfaces.js';
import {TILE_ROOF,SEAM_ROOF} from '../src/building-masonry.js';
import {kronEntries} from '../src/district-ground.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));
const env={altitude:(x,z)=>w.altitude(x,z),floor:(x,z)=>w.floor(x,z),street:w.street};

function build(id,lod=0){
  const b=w.buildings.find(x=>x[0]===id);
  assert(b,'missing building '+id);
  const m=new Batch();
  building(m,b,env,lod);
  const tris=m.idx.length/3;
  assert(tris>0&&tris<=[9800,2540,1500][lod],b[1]+' LOD '+lod+' tris='+tris);
  assert(m.tile.every(t=>t>-48||t<-59),b[1]+' reserved street tile');
  for(let i=0;i<m.ns.length;i+=3)assert(m.ns[i]**2+m.ns[i+1]**2+m.ns[i+2]**2>.95,b[1]+' bad normal');
  return {b,m,tris}
}
const hasTile=(m,t)=>m.tile.some(v=>Math.abs(v-t)<.001);
const maxY=m=>{let hi=-1e9;for(let i=1;i<m.pos.length;i+=3)if(m.pos[i]>hi)hi=m.pos[i];return hi};

// 1. Elizabeth Waters Hall (37751511): stepped terracotta hips, oxidized copper caps,
// rubble sandstone finish, courtyard stone terrace & arched loggia.
{
  const {b,m}=build(37751511,0);
  assert(hasTile(m,TILE_ROOF),'Waters missing terracotta TILE_ROOF');
  assert(hasTile(m,SEAM_ROOF),'Waters missing copper SEAM_ROOF');
  assert(hasTile(m,PAVING),'Waters missing stone courtyard terrace PAVING');
  assert(hasTile(m,PAINTED_SASH),'Waters missing casement PAINTED_SASH');
  assert(m.tile.some(t=>t%0.25===.0625),'Waters missing Madison sandstone rubble finish');
  assert(m.tile.filter(t=>t===TILE_ROOF).length>=60,'Waters stepped wing terracotta roofs missing');
  assert(maxY(m)>b[3]+20.5,'Waters copper turret roof peak too low');
  build(37751511,1);build(37751511,2);
}

// 2. Kronshage Complex (10 houses) + Holt Center (38226215) + Slichter (37965212).
for(const idStr of Object.keys(kronEntries)){
  const id=Number(idStr);
  const {b,m}=build(id,0);
  assert(m.tile.some(t=>t%0.25===.0625),b[1]+' missing sandstone rubble plinth');
  assert(hasTile(m,13),b[1]+' missing pitched weathered slate roof');
  assert(hasTile(m,GLASS_BLOCK),b[1]+' missing stair glass block');
  assert(hasTile(m,OAK),b[1]+' missing warm oak canopy soffit');
  assert(hasTile(m,SEAM_ROOF),b[1]+' missing copper ridge trim');
  const eave=id===38060694?11.2:b[4];
  assert(maxY(m)>b[3]+eave+1.5,b[1]+' pitched roof ridge too low');
  for(const lod of [1,2]){
    const {m:ml}=build(id,lod);
    assert(ml.tile.some(t=>t%0.25===.0625),b[1]+' LOD '+lod+' missing rubble finish');
  }
}
{
  const {b,m}=build(38226215,0);
  assert(m.tile.some(t=>t%0.25===.0625),'Holt Center missing sandstone rubble');
  assert(hasTile(m,SEAM_ROOF),'Holt Center missing copper clerestory roof');
  assert(hasTile(m,IRON_SASH),'Holt Center missing lounge glazing');
  assert(maxY(m)>b[3]+b[4]+3.2,'Holt Center clerestory monitor missing');
  build(38226215,1);build(38226215,2);
}
{
  const {m}=build(37965212,0);
  assert(m.tile.some(t=>t%0.25===.0625),'Slichter missing sandstone rubble');
  assert(hasTile(m,SEAM_ROOF),'Slichter missing copper stair-tower crown');
}

// 3. Dejope Residence Hall (173709889): limestone podium, Four Lakes Market glass & cedar,
// sedum green roof, layered buff/russet brick upper wings & signage.
{
  const {m}=build(173709889,0);
  assert(hasTile(m,CUT_STONE),'Dejope missing limestone CUT_STONE');
  assert(hasTile(m,OAK),'Dejope missing cedar soffits');
  assert(hasTile(m,IRON_SASH),'Dejope missing curtainwall glazing');
  assert(hasTile(m,LETTERS),'Dejope missing FOUR LAKES MARKET fascia lettering');
  assert(hasTile(m,128)&&hasTile(m,132),'Dejope missing layered russet + buff brick bays');
  build(173709889,1);build(173709889,2);
}

// 4. Elm Drive Residence Halls: Leopold (193571969) + Cole/Sullivan/Bradley/Phillips.
{
  const {b,m}=build(193571969,0);
  assert(hasTile(m,GLASS)&&hasTile(m,IRON_SASH),'Leopold missing glazed greenhouse & lounges');
  assert(hasTile(m,OAK),'Leopold missing cedar soffits');
  assert(hasTile(m,LETTERS),'Leopold missing LEOPOLD HALL fascia lettering');
  assert(maxY(m)>b[3]+b[4]+4.0,'Leopold rooftop greenhouse peak too low');
  build(193571969,1);build(193571969,2);
}
for(const id of [37970663,37550632,37862321,37862322]){
  const {b,m}=build(id,0);
  assert(hasTile(m,7),'Elm hall '+b[1]+' missing clay brick piers');
  assert(hasTile(m,CUT_STONE),'Elm hall '+b[1]+' missing limestone spandrel bands');
  assert(hasTile(m,ENAMEL),'Elm hall '+b[1]+' missing porcelain-enamel spandrels');
  assert(hasTile(m,IRON_SASH),'Elm hall '+b[1]+' missing ribbon glazing');
  assert(hasTile(m,LOUVRES),'Elm hall '+b[1]+' missing rooftop penthouse louvers');
  assert(hasTile(m,LETTERS),'Elm hall '+b[1]+' missing hall entry signage');
  build(id,1);build(id,2);
}

// 5. WebGPU shader parity check: SEAM_ROOF (-37) and TILE_ROOF (-38) both supported in native-surface.js.
const wgsl=readFileSync(new URL('../src/native-surface.js',import.meta.url),'utf8');
assert(wgsl.includes('id== -37||id== -38'),'native-surface.js missing SEAM_ROOF (-37) parity');
assert(wgsl.includes('rubbleAt('),'native-surface.js missing rubbleAt() parity');

console.log('lakeshore-phase2: all assertions passed');
