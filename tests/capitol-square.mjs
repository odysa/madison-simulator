// node tests/capitol-square.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Street} from '../src/street.js';
import {DirectoryIndex,resolveDestination} from '../src/destinations.js';
import {districtSeed,openDistrict,districtPacket} from '../src/district-packets.js';
import {blocksFor} from '../src/arrival-blocks.js';
import {blockBatch} from '../src/architecture.js';
import {WorldStream} from '../src/stream.js';
import {square,squareStop,stateAxis} from '../src/capitol-square.js';
import {streetCenter} from '../src/state-street.js';
import {meetingPoint} from '../src/room-meet.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.68,.6,.46),u:{}};
new Street(scene,w,light);
const index=new DirectoryIndex([]);
for(const query of ['Capitol','Capital','Capitol Square','Wisconsin State Capitol','州议会大厦']){
  assert.equal(index.search(query)[0]?.place,squareStop,query)
}
assert.equal(resolveDestination('capitol'),index.search('Capitol View')[0].place);
assert.equal(resolveDestination('capitol-square'),squareStop);
const host={...squareStop,mode:'walk',y:w.floor(squareStop.x,squareStop.z)};
assert(meetingPoint(w,{mode:'walk'},host),'meeting on the new path');
let y;
for(let x=874;x<=1221;x+=.125){
  const z=x<=1024?streetCenter(x):stateAxis(x),next=w.floor(x,z);
  assert.equal(w.collide(x,z,.42),null,'State Street obstruction at '+x);
  assert(y===undefined||Math.abs(next-y)<.16,'sudden rise at '+x);
  y=next
}
assert(Math.abs(w.floor(1184,stateAxis(1184))-19.6)<.48,"surveyed west approach");
const stream=new WorldStream(scene,w,light);
stream.schedule(squareStop.x,squareStop.z);
for(const x of [1024,1152,1280,1408])for(const z of [128,256])
  assert(stream.jobs.some(j=>j.kind==='g'&&j.x===x&&j.z===z),'terrain absent at '+[x,z]);
const items=blocksFor(w).blocks.get(square.x,square.z);
const worker=openDistrict(structuredClone(districtSeed(w)));
const rays=new T.Raycaster();
for(const lod of [0,1]){
  const batch=blockBatch(items,w,lod);
  const packet=districtPacket({kind:'b',items,lod},worker,[],null,false);
  assert.equal(packet.cells.reduce((n,c)=>n+c.index.length,0),batch.idx.length);
  assert(batch.pos.every(Number.isFinite));
  const mesh=batch.mesh(new T.MeshBasicMaterial({side:T.DoubleSide}));
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+square.angle;
    const at=(u,v)=>[square.x+u*Math.cos(a)-v*Math.sin(a),square.z+u*Math.sin(a)+v*Math.cos(a)];
    if(i===1)for(const side of [-1,1]){
      assert.equal(w.collide(...at(side*16,70.8),.3),'building');
      for(let j=0;j<28;j++){
        const [x,z]=at(side*(20.95+j*.32),59.5);
        assert.equal(w.collide(x,z,.28),null,'west return flight '+j);
        rays.set(new T.Vector3(x,29,z),new T.Vector3(0,-1,0));
        const top=rays.intersectObject(mesh,false)[0];
        assert(top&&Math.abs(top.point.y-w.floor(x,z))<.005,'west tread '+j)
      }
      // Walk up to the granite return wall on both north and south flights:
      // floor must rise monotonically onto the landing and collide before dropping.
      let prevFloor=-Infinity,stopped=false;
      for(let u=29.7;u>=19.2;u-=.05){
        const [x,z]=at(side*u,59.5);
        const hit=w.collide(x,z,.28);
        if(hit){
          assert.equal(hit,'building','west return wall '+[side,u]);
          assert(u<=19.95&&u>=19.59,'west return wall position '+[side,u]);
          stopped=true;
          break
        }
        const f=w.floor(x,z);
        assert(f>=prevFloor-1e-6,'west return floor drop '+[side,u,prevFloor,f]);
        prevFloor=f
      }
      assert(stopped,'west return flight must hit top wall '+side);
      assert(Math.abs(prevFloor-(square.y+3.76))<.005,'west return top landing height '+side);
      assert.equal(w.collide(...at(side*19.572,59.5),.28),'building','return face blocks south/north '+side);
      assert(Math.abs(w.floor(...at(side*19.572,59.5))-(square.y+3.76))<.005,'landing floor margin '+side)
    }
    for(const d of [67.88,68.15,68.45,68.75,69.05,69.35,69.65,69.95]){
      const [x,z]=at(0,d);
      assert.equal(w.collide(x,z,.28),null,'blocked steps '+[x,z]);
      rays.set(new T.Vector3(x,26,z),new T.Vector3(0,-1,0));
      const top=rays.intersectObject(mesh,false)[0];
      assert(top&&Math.abs(top.point.y-w.floor(x,z))<.005,'step height '+[x,z])
    }
    assert.equal(w.collide(...at(0,67.4),.28),'building');
    assert.equal(w.collide(...at(9.75,69),.28),'building');
    for(let v=78;v<151;v+=.35)assert.equal(w.collide(...at(0,v),.39),null,'path '+[i,v])
  }
  mesh.geometry.dispose();mesh.material.dispose()
}
for(const p of [[897,190],[980,300],[1101,199],[1210,99],[1467,256],[1290,437]])
  assert.equal(w.collide(...p),'boundary','unfinished block '+p);
console.log('Capitol Square access, four paths, worker meshes and street-facing stairs passed.');
