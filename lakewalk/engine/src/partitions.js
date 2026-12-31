/** Subdivide large, static architectural meshes without duplicating their
 * vertex streams. A plaza can see one facade without submitting the windows,
 * tilework and railings on the other side of the block. */
import * as T from 'three';
export function subdivide(mesh,size=25){
  if(!mesh)return mesh;
  const g=mesh.geometry;
  if(!g.index||g.index.count<25500||g.boundingSphere.radius<size*.72)return mesh;
  // Line up the partitions with 128 m city blocks. Small cells for
  // individual shops can multiply draw calls even on a short street.
  // Split progressively finer as the number of triangles grows.
  const faces=g.index.count/3;
  if(faces<24400)size=64;
  else if(faces<42000)size=128/3;
  else size=Math.max(size,32);
  const cells=new Map(),p=g.attributes.position.array,ind=g.index.array;
  for(let k=0;k<ind.length;k+=3){
    const a=ind[k]*3,b=ind[k+1]*3,c=ind[k+2]*3;
    const x=(p[a]+p[b]+p[c])/(3*size),z=(p[a+2]+p[b+2]+p[c+2])/(3*size);
    const key=Math.floor(x)+65536*Math.floor(z);
    let cell=cells.get(key);
    if(!cell){cell={indices:[],bounds:new T.Box3()};cells.set(key,cell)}
    cell.indices.push(ind[k],ind[k+1],ind[k+2]);
    const {min,max}=cell.bounds;
    for(let i=k;i<k+3;i++){
      const j=ind[i]*3;
      min.x=Math.min(min.x,p[j]);max.x=Math.max(max.x,p[j]);
      min.y=Math.min(min.y,p[j+1]);max.y=Math.max(max.y,p[j+1]);
      min.z=Math.min(min.z,p[j+2]);max.z=Math.max(max.z,p[j+2])
    }
  }
  if(cells.size<2)return mesh;
  const root=new T.Group();
  for(const {indices,bounds} of cells.values()){
    const geom=new T.BufferGeometry();
    geom.attributes={...g.attributes};
    geom.setIndex(new T.BufferAttribute(new ind.constructor(indices),1));
    geom.boundingBox=bounds;
    geom.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    geom.boundingSphere.radius+=.219;
    const part=new T.Mesh(geom,mesh.material);
    part.layers.mask=mesh.layers.mask;
    part.userData={...mesh.userData};
    root.add(part)
  }
  return root
}

