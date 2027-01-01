// node tests/street-regent-corridor.mjs — restaurants and shops along the
// Regent Street corridor (1300 block, 1200 block, and Mickies Dairy Bar).
// Checks registration, finite vertices, unit normals, lot bounds, roof
// heights, reachable street doors, street-facing signage, and LOD budgets.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {streetSpecs} from '../src/street-specs.js';
import {regentCorridor} from '../src/street-regent-corridor.js';
import {LETTERS,MILK_GLASS} from '../src/landmark-surfaces.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));

const expected={
  299564555:{doors:1,names:["Jordan's Big 10 Pub"],facing:[0,1],above:.5,near:2200,far:260,minLetters:12},
  323930567:{doors:1,names:['Regent Corner'],facing:[-.55,-.84],above:.5,near:1200,far:220,minLetters:5},
  299564558:{doors:2,names:['Capital Lock','Regent Market'],facing:[0,1],above:.6,near:2600,far:320,minLetters:20},
  211180646:{doors:1,names:['Wingstop'],facing:[0,1],above:.5,near:1600,far:220,minLetters:8},
  323930572:{doors:1,names:['Budget Bicycle Center'],facing:[0,1],above:.5,near:2600,far:260,minLetters:25},
  323930565:{doors:1,names:['Indie Coffee'],facing:[0,-1],above:.6,near:1800,far:260,minLetters:16},
  377738359:{doors:2,names:['The Red Zone','The Annex'],facing:[0,1],above:.5,near:2600,far:260,minLetters:18},
  377738358:{doors:1,names:['Madison Property'],facing:[0,1],above:.5,near:1600,far:260,minLetters:14},
  274102452:{doors:1,names:['Mickies Dairy Bar'],facing:[-.65,-.76],above:.6,near:1800,far:260,minLetters:20}
};
assert.deepEqual([...regentCorridor.keys()].map(String).sort(),Object.keys(expected).sort());

const dot2=(a,x,z)=>a[0]*x+a[1]*z;
for(const [id,{doors,names,facing,above,near,far,minLetters}] of Object.entries(expected)){
  const b=world.buildings.find(b=>b[0]===+id);
  assert(b,'missing footprint '+id);
  assert.equal(streetSpecs.get(+id),regentCorridor.get(+id),id+' is not registered');
  const p=b[6][0],xs=p.filter((_,i)=>i%2===0),zs=p.filter((_,i)=>i%2);
  const counts=[];
  for(const lod of [0,1,2]){
    const m=new Batch();m.doors=[];
    building(m,b,world,lod);
    counts.push(m.idx.length/3);
    assert(m.pos.every(Number.isFinite),id+' has a non-finite vertex at LOD '+lod);
    assert(m.ns.every(Number.isFinite),id+' has a non-finite normal at LOD '+lod);
    for(let i=0;i<m.ns.length;i+=3){
      const nlen=Math.hypot(m.ns[i],m.ns[i+1],m.ns[i+2]);
      assert(Math.abs(nlen-1)<.01,id+' has a broken normal ('+nlen+') at LOD '+lod);
    }
    let top=-Infinity;
    for(let i=0;i<m.pos.length;i+=3){
      const [x,y,z]=m.pos.slice(i,i+3);
      top=Math.max(top,y);
      // Awnings, canopies and patio furniture stay over the sidewalk, never past the curb.
      assert(x>Math.min(...xs)-1.6&&x<Math.max(...xs)+1.6&&z>Math.min(...zs)-1.6&&z<Math.max(...zs)+1.6,
        id+' exceeds lot bounds at '+[x.toFixed(2),z.toFixed(2)]+' LOD '+lod);
    }
    assert(top>=b[3]+b[4]-.05&&top<=b[3]+b[4]+above,id+' roof height out of range: '+(top-b[3]).toFixed(2)+' vs '+b[4].toFixed(2));
    assert.equal(m.doors.length,doors,id+' doors at LOD '+lod);
    for(const d of m.doors){
      assert(dot2(facing,...d.facing)>.9,id+' door '+d.name+' faces wrong direction: '+d.facing);
      const X=d.x+d.facing[0]*2.0,Z=d.z+d.facing[1]*2.0;
      assert.notEqual(world.collide(X,Z,.32),'building',id+' door '+d.name+' is blocked');
      assert(Math.abs(world.floor(X,Z)-d.y)<.65,id+' door '+d.name+' is off the ground');
    }
    for(const name of names)assert.equal(m.doors.filter(d=>d.name===name).length,1,id+' missing door '+name);
    if(lod===0){
      let letterVerts=0,glowVerts=0;
      for(let i=0;i<m.tile.length;i++){
        if(m.tile[i]===LETTERS&&dot2(facing,m.ns[3*i],m.ns[3*i+2])>.85)letterVerts++;
        if(m.tile[i]===MILK_GLASS)glowVerts++;
      }
      assert(letterVerts/4>=minLetters,id+' street-facing lettering too sparse: '+(letterVerts/4));
      assert(glowVerts>=8,id+' missing warm night glow panels ('+glowVerts+')');
    }
  }
  assert(counts[0]<near&&counts[1]<counts[0]&&counts[2]<counts[1]&&counts[2]<far,
    id+' triangle counts out of budget: '+counts.join(' / '));
  console.log(id,names.join(' + ').padEnd(32),counts.join(' / '))
}
