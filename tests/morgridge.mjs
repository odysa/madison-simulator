import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {assemble} from '../src/venue-build.js';
import {decodeLight} from '../src/venue-light.js';
import * as room from '../src/morgridge-room.js';
import assert from 'node:assert/strict';
import {VenuePlan} from '../src/venue-plan.js';
import {plan} from '../src/morgridge-plan.js';
import {arrivals} from '../src/morgridge-place.js';

const walk=new VenuePlan(plan),visit=walk.visit();
assert.equal(visit.levels.length,8);
assert.equal(visit.elevators.length,8*7);
for(const p of [visit.spawn,...visit.exits,...arrivals,...visit.elevators]){
  assert(!walk.blocked(p.x,p.z,.34,p.y),'blocked at '+JSON.stringify(p));
  assert.equal(walk.floorAt(p.x,p.z,p.y),p.y)
}
for(const [level,{runs}] of plan.stairs.entries()){
  const a=runs[0].a,b=runs[1].b;
  for(const dir of [1,-1]){
    let y=visit.levels[level+(dir===-1?1:0)].y;
    for(let i=0;i<=220;i++){
      const t=(dir===1?i-10:210-i)/200,u=a[0]+(b[0]-a[0])*t,v=a[1]+(b[1]-a[1])*t;
      const {x,z}=walk.point(u,v);
      assert(!walk.blocked(x,z,.34,y),'flight '+level+' blocked at '+[u,v,y,dir]);
      y=walk.floorAt(x,z,y)
    }
    assert.equal(y,visit.levels[level+(dir===1?1:0)].y)
  }
}
console.log('Morgridge Hall doors, elevators and stair runs passed.')

for(const [level,u,v,area] of [
  [0,8,18,'Classroom B2550'],[0,29,18,'Classroom B2556'],[0,36,35,'Classroom B2590'],
  [1,8,31,'Hello World Auditorium'],[1,5,75,'Classroom 1524'],[1,12,62,'Orchard Atrium'],
  [7,7,74,'WARF Centennial Terrace']
]){
  const p=walk.pose(u,v,0,0,level);
  assert(!walk.blocked(p.x,p.z,.34,p.y),area);
  assert.equal(room.roomName(walk,p.x,p.z,p.y),area)
}
const model=assemble(room);
for(const part of model.parts){
  assert(part.xyz.every(Number.isFinite),part.zone+' positions');
  assert(part.norm.every(Number.isFinite),part.zone+' normals');
  assert(part.idx.every(i=>i>=0&&i<part.count),part.zone+' indices')
}
const light=decodeLight(model,gunzipSync(readFileSync(new URL('../public/inside/morgridge.bin',import.meta.url))));
assert(light.lamp.some(y=>y>0)&&light.day.some(y=>y>0));
console.log({vertices:model.vertices,triangles:model.triangles,zones:light.view.zones.length});
