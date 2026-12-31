import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {Campus,closest} from '../src/geo.js';
import {shoulderField,pixels,gravelWalk,side} from '../src/trail.js';
const asset=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=asset('height');
const world=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const present=new Map();
let maxError=0,inside=0,checked=0,seams=0;
for(let x=-2304;x<=0;x+=128)for(let z=-512;z<256;z+=128){
  const roads=world.roadsGrid.get(x,z);
  const texture=shoulderField(roads,x,z);
  if(!texture)continue;
  assert(x<-128&&z<128);
  const key=x+','+z;
  const data=texture.image.data;
  present.set(key,data);
  const paths=roads.filter(gravelWalk);
  assert(paths.length>0);
  for(const r of paths)assert.equal(r[1],4.2);
  for(let i=0;i<data.length;i+=11){
    if(!data[i])continue;
    const u=x+(i%side-1.5)/pixels,v=z+(Math.floor(i/side)-1.5)/pixels;
    const ref=Math.min(...paths.map(r=>closest(r[4],u,v).dist));
    maxError=Math.max(maxError,Math.abs(ref-(1-data[i]/255)*4.46));checked++;
    if(ref<2.1)inside++
  }
  for(const [dx,dz] of [[1,0],[0,1]]){
    const neighbor=present.get((x-dx*128)+','+(z-dz*128));if(!neighbor)continue;
    for(let i=0;i<side;i++){
      const p=dx?i*side:i,q=p+(side-4)*(dx?1:side);
      if(!(data[p]||neighbor[q]))continue;
      seams++;
      for(let j=0;j<4;j++){
        const offset=j*(dx?1:side);
        assert.equal(data[p+offset],neighbor[q+offset])
      }
    }
  }
}
console.log({tiles:present.size,maxError,inside,seams,checked});
assert(maxError<=4.46/510+.000001&&checked>8000&&inside>3500&&seams>100);

