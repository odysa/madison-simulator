import {shadowKernel} from './shadow-kernel.js';
import * as T from 'three';

// Keep these in sync with landmark-surfaces.js without importing the full
// architecture material pipeline into Light. Glyphs are alpha-masked decals,
// so clip all their vertices instead of casting opaque rectangular patches.
const PATINA=-11,LETTERS=-12;

// Keep letter quads after their backing stones. Both backends can now
// limit the shadow draw without copying another set of vertex buffers.
// Only architecture uses -12 for lettering. Streetwork uses it for sills.
function separateLetters(g){
  const ids=g.index?.array,tiles=g.attributes.tile?.array;
  if(!ids||!tiles)return;
  const letters=[];
  let n=0;
  for(let k=0;k<ids.length;k+=3){
    if(tiles[ids[k]]===LETTERS)letters.push(ids[k],ids[k+1],ids[k+2]);
    else{
      if(n!==k){ids[n]=ids[k];ids[n+1]=ids[k+1];ids[n+2]=ids[k+2]}
      n+=3
    }
  }
  if(!letters.length)return;
  ids.set(letters,n);
  g.userData.casterCount=n
}

// In the second cascade a texel covers at least 86 mm. Omit short trim,
// lettering, screws and bevels that cover less than half a texel across.
// Preserve long edges, roofs, canopies and frames at their original depth.
// Position storage belongs to the partition. Only the index list is new.
export function architectureProxy(g){
  if(!g.index||g.index.count<900)return null;
  const indices=g.index.array,p=g.attributes.position.array,tiles=g.attributes.tile?.array;
  const keep=new indices.constructor(indices.length);
  let n=0;
  for(let k=0;k<indices.length;k+=3){
    // Match the depth shader on letter decals. Preserve even tiny
    // PATINA triangles, which form complete silhouettes (e.g. Lincoln).
    const tile=tiles?.[indices[k]];
    if(tile===LETTERS)continue;
    const a=indices[k]*3,b=indices[k+1]*3,c=indices[k+2]*3;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const longest=Math.max(x*x+y*y+z*z,u*u+v*v+w*w,(x-u)**2+(y-v)**2+(z-w)**2);
    if(tile!==PATINA&&longest<1.44&&((y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2)<.042**2*longest)continue;
    keep[n++]=indices[k];keep[n++]=indices[k+1];keep[n++]=indices[k+2]
  }
  if(!n||n>indices.length*.92)return null;
  return createProxy(g,keep.slice(0,n))
}

function createProxy(g,keep){
  const proxy=new T.BufferGeometry();
  proxy.setAttribute('position',g.attributes.position);
  proxy.setIndex(new T.BufferAttribute(keep,1));
  proxy.boundingSphere=g.boundingSphere;
  proxy.boundingBox=g.boundingBox;
  g.addEventListener('dispose',()=>proxy.dispose());
  return proxy
}

// A static district can have dozens of culling cells and shadow-only
// index lists over one vertex stream. The stream owns no index. It lives
// independently of any one cell, including whichever is disposed first.
const streams=new WeakMap();
export function districtStream(g,depthOnly,cut){
  const stream=streams.get(g);
  if(!stream)return;
  const a=g.attributes,b=stream.attributes;
  if(depthOnly&&!cut&&a.position===b.position)return stream;
  // Edits in place are tracked by attribute revisions in MeshCache. A
  // partition that replaces, adds or removes an attribute draws privately.
  for(const key in a)if(a[key]!==b[key])return;
  for(const key in b)if(a[key]!==b[key])return;
  return stream
}
export function bindShadowProxies(root,wasm){
  const filter=shadowKernel(wasm,LETTERS,PATINA);
  const sources=new Map();
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return;
    const g=o.geometry,position=g.attributes.position;
    if(streams.has(g))return;
    const result=filter?.(g,o.userData.depth);
    let proxy;
    if(result){
      if(result.keep)proxy=createProxy(g,result.keep)
    }else{
      separateLetters(g);
      if(!o.userData.depth)proxy=architectureProxy(g)
    }
    if(proxy)o.userData.shadowProxy=proxy;
    if(root.isMesh&&!proxy)return;
    let stream=sources.get(position);
    if(!stream){
      stream=new T.BufferGeometry();
      stream.attributes={...g.attributes};
      sources.set(position,stream)
    }
    streams.set(g,stream);
    if(proxy)streams.set(proxy,stream)
  })
}
