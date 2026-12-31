// Check the join between the 2 m ground lattice and the cut stone treads.
import assert from 'node:assert/strict';
import * as T from 'three';
import {shorePaving} from '../../src/quay.js';
import {terrainGeo} from '../../src/ground.js';
import {west,waterline} from '../../src/waterfront.js';

import {Campus} from '../../src/geo.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const pack=name=>gunzipSync(readFileSync(new URL('../../public/world/'+name+'.gz',import.meta.url)));
const heights=pack('height');
const x=west.edge;
const w=new Campus(JSON.parse(pack('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const group=new T.Group();
shorePaving(group,w,{solid:new T.ShaderMaterial(),u:{}});
const quay=group.getObjectByName('Granite seating steps and level promenades');
const {position:p}=quay.geometry.attributes;
const wall=quay.geometry.clone(),flat=[],edge=[];
for(let i=0;i<p.count;i+=4){
  const ids=[i,i+1,i+2,i+3];
  if(!ids.some(k=>p.getX(k)===x))continue;
  const dst=ids.every(k=>p.getX(k)===x)?edge:flat;
  dst.push(i,i+1,i+2,i,i+2,i+3);
}
wall.setIndex(edge);
quay.geometry.setIndex(flat);
const side=new T.Mesh(wall,quay.material);
// Restrict the raycast to the last ground column west of the seam.
const ground=[-128,0].map(z=>{
  const geo=terrainGeo(w,-128,z,2,8),ids=geo.index.array,keep=[];
  for(let i=0;i<ids.length;i+=3){
    const tri=ids.subarray(i,i+3);
    if(tri.every(k=>geo.attributes.position.getX(k)<=x)&&
       tri.some(k=>geo.attributes.position.getX(k)===x))keep.push(...tri);
  }
  geo.setIndex(keep);
  return new T.Mesh(geo,quay.material);
});
const vertical=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
const across=new T.Raycaster(new T.Vector3(),new T.Vector3(1,0,0),0,.02);
let lips=0,probes=0,gaps=0,worst=0,first;
for(let z=waterline(x)+.0023;z<6;z+=.005){
  vertical.ray.origin.set(x+1e-6,10,z);
  const top=vertical.intersectObject(quay,false)[0].point.y;
  vertical.ray.origin.x=x-1e-6;
  const bank=vertical.intersectObject(ground[+(z>=0)],false)[0].point.y;
  const delta=Math.abs(top-bank);
  // A cover extending above either surface would turn the gap into a fin.
  across.ray.origin.set(x-.01,Math.max(top,bank)+.001,z);
  if(across.intersectObject(side,false).length)lips++;
  if(delta<.001)continue;
  for(const f of [.01,.5,.99]){
    across.ray.origin.set(x-.01,bank+(top-bank)*f,z);
    probes++;
    if(!across.intersectObject(side,false).length){
      gaps++;first??={z,top,bank};worst=Math.max(worst,delta);
    }
  }
}
console.log({probes,gaps,lips,worst,first,wallTriangles:edge.length/3});
assert(probes>5000);
assert.equal(gaps,0);
assert.equal(lips,0);
