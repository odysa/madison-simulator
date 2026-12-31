// Check both wheel contacts, the kickstand, draw budget and access along
// the centre stair. The same model is submitted in the street batch.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {parked,tourer} from '../src/commuter.js';
const decode=n=>gunzipSync(readFileSync('public/world/'+n+'.gz'));
const h=decode('height'),w=new Campus(JSON.parse(decode('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const s=new T.Scene(),lamp={solid:new T.ShaderMaterial(),u:{}};
new Terrace(s,w,lamp);
const street=new Street(s,w,lamp);
const {x,z,a}=parked,y=w.floor(x,z);
const parkedHere=street.tiles.get(x,z).filter(o=>o.kind==='touring');
assert.equal(parkedHere.length,1);
assert.equal(w.collide(x,z,.28),'furniture');
for(let v=22;v<30;v+=.1)assert.notEqual(w.collide(40.2,v,.43),'furniture');
for(const set of w.terraceSeats)for(const [X,Z] of set.seats)assert(Math.hypot(x-X,z-Z)>1.56);
for(const lod of [0,1,2]){
  const b=new Batch();b.at(x,y,z,a);tourer(b,lod);
  const tri=b.idx.length/3;
  assert(tri<=[11000,1750,0][lod]);
  if(lod===2)continue;
  assert(tri>800);
  for(const arr of [b.pos,b.ns,b.uv,b.col])assert(arr.every(Number.isFinite));
  let lo=Infinity;
  const contacts=[Infinity,Infinity,Infinity],target=[[0,.54],[0,-.539],[-.29,-.247]];
  for(let i=0;i<b.tile.length;i++){
    const [X,Y,Z]=b.pos.slice(i*3,i*3+3);
    const gap=Y-w.floor(X,Z);lo=Math.min(lo,gap);
    for(let j=0;j<3;j++){
      const [u,v]=target[j];
      if(Math.hypot(X-(x+u*Math.cos(a)-v*Math.sin(a)),Z-(z+u*Math.sin(a)+v*Math.cos(a)))<.068)
        contacts[j]=Math.min(contacts[j],gap)
    }
  }
  assert(lo>=-.002);
  for(const c of contacts)assert(Math.abs(c)<.002);
  console.log('Bicycle detail',lod,'triangles',tri,'wheel/stand gaps in mm',contacts.map(c=>Math.round(c*1000)))
}

