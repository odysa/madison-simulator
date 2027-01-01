// The banners between Bascom Hall's columns: when they change, and that the
// cloth hangs clear of the stone. No browser.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {madisonDate} from '../src/madison-time.js';
import {PORTICO} from '../src/landmark-bascom.js';
import {designs} from '../src/landmark-banner-art.js';
import {CENTERS,PANEL,BascomBanners,bannerFor,bannerGeometry,hallBlock} from '../src/landmark-banners.js';
import {classify} from '../src/native-surface.js';
import {blocksFor} from '../src/arrival-blocks.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.byteLength/2));

// The widest part of a shaft, just above its base.
const SHAFT=.438;
const RAILING_TOP=8.05,CEILING=14.2;

test('all three designs hang within any three days',()=>{
  assert.equal(designs.length,3);
  for(let day=1;day<=31;day++){
    const run=Array.from(designs,(_,i)=>bannerFor(madisonDate(2026,12,day+i,12)));
    assert.deepEqual(run.sort(),[...designs].sort(),'December '+day)
  }
});
test('the change comes at midnight in Madison',()=>{
  const evening=bannerFor(madisonDate(2026,12,31,23.9));
  assert.equal(evening,bannerFor(madisonDate(2026,12,31,.1)));
  assert.notEqual(evening,bannerFor(madisonDate(2027,1,1,.1)))
});
test('a clock set before 1970 still has a banner',()=>{
  for(let day=1;day<=designs.length;day++)assert(designs.includes(bannerFor(madisonDate(1965,3,day,12))))
});
test('the banners come and go with the block that holds Bascom Hall',()=>{
  const {blocks}=blocksFor(world),block=hallBlock(world,blocks.step);
  const [i,j]=block.slice(1).split('_').map(Number);
  assert(blocks.cells.get(i+65536*j).some(b=>b[1]==='Bascom Hall'));
  const stream={blocks,active:new Map([[block,{}]])},light={last:'drawn'};
  const banners={world,light,mesh:{visible:true}},follow=()=>BascomBanners.prototype.follow.call(banners,stream);
  follow();assert(banners.mesh.visible&&light.last==='drawn');
  stream.active.clear();follow();
  assert(!banners.mesh.visible&&light.last===null,'hidden, and its shadow redrawn');
  stream.active.set(block,{});follow();assert(banners.mesh.visible)
});
test('each panel fits between its columns, above the railing',()=>{
  const shafts=PORTICO.columns.flatMap(u=>[-u,u]);
  for(const center of CENTERS)for(const shaft of shafts){
    assert(Math.abs(center-shaft)>PANEL.width*.5+SHAFT,center+' '+shaft)
  }
  assert(PANEL.bottom>RAILING_TOP&&PANEL.top<CEILING)
});
test('the cloth faces down the hill and shows each panel once',()=>{
  const m=bannerGeometry(0),cloth=m.tile.map((tile,i)=>tile>=0?i:-1).filter(i=>i>=0);
  for(const i of cloth)assert(m.ns[i*3]>.98,'east');
  for(let panel=0;panel<3;panel++){
    const u=cloth.filter(i=>m.tile[i]===panel).map(i=>m.uv[i*2]);
    assert(Math.abs(Math.min(...u)-panel/3)<1e-9&&Math.abs(Math.max(...u)-(panel+1)/3)<1e-9)
  }
});
test('native WebGPU renderer classifies banners as dedicated surface kind',()=>{
  const geo=bannerGeometry(0).mesh({}).geometry;
  assert.equal(classify({uniforms:{banners:{value:{}}},transparent:false},geo,{name:'Bascom Hall banners'}).kind,31)
});
