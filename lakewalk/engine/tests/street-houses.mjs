// Houses must build from outlines, the street index and ground height alone,
// so a worker without the DOM, trees or props gets the same geometry.
// Run with node tests/street-houses.mjs. No browser or network required.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import assert from 'node:assert/strict';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {streetSpec} from '../src/street-specs.js';
import {streetBuilding} from '../src/street-kit.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=load('height');
const full=new Campus(JSON.parse(load('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const small={
  floor:(x,z)=>full.floor(x,z),
  solid:{get:(x,z)=>[...full.solid.get(x,z)].filter(o=>o.type==='building')},
  street:{near:(x,z,r)=>full.street.near(x,z,r)},
};
// Building plans are cached, so each world gets a process of its own.
if(process.argv[2]){
  const world=process.argv[2]==='small'?small:full,hash=createHash('sha256');
  let houses=0;
  for(const b of full.buildings){
    const spec=streetSpec(b,world);
    if(!spec?.eave)continue;
    houses++;
    assert(!/Hall|Center|Library|Building|Museum|Church/.test(b[1]||''),b[1]+' is not a house');
    // A misplaced photo reference once turned an eight-story block into a house.
    assert(b[5]<=4,'House '+b[0]+' is mapped with '+b[5]+' floors');
    let peak=0;
    for(let lod=0;lod<3;lod++){
      const m=new Batch();
      streetBuilding(m,b,world,lod,spec);
      assert(m.pos.every(Number.isFinite)&&m.idx.length>0,'House '+b[0]);
      let top=-Infinity;
      for(let i=1;i<m.pos.length;i+=3)top=Math.max(top,m.pos[i]);
      if(lod===1)peak=top;
      // Only a chimney or dormer may go when the house is far away.
      if(lod===2)assert(top>b[3]+b[4]*.6&&peak-top<3,'House '+b[0]+' changes height');
      hash.update(new Float64Array(m.pos)).update(new Float64Array(m.col)).update(new Uint32Array(m.idx))
    }
    assert(peak<b[3]+b[4]*1.12+2.2,'House '+b[0]+' is '+(peak-b[3]).toFixed(1)+' m tall, mapped '+b[4])
  }
  console.log(JSON.stringify({houses,hash:hash.digest('hex')}))
}else{
  const run=promisify(execFile),self=fileURLToPath(import.meta.url);
  const [a,b]=await Promise.all(['small','full'].map(async w=>JSON.parse((await run(process.execPath,[self,w])).stdout)));
  assert.deepEqual(a,b,'Houses depend on more than outlines, streets and ground');
  assert(a.houses>5000);
  console.log(a.houses+' houses, the same with and without trees and props')
}
