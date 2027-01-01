// node tests/dayton-grade.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest,inPolygon} from '../src/geo.js';
import {districtSeed,openDistrict} from '../src/district-packets.js';
import {terrainGeo} from '../src/ground.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const campus=load('campus'),height=load('height');
const make=data=>new Campus(data,new Int16Array(height.buffer,height.byteOffset,height.length/2).slice());
const world=make(JSON.parse(campus));
const hotel=world.buildings.find(b=>b[0]===-8191213);
assert(hotel);
// The repair is keyed to this one footprint. Omit it for a baseline with
// the same decoded survey, including the dry-ground and shoreline rules.
const original=JSON.parse(campus);
original.buildings=original.buildings.filter(b=>b[0]!==hotel[0]);
const before=make(original);
let changed=0;
for(let k=0;k<world.elevation.length;k++){
  const a=before.elevation[k],b=world.elevation[k];
  if(a===b)continue;
  const x=world.bounds[0]+2*(k%world.cols),z=world.bounds[1]+2*Math.floor(k/world.cols);
  assert(b<a);
  assert(inPolygon(hotel[6],x,z)||closest(hotel[6][0],x,z,true).dist<=3.8);
  assert(!world.buildingsGrid.get(x,z).some(t=>t!==hotel&&inPolygon(t[6],x,z)));
  changed++
}
assert(changed>0);
assert(before.floor(460,672)>4&&world.floor(460,672)<1.4);
assert.equal(world.collide(460,670),'building');
const walk=x=>673.7+Math.max(0,x-468.8)*1.6/24.2;
for(let x=440;x<=480;x+=.25)assert.equal(world.collide(x,walk(x),.46),null);

// Raycast the actual rendered faces, including interpolation between
// samples. Compare all four grid spacings to the player's collision floor.
const district=openDistrict(districtSeed(world));
const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
for(const step of [2,4,8,16]){
  const mesh=new T.Mesh(terrainGeo(district,384,640,step,1),mat);
  let error=0,slope=0;
  for(const offset of [-1.15,0,1.15]){
    let previous;
    for(let x=440;x<=480;x++){
      const z=walk(x)+offset,ground=world.floor(x,z);
      ray.set(new T.Vector3(x,10,z),down);
      const y=ray.intersectObject(mesh,false)[0].point.y;
      assert(Math.abs(y-world.floor(x,683))<.3,'sidewalk height diverged from the carriageway');
      if(previous!==undefined)slope=Math.max(slope,Math.abs(y-previous));
      error=Math.max(error,Math.abs(y-ground));
      previous=y
    }
  }
  assert(slope<.05&&error<(step===2?1e-5:.15),'terrain step '+step);
  console.log({step,error,slope});
  mesh.geometry.dispose()
}
mat.dispose()
