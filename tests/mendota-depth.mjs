// Real campus geometry, both pier layouts and the generated depth field.
// The historical chart is a reference for gameplay, not a navigation aid.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Campus} from '../src/geo.js';
import {lakeDepth,depthGrid} from '../src/mendota-depth.js';

const load=k=>gunzipSync(readFileSync(new URL('../public/world/'+k+'.gz',import.meta.url)));
const h=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length>>1));
const depth=(x,z)=>lakeDepth(w,x,z);
const {data,width,height,step,left,top}=depthGrid();
assert.equal(data,depthGrid().data);
assert.equal(width*height,data.length);
assert(data.length<150000);
// Preserve every sample and its location from the original chart (#21).
assert.deepEqual({left,top,width,height,step},{left:-3584,top:-1792,width:545,height:233,step:8});
assert.equal(createHash('sha256').update(data).digest('hex'),
  '21aecbb795db635aec5ac5c7a455c1fc75562b7d2401723956e13cb7ca119c53');
for(const [x,z] of [[41,30],[0,400],[-1842,-998],[NaN,0],[0,-Infinity],[1,1e7],[-4000,-600]])
  assert.equal(depth(x,z),0,'unexpected water at '+x+','+z);
const fits=(x,z,lo,hi)=>{
  const d=depth(x,z);
  assert(d>=lo&&d<=hi,'depth at '+x+','+z+' is '+d)
};
// Terrace cast, small offshore pocket, west bay and main basin.
fits(45,-7,.26,.94);
fits(45,-20,.72,1.54);
fits(45,-51,2.6,3.9);
fits(92,-110,4.4,5.2);
fits(-1950,-614,1.4,2.9);
fits(-1750,-733,4.7,6.3);
fits(-1510,-686,9,13.5);
fits(-1116,-735,15.6,17.7);
fits(-978,-1637,19,22.86);
fits(-3432,-1680,10,13.5);
fits(-2403,-1688,1.5,4.5);
fits(556,-1070,15,18);
const bed=depth(147.8,-36.8);
assert(bed>1.5,'No water below Goodspeed Pier');
w.setPiers(true);
assert.equal(depth(147.8,-36.8),bed);
assert(depth(55,-30)>1.4);
let n=0,area=0,total=0,max=0,slope=0;
for(let z=w.minZ;z<=18;z+=5)for(let x=w.minX;x<w.maxX;x+=5){
  const d=depth(x,z);
  if(!w.collideWater(x,z,.5)){
    assert(d>.11&&d<=25.3,'Missing depth on water');
    n++
  }
  if(!d)continue;
  area++;total+=d;max=Math.max(max,d);
  for(const other of [depth(x+5,z),depth(x,z+5)])
    if(other)slope=Math.max(slope,Math.abs(d-other)/5);
}
assert(n>177000);
assert(slope<.45&&max>20);
const mean=total/area;
assert(mean>10&&mean<14);
// Centre of a texel, then mid-way in both dimensions.
const j=63,i=335,k=j*width+i;
const x=left+i*step,z=top+j*step;
assert(Math.abs(depth(x,z)-data[k]*.1)<1e-6);
const bilinear=(data[k]+data[k+1]+data[k+width]+data[k+width+1])*.025;
assert(Math.abs(depth(x+step/2,z+step/2)-bilinear)<1e-6);
console.log({openWater:n,mean,max,slope,bytes:data.byteLength})
