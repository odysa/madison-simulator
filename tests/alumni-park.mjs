// Verify Alumni Park 3D elevated infinity-edge granite fountain, cascading
// waterfall veil, limestone planters/steps/terrace, Corten backlit mural,
// Alumni Way light poles, signage & exhibits, building clearance, walkable
// corridors, and WebGPU material classification.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {hagenah} from '../src/hagenah-site.js';
import {BLEACHERS} from '../src/landmark-bleachers.js';
import {GARDEN_POND} from '../src/landmark-surfaces.js';
import {lawnEdges} from '../src/lawn-ground.js';
import {createSpray,poolShader,alumniPoolShader} from '../src/hagenah-water.js';
import {classify} from '../src/native-surface.js';
import {AlumniPark,ALUMNI_SIGN_TILE,ALUMNI_GLOW_TILE,ALUMNI_WATERFALL_TILE} from '../src/alumni-park.js';
import {
  ALUMNI_CENTER,welcomeFountain,welcomeStairs,ALUMNI_PLANTERS,ALUMNI_TERRACE,
  ALUMNI_POLES,ALUMNI_KIOSK,ALUMNI_PYLONS,ALUMNI_LANTERN,ALUMNI_ONE_PLACE,
  ALUMNI_BENCHES,stairWorld
} from '../src/alumni-park-site.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const raw=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.length/2));

// 1. Tile IDs must never collide with existing special tiles; fountainTime declared once in light.js common.
for(const tile of [welcomeFountain.tile,ALUMNI_SIGN_TILE,ALUMNI_GLOW_TILE,ALUMNI_WATERFALL_TILE]){
  assert.notEqual(tile,hagenah.tile);
  assert.notEqual(tile,BLEACHERS);
  assert.notEqual(tile,GARDEN_POND);
}
assert.equal(new Set([welcomeFountain.tile,ALUMNI_SIGN_TILE,ALUMNI_GLOW_TILE,ALUMNI_WATERFALL_TILE]).size,4);
assert(!poolShader.includes('uniform float fountainTime'), 'poolShader must not redeclare fountainTime');
assert(!alumniPoolShader.includes('uniform float fountainTime'), 'alumniPoolShader must not redeclare fountainTime');

// 2. Welcome Plaza fountain placement, level plaza grade, lawn exclusion & collision.
const {x:fx,z:fz,y:fy,apron,radius}=welcomeFountain;
assert.equal(w.collide(fx,fz,.01),'fountain');
for(let i=0;i<64;i++){
  const a=i*Math.PI/32;
  for(const r of [0,1.2,radius,apron-.02]){
    const X=fx+r*Math.cos(a),Z=fz+r*Math.sin(a);
    assert(Math.abs(w.altitude(X,Z)-fy)<.035,'Uneven plaza under fountain at '+[X,Z]);
    assert.equal(w.onLawn(X,Z),false,'Lawn should not grow inside fountain apron');
    assert(lawnEdges(w,Math.floor(X/4)*4,Math.floor(Z/4)*4,4).space(X,Z)<.09)
  }
}
for(const [X,Z] of [[fx,fz+apron+.9],[fx,fz-apron-1.2],[fx-apron-1.1,fz],[fx+apron+1.2,fz]]){
  assert.equal(w.collide(X,Z,.32),null,'Plaza blocked near fountain at '+[X,Z]);
}

// 3. Zero overlap with Memorial Union (x <= 68.1) or Red Gym (x >= 103.8).
const mu=w.buildings.find(b=>b[0]===-19355831);
const rg=w.buildings.find(b=>b[0]===37804098);
assert(mu&&rg);
let muMaxX=-Infinity,rgMinX=Infinity;
for(let i=0;i<mu[6][0].length;i+=2)muMaxX=Math.max(muMaxX,mu[6][0][i]);
for(let i=0;i<rg[6][0].length;i+=2)rgMinX=Math.min(rgMinX,rg[6][0][i]);

