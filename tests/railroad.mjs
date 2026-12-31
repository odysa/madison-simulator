// Audit 3D railroad geometry, gauge, ground contact, bridge handoffs, crossings and draw budget.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,dist} from '../src/geo.js';
import {Railroad,GAUGE,clipToGroundRuns,onGradeCrossing} from '../src/railroad.js';
import {overpasses} from '../src/overpasses.js';
import {spanGrade} from '../src/campus-surfaces.js';
import {PLACES} from '../src/places.js';

const asset=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const rawH=asset('height');
const world=new Campus(
  JSON.parse(asset('campus')),
  new Int16Array(rawH.buffer,rawH.byteOffset,rawH.byteLength/2)
);
const scene=new T.Scene();
const light={u:{},solid:new T.ShaderMaterial(),depth:new T.ShaderMaterial()};
const rails=new Railroad(scene,world,light);

// 1. Coverage across the full campus corridor (all 14 ground rail polylines).
assert(rails.runs>=14,'expected all campus ground rail runs, got '+rails.runs);
assert(rails.totalLength>6400&&rails.totalLength<6900,'unexpected total track length '+rails.totalLength);
assert(rails.cells.size>80,'expected spatial chunks spanning campus');

// 2. Track overpass clipping: no ground track segment may enter a track bridge span
// (which would drop into the Park St / East Campus Mall / Campus Dr underpasses).
const trackSpans=overpasses.filter(o=>o.style==='track'||o.style==='tracks');
assert.equal(trackSpans.length,3);
for(const list of rails.cells.values()){
  for(const seg of list){
    const mx=(seg.a.x+seg.b.x)*.5,mz=(seg.a.z+seg.b.z)*.5;
    for(const o of trackSpans){
      const u=(mx-o.x)*o.c+(mz-o.z)*o.s,v=(mz-o.z)*o.c-(mx-o.x)*o.s;
      assert(!(Math.abs(u)<o.l-.02&&Math.abs(v)<o.r+.6),
        `ground track enters bridge (${o.x},${o.z}) at (${mx.toFixed(1)},${mz.toFixed(1)})`);
    }
  }
}

// 3. Bridge abutment continuity: every track overpass end meets ground rails cleanly.
for(const o of trackSpans){
  for(const side of [-1,1]){
    const u=side*o.l;
    const ax=o.x+u*o.c,az=o.z+u*o.s;
    rails.update(ax,az,2);
    let minD=Infinity,bestH=0;
    for(const mesh of rails.group.children){
      const {position:p,tile}=mesh.geometry.attributes;
      for(let i=0;i<p.count;i++){
        if(Math.round(tile.getX(i))!==1)continue;
        const px=p.getX(i),pz=p.getZ(i);
        const du=(px-o.x)*o.c+(pz-o.z)*o.s,dv=(pz-o.z)*o.c-(px-o.x)*o.s;
        const d=Math.abs(du-u);
        if(Math.abs(dv)<o.r+1&&d<minD){minD=d;bestH=p.getY(i)}
      }
    }
    assert(minD<.15,`ground rail missing at bridge (${o.x},${o.z}) side=${side}: minD=${minD}`);
    const bridgeRailTop=spanGrade(o,u)+.1185;
    assert(Math.abs(bestH-bridgeRailTop)<.05,
      `rail height mismatch at bridge (${o.x},${o.z}) side=${side}: ground=${bestH.toFixed(3)} bridge=${bridgeRailTop.toFixed(3)}`);
  }
}

// 4. Standard gauge (~1.435 m), ground-hugging elevation, and valid geometry across all chunks.
const unionSouth=[-599,547.6]; // North Orchard St crossing right beside Union South
assert(onGradeCrossing(world,unionSouth[0],unionSouth[1]),'Union South Orchard St must be detected as a grade crossing');
assert(onGradeCrossing(world,-463.3,611.1),'North Charter St must be detected as a grade crossing');
assert(onGradeCrossing(world,-340.5,668.2),'West Dayton St must be detected as a grade crossing');
assert(!onGradeCrossing(world,-545,573.5),'ballast corridor east of Union South must be open track');

// Measure exact rail gauge directly from rendered railhead vertices near Union South open track.
rails.update(-545,573.5,2);
let railheadMinH=Infinity,railheadMaxH=-Infinity;
const railSamples=[];
for(const mesh of rails.group.children){
  const g=mesh.geometry;
  const {position:p,tile,normal}=g.attributes;
  for(const attr of Object.values(g.attributes))
    assert(attr.array.every(Number.isFinite),'non-finite vertex attribute');
  for(let i=0;i<g.index.count;i+=3){
    const a=new T.Vector3().fromBufferAttribute(p,g.index.getX(i));
    const b=new T.Vector3().fromBufferAttribute(p,g.index.getX(i+1));
    const c=new T.Vector3().fromBufferAttribute(p,g.index.getX(i+2));
    assert(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14,'collapsed triangle in rail mesh');
  }
  for(let i=0;i<p.count;i++){
    const id=Math.round(tile.getX(i));
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const h=y-world.altitude(x,z);
    assert(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.85,'invalid normal');
    if(id===1){
      railheadMinH=Math.min(railheadMinH,h);
      railheadMaxH=Math.max(railheadMaxH,h);
      if(dist(x,z,-545,573.5)<3)railSamples.push([x,z]);
    }
    assert(h>=-.15&&h<=.18,`rail geometry floating or buried (h=${h.toFixed(3)} at ${x.toFixed(1)},${z.toFixed(1)}, tile=${id})`);
  }
}
assert(railheadMinH>=.012&&railheadMaxH<=.155,
  `railhead heights out of range: min=${railheadMinH.toFixed(3)}, max=${railheadMaxH.toFixed(3)}`);
