import {indexTrees} from '../src/tree-index.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {leafSquare} from '../src/landscape.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';
import {PLACES} from '../src/places.js';
import {MeshBasicMaterial} from 'three';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const makeWorld=()=>{
  const h=read('height');
  return new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2))
};
assert(await pavement().ready);
const api=nativeKernels(),w=makeWorld(),indexed=makeWorld();
assert(indexTrees(indexed,api));
let calls=0,leaves=0,checked=0,traps=0;
const wasm={...api,litter_build(...args){
  const result=api.litter_build(...args);
  if(calls++%37===0)api.memory.grow(1);
  return result
}};
const fall={blade:new MeshBasicMaterial(),shadow:new MeshBasicMaterial()};
const cells=new Set();
function include(x,z){cells.add([16*Math.floor(x/16),16*Math.floor(z/16)].join(','))}
for(const {x,z} of PLACES)include(x,z);
for(const [x,z] of [[-696,-102],[-1,80],[-295,178],[783,4],[144,0],[-3580,1279],[-516,722]])include(x,z);
const full=process.argv.includes('--full');
for(const [i,[x,z]] of w.trees.entries())if(full||i%181===0)include(x,z);
for(const [, , ,name,p] of w.roads)if(name==='Howard Temin Lakeshore Path'){
  for(let i=0;i<p.length;i+=full?2:18)include(p[i],p[i+1])
}
function compare(x,z,q,layer,parent,api){
  const run=wasm=>{
    const mesh=leafSquare(wasm?indexed:w,x,z,layer===1?16:8,layer,q,fall,parent,wasm);
    if(!mesh)return;
    const g=mesh.children[0].geometry;
    const values=g.attributes.leafOrigin.data.array;
    g.dispose();
    return {values,bounds:g.boundingBox,sphere:g.boundingSphere}
  };
  const a=run(null),b=run(api),label=[x,z,layer,q].join('/');
  assert.equal(!!a,!!b,label);
  checked++;
  if(!a)return;
  assert.deepEqual(b.bounds,a.bounds,label);
  assert.deepEqual(b.sphere,a.sphere,label);
  const bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength);
  if(!bytes(a.values).equals(bytes(b.values))){
    const k=a.values.findIndex((v,i)=>!Object.is(v,b.values[i]));
    throw Error('Leaf '+label+' float '+k+' '+a.values[k]+' '+b.values[k])
  }
  leaves+=a.values.length/16;
  return a.values
}
for(const cell of cells){
  const [x,z]=cell.split(',').map(Number);
  for(const q of [0,1,2]){
    const parent=compare(x,z,q,1,null,wasm);
    for(const u of [x,x+8])for(const v of [z,z+8])compare(u,v,q,3,parent,wasm)
  }
}
assert(calls>checked*.7);
const fail={...api,litter_build(){api.memory.grow(1);traps++;throw Error('trap')}};
compare(-704,-112,2,1,null,fail);
assert.equal(traps,1);
const before=calls;
for(const [x,z] of [[0,0],[-304,176],[816,160]])compare(x,z,2,1,null,wasm);
assert.equal(calls,before,'custom grades require the original sampler');
console.log({cells:cells.size,checked,leaves,calls,traps});
