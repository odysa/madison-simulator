// Preserve exact downstream membership and Set insertion order. A stricter
// order check matters because the branches and leaf colours consume seeds.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,Grid} from '../src/geo.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {nearbyTrees,indexTrees} from '../src/tree-index.js';

const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const api=nativeKernels();
let calls=0,checks=0,selected=0;
const wasm={...api,trees_cell(...args){
  const count=api.trees_cell(...args);
  if(++calls%659===0)api.memory.grow(1);
  return count
}};
assert(indexTrees(w,wasm));
function check(world,x,z,r,pad,scale,deciduous,exact){
  const take=items=>Array.from(items).filter(t=>(!deciduous||!t[3])&&exact(t[0]-x,t[1]-z,t[2],t));
  const before=take(world.treesGrid.near(x,z,r));
  const after=take(nearbyTrees(world,x,z,r,pad,scale,deciduous));
  checks++;selected+=after.length;
  assert.equal(after.length,before.length,[x,z,r].join('/'));
  for(let i=0;i<after.length;i++)assert.equal(after[i],before[i])
}
const full=process.argv.includes('--full');
for(let i=0;i<w.trees.length;i+=full?1:43){
  const [a,b]=w.trees[i];
  const x=4*Math.floor(a/4)+2,z=4*Math.floor(b/4)+2,r=4*.708+.63;
  check(w,x,z,r+18,r,.53,false,(u,v,h)=>Math.hypot(u,v)<r+h*.53);
  check(w,x,z,16,6,.575,true,(u,v,h)=>Math.max(Math.abs(u),Math.abs(v))<=6+.575*h);
  check(w,x,z,20,9,.69,true,(u,v,h,t)=>Math.max(Math.abs(u-h*.079),Math.abs(v))<=8+1.035*(t.crownScale?.86:Math.min(11,.586*h)));
  if(i%7)continue;
  check(w,x,z,45,39,.35,true,(u,v,h)=>Math.hypot(u,v)<=39+h*.35);
  check(w,x,z,84,64,.53,false,(u,v,h)=>Math.max(Math.abs(u),Math.abs(v))<=64+h*.53);
  check(w,x,z,33,32,0,true,(u,v)=>Math.max(Math.abs(u),Math.abs(v))<32);
  if(i%77===0)check(w,x,z,195,195,0,false,(u,v)=>Math.hypot(u,v)<=195)
}
assert(calls>checks);
const mini={trees:[],treesGrid:new Grid(128)};
function add(x,z){
  const t=[x,z,10,0];
  t.id=mini.trees.length;
  mini.trees.push(t);mini.treesGrid.insert(t,x-1,z-1,x+1,z+1);
  return t
}
const corner=add(0,0),other=add(-4,-4);add(-54,-77);
assert(indexTrees(mini,wasm));
const close=()=>nearbyTrees(mini,0,0,10,4,0,true);
assert.deepEqual(close(),[corner,other]);
assert(nearbyTrees(w,1,1,6,1,.53) instanceof Set,'a replaced world must not read new tree IDs');
assert(!indexTrees(mini,{...api,trees_index(){throw Error('allocation')}}));
assert(close() instanceof Set);
let traps=0;
assert(indexTrees(mini,{...api,trees_cell(...args){
  api.trees_cell(...args);
  if(++traps===2)throw Error('trap');
  return 0
}}));
assert.deepEqual(close(),mini.treesGrid.near(0,0,10));
assert(close() instanceof Set);
assert.equal(traps,2);
assert(indexTrees(mini,api));
const latest=add(.25,.25);
assert(close().has(latest),'a supplemental planting must not be missed');
assert(indexTrees(mini,api));
assert.deepEqual(close(),[corner,other,latest]);
mini.treesGrid.insert(corner,0,0);
assert(close() instanceof Set);
console.log({trees:w.trees.length,checks,selected,calls,traps});
