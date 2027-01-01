// Use generated Campus polygons, movable props and 2 m triangles. Compare
// the entire buffers (including unused slots), transforms and bounds.
import {indexTrees} from '../src/tree-index.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {MeshBasicMaterial} from 'three';
import {Campus} from '../src/geo.js';
import {grassPatch} from '../src/meadow.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {welcomeFountain} from '../src/alumni-park-site.js';
import {hagenah} from '../src/hagenah-site.js';
import {EBLING_CIRCLE} from '../src/picnic-point-site.js';
import {PLACES} from '../src/places.js';

const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const makeWorld=()=>{
  const h=load('height');
  return new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2))
};
assert(await pavement().ready);
const api=nativeKernels(),w=makeWorld(),indexed=makeWorld();
assert(indexTrees(indexed,api));
let calls=0,tints=0,roots=0,checks=0,traps=0;
const wasm={...api,meadow_build(...args){
  const n=api.meadow_build(...args);
  if(++calls%377===0)api.memory.grow(1);
  return n
},lawn_tint(...args){
  api.lawn_tint(...args);
  if(++tints%83===0)api.memory.grow(1)
}};
const material=new MeshBasicMaterial();
function compare(x,z,q,wasm){
  const make=api=>grassPatch(api?indexed:w,material,x,z,q,api,null);
  const a=make(null),b=make(wasm);
  const label=[x,z,q].join('/');
  checks++;
  assert.equal(!!a,!!b,label);
  if(!a)return;
  assert.equal(b.count,a.count,label);
  assert.equal(b.geometry,a.geometry,label);
  for(const key of ['instanceMatrix','instanceColor']){
    const data=m=>m[key].array;
    const left=data(a),right=data(b);
    if(!Buffer.from(left.buffer).equals(Buffer.from(right.buffer))){
      const at=left.findIndex((v,i)=>!Object.is(v,right[i]));
      throw Error([label,key,at,left[at],right[at]].join(' '))
    }
  }
  assert.deepEqual(a.boundingSphere,b.boundingSphere,label);
  a.dispose();b.dispose();
  roots+=a.count
}
const cells=new Set();
const add=(x,z)=>cells.add([4*Math.floor(x/4),4*Math.floor(z/4)].join(','));
// Cover the fountain rims and Ebling Circle including the 4 m cell boundaries.
for(const p of [welcomeFountain,hagenah,EBLING_CIRCLE]){
  for(let i=-12;i<=12;i+=4)for(let j=-12;j<=12;j+=4)add(p.x+i,p.z+j)
}
const apronCells=cells.size;
for(const p of PLACES)add(p.x,p.z);
const full=process.argv.includes('--full');
for(const [i,[x,z]] of w.trees.entries())if(full||i%97===0)add(x,z);
for(const [i,[,,,,p]] of w.roads.entries())if(full||i%92===0)add(p[0]+1,p[1]-1);
for(const [x,z] of [[-228,196],[-1080,16],[80,176],[-699,-101],[768,48],[50,30],[-300,180],[144,0]])add(x,z);
for(const k of cells){
  const [x,z]=k.split(',').map(Number);
  for(const q of [0,1,2])compare(x,z,q,wasm);
  if(checks<=3*apronCells)assert.equal(calls,checks,'Clearing cell fell back to JS')
}
assert(calls>checks*.7);
assert(tints>checks*.1);
for(const key of ['meadow_input','meadow_build','lawn_tint']){
  const fail={...api,[key](){api.memory.grow(1);traps++;throw Error('trap')}};
  compare(-228,196,2,fail)
}
assert.equal(traps,3);
const removed=w.circle(-226,198,1.1),other=indexed.circle(-226,198,1.1);
compare(-228,196,2,wasm);w.clearCircle(removed);indexed.clearCircle(other);compare(-228,196,2,wasm);
console.log({cells:cells.size,checks,calls,tints,roots,traps});
