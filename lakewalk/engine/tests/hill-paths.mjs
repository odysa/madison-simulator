// Compare the Bascom drainage profiles with the signed centreline
// distances, measured local grade and other routes crossing the lawn.
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus,closest} from '../src/geo.js';
import {hillStation} from '../src/hill-paths.js';
import {lip,swale,gutterDrifts,WalkDrains} from '../src/walk-drain.js';
const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
assert.deepEqual(world.hillWalks.map(w=>w.road[1]),[4.12,4.68]);
let closestPath=Infinity,pathError=0,raised=0,worst=0,count=0;
for(const walk of world.hillWalks)for(const [a,b] of walk.reaches){
  const bank=swale(world,walk,a,b);
  assert(bank.idx.length>400);
  for(let i=0;i<bank.pos.length;i+=3){
    const x=bank.pos[i],height=bank.pos[i+1],z=bank.pos[i+2],e=height-world.altitude(x,z);
    const d=closest(walk.road[4],x,z).dist-walk.half;
    assert(Math.abs(d)<.342);
    assert(bank.ns[i+1]>.33);
    if(e>.027){
      raised++;
      for(const r of world.street.get(x,z)){
        if(r===walk.road)continue;
        const clearance=closest(r[4],x,z).dist-r[1]*.5;
        closestPath=Math.min(closestPath,clearance);
        assert(clearance>0,'Drain crossed another path at '+[x,z]+' gap '+clearance)
      }
    }
    worst=Math.max(worst,e);count++
  }
  for(let x=a;x<=b;x+=.11){
    const f=hillStation(walk,x);
    pathError=Math.max(pathError,Math.abs(closest(walk.road[4],f.x,f.z).dist-walk.half));
  }
}
assert(worst<.08&&worst>.065);
assert(pathError<.03);
assert(raised>5000);
const leaves=[];
for(let x=-304;x<-128;x+=16)for(let z=144;z<=240;z+=16){
  gutterDrifts(world,x,z,16,2,(u,v)=>{
    assert(u>=x&&u<x+16&&v>=z&&v<z+16);
    leaves.push(u+','+v)
  })
}
assert(leaves.length>4000);
assert.equal(new Set(leaves).size,leaves.length);
const scene=new T.Scene(),drains=new WalkDrains(scene,world,new T.MeshBasicMaterial());
drains.update(0,0,2);assert.equal(scene.children.length,0);
drains.update(-229,183,2);assert(scene.children.length>0);
drains.update(-260,185,1);assert(scene.children.length<=6);
drains.update(70,30,0);assert(!scene.children.some(o=>o.visible));
console.log({count,closestPath,worst,raised,pathError,leaves:leaves.length,points:lip.length})
