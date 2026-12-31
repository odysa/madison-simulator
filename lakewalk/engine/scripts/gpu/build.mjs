// Build a portable device test after npm run build. Only this page loads
// the small State Street cutout. The full game retains its own streamer.
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../../src/geo.js';
import {Street} from '../../src/street.js';
import {lampCenter} from '../../src/lamp-proxies.js';
import {building} from '../../src/architecture.js';
import {Batch} from '../../src/mesh.js';
import {registerGlazing} from '../../src/building-glazing.js';

const load=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const street=new Street(new T.Scene(),world,{u:{}});
const x=177,z=230,eye=world.floor(x,z)+1.7;
const m=new Batch();
for(const b of world.buildings){
  const d=Math.hypot(b.x-x,b.z-z)-b.r;
  if(d<104)building(m,b,world,d<36?0:1)
}
const mesh=registerGlazing(m.mesh(),true);
const list=mesh.userData.apertures.filter(s=>s.y-world.altitude(s.x,s.z)<5.5);
const local=[...street.tiles.near(x,z,108)].filter(o=>o.kind==='street_lamp'||o.kind==='mall-light').map(lampCenter);
const emitters=[...local,...list].map((s,i)=>({s,kind:i<local.length?s.spot?2:1:0,d:Math.hypot(s.x-x,s.z-z)}))
  .filter(e=>e.d<(e.kind?100:58)).sort((a,b)=>a.d-b.d).slice(0,192);
const lights=emitters.flatMap(({s,kind})=>[s.x,s.y,s.z,1,s.nx||0,s.nz||0,s.width||0,s.h||0,s.top||0,kind,0,0]);
m.at();
const pt=(x,z)=>[x,world.floor(x,z),z];
for(let i=76;i<280;i+=2)for(let j=128;j<334;j+=2)
  m.quad(pt(i,j),pt(i,j+2),pt(i+2,j+2),pt(i+2,j),0x898787);
for(const s of local){
  const ground=world.floor(s.x,s.z),start=m.idx.length;
  m.cyl(s.x,(s.y+ground)*.5,s.z,.065,s.y-ground,0x393431,6);
  if(m.idx.length===start)throw Error('Missing GPU test lamp pole at '+s.x+', '+s.z);
  m.box(s.x,s.y,s.z,.35,.27,.35,0xffeed8,900)
}
const vertex=new ArrayBuffer(m.tile.length*20);
const view=new DataView(vertex);
for(let i=0;i<m.tile.length;i++){
  const base=i*20;
  for(let j=0;j<3;j++){
    const v=Math.fround(m.pos[3*i+j]);
    if(!Number.isFinite(v))throw Error('Invalid GPU test position at vertex '+i);
    view.setFloat32(base+4*j,v,true);
    view.setInt8(base+12+j,Math.round(127*m.ns[3*i+j]));
    view.setUint8(base+16+j,Math.min(255,Math.round(255*m.col[i*3+j])))
  }
  const type=Math.round(m.tile[i]);
  view.setUint8(base+19,type===900?255:[-1,-13,-14,-26].includes(type)?
    mesh.geometry.attributes.opening.getZ(i)>=.58?160:80:0)
}
const buffers=[new Float32Array([x,eye,z,lights.length/12,m.tile.length]),new Float32Array(lights),vertex,new Uint32Array(m.idx)];
const bytes=gzipSync(Buffer.concat(buffers.map(b=>Buffer.from(b.buffer||b))));
writeFileSync('dist/state-gpu.gz',bytes);
copyFileSync('src/webgpu-clusters.js','dist/webgpu-clusters.js');
for(const file of ['gpu.html','gpu.js'])copyFileSync('scripts/gpu/'+file,'dist/'+file);
console.log('State Street',emitters.length,'lights',m.idx.length/3,'triangles',bytes.length,'bytes');
