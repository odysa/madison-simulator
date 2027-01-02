// University Avenue corridor realism pass verification:
// checks all 21 upgraded University Ave buildings across LOD 0-2,
// awning/canopy pedestrian clearance (>= 2.65 m), unobstructed signage
// (awningTop <= signBot - 0.05 m), street-facing doors, and triangle budgets.
// Run with node tests/university-ave.mjs. No browser or network required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {universityAveModels,UNIVERSITY_AVE_IDS} from '../src/street-university-ave.js';
import {stateStorefrontModels,stateStorefrontSpecs} from '../src/street-storefronts.js';
import {LETTERS} from '../src/landmark-surfaces.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const byId=new Map(world.buildings.map(b=>[b[0],b]));

// Ensure zero overlap with State Street storefront modules.
const stateSpecIds=new Set(stateStorefrontSpecs.map(([id])=>id));
for(const id of universityAveModels.keys()){
  assert(!stateStorefrontModels.has(id),'Overlap with stateStorefrontModels: '+id);
  assert(!stateSpecIds.has(id),'Overlap with stateStorefrontSpecs: '+id);
}

const totals=[0,0,0];
let canopyCount=0,signCount=0,doorCount=0,letterVerts=0;

for(const id of UNIVERSITY_AVE_IDS){
  const b=byId.get(id);
  assert(b,'Missing University Ave building '+id);
  const tris=[];
  for(let lod=0;lod<3;lod++){
    const m=new Batch();
    m.doors=[];
    m.uaveMetrics=[];
    building(m,b,world,lod);

    if(id===153063317){
      const sub=m.doors.find(d=>d.name==='SUBWAY'),qq=m.doors.find(d=>d.name==='QQ EXPRESS');
      assert(sub&&qq&&sub.x>qq.x,'Subway belongs left of QQ Express from University Avenue');
      assert(sub.facing[1]<-.99&&qq.facing[1]<-.99,'Both entrances must face the bike lane');
      const signs=m.uaveMetrics.filter(rec=>rec.kind==='sign');
      assert.equal(signs.length,2);
      const lightbox=signs.find(s=>s.shop==='QQ EXPRESS');
      assert(lightbox.r-lightbox.l<2.5,'Keep the QQ Express lightbox narrow');
      assert(sub.x-qq.x>2&&sub.x-qq.x<2.5,'Entrances belong next to each other');
      assert(qq.x>-757&&qq.x< -756,'The QQ door belongs east of the long blank wall');
    }
    const n=m.tile.length;
    assert(n>0,`Empty mesh for ${id} LOD ${lod}`);
    assert.equal(m.pos.length,n*3,`pos length ${id} LOD ${lod}`);
    assert.equal(m.ns.length,n*3,`ns length ${id} LOD ${lod}`);
    assert.equal(m.col.length,n*3,`col length ${id} LOD ${lod}`);
    assert.equal(m.uv.length,n*2,`uv length ${id} LOD ${lod}`);
    assert.equal(m.idx.length%3,0,`idx multiple ${id} LOD ${lod}`);
    assert(m.idx.every(k=>Number.isInteger(k)&&k>=0&&k<n),`idx bounds ${id} LOD ${lod}`);
    for(const arr of [m.pos,m.ns,m.col,m.uv,m.tile])
      assert(arr.every(Number.isFinite),`non-finite attribute ${id} LOD ${lod}`);
    for(let i=0;i<m.ns.length;i+=3){
      const len2=m.ns[i]**2+m.ns[i+1]**2+m.ns[i+2]**2;
      assert(len2>.95&&len2<1.05,`non-unit normal ${id} LOD ${lod}`);
    }

    const t=m.idx.length/3;
    tris.push(t);
    totals[lod]+=t;

    if(lod===0){
      for(let i=0;i<m.tile.length;i++)if(m.tile[i]===LETTERS)letterVerts++;

      // Check every awning/canopy clearance & non-occlusion against sign fascia.
      for(const rec of m.uaveMetrics){
        if(rec.kind==='canopy'||rec.kind==='awning'){
          canopyCount++;
          const headroom=rec.bottom-rec.gMax;
          assert(headroom>=2.65-1e-6,
            `Low ${rec.kind} on ${id} (${rec.shop}) wall e${rec.wall}: ${headroom.toFixed(3)} m < 2.65 m`);
          const gap=rec.signBot-rec.top;
          assert(gap>=0.05-1e-6,
            `Occluded sign on ${id} (${rec.shop}) wall e${rec.wall}: awningTop=${rec.top.toFixed(3)} signBot=${rec.signBot.toFixed(3)} gap=${gap.toFixed(3)} m`);
        }else if(rec.kind==='sign'){
          signCount++;
          assert(rec.signTop-rec.signBot>=0.42,`Tiny sign band on ${id}`);
        }
      }

      // Check every street-facing shop entrance door is accessible from the sidewalk.
      for(const d of m.doors){
        if(!d.name)continue;
        doorCount++;
        const fn=Math.hypot(d.facing[0],d.facing[1]);
        assert(Math.abs(fn-1)<.02,`Invalid door normal for ${d.name} (${id})`);
        const ax=d.x+d.facing[0]*1.6,az=d.z+d.facing[1]*1.6;
        assert.notEqual(world.collide(ax,az,.28),'building',
          `Door approach blocked for ${d.name} (${id}) at [${ax.toFixed(1)},${az.toFixed(1)}]`);
        assert(Math.abs(world.floor(ax,az)-d.y)<.75,
          `Door off sidewalk grade for ${d.name} (${id}): floor=${world.floor(ax,az).toFixed(2)} door=${d.y.toFixed(2)}`);
      }
    }
  }
  assert(tris[0]>=tris[1]&&tris[1]>=tris[2],`LOD ordering broken for ${id}: ${tris}`);
  const maxLod0=b[4]>30?24000:10000;
  assert(tris[0]<=maxLod0,`LOD 0 budget exceeded for ${id}: ${tris[0]} > ${maxLod0}`);
}

assert(UNIVERSITY_AVE_IDS.length===21,'Expected 21 University Ave corridor buildings');
assert(canopyCount>=24,`Expected >= 24 canopies/awnings checked, got ${canopyCount}`);
assert(signCount>=28,`Expected >= 28 fascia signs checked, got ${signCount}`);
assert(doorCount>=22,`Expected >= 22 street-facing doors checked, got ${doorCount}`);
assert(letterVerts>=2000,`Expected rich signage lettering, got ${letterVerts} verts`);
assert(totals[0]<85000&&totals[1]<35000&&totals[2]<18000,`Corridor triangle totals too high: ${totals}`);

console.log('University Avenue corridor verified:',{
  buildings:UNIVERSITY_AVE_IDS.length,
  canopies:canopyCount,
  signs:signCount,
  doors:doorCount,
  letterVerts,
  triangles:totals
});
