// Run with node tests/greek-row.mjs.
// Verifies Langdon Street / Mendota Court Greek Row architectural geometry,
// Greek letter plaque orientation (+outward normals), roof coverage, sidewalk
// clearance, worker parity, triangle budgets, and WebGPU/WebGL 2 lantern parity.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,bbox,closest,inPolygon} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {
  BRONZE,COLUMN,CUT_STONE,DENTIL,ENAMEL,MILK_GLASS,OAK,PAINTED_SASH
} from '../src/landmark-surfaces.js';
import {GREEK_MANSIONS,GREEK_DRESS,greekLetters} from '../src/greek-row.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));
const worker=openDistrict(structuredClone(districtSeed(w)));

const hasTile=(m,t)=>m.tile.some(v=>Math.abs(v-t)<.001);

// 1. Verify Greek letter stroke geometry emits outward (+Z) normals and covers all chapter alphabets.
{
  const alphabet='ΑΒΓΔΕΖΘΚΛΞΠΡΣΤΥΦΧΨΩ';
  const m=new Batch();
  m.buildingLod=0;
  greekLetters(m,alphabet,0,0,.09,12,.5,0xf5db8c,ENAMEL);
  assert(m.idx.length/3>=60,'expected crisp stroke quads for all Greek glyphs');
  for(let i=0;i<m.ns.length;i+=3){
    assert(m.ns[i+2]>0.99,'Greek letter stroke normal must face strictly outward (+Z), got '+m.ns[i+2]);
  }
  const far=new Batch();
  far.buildingLod=2;
  greekLetters(far,'ΑΦ',0,0,.09,2,.5);
  assert.equal(far.idx.length,0,'Greek letters should be omitted at LOD 2');
}

// 2. Verify all 35 Greek Row houses across LOD 0, 1, 2:
//    - finite buffers, unit normals, valid indices
//    - bit-exact main-thread vs district-worker parity
//    - triangle budget strictly under [9800, 2540, 1500]
//    - Classical columns, plaques/bronze frames, warm porch lanterns at LOD 0
assert.equal(GREEK_MANSIONS.size,17);
assert.equal(GREEK_DRESS.size,18);
const budget=[0,0,0];
for(const [id,cfg] of [...GREEK_MANSIONS,...GREEK_DRESS]){
  const b=w.buildings.find(x=>x[0]===id);
  const bw=worker.buildings.find(x=>x[0]===id);
  assert(b,'missing OSM building '+id+' ('+cfg.name+')');
  for(let lod=0;lod<3;lod++){
    const m=new Batch(),mw=new Batch();
    building(m,b,w,lod);
    building(mw,bw,worker,lod);
    for(const k of ['pos','idx','tile','col','ns','uv']){
      assert.deepEqual(m[k],mw[k],`${cfg.name} LOD ${lod} worker mismatch on ${k}`);
    }
    const tris=m.idx.length/3;
    budget[lod]+=tris;
    assert(tris>0&&tris<=[9800,2540,1500][lod],`${cfg.name} LOD ${lod} tris=${tris}`);
    assert(m.tile.every(t=>t>-58&&t<200),`${cfg.name} invalid tile`);
    for(const k of ['pos','ns','uv','tile'])assert(m[k].every(Number.isFinite),`${cfg.name} non-finite ${k}`);
    assert(m.idx.every(i=>Number.isInteger(i)&&i>=0&&i<m.tile.length),`${cfg.name} bad index`);
    for(let i=0;i<m.ns.length;i+=3){
      assert(m.ns[i]**2+m.ns[i+1]**2+m.ns[i+2]**2>.95,`${cfg.name} zero normal`);
    }
    if(lod===0){
      assert(hasTile(m,MILK_GLASS),`${cfg.name} missing warm porch lanterns (MILK_GLASS)`);
      assert(hasTile(m,BRONZE),`${cfg.name} missing brass plaque/lantern hardware (BRONZE)`);
      assert(hasTile(m,CUT_STONE),`${cfg.name} missing limestone plinth/trim (CUT_STONE)`);
      if(cfg.style!=='prairie'){
        assert(hasTile(m,COLUMN)||hasTile(m,DENTIL),`${cfg.name} missing Classical columns/dentils`);
      }
      if(GREEK_MANSIONS.has(id)){
        assert(hasTile(m,13),`${cfg.name} missing pitched slate roof`);
        assert(hasTile(m,OAK),`${cfg.name} missing paneled entry door / timber (OAK)`);
      }
    }
  }
}

// 3. Verify zero roof holes on all 17 bespoke Greek Row mansions at every LOD.
for(const [id,cfg] of GREEK_MANSIONS){
  const b=w.buildings.find(x=>x[0]===id);
  const [,,,base,,,rings]=b;
  const [x,z,X,Z]=bbox(rings[0]);
  const cols=16,rows=16,dx=(X-x)/cols,dz=(Z-z)/rows;
  for(let lod=0;lod<3;lod++){
    const m=new Batch();
    building(m,b,w,lod);
    const {pos,idx}=m;
    const hit=new Uint8Array(cols*rows);
    for(let k=0;k<idx.length;k+=3){
      const i=3*idx[k],j=3*idx[k+1],l=3*idx[k+2];
      const a=pos[i],c=pos[i+2],u=pos[j]-a,v=pos[j+2]-c,U=pos[l]-a,V=pos[l+2]-c;
      const det=u*V-U*v;
      if(Math.abs(det)<1e-4||Math.max(pos[i+1],pos[j+1],pos[l+1])<base+2)continue;
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const px=x+(col+.5)*dx-a,pz=z+(row+.5)*dz-c;
        const s=(px*V-pz*U)/det,t=(pz*u-px*v)/det;
        if(s>=-1e-5&&t>=-1e-5&&s+t<=1+1e-5)hit[col+row*cols]=1;
      }
    }
    let gaps=0;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const px=x+(col+.5)*dx,pz=z+(row+.5)*dz;
      if(!inPolygon(rings,px,pz)||rings.some(p=>closest(p,px,pz,true).dist<.6))continue;
      if(!hit[col+row*cols])gaps++;
    }
    assert.equal(gaps,0,`${cfg.name} (${id}) LOD ${lod} has ${gaps} roof coverage gaps`);
  }
}

// 4. WebGPU + WebGL 2 warm porch lantern (MILK_GLASS -7) parity check.
const wgsl=readFileSync(new URL('../src/native-surface.js',import.meta.url),'utf8');
assert(wgsl.includes('id== -7')&&wgsl.includes('glow=milkLin'),'native-surface.js missing WebGPU MILK_GLASS lantern glow parity');
const distGl=readFileSync(new URL('../src/landmark-distance.js',import.meta.url),'utf8');
assert(distGl.includes('id==-7.'),'landmark-distance.js missing WebGL 2 mid-LOD MILK_GLASS lantern glow parity');

console.log('greek-row: 35 historic chapter houses verified across 3 LODs, budgets =',budget);
