// Audit phases, sight lines and the physical mast arms against the same
// campus roads, elevation mesh and stop bars as the game. No GPU required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest,dist} from '../src/geo.js';
import {Street} from '../src/street.js';
import {Terrace} from '../src/terrace.js';
import {Batch} from '../src/mesh.js';
import {approaches,lanes,signalPhase,signalTime,SIGNAL_CYCLE} from '../src/road-controls.js';
import {crossing,setSignalClock} from '../src/signals.js';

const stages=['red','amber','green'];
const clock=new T.Vector4();
assert.equal(SIGNAL_CYCLE,66);
for(const [time,ew,ns] of [
  [0,'green','red'],[34,'amber','red'],[37,'red','red'],
  [40,'red','green'],[60,'red','amber'],[63,'red','red'],[66,'green','red']
]){
  assert.equal(signalPhase(time,'EW'),ew);
  assert.equal(signalPhase(time,'NS'),ns);
}
for(let n=-1100;n<=2200;n++){
  const t=n/16;
  setSignalClock(clock,t);
  const [east,ewTime,north,nsTime]=clock.toArray();
  assert(east===0||north===0,'conflicting green/amber phases');
  for(const [axis,id,remaining] of [['EW',east,ewTime],['NS',north,nsTime]]){
    assert.equal(stages[id],signalPhase(t,axis));
    assert.equal(signalPhase(t-3,axis,-3),stages[id]);
    assert.equal(signalTime(t+2*SIGNAL_CYCLE,axis),remaining);
    assert(remaining>0&&remaining<=46);
    assert.equal(signalPhase(t+remaining-.001,axis),stages[id]);
    assert.notEqual(signalPhase(t+remaining,axis),stages[id]);
  }
}

const unpack=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=unpack('height');
const w=new Campus(JSON.parse(unpack('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={u:{time:{value:35}}};
new Terrace(scene,w,light);
const street=new Street(scene,w,light);
const signals=[...street.tiles.cells.values()].flat().filter(o=>o.kind==='traffic_signals');
const heads=[],allTris=[0,0,0];
let pedestrian=0,minClearance=Infinity,maxTris=0;
for(const o of signals){
  const {x,z,y,a,arm}=o;
  assert.equal(w.collide(x,z,.042),'furniture');
  if(o.walk!=null)pedestrian++;
  if(arm){
    const u=Math.sin(a),v=-Math.cos(a);
    const X=x-v*arm-.295*u,Z=z+u*arm-.295*v;
    const road=w.roadway(X,Z);
    assert(road&&[1,2].includes(road[0]),'misplaced overhead head '+[X,Z]);
    heads.push({u,v,x:X,z:Z});
  }
  let previous=Infinity;
  for(let lod=0;lod<3;lod++){
    const m=new Batch().at(x,y,z,a);
    crossing(m,o,lod);
    const triangles=m.idx.length/3;
    assert(triangles>1&&triangles<=previous);
    previous=triangles;
    allTris[lod]+=triangles;
    maxTris=Math.max(maxTris,triangles);
    const ns=Number(Math.abs(Math.cos(a))>.707);
    assert(m.tile.includes(-22-ns),'no vertical repeater');
    if(arm)assert(m.tile.includes(-20-ns),'incorrect overhead axis');
    if(o.walk!=null&&lod<2)assert(m.tile.includes(-24-Number(Math.abs(Math.cos(o.walk))>.707)));
    assert(m.idx.every(k=>k>=0&&k<m.tile.length));
    for(const attr of [m.pos,m.ns,m.col,m.tile,m.uv])assert(attr.every(Number.isFinite));
    if(lod!==0)continue;
    for(let i=0;i<m.pos.length;i+=3){
      const x=m.pos[i],z=m.pos[i+2],h=m.pos[i+1]-w.altitude(x,z);
      for(const [k,width,,,line] of w.street.get(x,z)){
        if(k<1||k>3||w.overhead.has(line))continue;
        if(closest(line,x,z).dist<width*.5){
          minClearance=Math.min(h,minClearance);
          assert(h>5,'fixture projects into traffic '+[x,z,h]);
        }
      }
    }
  }
}
assert.equal(heads.length,42);
assert(pedestrian>=60);
assert(maxTris<640);
assert(allTris[2]<allTris[0]*.38);

// Test from the driver's actual stop position. Both opposing mast arms
// should sit within the painted lanes and face the incoming carriageway.
const bars=[...approaches(w).cells.values()].flat();
const selected=bars.filter(b=>b.name==='North Park Street'&&b.z>149&&b.z<781||
  b.name==='University Avenue'&&b.x> -817&&b.x<434||
  b.name==='West Johnson Street'&&b.x> -550&&b.x<430);
assert.equal(selected.length,22);
for(const b of selected){
  const {x,z,u,v,left,right}=b;
  const found=heads.filter(o=>{
    const forward=(o.x-x)*u+(o.z-z)*v,rightward=(o.x-x)*-v+(o.z-z)*u;
    return forward>12&&forward<43&&o.u*u+o.v*v>.987&&rightward>left&&rightward<right;
  });
  const through=b.name==='North Park Street'?1:2;
  assert.equal(found.length,through,'bad mast placement at '+[x,z]);
  if(through===2)assert(dist(found[0].x,found[0].z,found[1].x,found[1].z)>3.12);
}
assert.equal(bars.filter(b=>b.name==='North Charter Street'&&b.z>515&&b.z<560).length,2);
assert(lanes('University Avenue',-442,402,6.55).bus);
assert(lanes('West Johnson Street',-232,542,6.55).paired);
assert(lanes('North Park Street',-51,367,6.55).split);
assert(lanes('North Park Street',-57,438,4).paired);

// The shared clock should switch faces in place without invalidating any
// geometry or re-requesting the shadow pass.
street.update(-51,412,1);
assert.deepEqual(street.surface.uniforms.campusSignals.value.toArray(),[1,2,0,5]);
const meshes=[...street.group.children];
for(const t of [39,41,53.625,60.5,65,66,133]){
  assert.equal(street.update(-51,412,1,t),false);
  setSignalClock(clock,t);
  assert(street.surface.uniforms.campusSignals.value.equals(clock));
  assert.equal(meshes.length,street.group.children.length);
  assert(meshes.every((m,i)=>street.group.children[i]===m));
}
console.log({posts:signals.length,heads:heads.length,pedestrian,approaches:selected.length,minClearance,maxTris,allTris});