const scene=new T.Scene();
const light={
  solid:new T.ShaderMaterial(),
  u:{climate:{value:new T.Vector4(0,0,0,0)},foliageYear:{value:new T.Vector4(0,0,0,0)}}
};
const park=new AlumniPark(scene,w,light);
assert.equal(park.root.children.length,3,'Keep Alumni Park to 3 meshes (masonry, signage/exhibits, waterfall veil)');

const box=new T.Box3();
for(const mesh of [park.solidMesh,park.signMesh,park.waterfallMesh]){
  const g=mesh.geometry;
  const pos=g.attributes.position,ns=g.attributes.normal;
  assert(pos.count>0&&g.index.count>0);
  assert(pos.array.every(Number.isFinite),'Finite positions in '+mesh.name);
  assert(ns.array.every(Number.isFinite),'Finite normals in '+mesh.name);
  assert(g.index.array.every(i=>i>=0&&i<pos.count),'Valid indices in '+mesh.name);
  g.computeBoundingBox();
  box.union(g.boundingBox);
}
assert(box.min.x>muMaxX+1.2,`Alumni Park (${box.min.x.toFixed(2)}) overlaps Memorial Union (${muMaxX.toFixed(2)})`);
assert(box.max.x<rgMinX-9.0,`Alumni Park (${box.max.x.toFixed(2)}) overlaps Red Gym (${rgMinX.toFixed(2)})`);

// Keep geometry budget tight across all 3 meshes.
const solidTris=park.solidMesh.geometry.index.count/3;
const signTris=park.signMesh.geometry.index.count/3;
const veilTris=park.waterfallMesh.geometry.index.count/3;
assert(solidTris<15500&&signTris<1200&&veilTris<1600,`Triangle budget exceeded: solid=${solidTris}, sign=${signTris}, veil=${veilTris}`);

// Verify fountain water tiles (-58), signage/exhibit tiles (-59, -60), and waterfall veil (-61).
const solidTiles=new Set(park.solidMesh.geometry.attributes.tile.array);
const signTiles=new Set(park.signMesh.geometry.attributes.tile.array);
const veilTiles=new Set(park.waterfallMesh.geometry.attributes.tile.array);
assert(solidTiles.has(welcomeFountain.tile),'Missing Welcome Plaza fountain water tile');
assert(signTiles.has(ALUMNI_SIGN_TILE),'Missing Alumni Park signage tile');
assert(signTiles.has(ALUMNI_GLOW_TILE),'Missing Alumni Park illuminated exhibit tile');
assert(veilTiles.has(ALUMNI_WATERFALL_TILE),'Missing Alumni Park waterfall veil tile');

// 4. Walkable paths: entrance steps, west accessibility ramp, and Alumni Way spine stay open.
for(let i=0;i<=24;i++){
  const u=welcomeStairs.start+(welcomeStairs.end-welcomeStairs.start)*i/24;
  for(const v of [-.9,0,.9]){
    const [X,Z]=stairWorld(u,v);
    assert.equal(w.collide(X,Z,.32),null,'Entrance steps blocked at '+[u,v]);
    const y=w.floor(X,Z);
    assert(y>=welcomeStairs.low-.08&&y<=welcomeStairs.high+.08,'Unexpected stair floor '+y);
  }
}
for(const [X,Z] of [[69.5,107.8],[69.5,104.5],[69.5,101.2],[69.6,97.5]]){
  assert.equal(w.collide(X,Z,.32),null,'West ramp blocked at '+[X,Z]);
}
for(const [X,Z] of [[79.5,99.0],[81.5,91.5],[83.7,83.5],[86.6,72.0],[89.4,62.0],[92.5,50.5]]){
  assert.equal(w.collide(X,Z,.35),null,'Alumni Way blocked at '+[X,Z]);
}
// Existing Welcome Plaza benches stay clear of the stepped limestone terrace.
assert.equal(w.collide(85.7,104.7,.25),null,'Existing plaza bench 1 must remain clear');
for(const p of [...ALUMNI_PLANTERS,...ALUMNI_TERRACE.tiers]){
  const cx=p.corners.reduce((s,c)=>s+c[0],0)/4;
  const cz=p.corners.reduce((s,c)=>s+c[1],0)/4;
  assert.ok(w.collide(cx,cz,.2),'Planter/terrace should collide');
}
for(const p of [ALUMNI_KIOSK,ALUMNI_LANTERN,ALUMNI_ONE_PLACE,...ALUMNI_PYLONS]){
  assert.equal(w.collide(p.x,p.z,.05),'monument','Landmark missing collision');
}
for(const pole of ALUMNI_POLES)assert.equal(w.collide(pole.x,pole.z,.05),'lamp');
for(const b of ALUMNI_BENCHES)assert.equal(w.collide(b.x,b.z,.05),'bench');

