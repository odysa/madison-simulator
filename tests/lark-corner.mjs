// Monroe Street at N Randall. The store sits behind the overhang, not
// against the top floor outline. Keep the shortcut past the post open.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {patches} from '../src/lamp-gi.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {LETTERS,LOUVRES} from '../src/landmark-surfaces.js';
import {larkId,larkCorner} from '../src/lark-corner.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const b=world.buildings.find(o=>o[0]===larkId),p=b[6][0];
const {column,front,side}=larkCorner(p);
assert.equal(world.collide(...column,.2),'object');
assert.doesNotThrow(()=>patches(world,{x:column[0],z:column[1]}),'lamp rays pass the column');
const glass=front.map((v,i)=>(v+side[i])/2);
assert.equal(world.collide(...glass,.2),'building');
assert.equal(world.collide(...glass.map((v,i)=>(v+column[i])/2),.28),null);
for(const lod of [0,1,2]){
  const m=new Batch();
  building(m,b,world,lod);
  assert(m.pos.every(Number.isFinite));
  let text='',panels=0;
  for(let i=0;i<m.tile.length;i++){
    if(m.pos[i*3+1]>=b[3]+4.91)continue;
    if(m.tile[i]===LOUVRES)panels++;
    if(m.tile[i]!==LETTERS)continue;
    assert(m.ns[i*3]<-.6&&m.ns[i*3+2]<-.7,'sign faces Monroe Street');
    const glyph=Math.round(m.uv[2*i]*8)+8*Math.round((.8-m.uv[2*i+1])*5);
    text+=String.fromCharCode(65+glyph);
    i+=3
  }
  assert(panels>=8,'ribbed band wraps the corner');
  assert.equal(text,lod===2?'':'KWIKTRIP')
}
console.log('Lark corner column, setback, cladding and Monroe storefront verified.');
