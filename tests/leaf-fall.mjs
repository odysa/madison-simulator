import * as T from 'three';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {Campus} from '../src/geo.js';
import {Landscape} from '../src/landscape.js';
import {LawnGround} from '../src/lawn-ground.js';
import {Litter,fallMaterial} from '../src/leaf-fall.js';
import {release} from '../src/mesh.js';
import {PLACES} from '../src/places.js';
import {onTread} from '../src/waterfront.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={u:{},plants:new T.MeshBasicMaterial()};
// The unrelated turf texture is canvas-backed. Supply a neutral turf
// material in Node, while using the actual leaf and ground materials.
const grade=new LawnGround();
const landscape=Object.assign(Object.create(Landscape.prototype),{scene,w,light,grade,
  turf:new T.MeshBasicMaterial(),cells:new Map(),fall:fallMaterial(light,grade)
});
const all=new Set();
for(const id of ['terrace','lakeshore','bascom','redgym']){
  const {x,z}=PLACES.find(p=>p.id===id);
  for(const q of [0,2]){
    landscape.update(x,z,q,true);
    let near=0,mid=0,far=0,leaves=0,bytes=0,maxCurl=0,triangles=0;
    const point=new T.Vector3(),occupied=new Map();
    const cell=(x,z)=>Math.floor(x*4)+Math.floor(z*4)*65536;
    let closest=Infinity,pocketCount=0;
    for(const m of scene.children){
      if(m.name!=='Fallen leaves')continue;
      const [visible,shadow]=m.children;
      const g=visible.geometry;
      assert.equal(g,shadow.geometry);
      assert(shadow.userData.shared);
      assert.equal(g.attributes.leafOrigin.data,g.attributes.leafColor.data);
      const n=g.instanceCount;
      assert(n>0);
      if(g.drawRange.count===96)near+=n;
      else if(g.drawRange.count===24)mid+=n;
      else {assert.equal(g.drawRange.count,12);far+=n}
      const mask=g.drawRange.count;
      triangles+=n*mask/3;
      if(shadow.visible){shadow.onBeforeRender();triangles+=n*g.drawRange.count/3;shadow.onAfterRender()}
      assert.equal(g.drawRange.count,mask);
      const a=g.attributes.leafOrigin.data.array;
      leaves+=n;bytes+=a.byteLength;
      for(let i=0;i<a.length;i+=16){
        for(let k=i;k<i+16;k++)assert(Number.isFinite(a[k]));
        const X=a[i],Y=a[i+1],Z=a[i+2],len=a[i+3];
        assert(!onTread(X,Z));
        assert(g.boundingSphere.containsPoint(point.set(X,Y,Z)));
        assert(Math.abs(Y-w.altitude(X,Z))<.00028);
        assert(Math.abs(Math.hypot(a[i+4],a[i+5])-1)<1e-5);
        // Check interlocking meshes in every neighbour, including the
        // denser pockets parked over the 16 m streamed scatter layer.
        const bin=cell(X,Z);
        for(const off of [-65536,0,65536])for(let j=-1;j<=1;j++){
          const b=occupied.get(bin+j+off);
          if(b)for(const [u,v,l] of b){
            const d=Math.hypot(u-X,v-Z)/(len+l);
            assert(d>.486,'Litter intersection '+d);closest=Math.min(closest,d)
          }
        }
        if(!occupied.has(bin))occupied.set(bin,[]);
        occupied.get(bin).push([X,Z,len]);
        if(a[i+15]>1)pocketCount++;
        const kind=a[i+6];
        assert(kind>=48&&kind<=60&&Number.isInteger(kind));
        all.add(kind);
        const phase=a[i+10];
        const tilt=.45*Math.sin(phase),twist=.37*Math.cos(phase*2.683);
        for(const u of [-1,1])for(const t of [-1,1]){
          const wing=(1+u*(tilt+twist*t))*a[i+11]*1.043;
          const rise=len*(wing+.018+.023+.062*Math.abs(tilt)+.071*Math.max(0,t));
          assert(rise>.001&&rise<len*.655);
          maxCurl=Math.max(maxCurl,Math.round(1000*rise))
        }
      }
    }
    assert(leaves>1000);assert(q===0?near===0:near>0);assert(far>0);
    assert.equal(leaves*64,bytes);
    if(id==='lakeshore')assert(pocketCount>(q===0?107:254));
    console.log(id,{q,near,mid,far,leaves,maxCurl,bytes,triangles,pocketCount,closest})
  }
}
assert.equal(all.size,13);
const set=new Litter();
assert.equal(set.data.length,0);
for(let k=0;k<1024;k++)set.add(w,-697+Math.sin(k),-101+k*.002,k,.1,0xac4516,1);
const g=set.draw(landscape.fall,-704,-112,16,2);
const [blade,shadow]=g.children;
const data=blade.geometry.attributes.leafOrigin.data.array;
// Streaming uploads exactly the populated prefix, independent of staging
// capacity. Later culling must never overwrite the builder's source.
assert.equal(set.data.length,16*set.count);
assert.deepEqual(data,new Float32Array(set.data));
assert.notEqual(data.buffer,set.data.buffer);
let associated=0;
for(let i=6;i<data.length;i+=16)if([49,53,54,56,57,59,48].includes(data[i]))associated++;
assert(associated>set.count*.85);
let disposed=0;
blade.geometry.addEventListener('dispose',()=>disposed++);
g.userData.detail(-701,-101);
assert.equal(blade.geometry.drawRange.count,96);
g.userData.detail(-740,-118);
assert.equal(blade.geometry.drawRange.count,12);
assert.equal(shadow.geometry.attributes.leafOrigin.data.array,data);
release(g);
assert.equal(disposed,1);
console.log('Species tint and LOD preservation',associated,set.count);

