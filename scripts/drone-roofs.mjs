// Regenerate after changing a raised landmark: node scripts/drone-roofs.mjs --write
// Use the visible meshes checked by docs/campus-buildings.md. These are
// conservative bounds for a game camera, not a survey for real flight.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {deflateSync} from 'three/addons/libs/fflate.module.js';
import {Campus,bbox} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {rises} from '../src/district-roofs.js';
import {labId} from '../src/deluca-site.js';
import {lutherId} from '../src/luther-site.js';
import {weeksId} from '../src/weeks-site.js';

const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=read('height'),world=new Campus(JSON.parse(read('campus')),
  new Int16Array(height.buffer,height.byteOffset,height.byteLength/2),null,JSON.parse(read('hilldale')));
const file=new URL('../src/drone-roofs.json',import.meta.url);
const [west,north,east,south]=world.bounds;

// Clip a triangle to the rows it touches, then to individual columns.
// A centre ray can miss a ridge entirely. Taking the triangle's peak
// everywhere, on the other hand, blocks low eaves and courtyards.
function clip(points,axis,limit,side){
  const result=[];
  let a=points.at(-1),da=(a[axis]-limit)*side;
  for(const b of points){
    const db=(b[axis]-limit)*side;
    if((da<0)!==(db<0)){
      const t=da/(da-db);
      result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t])
    }
    if(db>=0)result.push(b);
    a=b;da=db
  }
  return result
}

function record(b){
  const forms=[];
  let x=Infinity,z=Infinity,X=-Infinity,Z=-Infinity,low=Infinity,high=-Infinity;
  for(let lod=0;lod<3;lod++){
    const m=new Batch();
    building(m,b,world,lod);
    forms.push(m);
    const p=m.pos;
    for(let i=0;i<p.length;i+=3){
      x=Math.min(x,p[i]);X=Math.max(X,p[i]);z=Math.min(z,p[i+2]);Z=Math.max(Z,p[i+2]);
      low=Math.min(low,p[i+1]);high=Math.max(high,p[i+1])
    }
  }
  // The old flat roof still clears the camera near plane unless the
  // model rises at least 2 m above it (2.4 m clearance, .4 m near).
  // DeLuca's stone piers and Weeks Hall's bays project past the
  // standard 0.9 m footprint guard below the main roof.
  if(high-b[3]-b[4]<2&&!rises[b[0]]&&b[0]!==labId&&b[0]!==weeksId)return;
  // Use 1 m cells at steep ridges, 2 m for the stadium bowl, flat
  // survey plates and ordinary city roofs with a small plant room.
  const step=b[0]===-21128419||rises[b[0]]||Math.abs(high-b[3]-b[4]-3.6)<.001?2:1;
  x=Math.floor(x);z=Math.floor(z);
  const w=Math.floor((X-x)/step)+1,h=Math.floor((Z-z)/step)+1;
  // Heights above this local datum, in quarter metres. Zero means sky.
  const base=Math.floor(low)-1,cells=new Uint8Array(w*h);
  if(high-base>63.75)throw Error('Roof range '+b[0]);
  for(const {pos,idx} of forms){
    const p=[];
    for(let i=0;i<pos.length;i+=3)p.push([(pos[i]-x)/step,(pos[i+1]-base)*4,(pos[i+2]-z)/step]);
    for(let k=0;k<idx.length;k+=3){
      const a=p[idx[k]],b=p[idx[k+1]],c=p[idx[k+2]];
      const top=Math.ceil(Math.max(a[1],b[1],c[1]));
      const start=Math.floor(Math.min(a[2],b[2],c[2])),end=Math.floor(Math.max(a[2],b[2],c[2]));
      for(let j=start;j<=end;j++){
        const row=clip(clip([a,b,c],2,j,1),2,j+1,-1);
        let left=w,right=-1;
        for(const v of row){left=Math.min(left,v[0]);right=Math.max(right,v[0])}
        for(let i=Math.floor(left);i<=right;i++){
          const index=j*w+i;
          if(cells[index]>=top)continue;
          for(const v of clip(clip(row,0,i,1),0,i+1,-1)){
            if(v[1]>cells[index])cells[index]=Math.ceil(v[1])
          }
        }
      }
    }
  }
  return [b[0],x,z,base,w,h,step,Buffer.from(deflateSync(cells,{level:9})).toString('base64')]
}

const rows=[];
for(const b of world.buildings){
  if(b.sharedFacade||b[0]===lutherId)continue;
  const [x,z,X,Z]=bbox(b[6][0]);
  if(x>(world.east?.east??east)+4||X<(world.west?.terrain.west??west)||Z<north||z>south)continue;
  const row=record(b);
  if(row)rows.push(row)
}
rows.sort((a,b)=>a[0]-b[0]);
if(new Set(rows.map(r=>r[0])).size!==rows.length)throw Error('Duplicate raised roof id');
const content='[\n'+rows.map(row=>JSON.stringify(row)).join(',\n')+'\n]\n';
console.log(rows.length,'drone roofs,',content.length,'bytes');
if(process.argv.includes('--write'))writeFileSync(file,content);
else if(content!==readFileSync(file,'utf8'))throw Error('Regenerate with node scripts/drone-roofs.mjs --write');
