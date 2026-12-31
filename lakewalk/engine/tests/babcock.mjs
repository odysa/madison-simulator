// Node audit with the same roads, crossings and elevation mesh as the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Roadside} from '../src/roadside.js';
import {Campus,closest,contains} from '../src/geo.js';

const data=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const raw=data('height');
const world=new Campus(JSON.parse(data('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2));
const scene=new T.Scene();
const street=new Roadside(scene,world,{solid:new T.ShaderMaterial()});
// The asphalt turning area crosses two tile seams. Compare the built
// curb profile on each side while rejecting raised edges inside the court.
const ring=world.areasGrid.get(-1024,-90).find(([k,p])=>k===2&&p[0][0]===-1039.6)[1][0];
const seams=new Map();
let count=0,interior=0;
do{street.update(-1024,-90,2)}while(street.jobs.length);
for(const key of ['-33,-4','-32,-4','-33,-3','-32,-3']){
 const {mesh}=street.active.get(key);
 assert(mesh,key);
 const positions=mesh.geometry.attributes.position;
 let near=0;
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),z=positions.getZ(i),y=positions.getY(i);
  if(y-world.altitude(x,z)<.085)continue;
  const edge=closest(ring,x,z,true);
  if(contains(ring,x,z)&&edge.dist>.15)interior++;
  if(edge.dist>.45)continue;
  near++;
  const p=[x,y,z].map(n=>n.toFixed(4)).join('/');
  if(!seams.has(p))seams.set(p,new Set());
  seams.get(p).add(key)
 }
 assert(near>0,key);count+=near;
 console.log(key,near,'perimeter vertices')
}
const shared=[...seams.values()].filter(s=>s.size>1);
const pairs=new Set(shared.map(s=>[...s].sort().join('/')));
console.log({count,interior,shared:shared.length,pairs:[...pairs]});
assert.equal(interior,0);
assert(count>100);
assert.equal(pairs.size,3); // The fourth boundary is open to the approach road.
