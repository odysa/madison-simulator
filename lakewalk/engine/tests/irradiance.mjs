import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Campus,closest} from '../src/geo.js';
import {exposureAt,loadLighting} from '../src/irradiance.js';
import {PLACES} from '../src/places.js';
const raw=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=raw('height');
const w=new Campus(JSON.parse(raw('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert.equal(raw('groves').toString(),readFileSync(new URL('../src/groves.json',import.meta.url),'utf8'));
const trees=w.trees.filter(t=>t.shore);
assert(trees.length>220&&trees.length<400);
for(const [x,z] of trees){
  assert(w.floor(x,z)>=.51);
  assert(w.treesGrid.get(x,z).some(t=>t[0]===x&&t[1]===z));
  for(const road of w.street.near(x,z,7)){
    assert(closest(road[4],x,z).dist>=road[1]*.5+.72)
  }
}
const bushes=Array.from(w.grovesGrid.cells.values()).flat();
assert(bushes.length>850);
const {field,rect}=loadLighting(w,raw('light'));
const meter={u:{skyField:field,probeRect:rect}};
const {data,width,height}=field.value.image;
assert.equal(width,1088);
assert.equal(height,1536);
let min=255,max=0;
for(let i=0;i<data.length;i+=4){
  const g=data[i+1];
  max=Math.max(max,g);min=Math.min(min,g)
}
assert(max>=192&&min>=23);
const results={};
for(const {id,x,z} of PLACES){
  const y=w.floor(x,z)+1.71;
  const e=exposureAt(meter,{x,y,z});
  assert(e>=1.01&&e<1.25);
  results[id]=Number(e.toFixed(2));
  assert.equal(exposureAt(meter,{x,y:y+105,z}),1.011);
  const on=exposureAt(meter,{x:x+.001,y,z:z+.001});
  assert(Math.abs(on-e)<.004,'discontinuous '+id)
}
assert(results.lakeshore>results.mendota);
console.log('Shore trees',trees.length,'understory',bushes.length,'light range',min,max,results);

// Check a real second bake, rather than a simple colour rotation.
const late=loadLighting(w,raw('afternoon'));
assert.deepEqual(late.rect.value.toArray(),rect.value.toArray());
const second=late.field.value.image;
assert.equal(second.width,width);assert.equal(second.height,height);
let sunMoved=0,litWalls=0;
for(let i=0;i<data.length;i+=4){
  if(i<data.length/2)assert.equal(second.data[i+3],data[i+3]);
  else if(Math.abs(second.data[i+3]-data[i+3])>=34)sunMoved++;
  if(Math.abs(second.data[i]-data[i])>5)litWalls++
}
assert(sunMoved>45000);
assert(litWalls>16000);
console.log('Directional sun changes',sunMoved,'diffuse red changes',litWalls);
