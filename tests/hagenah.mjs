import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {fountain} from '../src/landmark-mall.js';
import {hagenah} from '../src/hagenah-site.js';
import {createSpray} from '../src/hagenah-water.js';
import {BLEACHERS} from '../src/landmark-bleachers.js';
import {GARDEN_POND} from '../src/landmark-surfaces.js';
import {lawnEdges} from '../src/lawn-ground.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const raw=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.length/2));
const {x,z,y,apron,radius,water}=hagenah;
assert.notEqual(hagenah.tile,BLEACHERS);
assert.notEqual(hagenah.tile,GARDEN_POND);
assert.equal(w.collide(x,z,.01),'fountain');
for(let i=0;i<96;i++){
  const a=i*Math.PI/48;
  for(const r of [0,4.29,radius,apron-.01]){
    const X=x+r*Math.cos(a),Z=z+r*Math.sin(a);
    assert(w.altitude(X,Z)<y+.02);
    assert.equal(w.onLawn(X,Z),false);
    assert(lawnEdges(w,Math.floor(X/4)*4,Math.floor(Z/4)*4,4).space(X,Z)<.09)
  }
}
const costs=[];
for(let lod=0;lod<3;lod++){
  const m=new Batch();
  fountain(m,lod);
  assert(m.pos.every(Number.isFinite)&&m.ns.every(Number.isFinite));
  assert(m.idx.every(i=>i>=0&&i<m.tile.length));
  if(lod!==2){
    const pool=m.tile.flatMap((tile,i)=>tile===hagenah.tile?[m.pos[i*3+1]]:[]);
    assert(pool.length>0&&pool.every(h=>h===y+water))
  }
  costs.push(m.idx.length/3)
}
assert(costs[0]<1800&&costs[1]<750&&costs[2]<=50);
const scene=new T.Scene(),camera=new T.PerspectiveCamera();
const light={u:{climate:{value:new T.Vector4(0,.35,0,0)}}};
const {points,update:tick}=createSpray(scene,light);
assert.equal(scene.getObjectByName('Hagenah fountain spray'),points);
camera.position.set(x,5,z+7);tick(camera,8,720,false);
assert(points.visible&&points.geometry.drawRange.count===3600);
assert.equal(points.material.uniforms.t,light.u.fountainTime);
assert.equal(points.material.uniforms.night.value,.35);
assert.equal(light.u.fountainTime.value,8);
assert.ok(points.material.uniforms.plantWind.value.length()>0);
camera.position.z+=41;tick(camera,9,720,true);
assert(points.visible&&points.geometry.drawRange.count<3600);
assert.equal(points.material.uniforms.t.value,0);
assert.equal(points.material.uniforms.plantWind.value.length(),0);
camera.position.z+=50;tick(camera,10,720,false);
assert(!points.visible);
console.log('Hagenah grade, lawn, collision, LOD and spray passed',costs);
