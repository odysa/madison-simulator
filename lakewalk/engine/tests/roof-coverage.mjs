// Run on the CPU. The focused check exercises the west wing at Kellner
// and the Red Gym entrance along with three concave house plans.
// Pass --all to check the rest of the city.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,bbox,inPolygon,closest} from '../src/geo.js';
import {plaza} from '../src/district-climbs.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';

const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const all=process.argv.includes('--all');
const focus=new Set([438884936,439823717,446023943,1543013592,37804098]);

// Project triangles onto a grid inside the footprint. Only scan the range
// of columns and rows of each triangle. A probe must hit the upper surface
// of this very building, even if a neighbour would hide the hole on screen.
function check(b,lod){
  const [id,name,,base,,,rings]=b;
  const [x,z,X,Z]=bbox(rings[0]);
  const step=focus.has(id)?.27:Math.max(1,Math.min(X-x,Z-z)/9);
  const cap=focus.has(id)?460:45;
  const cols=Math.min(cap,Math.ceil((X-x)/step)),rows=Math.min(cap,Math.ceil((Z-z)/step));
  const dx=(X-x)/cols,dz=(Z-z)/rows;
  const left=x+.5017*dx,top=z+.5063*dz;
  const hit=new Uint8Array(cols*rows);
  const m=new Batch();
  building(m,b,world,lod);
  const {pos,idx}=m;
  for(let k=0;k<idx.length;k+=3){
    const i=3*idx[k],j=3*idx[k+1],l=3*idx[k+2];
    const a=pos[i],c=pos[i+2],u=pos[j]-a,v=pos[j+2]-c,U=pos[l]-a,V=pos[l+2]-c;
    const det=u*V-U*v;
    if(Math.abs(det)<.0001||Math.max(pos[i+1],pos[j+1],pos[l+1])<base+.5)continue;
    const i1=Math.max(0,Math.ceil((a+Math.min(0,u,U)-left)/dx));
    const i2=Math.min(cols-1,Math.floor((a+Math.max(0,u,U)-left)/dx));
    const j1=Math.max(0,Math.ceil((c+Math.min(0,v,V)-top)/dz));
    const j2=Math.min(rows-1,Math.floor((c+Math.max(0,v,V)-top)/dz));
    for(let row=j1;row<=j2;row++)for(let col=i1;col<=i2;col++){
      const px=left+col*dx-a,pz=top+row*dz-c;
      const s=(px*V-pz*U)/det,t=(pz*u-px*v)/det;
      if(s<-.00001||t<-.00001||s+t>1.00001)continue;
      const y=pos[i+1]+s*(pos[j+1]-pos[i+1])+t*(pos[l+1]-pos[i+1]);
      if(y>=base+.5)hit[col+row*cols]=1
    }
  }
  let probes=0,gaps=0,first;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const px=left+col*dx,pz=top+row*dz;
    // The public stairs descend below this building's base elevation.
    if(id===1543013592&&px>=-910.612&&px<=-905.5&&pz>=plaza.l&&pz<=plaza.r)continue;
    if(!inPolygon(rings,px,pz)||rings.some(p=>closest(p,px,pz,true).dist<.5))continue;
    probes++;
    if(!hit[col+row*cols]){
      first??=[+px.toFixed(2),+pz.toFixed(2)];
      gaps++
    }
  }
  if(gaps)console.log({id,name,lod,gaps,probes,first});
  return {probes,gaps}
}

let sites=0,probes=0,gaps=0;
const covered=new Set();
for(const b of world.buildings){
  // Open stands over a sunken field at Camp Randall.
  if(b[0]===-21128419)continue;
  if(!all&&!focus.has(b[0]))continue;
  sites++;
  for(let lod=0;lod<3;lod++){
    const result=check(b,lod);
    probes+=result.probes;gaps+=result.gaps;
    if(result.probes&&focus.has(b[0]))covered.add(b[0])
  }
}
console.log({sites,probes,gaps});
assert.deepEqual(covered,focus);
assert.equal(gaps,0,'Open roof over an interior point')
