// Check a real Vilas table in isolation through all three streaming levels.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Street} from '../src/street.js';

const asset=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=asset('height');
const world=new Campus(JSON.parse(asset('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));
const street=new Street(new T.Scene(),world,{u:{}});
const grid=street.tiles,objects=[...grid.cells.values()].flat();
const tables=objects.filter(o=>o.kind==='picnic_table'&&o.x>67&&o.x<69&&o.z>472&&o.z<495);
assert.equal(tables.length,6);
function levels(item){
  grid.cells.clear();
  grid.insert(item,item.x,item.z);
  // Force a jump to the original cell, then walk the stream outwards.
  const end=grid.step*(1+Math.floor(item.x/grid.step));
  street.update(end+500,item.z,2);
  return [item.x,end+40,end+106].map((x,lod)=>{
    street.update(x,item.z,2);
    const tile=street.visible.get(grid.key(item.x,item.z));
    assert.equal(tile.lod,lod);
    assert.equal(tile.mesh.material,street.surface);
    const g=tile.mesh.geometry;
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
    return g
  })
}
function boards(g){
  const {tile,normal,uv}=g.attributes;
  const offsets=[];
  for(let i=0;i<tile.count;i+=1){
    if(tile.getX(i)===12&&normal.getY(i)>.99){
      offsets.push(uv.getX(i));
      i+=3
    }
  }
  return offsets
}
const [fine,mid,far]=levels(tables[0]);
assert.equal(new Set(boards(fine)).size,9);
assert.deepEqual(boards(fine),boards(mid));
assert.equal(boards(far).length,3);
assert.notDeepEqual(boards(fine),boards(levels(tables[1])[0]));
for(const [i,g] of [fine,mid,far].entries()){
  const {tile,position}=g.attributes;
  assert(tile.array.includes(-13));
  assert.equal(tile.array.includes(-3),i===0);
  assert(g.index.count/3<=[500,200,90][i]);
  let top=-Infinity,seat=-Infinity;
  for(let j=0;j<tile.count;j++)if(tile.getX(j)===12){
    const h=position.getY(j)-tables[0].y;
    top=Math.max(top,h);
    if(h<.6)seat=Math.max(seat,h)
  }
  assert(Math.abs(top-.811)<.0001&&Math.abs(seat-.479)<.0001);
}
for(const kind of ['mall-light','street_lamp']){
  for(const g of levels(objects.find(o=>o.kind===kind)))assert(g.attributes.tile.array.includes(-11));
}
console.log('Vilas table triangles near/mid/far',[fine,mid,far].map(g=>g.index.count/3));
