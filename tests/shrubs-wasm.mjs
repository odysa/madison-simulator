// Every shrub uses the original growth and placement rules. Check exact
// vertex order, normal orientation, roots, groundcover and both mesh levels.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {MeshBasicMaterial} from 'three';
import {Campus} from '../src/geo.js';
import {shrubSquare} from '../src/landscape.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';

const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
w.texturedShore=true;
assert(await pavement().ready);
const api=nativeKernels();
let pages=0,traps=0,checked=0,vertices=0,instances=0;
const wasm={...api,panel_expand(n){
  pages++;
  return api.panel_expand(n)
}};
const material=new MeshBasicMaterial(),light={plants:material,plantDepth:material};
let busy;
function compare(x,z,q,wasm){
  const make=api=>shrubSquare(w,light,x,z,16,q,material,api,api);
  const a=make(null),b=make(wasm),label=[x,z,q].join('/');
  checked++;
  assert.equal(a?.children.length,b?.children.length,label);
  if(!a)return;
  for(const [i,s] of a.children.entries()){
    const t=b.children[i];
    assert.equal(t.name,s.name,label);
    assert.equal(t.layers.mask,s.layers.mask,label);
    assert.equal(t.userData.depth,s.userData.depth,label);
    assert.equal(t.material,s.material,label);
    if(s.isInstancedMesh){
      assert.equal(t.count,s.count,label);
      assert.equal(t.geometry,s.geometry,label);
      for(const key of ['instanceMatrix','instanceColor'])assert.deepEqual(t[key]?.array,s[key]?.array,label);
      instances+=t.count;
      s.dispose();t.dispose();continue
    }
    const g=s.geometry,r=t.geometry;
    assert.deepEqual(r.boundingSphere,g.boundingSphere,label);
    assert.deepEqual(Object.keys(r.attributes),Object.keys(g.attributes),label);
    for(const [key,src] of Object.entries({...g.attributes,index:g.index})){
      const dst=key==='index'?r.index:r.attributes[key];
      assert.equal(src.array.constructor,dst.array.constructor,label);
      assert.equal(src.itemSize,dst.itemSize,label);
      assert.equal(src.normalized,dst.normalized,label);
      const bytes=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
      assert(bytes(src).equals(bytes(dst)),label+' '+key)
    }
    vertices+=g.attributes.position.count;
    if(g.attributes.position.count>4096)busy=[x,z,q];
    g.dispose();r.dispose()
  }
}
const cells=new Set(),full=process.argv.includes('--full');
const add=(x,z)=>cells.add([16*Math.floor(x/16),16*Math.floor(z/16)].join(','));
for(const [x,z] of [[96,65],[32,32],[-704,-112],[-496,-64],[384,256],[-256,128],[641,260],[-1760,-640]])add(x,z);
for(const grid of [w.grovesGrid,w.gardensGrid,w.wallsGrid,w.areasGrid]){
  for(const [key,rows] of grid.cells){
    const j=Math.round(key/65536),i=key-65536*j;
    for(let x=i*grid.step;x<(i+1)*grid.step;x+=16)for(let z=j*grid.step;z<(j+1)*grid.step;z+=16){
      if(full||grid.step===16&&rows.length>6||cells.size<160&&((x+z)/16)%7===0)add(x,z)
    }
  }
}
for(const row of cells){
  const [x,z]=row.split(',').map(Number);
  compare(x,z,1,wasm);
  if(!full||((x+z)/16)%8===0)compare(x,z,2,wasm)
}
assert(pages>20&&busy);
let seen=0;
const broken={...api,panel_expand(n){
  if(++seen===2){traps++;api.memory.grow(1);throw Error('trap')}
  return api.panel_expand(n)
}};
compare(...busy,broken);
assert.equal(traps,1);
console.log({cells:cells.size,checked,pages,vertices,instances,traps})
