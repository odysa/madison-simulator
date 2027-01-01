// Compare the entire sparse layer including the subsequent garden PRNG,
// instance order before/after compaction, color, shared meshes and bounds.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Group,MeshBasicMaterial} from 'three';
import {Campus} from '../src/geo.js';
import {groundcover} from '../src/near-groundcover.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {PLACES} from '../src/places.js';
import {indexRoadways} from '../src/roadway-kernel.js';
import {indexFootprints} from '../src/footprint-kernel.js';
const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=load('height');
const world=()=>new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer.slice(h.byteOffset,h.byteOffset+h.byteLength)));
const a=world(),b=world();
assert(await pavement().ready);
const api=nativeKernels(),material=new MeshBasicMaterial();
assert(indexRoadways(b,api)&&indexFootprints(b,api));
let calls=0,checks=0,instances=0,traps=0;
const wasm={...api,bed_build(...args){
  const live=api.bed_build(...args);
  if(++calls%331===0)api.memory.grow(1);
  return live
}};
function compare(x,z,api=wasm,trim=false){
  checks++;
  const make=(world,mod)=>{
    const g=new Group();
    const plants=[[x+3,2,z+4,.67,.81,41,0xdde599],[x+9,3,z+11,.2,.5,42,0xdae187],
      [x+3,2,z+8,.4,.8,43,0xa3b8a7],[x+4,2,z+6,1.3,1.4,74,0x71827b]];
    groundcover(g,plants,world,x,z,16,material,6719*x+15373*z,mod);
    return g
  };
  const left=make(a,null),right=make(b,api),label=[x,z].join('/');
  assert.equal(left.children.length,right.children.length,label);
  for(const shift of trim?[0,-56,81,10]:[0]){
    if(shift){left.userData.detail(x+shift,z);right.userData.detail(x+shift,z)}
    left.children.forEach((m,i)=>{
      const n=right.children[i];
      assert.equal(m.count,n.count,label);assert.equal(m.visible,n.visible,label);
      assert.equal(m.name,n.name,label);assert.equal(m.geometry,n.geometry,label);
      assert.deepEqual(m.boundingSphere,n.boundingSphere,label);
      for(const key of ['instanceMatrix','instanceColor']){
        const buf=k=>Buffer.from(k[key].array.buffer);
        assert(buf(m).equals(buf(n)),label+' '+m.name+' '+key)
      }
      if(!shift)instances+=n.count
    })
  }
  for(const m of [...left.children,...right.children])m.dispose()
}
const cells=new Set();
function add(x,z){cells.add([16*Math.floor(x/16),16*Math.floor(z/16)].join(','))}
for(const p of PLACES)add(p.x,p.z);
for(const [x,z] of [[-1264,-1408],[-1280,-1424],[-240,192],[-1104,32],[0,16],[80,416],[-1520,496],[-300,192],[1088,448]])add(x,z);
for(let i=0;i<a.trees.length;i+=97)add(a.trees[i][0],a.trees[i][1]);
if(process.argv.includes('--full')){
  const [x0,z0,x1,z1]=a.bounds;
  for(let x=x0;x<=x1-16;x+=16)for(let z=z0;z<=z1-16;z+=16)add(x,z)
}
for(const id of cells){
  const [x,z]=id.split(',').map(Number);
  compare(x,z,wasm,checks%47===0)
}
assert(calls>checks*.63);
const circles=[a,b].map(w=>w.circle(-234,201,3.2));
compare(-240,192,wasm,true);
a.clearCircle(circles[0]);b.clearCircle(circles[1]);
compare(-240,192);
for(const key of ['bed_input','bed_build','bed_seed','lawn_tint']){
  const fail={...api,[key](){api.memory.grow(1);traps++;throw Error('trap')}};
  compare(-240,192,fail,true);compare(-240,192,fail)
}
assert.equal(traps,4);
console.log({checks,calls,traps,instances})