// The narrow crowns by DeLuca shed a few leaves into each well.
// Compare the loose ground scatter and the denser leaf pockets.
// Keep the old scatter stream intact, including leaves near the curb.
{
  const wells=w.trees.filter(([x,z])=>x>=-1003&&x< -974&&z>339&&z<352);
  assert.equal(wells.length,6);
  const collect=world=>{
    const grid=Object.assign(Object.create(Landscape.prototype),{
      w:world,light,grade,turf:landscape.turf,fall:landscape.fall,
      scene:new T.Scene(),cells:new Map()
    });
    grid.update(-988,344,2,true);
    const leaves=new Map();
    for(const m of grid.cells.values()){
      if(!m)continue;
      if(m.name==='Fallen leaves'){
        const a=m.userData.patch.source;
        for(let i=0;i<a.length;i+=16)leaves.set(a[i]+','+a[i+2],a.slice(i,i+16))
      }
      release(m)
    }
    return leaves
  };
  // The 16 m cell ends at -976. The private seed on this tree
  // drops leaves across that seam only with both wind and the
  // outer .034 of the scatter radius included.
  const edge=Object.create(w),shifted=Object.assign([-969.3,344,10,false],{id:17});
  const distant=[-900,344,10,false];
  Object.defineProperty(distant,'id',{get(){assert.fail('Sampled an out-of-range tree')}});
  edge.treesGrid={near:()=>[distant,shifted]};
  const crossing=[...collect(edge).values()].filter(v=>v[0]>-976.2&&v[0]<-976&&Math.abs(v[2]-344)<1);
  assert(crossing.length>0,'lost the wind-shifted edge of the scatter');
  const before=Object.create(w);
  before.treesGrid={near:(...p)=>[...w.treesGrid.near(...p)].filter(t=>!wells.includes(t))};
  const prior=collect(before),after=collect(w);
  assert(after.size>prior.size&&after.size<=prior.size+36,'too many leaves in street wells');
  for(const [key,v] of prior){
    if(wells.some(([x,z])=>Math.hypot(v[0]-x,v[2]-z)<1.9))continue;
    assert.deepEqual(after.get(key),v,'scatter changed away from the wells')
  }
}

// Prepare a patch only between refreshes. A player who reverses course,
// changes quality or teleports still sees the exact synchronous result.
{
  const grid=()=>Object.assign(Object.create(Landscape.prototype),{
    w,light,grade:new LawnGround(),turf:landscape.turf,fall:landscape.fall,
    scene:new T.Scene(),cells:new Map()
  });
  const fast=grid(),direct=grid();
  let hits=0;
  const {x,z}=PLACES.find(p=>p.id==='lakeshore');
  for(let i=0;i<=12;i++){
    const X=x-(i>8?16-i:i),q=i===11?1:2,force=i===0||i===7;
    const ready=fast.ahead?.ready;
    assert.equal(fast.update(X,z,q,force),direct.update(X,z,q,force));
    assert.deepEqual([...fast.cells.keys()],[...direct.cells.keys()]);
    assert.equal(fast.scene.children.length,direct.scene.children.length);
    if(force||i>=11)assert(!fast.ahead);
    for(const [key,m] of fast.cells){
      const n=direct.cells.get(key);
      assert.equal(!!m,!!n);
      if(!m||!ready?.has(key)||force)continue;
      assert.equal(m,ready.get(key));
      assert.deepEqual(m.userData.patch.source,n.userData.patch.source);
      if(m.instanceColor)assert.deepEqual(m.instanceColor.array,n.instanceColor.array);
      hits++
    }
    if(!fast.ahead)continue;
    const live=fast.scene.children.length,keys=[...fast.cells.keys()];
    const plan=fast.ahead;
    for(let k=1;k<=5;k++){
      const before=plan.ready.size;
      const u=X+(i>=8?1:-1)*k*.15;
      assert.equal(fast.update(u,z,q),false);
      assert(plan.ready.size<=before+1&&plan.ready.size<=4);
      const count=plan.ready.size;
      fast.update(u,z,q);
      assert.equal(plan.ready.size,count);
      assert.equal(fast.scene.children.length,live);
      assert.deepEqual([...fast.cells.keys()],keys);
      for(const m of plan.ready.values())if(m)assert.equal(m.parent,null)
    }
    if(i===8)assert(!fast.ahead)
  }
  assert(hits>0);
  for(const l of [fast,direct])for(const m of l.cells.values())if(m)release(m)
}
