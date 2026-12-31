// node tests/lakeshore-fields.mjs — survey, collision, street geometry and routing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest,inPolygon} from '../src/geo.js';
import {Street} from '../src/street.js';
import {buildGround} from '../src/ground.js';
import {prepareFields,fieldTile} from '../src/lakeshore-fields.js';
import {fieldFixture} from '../src/lakeshore-fixtures.js';
import {Batch} from '../src/mesh.js';

const asset=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=asset('height'),pack=JSON.parse(asset('campus'));
const peaks=[];
for(const [i,[x,z,y]] of pack.trees.entries()){
  const fixture=x>=-2024&&x<=-1788&&z>=-138&&z<=12&&y>=27.1;
  const band=(x===-2018&&z===-193)||(x===-1961&&z===-192)||
    (x===-1913&&z===-165)||(x===-1973&&z===-187);
  if(fixture||band)peaks.push([i,x,z,y])
}
const w=new Campus(pack,new Int16Array(h.buffer,h.byteOffset,h.byteLength/2),asset('backdrop'));
const [band,bruce]=w.lakeshoreFields;
const incomplete={areas:[band],trees:[[-2018,-193,28.2,0]]};
prepareFields(incomplete);
assert(!fieldTile(incomplete,-2048,-256));
assert.equal(incomplete.trees[0][2],28.2);
assert.equal(peaks.length,16);
for(const [i] of peaks){
  const t=w.trees[i];
  assert.equal(t.id,i);
  assert(t[2]>4&&t[2]<9);
  for(const [,width,,,p] of w.street.near(t[0],t[1],5))
    assert(closest(p,t[0],t[1]).dist>width/2+.72);
}
for(const [area,x,z] of [[band,-1974,-156],[bruce,-1900,-56.74],[bruce,-1825,-7]]){
  assert(inPolygon(area[1],x,z));
  assert(!w.onLawn(x,z),'Meadow growing through the marked turf');
  assert.equal(w.altitude(x,z),w.survey(x,z));
}

// Keep field paint on the same six tiles as the terrain changes detail.
// It does not require any extra textures or draw calls.
const origins=[[-2048,-256],[-2048,-128],[-1920,-128],[-1792,-128],[-2048,0],[-1920,0]];
const found=[];
for(let z=-384;z<=128;z+=128)for(let x=-2176;x<=-1664;x+=128){
  if(fieldTile(w,x,z))found.push([x,z]);
}
assert.deepEqual(found,origins);
const pen=new Proxy({},{get:(o,k)=>o[k]??(()=>({addColorStop(){}}))});
globalThis.document={createElement:()=>({getContext:()=>pen})};
for(const [x,z] of [...origins,[-1792,0],[-1920,-256]])for(const lod of [0,1,2,3]){
  const mesh=buildGround(w,{u:{}},x,z,lod),m=mesh.material;
  assert.equal(!!m.defines.LAKESHORE_FIELDS,fieldTile(w,x,z));
  // Three keys programs by insertion order, including the clipped Temin tiles.
  if(x===-1792&&z===-128)assert.deepEqual(Object.keys(m.defines),['GROUND_CLIP','TEMIN','LAKESHORE_FIELDS']);
  assert(!Object.keys(m.uniforms).some(k=>/lakeshore/i.test(k)));
  assert.equal(mesh.children.length,0);
  mesh.geometry.dispose();mesh.userData.dispose()
}
delete globalThis.document;

// Measure all opaque shapes and the nearest wire sheets. Restrict the
// inventory to this pair of fields so another site's lights are independent.
const street=new Street(new T.Scene(),w,{u:{}});
const fixtures=[...street.tiles.cells.values()].flat().filter(o=>
  o.kind==='sports-field'&&o.x>=-2030&&o.x<=-1788&&o.z>=-195&&o.z<=12);
