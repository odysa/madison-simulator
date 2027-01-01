import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Street,renderProps} from '../src/street.js';
import {staticBatch} from '../src/panel-batch.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const api=nativeKernels();
let calls=0,vertices=0,meshes=0,grades=0;
const wasm={...api,panel_grades(n){grades+=n;return api.panel_grades(n)},panel_expand(n){calls++;return api.panel_expand(n)}};
function same(a,b,label){
  assert.equal(!!a,!!b,label);
  if(!a)return;
  const attrs=g=>[g.index,...Object.values(g.attributes)];
  assert.deepEqual(a.boundingSphere,b.boundingSphere,label);
  for(const [j,x] of attrs(a).entries()){
    const y=attrs(b)[j],bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength);
    assert.equal(x.array.constructor,y.array.constructor);
    if(!bytes(x.array).equals(bytes(y.array)))throw Error(label+' stream '+j);
  }
  meshes++;vertices+=a.attributes.position.count
}
function shapes(api,edit){
  const m=staticBatch(api);
  for(let i=0;i<100;i++){
    m.at(i,-1,4,-i*.125);
    m.tube([1,2,-3],[2,4,6],1,i%3?0:1,0x776633,7,11,1.7,true);
    m.cyl(0,2,4,.12,7,0x067728);
    m.ring(1,2,0,.4,.025,0xff7744,22,5,['xy','xz','zy'][i%3],-1,2.7);
    m.oval(.1,2,.32,.8,.9,.27,0xffffff,10,5,21,.725);
    if(edit&&i===51)m.pos[3]+=.05;
  }
  return (m.finish?.()??m).geometry()
}
for(const edit of [false,true]){
  const ref=shapes(null,edit);
  same(ref,shapes(wasm,edit),'solids');
  same(ref,shapes({...api,panel_expand(){throw Error('trap')}},edit),'replay')
}
const street=new Street(new T.Scene(),world,{u:{time:{value:35}}});
const cells=[...street.tiles.cells.values()];
const groups=process.argv.includes('--full')?cells:cells.filter((_,i)=>i%23===0);
for(const lod of [0,1,2])for(const items of groups){
  const build=api=>renderProps(items,street.surface,lod,world,true,api,street.fades);
  const a=build(null),b=build(wasm);
  const label=items[0].kind+' '+lod;
  same(a?.geometry,b?.geometry,label);
  if(a){
    assert.equal(a.material,b.material,label);
    assert.equal(a.children.length,b.children.length,label);
    for(const [i,item] of a.children.entries()){
      const other=b.children[i];
      assert.equal(item.name,other.name,label);
      if(item.name==='Campus furnishings detail'){
        assert.equal(other.material,street.fades.detail,label);
        same(item.geometry,other.geometry,label+' detail')
      }
    }
  }
  a?.geometry.dispose();b?.geometry.dispose()
}
assert(calls>groups.length/2);
assert(grades>0);
const rack=cells.find(group=>group.some(o=>o.kind==='bicycle_parking'));
let traps=0;
const build=wasm=>renderProps(rack,street.surface,0,world,true,wasm).geometry;
same(build(null),build({...api,panel_grades(){traps++;throw Error('grade')}}),'grade trap');
assert.equal(traps,1);
// Force one build per update. A stale contact tile on State Street used
// to survive downgrades that fell just outside the first time slice.
const now=Object.getOwnPropertyDescriptor(performance,'now');
const buildTile=street.build;
let tick=0,downgrades=0;
try{
  Object.defineProperty(performance,'now',{configurable:true,value:()=>tick});
  street.build=function(key,items,lod){
    if(lod>0&&this.visible.get(key)?.lod===0)downgrades++;
    buildTile.call(this,key,items,lod);tick+=2
  };
  for(let i=0;i<8;i++){
    do{
      street.update(640+12*i,260+2*i,1,30);
      const tiles=[...street.visible.values()].filter(t=>t.lod===0);
      assert.equal(street.contact.tiles.length,tiles.length);
      tiles.forEach(({items},i)=>assert.equal(street.contact.tiles[i],items))
    }while(street.todo.length)
  }
  assert(downgrades>0)
}finally{
  delete street.build;
  if(now)Object.defineProperty(performance,'now',now);
  else delete performance.now
}
console.log({cells:groups.length,calls,meshes,vertices,grades,downgrades});