// 5. Distance culling & WebGPU NativeRenderer classification (all 3 meshes use pre-warmed pipelines).
assert.equal(park.update(ALUMNI_CENTER.x,ALUMNI_CENTER.z),true);
assert.equal(park.root.visible,true);
assert.equal(park.update(ALUMNI_CENTER.x+300,ALUMNI_CENTER.z),false);
assert.equal(park.root.visible,false);
assert.equal(park.update(fx,fz),true);

const solidClass=classify(park.solidMesh.material,park.solidMesh.geometry,park.solidMesh);
const signClass=classify(park.signMesh.material,park.signMesh.geometry,park.signMesh);
const veilClass=classify(park.waterfallMesh.material,park.waterfallMesh.geometry,park.waterfallMesh);
assert.equal(solidClass.kind,0);
assert.equal(solidClass.skip,undefined);
assert.equal(signClass.kind,13);
assert.equal(signClass.skip,undefined);
assert.equal(veilClass.kind,0);
assert.equal(veilClass.transparent,true);
assert.equal(veilClass.skip,undefined);

// 6. Verify 3D elevated inverted-cone fountain geometry & zero vertical spray jets.
const spray=createSpray(scene,light);
assert.equal(scene.getObjectByName('Alumni Park fountain spray'),undefined,'Welcome Plaza fountain must not have shooting spray jets');
assert.equal(spray.alumniPoints,undefined);
assert.equal(scene.getObjectByName('Hagenah fountain spray'),spray.points);

const fPos=park.solidMesh.geometry.attributes.position;
const fNorm=park.solidMesh.geometry.attributes.normal;
const fTile=park.solidMesh.geometry.attributes.tile;
let maxFountainY=-Infinity,minFountainY=Infinity,undersideCount=0;
for(let i=0;i<fTile.count;i++){
  if(fTile.getX(i)===welcomeFountain.tile){
    const y=fPos.getY(i);
    maxFountainY=Math.max(maxFountainY,y);
    minFountainY=Math.min(minFountainY,y);
    if(fNorm.getY(i)<-.1)undersideCount++;
  }
}
assert(maxFountainY-fy>.90&&maxFountainY-fy<1.02,'Elevated fountain crown height out of range: '+(maxFountainY-fy));
assert(minFountainY-fy<.05,'Fountain catch basin should sit flush with plaza: '+(minFountainY-fy));
assert(undersideCount>200,'Missing sculpted inverted-cone underside geometry');

console.log('Alumni Park verified:',{
  solidTris,signTris,veilTris,undersideCount,
  fountainHeight:+(maxFountainY-fy).toFixed(3),
  boundsX:[+box.min.x.toFixed(2),+box.max.x.toFixed(2)],
  boundsZ:[+box.min.z.toFixed(2),+box.max.z.toFixed(2)],
  muMaxX:+muMaxX.toFixed(2),rgMinX:+rgMinX.toFixed(2)
});
