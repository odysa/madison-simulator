// Run with node tests/landmarks.mjs. No browser or network required.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';

function load(name){
  return gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz', import.meta.url)))
}
const heights=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));

const peaks=new Map([
  [-17672451, [57,62]], // Bascom flag
  [-19355831,[34,36]], // Union fly tower
  [-21128419,[46,49]], // Camp Randall press box
  [37723611,[50,54]], // Science Hall
  [37751417,[45,47]], // Observatory
  [37804098,[32,35]], // Armory
  [37804099,[28,31]], // Wisconsin Historical Society central roof
  [158973590,[53,56]], // Carillon Tower
  [37727228,[82,85]], // Van Hise
  [26720999,[107,110]], // State Capitol finial
]);
for(const id of peaks.keys())assert(world.buildings.some(b=>b[0]===id),'Missing building '+id);
const triangles=[0,0,0];
for(const b of world.buildings)for(let lod=0;lod<3;lod++){
  const batch=new Batch();
  building(batch,b,world,lod);
  const n=batch.tile.length,tag=(b[1]||b[0])+' LOD '+lod;
  assert.equal(batch.pos.length,n*3,tag);
  assert.equal(batch.ns.length,n*3,tag);
  assert.equal(batch.col.length,n*3,tag);
  assert.equal(batch.uv.length,n*2,tag);
  assert.equal(batch.idx.length%3,0,tag);
  assert(batch.idx.every(k=>Number.isInteger(k)&&k>=0&&k<n),tag);
  for(const array of [batch.pos,batch.ns,batch.col,batch.uv,batch.tile])assert(array.every(Number.isFinite),tag);
  if(lod===0&&peaks.has(b[0])){
    const [min,max]=peaks.get(b[0]);
    let y=-Infinity;
    for(let i=1;i<batch.pos.length;i+=3)y=Math.max(y,batch.pos[i]);
    assert(y>min&&y<max,tag+' peak '+y)
  }
  triangles[lod]+=batch.idx.length/3;
}
assert(triangles[0]>triangles[1]&&triangles[1]>triangles[2]);
// Check the player surface against the modeled landings and railings.
// The stone seat at Lincoln is on the edge of two survey elevations.
const frame=(x,z,a)=>(u,v)=>[x+Math.cos(a)*u-Math.sin(a)*v,z+Math.sin(a)*u+Math.cos(a)*v];
const abe=frame(-300.52,186.88,-1.423);
for(let angle=-1.14;angle<1.16;angle+=.15){
  const point=r=>abe(Math.sin(angle)*r,.528-Math.cos(angle)*r);
  assert(Math.abs(world.altitude(...point(3.09))-31.23)<.07,'terrain through the memorial bench');
  assert(!world.collide(...point(3.032),.169),'forecourt blocked');
  assert.equal(world.collide(...point(3.784),.169),'wall')
}
function descent(frame,x,a,b){
  let old=world.floor(...frame(x,a));
  for(let i=0;i<=80;i++){
    const p=frame(x,a+(b-a)*i/80),y=world.floor(...p);
    assert(!world.collide(...p,.291),'blocked stair at '+p);
    assert(Math.abs(old-y)<.065,'height jump at '+p);
    old=y
  }
}
for(const s of [-1,1])descent(abe,s*9.01,-4.241,2.031);
descent(frame(-317.33,184.48,-1.423),0,.788,4.004);
descent(frame(27.926,177.593,-Math.PI/2+.01547),0,8.872,14.342);
console.log({buildings:world.buildings.length,triangles});
