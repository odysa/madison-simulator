import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {buildRoadside,Roadside} from '../src/roadside.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';

const file=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=file('height'),world=new Campus(JSON.parse(file('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const light={solid:new T.MeshBasicMaterial(),u:{}},roads=new Roadside(new T.Scene(),world,light);
assert(await pavement().ready);
const api=nativeKernels();
let calls=0,geometry=0,vertices=0,meshes=0,traps=0;
const wasm={...api,curb_trace(...args){
  const layout=api.curb_trace(...args);
  if(++calls===2)api.memory.grow(1);
  return layout
},panel_expand(n){geometry++;return api.panel_expand(n)}};
const broken={...api,curb_trace(){traps++;throw Error('interrupt')}};
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
function verify(x,z,fine,wasm){
  const make=k=>buildRoadside(world,light,x,z,fine,roads.bars,roads.street,k);
  const a=make(null),b=make(wasm),where=[x,z,fine].join('/');
  assert.equal(!!a,!!b,where);
  if(!a)return;
  assert.equal(a.children.length,b.children.length,where);
  for(const [i,child] of [a,...a.children].entries()){
    const g=child.geometry,r=[b,...b.children][i].geometry;
    assert.deepEqual(g.boundingSphere,r.boundingSphere,where);
    const streams=v=>[v.index,...Object.values(v.attributes)];
    for(const [j,v] of streams(g).entries()){
      const u=streams(r)[j];
      assert.equal(v.array.constructor,u.array.constructor);
      if(!bytes(v.array).equals(bytes(u.array))){
        const f=v.array.findIndex((p,k)=>!Object.is(p,u.array[k]));
        assert.fail(where+' stream '+j+' element '+f+' '+v.array[f]+' vs '+u.array[f])
      }
    }
    g.dispose();r.dispose()
  }
  meshes++;vertices+=a.geometry.attributes.position.count
}
const cells=[[-1056,-128],[-1024,-96],[-64,224],[640,256],[-192,480],[-320,512],[192,192],[0,448]];
if(process.argv.includes('--full')){
  for(let x=-2336;x<=1568;x+=32)for(let z=-576;z<=1376;z+=32)cells.push([x,z])
}
for(const [x,z] of cells)for(const fine of [false,true])verify(x,z,fine,wasm);
for(const [x,z] of cells.slice(0,8))verify(x,z,true,broken);
assert.equal(traps,1);
assert(calls>=6&&geometry>=6);
console.log({cells:cells.length,calls,geometry,meshes,vertices,traps})
