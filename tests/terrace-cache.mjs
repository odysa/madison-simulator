// Exercise furniture detail changes and GPU disposal without a WebGL context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Terrace} from '../src/terrace.js';
import {Batch} from '../src/mesh.js';
import {table} from '../src/terrace-seats.js';

const data=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const raw=data('height');
const w=new Campus(JSON.parse(data('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2));
const light={solid:new T.ShaderMaterial(),u:{}};
const terrace=new Terrace(new T.Scene(),w,light);
const {root,groups,paint,depth}=terrace;
const baseline=root.children.length;
const disposed=new WeakSet(),seen=new WeakSet(),sizes=new Map();
let built=0,freed=0,peak=0;
for(const material of [paint,depth])material.addEventListener('dispose',()=>assert.fail('Shared material disposed'));

// The Rathskeller view still draws directly into a shared Batch. Every
// cached cell must match its original vertex placement and attributes.
function compare(cell,lod,g){
  const batch=new Batch();
  for(const spot of cell.sets)table(batch,w,spot,lod);
  const ref=batch.geometry();
  for(const [name,a] of Object.entries(ref.attributes))assert.deepEqual(g.attributes[name].array,a.array);
  assert.deepEqual(g.index.array,ref.index.array);
  assert.deepEqual(g.boundingSphere,ref.boundingSphere);
  ref.dispose()
}

function move(x,z){
  terrace.update(x,z);
  let total=0,hidden=0,visible=0;
  for(const [id,cell] of groups){
    for(const [lod,node] of cell.cache.entries()){
      if(!node)continue;
      const g=node.geometry;
      assert(!disposed.has(g));
      assert.equal(node.parent,root);
      assert.equal(node.material,paint);
      assert.equal(node.userData.depth,depth);
      assert.equal(node.visible,lod===cell.lod);
      assert.equal(node.layers.isEnabled(1),lod<2);
      assert.equal(terrace.inactive.has(node),!node.visible);
      const key=id+'/'+lod;
      if(!seen.has(g)){
        const n=Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,g.index.array.byteLength);
        if(sizes.has(key))assert.equal(n,sizes.get(key));
        else compare(cell,lod,g);
        sizes.set(key,n);
        seen.add(g);built++;
        g.addEventListener('dispose',()=>{
          assert(!disposed.has(g));
          assert.equal(node.parent,null);
          assert.equal(node.visible,false);
          disposed.add(g);freed++
        })
      }
      total+=sizes.get(key);
      if(node.visible)visible++;
      else hidden+=sizes.get(key)
    }
  }
  assert.equal(visible,root.visible?groups.size:0);
  assert.equal(root.children.length-baseline,built-freed);
  assert.equal(root.children.length-baseline,visible+terrace.inactive.size);
  assert(hidden<=2*1024*1024);
  peak=Math.max(peak,total);
  return total
}

// Sub-metre reversals retain the finer geometry. Larger reversals can
// switch detail twice without regenerating either side of the boundary.
const cell=[...groups.values()].find(c=>c.x===38.5&&c.z===24.5)??groups.values().next().value;
for(const software of [false,true]){
  light.software=software;
  for(const [lod,d] of (software?[6.8,18]:[10.9,29]).entries()){
    const step=s=>move(cell.x+d+s,cell.z);
    step(-.1);
    const fine=cell.cache[lod];
    for(const s of [.1,-.1,.15,-.15]){step(s);assert(fine.visible)}
    step(1);
    const coarse=cell.cache[lod+1];
    assert(coarse.visible);
    step(-.1);assert(fine.visible);
    step(1);assert(coarse.visible)
  }
}
light.software=false;
for(let row=0;row<9;row++)for(let j=0;j<29;j++)move(4+(row%2?28-j:j)*2.4,1+row*7);
const all=[...sizes.values()].reduce((a,b)=>a+b,0);
assert.equal(sizes.size,groups.size*3);
assert(peak<all*.5);
const frames=[...terrace.seatFrames.values()];
const frameBytes=frames.flatMap(Object.values).reduce((sum,a)=>sum+a.byteLength,0);
assert(frameBytes>0&&frameBytes<=1024*1024);
move(169,27);
const count=built;
move(171,27);move(169,27);
assert.equal(built,count);
assert.equal(move(-600,-118),0);
assert.equal(terrace.seatFrames.size,0);
assert.equal(built,freed);
const restored=move(41.15,30.75);
assert(restored>0);
const MiB=bytes=>+(bytes/1048576).toFixed(2);
console.log({frameMiB:MiB(frameBytes),allMiB:MiB(all),peakMiB:MiB(peak),restoredMiB:MiB(restored),freed});
