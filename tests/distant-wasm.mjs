import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {DistantShadow} from '../src/distant-shadow.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {PLACES} from '../src/places.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const api=nativeKernels();
let pages=0,checks=0,traps=0,vertices=0;
const wasm={...api,panel_expand(n){pages++;return api.panel_expand(n)}};
const a=new DistantShadow(w,{}),b=new DistantShadow(w,{});
const sun={x:.524,z:-.291};
function compare(x,z,kernel,trees=true){
  a.rebuild(x,z,sun,trees,null);b.rebuild(x,z,sun,trees,kernel);
  checks++;
  assert.equal(a.scene.children.length,b.scene.children.length);
  a.scene.children.forEach(({geometry:s},i)=>{
    const t=b.scene.children[i].geometry;
    assert.deepEqual(t.boundingSphere,s.boundingSphere,[x,z,i].join('/'));
    assert.deepEqual(Object.keys(t.attributes),Object.keys(s.attributes));
    for(const [key,u] of Object.entries({...s.attributes,index:s.index})){
      const v=key==='index'?t.index:t.attributes[key];
      assert.equal(v.array.constructor,u.array.constructor);
      assert.equal(v.itemSize,u.itemSize);
      const bytes=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
      assert(bytes(v).equals(bytes(u)),[x,z,i,key].join('/'))
    }
    vertices+=s.attributes.position.count
  })
}
for(const [x,z] of [[32,32],[-736,-112],[-496,-64],[384,256],[-256,128],[640,256],[-1760,-640],[320,880]]){
  compare(x,z,wasm)
}
compare(128,384,wasm,false);
if(process.argv.includes('--full'))for(const {x,z} of PLACES)compare(40*Math.floor(x/40),40*Math.floor(z/40),wasm);
assert(pages>20);
compare(32,32,{...api,panel_expand(){traps++;api.memory.grow(1);throw Error('trap')}});
assert.equal(traps,1);
console.log({checks,pages,traps,vertices})
