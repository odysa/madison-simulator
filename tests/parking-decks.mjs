// node tests/parking-decks.mjs
// Verify per-deck finishes, recessed opening parallax parameters, WebGL 2 /
// WebGPU shader wiring parity, triangle budgets and Lot 63 preservation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {decks,deckStyles,parking} from '../src/district-parking.js';
import {
  BUFF_BRICK,CUT_STONE,LOUVRES,PARKING_BAY,PARKING_PANEL,PARKING_PRECAST,PARKING_RIB,facadeDetail
} from '../src/landmark-surfaces.js';
import {parkingShader} from '../src/landmark-parking.js';
import {architectureWGSL} from '../src/native-architecture.js';
import {surfaceWGSL} from '../src/native-surface.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));

// 1. Distinct per-deck finishes across key campus ramps.
assert.equal(deckStyles[36].spandrelTile,PARKING_RIB);
assert.equal(deckStyles[17].spandrelTile,PARKING_PRECAST);
assert.equal(deckStyles[46].spandrelTile,PARKING_PANEL);
assert.equal(deckStyles[46].baseTile,BUFF_BRICK);
assert.equal(deckStyles[76].spandrelTile,BUFF_BRICK);
assert.equal(deckStyles[76].pierTile,CUT_STONE);
assert.equal(deckStyles[67].spandrelTile,BUFF_BRICK);
assert.equal(deckStyles[67].towerTile,LOUVRES);

const signatures=new Set();
for(const lot of [17,36,46,67,76]){
  const s=deckStyles[lot];
  const sig=[s.spandrelTile,s.spandrelColor,s.pierTile,s.pierColor,s.bayStyle].join(':');
  assert(!signatures.has(sig),'duplicate parking deck finish for Lot '+lot);
  signatures.add(sig)
}

// 2. Geometry, UV phase, encoded opening parameters, Lot 63 preservation and triangle budgets.
const totals=[0,0,0];
const parkingTiles=new Set([PARKING_BAY,PARKING_RIB,PARKING_PRECAST,PARKING_PANEL]);
for(const b of world.buildings){
  if(!decks[b[0]])continue;
  const [lot,h,n]=decks[b[0]],H=h/n;
  for(let lod=0;lod<3;lod++){
    const m=new Batch();
    parking(m,b,world,lod);
    const tris=m.idx.length/3;
    totals[lod]+=tris;
    assert(tris>0,`Lot ${lot} LOD ${lod} empty`);
    assert(m.tile.every(t=>t> -48||t< -59),`Lot ${lot} tile collision`);
    const used=new Set(m.tile);
    if(lot===63){
      for(const t of parkingTiles)assert(!used.has(t),`Lot 63 must remain untouched (found tile ${t})`);
      continue
    }
    assert(used.has(PARKING_BAY),`Lot ${lot} LOD ${lod} missing PARKING_BAY`);
    assert(used.has(deckStyles[lot].spandrelTile),`Lot ${lot} LOD ${lod} missing spandrel tile`);
    assert(facadeDetail(m,lod).decorated,`Lot ${lot} LOD ${lod} must select LANDMARK shader`);
    const expectedFrac=Math.max(.45,Math.min(.75,(H-1.32)/H));
    for(let i=0;i<m.tile.length;i++){
      if(m.tile[i]!==PARKING_BAY)continue;
      const r=m.col[i*3],g=m.col[i*3+1],bl=m.col[i*3+2];
      assert(Math.abs(r-expectedFrac)<1e-5,`Lot ${lot} openFrac mismatch`);
      assert(g>=0&&g<=1&&bl>=0&&bl<=1,`Lot ${lot} bay params out of range`);
      assert(Number.isFinite(m.uv[i*2])&&Number.isFinite(m.uv[i*2+1]))
    }
  }
}
// Stay strictly below baseline parking triangle totals [9358, 1478, 1352].
assert(totals[0]<=9358,`LOD 0 parking triangles regressed: ${totals[0]}`);
assert(totals[1]<=1478,`LOD 1 parking triangles regressed: ${totals[1]}`);
assert(totals[2]<=1352,`LOD 2 parking triangles regressed: ${totals[2]}`);

// 3. WebGL 2 & WebGPU shader parity and zero extra texture samplers.
assert(!/\buniform\s+sampler/i.test(parkingShader),'parkingShader must not add texture samplers');
for(const fn of ['parkingSpandrel','parkingBay']){
  assert(parkingShader.includes(fn),'GLSL missing '+fn);
  assert(architectureWGSL.includes('fn '+fn),'WGSL missing '+fn)
}
const nearGL=readFileSync(new URL('../src/landmark-surfaces.js',import.meta.url),'utf8');
const farGL=readFileSync(new URL('../src/landmark-distance.js',import.meta.url),'utf8');
for(const [label,src] of [['landmark-surfaces.js',nearGL],['landmark-distance.js',farGL]]){
  assert(src.includes('id==-42.'),label+' missing PARKING_BAY branch');
  assert(src.includes('parkingBay('),label+' missing parkingBay call');
  assert(src.includes('parkingSpandrel('),label+' missing parkingSpandrel call')
}
assert(surfaceWGSL.includes('id== -42')&&surfaceWGSL.includes('parkingBay('),'native-surface.js missing PARKING_BAY');
assert(surfaceWGSL.includes('parkingSpandrel('),'native-surface.js missing PARKING_SPANDREL');
assert(surfaceWGSL.includes('id== -32'),'native-surface.js missing LOUVRES parity');

console.log('Parking deck checks passed',{totals,distinctStyles:signatures.size});
