// Sample both sides of the west stair joint from real terrain and stone
// meshes. A visible height difference needs a continuous vertical cheek.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {terrainGeo} from '../src/ground.js';
import {shorePaving} from '../src/quay.js';
import {waterline,west} from '../src/waterfront.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const scene=new T.Group(),material=new T.MeshBasicMaterial({side:T.DoubleSide});
shorePaving(scene,world,{solid:material,u:{}});
const stone=scene.getObjectByName('Granite seating steps and level promenades');
stone.material=material;
const ray=new T.Raycaster(),edge=west.edge;
function height(mesh,x,z){
  ray.set(new T.Vector3(x,10,z),new T.Vector3(0,-1,0));
  const hit=ray.intersectObject(mesh,false)[0];
  assert(hit,'missing surface '+[x,z]);
  return hit.point.y
}
let samples=0,faces=0;
const reference=[];
for(const step of [2,4,8,16]){
  const scale=step===2?8:step===4?2:step===8?.5:.25;
  const tiles=[-128,0].map(z=>new T.Mesh(terrainGeo(world,-128,z,step,scale),material));
  for(let i=0,z=waterline(edge)+.006;z<6;i++,z+=.0317){
    const bank=height(tiles[Number(z>=0)],edge-.0001,z);
    if(step===2)reference.push(bank);
    else assert(Math.abs(bank-reference[i])<.001,'LOD seam '+[step,z,bank,reference[i]]);
    samples++;
    const tread=height(stone,edge+.0001,z);
    if(Math.abs(tread-bank)<.008)continue;
    for(const f of [.1,.5,.9]){
      ray.set(new T.Vector3(edge-.01,bank+(tread-bank)*f,z),new T.Vector3(1,0,0));
      const wall=ray.intersectObject(stone,false)[0];
      assert(wall&&Math.abs(wall.distance-.01)<.0001,'open stair joint '+[step,z,bank,tread,f]);
      faces++
    }
  }
}
assert(samples>1500&&faces>1000);
console.log({samples,faces})
