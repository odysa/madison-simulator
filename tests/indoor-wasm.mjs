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
  assert.equal(Object.hasOwn(b,'quad'),false)
}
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
