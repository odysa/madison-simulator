// Ordinary downtown buildings show the wall, color and type noted from
// street photographs, at every distance.
// Run with node tests/street-finishes.mjs. No browser or network required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {survey} from '../src/street-kit.js';
import {Campus,closest,inPolygon} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {streetSpec,streetSpecs} from '../src/street-specs.js';
import {finishes,paint} from '../src/street-finishes.js';
import {STREET_BRICK,CUT_STONE,PANELS,SIDING,GLASS,PAINTED_SASH,PICKETS} from '../src/landmark-surfaces.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const tiles={brick:STREET_BRICK,fieldstone:9,stone:CUT_STONE,concrete:CUT_STONE,panel:PANELS,stucco:SIDING,clapboard:SIDING,shingle:SIDING};
const types=new Set([undefined,'house','walkup','slab','modern','shop']);
const mapped=new Map(world.buildings.map(b=>[b[0],b])),count={};
// Count the geometry actually built. A deck is a broad slab with its
// rear face embedded 18 mm into the front wall. The low irregular hip
// alone has a horizontal shingle cap following an inset ring.
class Survey extends Batch{
  doors=[];
  decks=0;
  cap=false;
  box(x,y,z,w,h,d,...rest){
    const effective=d-.018;
    if(w>4&&effective>=1.15-1e-8&&Math.abs(z-d/2+.018)<1e-8){
      assert(effective<=1.85+1e-8,'Landing extends beyond the porch');
      this.decks++
    }
    return super.box(x,y,z,w,h,d,...rest)
  }
  flat(rings,y,tint,tile,...rest){
    if(tile===13)this.cap=true;
    return super.flat(rings,y,tint,tile,...rest)
  }
}
const porches={one:[0,0,0],two:[0,0,0],unspecified:[0,0,0]},irregular={gable:0,hip:0};
function house(m,seen){
  if(seen.porch===0)assert.equal(m.decks,0);
  else{
    const row=porches[seen.porch===1?'one':seen.porch===2?'two':'unspecified'];
    row[m.decks]++
  }
  if(m.cap)irregular[seen.roof]++
}
function state(m,b,lod){
  assert.equal(m.doors.length,1,'State Street shop');
  const [d]=m.doors,e=survey(b,world).front;
  assert.equal(d.name,'');
  assert(Math.hypot(d.x-890.4,d.z-(lod?238.22:237.8))<.06&&d.facing[1]>.99);
  const depth=(e.mx-d.x)*e.nx+(e.mz-d.z)*e.nz;
  assert(Math.abs(depth-(lod?0:.42))<.02,'State Street door reveal');
  assert(Math.abs(world.floor(d.x,d.z+1)-d.y)<.4);
  // The shop is visible from Henry's eastern edge, beyond the walk limit.
  assert.equal(world.collide(873.5,250,.28),null);
  if(!lod)assert(m.tile.some((t,i)=>t===GLASS&&Math.abs(m.pos[i*3]-d.x)<1&&Math.abs(m.pos[i*3+2]-d.z)<.12),
    'Missing recessed door glass')
}
function langdon(m,b,spec,lod){
  const e=survey(b,world).front;
  let dormer=0,hip=0;
  for(let i=0;i<m.tile.length;i++){
    const [x,y,z]=m.pos.slice(i*3,i*3+3),out=(x-e.mx)*e.nx+(z-e.mz)*e.nz;
    assert(out<e.path,'Langdon steps extend into the sidewalk');
    if(m.tile[i]===13){
      assert(inPolygon(b[6],x,z)||closest(b[6][0],x,z,true).dist<.6,'Roof spans the rear recess');
      assert(m.ns[i*3+1]>0,'Inverted roof face');
      if(m.ns[i*3+2]>.4&&m.ns[i*3+1]>.4)hip++
    }
    if(m.tile[i]===PAINTED_SASH&&y>b[3]+spec.eave&&m.ns[i*3+2]>.99)dormer++
  }
  assert(hip>=3,'Missing front hip');
  if(lod<2)assert(dormer>=4,'Missing street-facing dormer')
}

