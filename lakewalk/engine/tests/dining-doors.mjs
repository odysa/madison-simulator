import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {registerGlazing} from '../src/building-glazing.js';
import {LETTERS,GLASS,IRON_SASH} from '../src/landmark-surfaces.js';
import {visitWindows} from '../src/shop-windows.js';
import {VENUE_BY_ID} from '../src/dining.js';
import {nearbyCounter} from '../src/pocket.js';

const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const addresses=[
  [102744378,[['ians',348.15,459.32],['dottys',348.11,461.82]],[1400,300,110]],
  [102737839,[['gritty',360.56,564.85]],[4050,300,90]],
  [425416196,[['globe',796.32,209.18]]],
  [886357869,[['brats',324.83,244.48]]],
  [245018515,[['canes',363.4,245.25],['colectivo',355.29,244.07]]]
];
for(let z=565;z<584;z+=.21){
  for(const x of [343.28,344,344.32]){
    assert(!w.onLawn(x,z),'Grass at Nitty Gritty');
    assert(!w.collide(x,z,.415),'Frances footway blocked near the patio')
  }
  if(z>567&&z<581)assert.equal(w.collide(341.5,z,.11),'furniture')
}
for(let z=450;z<471;z+=.21){
  assert(!w.onLawn(345.2,z),'Grass in front of Ian’s');
  for(const x of [346.7,347.19])assert(!w.collide(x,z,.415),'Pizza shop sidewalk blocked')
}
const windows=new Map();
let rays=0;
for(const [id,shops,limits] of addresses){
  const b=w.buildings.find(p=>p[0]===id);
  for(const lod of [0,1,2]){
    const m=new Batch();m.doors=[];
    building(m,b,w,lod);
    if(limits)assert(m.idx.length/3<=limits[lod],'Geometry budget for '+id+' at '+lod);
    assert(m.tile.length>0&&m.idx.every(i=>i>=0&&i<m.tile.length));
    for(const values of [m.pos,m.ns,m.tile,m.uv,m.col])assert(values.every(Number.isFinite));
    if(!lod)assert(m.tile.includes(LETTERS));
    const mesh=registerGlazing(m.mesh(new T.MeshBasicMaterial({side:T.DoubleSide})));
    const glazing=mesh.geometry.getAttribute('opening');
    for(let i=0;i<m.tile.length;i++){
      const t=m.tile[i],n=Math.round(t);
      if((n!==GLASS&&n!==IRON_SASH)||t===n)continue;
      assert(!lod,'distant window accidentally tagged');
      const tag=(t-n)*16;
      assert(Number.isInteger(tag)&&tag>=1&&tag<=6);
      assert(m.tile.slice(i,i+4).every(k=>k===t));
      if(m.uv[i*2]===0&&m.uv[i*2+1]===0)assert(glazing?.getW(i)>0,'lost pane coordinates');
      windows.set(tag,(windows.get(tag)||0)+1);i+=3
    }
    for(const [key,X,Z] of shops){
      const p=VENUE_BY_ID.get(key);
      assert.equal(nearbyCounter({...p,mode:'walk'}),p);
      // Use the same physical contact point even at a closed HUD and
      // different camera heights. A label in the shop is not a door.
      const d=m.doors.find(d=>Math.hypot(d.x-X,d.z-Z)<.06);
      if(lod&&!limits&&!d)continue;
      assert(d,key+' has no entry at LOD '+lod);
      const yaw=p.yaw*RAD,forward=new T.Vector3(Math.sin(yaw),0,-Math.cos(yaw));
      assert(forward.x*d.facing[0]+forward.z*d.facing[1]<-.998,key);
      for(const f of [.31,.69,1]){
        const x=d.x+f*(p.x-d.x),z=d.z+f*(p.z-d.z);
        assert.equal(w.collide(x,z,.25),null,key+' blocked');
        assert.equal(nearbyCounter({x,z,mode:'walk'}),p,key+' counter mismatch');
      }
      if(!lod)for(const height of [.96,1.49,1.68]){
        const eye=new T.Vector3(p.x,w.floor(p.x,p.z)+height,p.z);
        const hit=new T.Raycaster(eye,forward).intersectObject(mesh,false)[0];
        assert(hit&&Math.hypot(hit.point.x-X,hit.point.z-Z)<.65,key+' missed the entrance');
        rays++
      }
    }
    mesh.geometry.dispose();mesh.material.dispose()
  }
}
assert.deepEqual([...windows.keys()].sort(),[1,2,3,4,5,6]);
const requests=[];
globalThis.Image=class{
  async decode(){requests.push(this.src);if(this.src.includes('kitchen'))throw Error('Offline')}
};
const light={};
visitWindows(light,41,29);
assert.equal(requests.length,0);
visitWindows(light,344,457);
visitWindows(light,350,451);
const maps=light.counterMaps;
await Promise.all([maps.tavernMap.value.userData.loading,maps.kitchenMap.value.userData.loading]);
assert.equal(requests.length,2);
assert.equal(maps.tavernReady.value,1);
assert.equal(maps.kitchenReady.value,-1);
assert.equal(maps.galleyReady.value,0);
assert.equal(maps.bayMap.value,maps.kitchenMap.value);
assert.equal(maps.bayPlate.value,1);
visitWindows(light,790,210);
await maps.galleyMap.value.userData.loading;
assert.equal(requests.length,3);
assert.equal(maps.galleyReady.value,1);
visitWindows(light,363,245);
assert.equal(requests.length,3);
assert.equal(maps.libraryReady.value,0);
assert.equal(maps.bayMap.value,maps.galleyMap.value);
assert.equal(maps.bayPlate.value,2);
visitWindows(light,-104.43,41.04);
await maps.libraryMap.value.userData.loading;
assert.equal(maps.libraryReady.value,1);
assert.equal(requests.length,4);
assert.equal(maps.bayMap.value,maps.libraryMap.value);
assert.equal(maps.bayPlate.value,3);
visitWindows(light,344,457);
assert.equal(maps.bayMap.value,maps.kitchenMap.value);
assert.equal(maps.bayPlate.value,1);
assert.equal(maps.kitchenReady.value,-1);
assert.equal(requests.length,4,'Revisiting should not refetch any window');
// Simulate fast travel while the first plate is decoding. The old
// library request may finish after the new storefront becomes visible.
let finish;
globalThis.Image=class{
  decode(){if(this.src.includes('library'))return new Promise(r=>{finish=r})}
};
const trip={};
visitWindows(trip,-104.43,41.04);
visitWindows(trip,363,245);
const active=trip.counterMaps;
await active.galleyMap.value.userData.loading;
assert.equal(active.galleyReady.value,1);
assert.equal(active.libraryReady.value,0);
finish();
await active.libraryMap.value.userData.loading;
assert.equal(active.libraryReady.value,1);
assert.equal(active.bayMap.value,active.galleyMap.value);
assert.equal(active.bayPlate.value,2);
assert.notEqual(active.tavernMap.value,active.bayMap.value);
console.log('Door rays',rays,'shop panes',Object.fromEntries(windows),'lazy requests',requests.length);
