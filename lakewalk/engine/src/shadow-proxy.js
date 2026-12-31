import * as T from 'three';

// Keep these in sync with landmark-surfaces.js without importing the full
// architecture material pipeline into Light. Glyphs are alpha-masked decals,
// so clip all their vertices instead of casting opaque rectangular patches.
const PATINA=-11,LETTERS=-12;
export const skipLetterDepth=`if(tile==${LETTERS}.){gl_Position=vec4(2.,2.,2.,1.);return;}`;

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
  const proxy=new T.BufferGeometry();
  proxy.setAttribute('position',g.attributes.position);
  proxy.setIndex(new T.BufferAttribute(keep.slice(0,n),1));
  proxy.boundingSphere=g.boundingSphere;
  proxy.boundingBox=g.boundingBox;
  g.addEventListener('dispose',()=>proxy.dispose());
  return proxy
}

export function bindShadowProxies(root){
  root.traverse(o=>{
    if(!o.isMesh||o.userData.depth||o.isInstancedMesh)return;
    const proxy=architectureProxy(o.geometry);
    if(proxy)o.userData.shadowProxy=proxy
  })
}