assert.equal(finishes.size,249);
for(const [id,seen] of finishes){
  const b=mapped.get(id),where='Building '+id;
  assert(b,where+' is not on the map');
  assert(!streetSpecs.has(id),where+' already has its own model');
  assert(types.has(seen.type)&&seen.wall in tiles,where+' has an unknown type or wall');
  const spec=streetSpec(b,world),tint=paint(id,seen.wall,seen.color);
  assert(spec,where+' has no street model to correct');
  if(seen.type==='house'&&seen.roof&&seen.roof!=='flat')assert(spec.covered||!spec.eave,where+' lost its pitched roof');
  if(seen.type&&seen.type!=='house')assert(!spec.eave,where+' became a house');
  for(let lod=0;lod<3;lod++){
    const m=new Survey();
    building(m,b,world,lod);
    if(seen.type==='house'&&!lod)house(m,seen);
    if(id===359839965)state(m,b,lod);
    if(id===102332624)langdon(m,b,spec,lod);
    const zones=Array.isArray(spec.zones[0])?spec.zones[0]:spec.zones;
    if(seen.type==='modern'){
      assert(!spec.zones.flat().some(z=>z.type==='shop'),where+' became retail');
      assert.equal(m.doors.length,0,where+' has shop entrances');
      assert.equal(zones[1].n+1,b[5],where+' lost a residential floor')
    }
    if(!lod&&(id===102322712||id===102343067)){
      const dir=id===102322712?1:-1;
      const [x,z]=dir>0?[318.6,120.05]:[278.95,145.1];
      let glass=0;
      for(let i=0;i<m.tile.length;i++){
        if(m.tile[i]===GLASS){
          assert(m.ns[i*3+2]*dir>.99&&Math.abs(m.pos[i*3]-x)<1,where+' lobby faces the alley');
          assert(Math.abs((z-m.pos[i*3+2])*dir-.37)<.04,where+' missing lobby recess');
          glass++
        }
        if(m.tile[i]===PICKETS)
          assert(dir<0&&Math.abs(m.pos[i*3]-x)<2.6&&m.pos[i*3+2]<z+.15,where+' has alley balconies')
      }
      assert.equal(glass,8,where+' needs a single lobby door pair');
      assert.equal(world.collide(x,z+dir,.26),null,where+' lobby approach blocked');
      if(dir<0)assert(m.tile.includes(PICKETS),where+' lost the front balconies')
    }
    if((seen.type==='modern'||id===359839965)&&seen.trim){
      const trim=paint(id,'stone',seen.trim),belt=b[3]+zones[0].h;
      assert(m.tile.some((_,i)=>trim.every((c,k)=>Math.abs(c-m.col[i*3+k])<1e-4)
        &&(lod===2||Math.abs(m.pos[i*3+1]-belt)<.1)),where+' lost the observed trim')
    }
    let found=0;
    for(let i=0;i<m.tile.length;i++)
      // Far away, a wall and its windows share one combined surface.
      if((lod===2||m.tile[i]===tiles[seen.wall])&&tint.every((c,k)=>Math.abs(c-m.col[i*3+k])<1e-4))found++;
    assert(found>=12,`${where} shows ${found} corners of ${seen.color} ${seen.wall} at level ${lod}`)
  }
  count[seen.type??'as mapped']=(count[seen.type??'as mapped']??0)+1
}
// Per row, no porch / one deck / two decks. See street-references.md.
assert.deepEqual(porches,{one:[62,17,0],two:[42,1,10],unspecified:[7,3,0]});
assert.deepEqual(irregular,{gable:7,hip:4});
console.log(finishes.size+' buildings match the survey',count,{porches,irregular})