assert(railSamples.length>=8,'expected railhead vertices near Union South');
// Verify standard gauge by projecting nearby railhead vertices onto cross-track normal.
const segNear=rails.cells.get(Math.floor(-545/64)+','+Math.floor(573.5/64))
  .reduce((best,s)=>dist(s.a.x,s.a.z,-545,573.5)<dist(best.a.x,best.a.z,-545,573.5)?s:best);
const lateral=railSamples.map(([x,z])=>(x-segNear.a.x)*segNear.a.rx+(z-segNear.a.z)*segNear.a.rz);
const leftPts=lateral.filter(v=>v<0),rightPts=lateral.filter(v=>v>0);
assert(leftPts.length>0&&rightPts.length>0,'both rails must exist');
const avgLeft=leftPts.reduce((a,b)=>a+b,0)/leftPts.length;
const avgRight=rightPts.reduce((a,b)=>a+b,0)/rightPts.length;
const measuredGauge=avgRight-avgLeft;
assert(Math.abs(measuredGauge-GAUGE)<.015,`measured gauge ${measuredGauge.toFixed(4)}m != ${GAUGE}m`);

// 5. Verify grade crossing planks & flangeways exist at Union South (Orchard St) and Charter St,
// and no crossties poke into the paved street crossing.
let crossingPlanks=0,flangeways=0,tiesInCrossing=0;
for(const [cx,cz] of [[-597.2,548.4],[-463.3,611.1],[-340.5,668.2]]){
  rails.update(cx,cz,2);
  for(const mesh of rails.group.children){
    const {position:p,tile}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      if(dist(x,z,cx,cz)>2.2)continue;
      const id=Math.round(tile.getX(i));
      if(id===4)crossingPlanks++;
      else if(id===5)flangeways++;
      else if(id===3&&onGradeCrossing(world,x,z))tiesInCrossing++;
    }
  }
}
assert(crossingPlanks>40,'expected flush timber planks at street/sidewalk crossings');
assert(flangeways>20,'expected recessed flangeways at crossings');
assert.equal(tiesInCrossing,0,'crossties must not overlap paved grade crossings');

// 6. Streaming, draw-call & triangle budget across all quality levels and campus spots.
let peakTris=0,peakShadowTris=0,peakCalls=0;
const probes=[
  [-599,548],[-545,573],[-463,611],[-340,668],[-915,402],[-732,486],
  [-2046,389],[-2745,350],[65,850],[485,1028],[604,1101],...PLACES.map(p=>[p.x,p.z])
];
for(let q=0;q<3;q++){
  for(const [x,z] of probes){
    rails.update(x,z,q);
    assert.equal(rails.update(x,z,q),false,'second update at same point must be a no-op');
    let tris=0,shadowTris=0;
    for(const mesh of rails.group.children){
      tris+=mesh.geometry.index.count/3;
      for(const c of mesh.children)shadowTris+=c.geometry.index.count/3;
    }
    peakTris=Math.max(peakTris,tris);
    peakShadowTris=Math.max(peakShadowTris,shadowTris);
    peakCalls=Math.max(peakCalls,rails.group.children.length);
  }
}
// Check every single chunk in the entire campus for finite attributes & valid bounding spheres.
for(const [x,z] of probes){
  rails.update(x,z,2);
  for(const mesh of rails.group.children){
    const g=mesh.geometry;
    for(const attr of Object.values(g.attributes))
      assert(attr.array.every(Number.isFinite),'non-finite attribute in rail chunk at '+[x,z]);
    assert(Number.isFinite(g.boundingSphere?.radius),'NaN boundingSphere at '+[x,z]);
  }
}
// Moving far away from tracks frees all chunks.
rails.update(0,-600,1);
assert.equal(rails.group.children.length,0,'chunks must unload far from tracks');
assert(peakCalls<=18,`too many draw calls: ${peakCalls}`);
assert(peakTris<42000,`rail triangle budget exceeded: ${peakTris}`);
assert(peakShadowTris<10000,`rail shadow triangle budget exceeded: ${peakShadowTris}`);

console.log({
  runs:rails.runs,
  totalLength:Math.round(rails.totalLength),
  chunks:rails.cells.size,
  measuredGauge:+measuredGauge.toFixed(4),
  crossingPlanks,
  flangeways,
  peakTris:Math.round(peakTris),
  peakShadowTris:Math.round(peakShadowTris),
  peakCalls
});
