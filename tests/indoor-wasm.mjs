import assert from 'node:assert/strict';
import {indoorBatch} from '../src/indoor-kernel.js';
import {Workshop} from '../src/rathskeller-frame.js';
import {parts as union} from '../src/rathskeller-room.js';
import {Armory} from '../src/redgym-kit.js';
import {parts as gym} from '../src/redgym-room.js';
import {Library} from '../src/college-frame.js';
import {parts as college} from '../src/college-model.js';
import {UpperLibrary,parts as upstairs} from '../src/college-upper.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';

assert(await pavement().ready);
const api=nativeKernels();
let calls=0,vertices=0,pages=0,traps=0;
const wasm={...api,indoor_page(...a){
  if(++calls===4)api.memory.grow(1);
  return api.indoor_page(...a)
}};
const broken={...api,indoor_page(...args){
  const p=api.indoor_page(...args);
  if(++traps===3)throw Error('replay');
  return p
}};
const bytes=arr=>Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength);
function check(Type,parts,api){
  const build=wasm=>{
    const room=indoorBatch(new Type(),wasm);
    for(const draw of parts)draw(room);
    return room.finish?room.finish():room.end()
  };
  const a=build(null),b=build(api);
  assert.deepEqual(b.size,a.size);
  assert.deepEqual(b.charts,a.charts);
  assert.equal(a.pages.length,b.pages.length);
  for(const [j,x] of a.pages.entries()){
    const y=b.pages[j];
    assert.equal(x.vertices,y.vertices);
    assert.equal(x.indices,y.indices);
    for(const k of ['idx','xyz','tex','norm','finish','light']){
      assert.equal(x[k].constructor,y[k].constructor);
      if(!bytes(x[k]).equals(bytes(y[k]))){
        const i=x[k].findIndex((v,i)=>!Object.is(v,y[k][i]));
        assert.fail([Type.name,j,x.label,k,i,x[k][i],y[k][i]].join(' '))
      }
    }
    vertices+=x.vertices;pages++
  }
  assert.deepEqual(b.seats,a.seats);
  for(const key of ['quad','lathe','tube','box','flush','end'])assert.equal(Object.hasOwn(b,key),false)
}
// Verify the page really contains compact commands. A trap after expansion
// must reproduce the same chart packing, UVs and cap normals from JS.
const mixed=room=>{
  room.batch('Faces');
  room.at(1,3,7,.42,()=>{
    room.box(1,2,3,2.7,1.2,.91,0x548934,4,1|16);
    room.tube([1,2,3],[-2,3,2],.15,.3,0x1438ff,3,11,true);
    room.lathe(-4,3,[[1,0],[1,.8,0xa172ff,23],[3,.65],[3,0]],0x221100,8,13,.12,4.9)
  });
  room.face(-1,5,3,1,1,0x112233);
  room.batch('After');
  room.box(2,3,9,1,1,1,0x223344)
};
let commands=0;
check(Workshop,[mixed],{...api,indoor_page(n,...args){commands+=n;return api.indoor_page(n,...args)}});
assert.equal(commands,7);
let retried=0;
check(Workshop,[mixed],{...api,indoor_page(...args){
  api.indoor_page(...args);api.memory.grow(1);retried++;throw Error('interrupt')
}});
assert.equal(retried,1);
check(Workshop,union,wasm);
check(Workshop,union.slice(0,2),broken);
if(process.argv.includes('--full')){
  check(Armory,gym,wasm);
  check(Library,college,wasm);
  check(UpperLibrary,upstairs,wasm)
}
assert.equal(traps,3);assert(calls>=20);
const bake=new Workshop(true);
assert.equal(indoorBatch(bake,api).quad,Workshop.prototype.quad);
console.log({pages,vertices,calls,traps})