const lights=fixtures.filter(o=>o.model==='light');
assert.equal(lights.length,16);
assert.equal(lights.filter(o=>o.detail.both).length,2);
assert.equal(lights.filter(o=>o.detail.small).length,4);
for(const [,x,z,h] of peaks){
  if(h<10)assert(fixtures.some(o=>o.model==='stand'&&o.x===x&&o.z===z));
  else assert(lights.some(o=>o.x===x&&o.z===z&&o.detail.h===h));
  assert(w.collide(x,z,.22));
}
// Only the piers touch the ground. A contact under the middle of
// the arch would leave a dark spot floating on the empty walk.
const gate=fixtures.find(o=>o.model==='gate');
street.contact.update(new Map([[0,{lod:0,items:[gate]}]]));
const cast=(x,z)=>new T.Raycaster(new T.Vector3(x,6,z),new T.Vector3(0,-1,0))
  .intersectObject(street.contact.mesh,false);
for(const x of [-2.56,2.56])assert(cast(gate.x+x,gate.z).length);
assert.equal(cast(gate.x,gate.z).length,0);
// The transparent mesh belongs to its near street tile. Both its
// buffers and its material should retire with that tile.
street.update(gate.x,gate.z+5,1,0);
const entry=[...street.visible.values()].find(e=>e.items.includes(gate));
const wireMesh=entry.mesh.children.find(c=>c.material.fragmentShader?.includes('fwidth(grid)'));
assert(wireMesh?.material.transparent&&!wireMesh.material.depthWrite);
let disposed=0;
for(const resource of [wireMesh.material,wireMesh.geometry])
  resource.addEventListener('dispose',()=>disposed++);
street.update(-564,37,1,0);
assert.equal(disposed,2);
const tris=[0,0,0];
for(let lod=0;lod<3;lod++){
  const solid=new Batch(),wire=new Batch();
  for(const o of fixtures){
    solid.at(o.x,o.y,o.z,o.a);
    fieldFixture(solid,w,o,lod,lod?null:wire)
  }
  for(const m of [solid,wire]){
    assert(m.pos.every(Number.isFinite)&&m.uv.every(Number.isFinite)&&m.ns.every(Number.isFinite));
    assert(m.idx.every(i=>i>=0&&i<m.tile.length));
    tris[lod]+=m.idx.length/3
  }
  assert.equal(wire.idx.length>0,!lod);
  assert(tris[lod]>0&&tris[lod]<[10700,4300,1600][lod])
}
for(const [x,z] of [[-1990,7.1],[-1973,-194],[-1800.1,-92],[-2021,-62]])
  assert(w.collide(x,z,.34),'Missing boundary at '+[x,z]);
for(const [x,z,u,v] of [
  [-2036.27,-44.25,-2015,-44.25],[-1846.4,12,-1846.4,1],
  [-1796.9,-33,-1796.9,-42],[-1789.7,-81.8,-1801,-81.8],
  [-2027.9,-198.2,-2018,-189.1],[-1917,-156.8,-1907,-156.8]
]){
  for(let j=0;j<=64;j++)assert.equal(w.collide(x+(u-x)*j/64,z+(v-z)*j/64,.76),null,'Blocked gate at '+[x,z]);
}

// The corners are over 190 m apart. The guide must be able to find both
// a way in and a way out, including at the Walnut side gate.
const loader=registerHooks({load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,context)
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const atlas=Object.assign(Object.create(Atlas.prototype),{world:w});
for(const [x,z,u,v] of [[-2011,-114,-1807,-3],[-1974,-156,-1846.2,45.5],
    [-1973,-156,-1973,-61],[-1969.5,-206.8,-1846.4,6.9],[-1799.5,-82,-1770.6,-103.2]]){
  for(const mode of ['walk','bike','recumbent']){
    const {path}=atlas.routeTo({x:u,z:v},{x,z,mode});
    assert(path.length>=2,'No route from '+[x,z]);
    if(x===-2011)assert.equal(path.length,2,'Guide left the open field');
    if(x===-1973)assert(path.length>2,'Cut through the band fence');
    const points=path.map(([x,z])=>({x,z}));
    for(let i=1;i<points.length;i++)assert(atlas.paths.clear(points[i-1],points[i]))
  }
}
console.log('Lakeshore fields',origins.length,'tiles,',fixtures.length,'pieces, triangles',tris);
