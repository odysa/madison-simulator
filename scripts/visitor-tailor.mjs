// Apply the campus clothes and eye markers before the existing, aligned
// LOD pass. Neither the decoder nor any additional request is needed.
import {readFileSync} from 'node:fs';
import {decodeVisitors} from '../src/visitor-library.js';
import {Garment} from './visitor-shape.mjs';
import {outfit,layers} from './visitor-outerwear.mjs';

if(!process.argv.includes('--stdin'))throw Error('Run as part of scripts/blender/visitor-rig.py');
const source=readFileSync(0);
const list=JSON.parse(source.toString('utf8',4,4+source.readUInt32LE(0)));
const library=decodeVisitors(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength));
const parts=[];
// The source hair contains a second copy of each back-facing strip.
// The shader lights both sides from the same volume, so one triangle
// suffices where positions, UVs and rig influences match on all corners.
// Keep the original vertices on every genuine edge and colour seam.
function compactHair(model){
  const {v,tris}=model;
  const tags=v.map(({r,p,uv,j,w})=>r===2?[...p,...uv,...j,...w].join(','):null);
  const seen=new Set(),kept=[],used=new Uint8Array(v.length);
  for(let i=0;i<tris.length;i+=3){
    const a=tris[i],b=tris[i+1],c=tris[i+2];
    if(tags[a]){
      const key=[tags[a],tags[b],tags[c]].sort().join('/');
      if(seen.has(key))continue;
      seen.add(key)
    }
    kept.push(a,b,c);used[a]=used[b]=used[c]=1
  }
  const remap=new Uint16Array(v.length);
  let n=0;
  model.v=v.filter((vertex,i)=>{
    if(vertex.r===2&&!used[i])return false;
    remap[i]=n++;return true
  });
  model.tris=kept.map(i=>remap[i]);
  return (tris.length-kept.length)/3
}
let vertices=0,faces=0,duplicates=0;
for(const entry of list){
  const model=new Garment(library.get(entry.id));
  outfit(model);
  layers(model);
  vertices+=model.v.length-entry.vertices;
  faces+=(model.tris.length-entry.indices)/3;
  duplicates+=compactHair(model);
  entry.vertices=model.v.length;
  entry.indices=model.tris.length;
  delete entry.farIndices;
  parts.push(...model.binary())
}
const json=Buffer.from(JSON.stringify(list));
const head=Buffer.alloc(4+((json.length+3)&~3),32);
head.writeUInt32LE(head.length-4,0);json.copy(head,4);
process.stdout.write(Buffer.concat([head,...parts]));
console.error('Campus clothing and hair',{vertices,faces,duplicates})
