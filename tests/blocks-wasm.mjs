// Full streamed partition and shadow parity. Force daylight, metal,
// masked lettering, cross-page panes and all three levels of detail.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {blocksFor} from '../src/arrival-blocks.js';
import {blockBatch} from '../src/architecture.js';
import {compactBlock} from '../src/district-packets.js';
import {registerGlazing} from '../src/building-glazing.js';
import {bindShadowProxies} from '../src/shadow-proxy.js';
import {subdivide} from '../src/partitions.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';
import {districtKernels} from '../src/terrain-kernel.js';

const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const data=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(data.buffer,data.byteOffset,data.length/2));
const {blocks}=blocksFor(world);
assert(await pavement().ready);
const wasm=nativeKernels(),worker=districtKernels(),counts={};
function watch(api){
  const probe={...api};
  for(const k of ['block_windows','block_normals','shadow_filter','partition_split'])if(api[k]){
    counts[k]??=0;
    probe[k]=(...args)=>{counts[k]++;return api[k](...args)}
  }
  return probe
}
const client=watch(wasm),district=watch(worker);
const coords=[[0,0],[384,256],[640,384],[128,128],[-128,0],[-256,128],[-512,128],[128,384]];
const groups=process.argv.includes('--full')?[...blocks.cells.values()]:coords.map(([x,z])=>blocks.get(x,z));
const material=new T.MeshBasicMaterial();
let cells=0,proxies=0;
const parts=g=>g.isMesh?[g]:g.children;
function equal(a,b){
  assert.equal(a?.constructor,b?.constructor);
  if(a)assert(Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)))
}
for(const lod of [0,1,2])for(const [i,items] of groups.entries()){
  const batch=blockBatch(items,world,lod,wasm);
  if(!batch.idx.length)continue;
  const source=batch.geometry();
  function build(api){
    const mesh=new T.Mesh(source.clone(),material);
    if(lod<2)registerGlazing(mesh,true,api);
    const group=lod?mesh:subdivide(mesh,26,api);
    compactBlock(group,api);bindShadowProxies(group,api&&client);
    return parts(group)
  }
  const a=build(null),b=build(i%2?district:client);
  assert.equal(a.length,b.length);
  for(const [k,left] of a.entries()){
    const right=b[k],x=left.geometry,y=right.geometry;
    assert.equal(x.userData.casterCount,y.userData.casterCount);
    equal(x.index.array,y.index.array);
    if(!k){
      assert.deepEqual(left.userData.apertures,right.userData.apertures);
      equal(x.attributes.opening?.array,y.attributes.opening?.array);
      equal(x.attributes.normal.array,y.attributes.normal.array)
    }
    equal(left.userData.shadowProxy?.index.array,right.userData.shadowProxy?.index.array);
    if(right.userData.shadowProxy)proxies++;
    x.dispose();y.dispose();cells++
  }
  source.dispose()
}
assert(Object.values(counts).every(n=>n>0));
console.log({cells,proxies,counts});
