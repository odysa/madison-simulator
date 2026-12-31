import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Batch} from '../src/mesh.js';
import {Campus} from '../src/geo.js';
import {stand,identity} from '../src/foliage.js';
import {treetop} from '../src/treeline.js';
import profiles from '../src/tree-far.json' with {type:'json'};

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height');
const w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),crowns:new T.ShaderMaterial(),
  u:{highQuality:{value:1}}};
const dimensions=[];
for(const compact of [false,true])for(const later of [false,true]){
  const path='../public/art/'+(compact?'compact/':'')+'treeline'+(later?'-late':'')+'.webp';
  const buf=readFileSync(new URL(path,import.meta.url));
  assert.equal(buf.toString('ascii',0,4),'RIFF');
  assert.equal(buf.readUInt32LE(4)+8,buf.length);
  assert.equal(buf.toString('ascii',8,16),'WEBPVP8X');
  assert(buf[20]&16,'Missing alpha channel in '+path);
  const size=[1+buf.readUIntLE(24,3),1+buf.readUIntLE(27,3)];
  assert.deepEqual(size,compact?[1280,832]:[2560,1664]);
  assert(buf.length<(compact?675000:1850000));
  dimensions.push(buf.length)
}
assert.equal(new Set(dimensions).size,4,'Atlas variants must be distinct');
assert.equal(profiles.length,16);
const image=new Batch();
const flat={altitude:()=>0};
const modelLight={...light,u:{highQuality:{value:0}}};
for(const [index,p] of profiles.entries()){
  const t=[0,0,15,p.species===3?1:0];t.id=p.id;
  assert.equal(identity(t).species,p.species);
  // A geometry edit can make a valid atlas stale. Check the original
  // specimen's actual envelope against the framing of every baked view.
  const original=stand([t],flat,modelLight,0);
  const points=original.children[0].geometry.attributes.position;
  let high=0,radius=0;
  for(let i=0;i<points.count;i++){
    high=Math.max(high,points.getY(i));
    radius=Math.max(radius,Math.hypot(points.getX(i),points.getZ(i)))
  }
  assert(Math.abs(high+.39-p.h*15)<.00012,'Rebake after changing the crown height');
  assert(Math.abs(radius+.61-p.radius)<.0001,'Rebake after changing the crown radius');
  const width=treetop(image,t,0,identity(t));
  const i=image.ns.length-3;
  assert.equal(image.ns[i+1],index,'Sample does not select its own profile');
  assert(Math.abs(width-p.radius)<.00024);
  assert(Math.abs(image.pos[i+1]-p.h*15)<.00028)
}
const frequency=Array(16).fill(0),heights=[],widths=[];
let maxShift=0;
for(let k=0;k<w.trees.length;k++){
  const t=w.trees[k],[x,z,h]=t;
  const traits=identity(t);
  const floor=w.altitude(x,z),b=new Batch();
  const width=treetop(b,t,floor,traits);
  assert.equal(b.pos.length,12);
  assert.equal(b.idx.length,6);
  assert.equal(b.ns[0],width);
  assert.equal(profiles[b.ns[1]].species,traits.species);
  frequency[b.ns[1]]++;
  for(let j=0;j<4;j++){
    assert.equal(b.pos[j*3],x);assert.equal(b.pos[j*3+2],z);
    assert.equal(b.ns[j*3+1],b.ns[1]);
    assert.equal(b.ns[j*3+2],b.ns[2]);
    assert.equal(b.tile[j],b.tile[0])
  }
  maxShift=Math.max(maxShift,Math.hypot(b.ns[2],b.tile[0]));
  assert(width/h>.29&&width/h<1.);
  assert(b.col.every(v=>v>=.704&&v<=1.31));
  const height=b.pos[7]-floor;
  assert(height>h*.923&&height<h*1.34);
  // Check a fixed sample across campus against the actual crowns at the
  // preceding detail level. Measure physical dimensions in metres.
  if(k%109===0&&h>=5){
    const live=stand([t],w,light,1);
    const p=live.children[0].geometry.attributes.position;
    let top=0,radius=0;
    for(let j=0;j<p.count;j++){
      top=Math.max(top,p.getY(j)-floor);
      radius=Math.max(radius,Math.hypot(p.getX(j)-x,p.getZ(j)-z))
    }
    heights.push(height/top);
    widths.push(width/radius)
  }
}
assert(frequency.every(n=>n>w.trees.length*.018&&n<w.trees.length*.155));
assert(maxShift<.051);
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
assert(heights.length>145);
assert(Math.abs(1-median(heights))<.04);
assert(Math.abs(1-median(widths))<.082);
assert(heights.every(v=>Math.abs(v-1)<.164));
assert(widths.every(v=>Math.abs(v-1)<.357));
const grove=stand(w.trees.slice(0,336),w,light,2);
assert.equal(grove.children.length,1);
assert.equal(grove.children[0].geometry.index.count,336*6);
assert.equal(grove.children[0].material,light.crowns);
assert(!grove.children[0].layers.isEnabled(1));
console.log({maps:dimensions,trees:w.trees.length,frequency,maxShift,
  comparisons:heights.length,heightRatio:median(heights),widthRatio:median(widths)})
