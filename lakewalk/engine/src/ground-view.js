import * as T from 'three';

// An 8 or 16 metre patch has a large bounding sphere compared to a leaf.
// An intersecting sphere may put thousands of offscreen leaves through the
// vertex shader. Keep the full, immutable patch for subsequent camera turns
// and for the denser patches seeded between these older leaves.
function keeper(buffer){
  buffer.setUsage(T.DynamicDrawUsage);
  const data=buffer.array.slice();
  const stride=buffer.stride||buffer.itemSize;
  return {
    data,
    copy(index,next){
      let k=index*stride;
      for(let j=next*stride;j<(next+1)*stride;j++)buffer.array[j]=data[k++]
    },
    flush(n){
      if(n){
        // A frustum-culled patch may still have an unsubmitted update.
        // Include the current visible prefix in its entirety.
        buffer.clearUpdateRanges();buffer.addUpdateRange(0,n*stride);
        buffer.needsUpdate=true
      }
    }
  }
}

export function patchView(mesh,kind,q){
  const lawn=kind===2;
  const geometry=lawn?mesh.geometry:mesh.children[0].geometry;
  const data=keeper(lawn?mesh.instanceMatrix:geometry.attributes.leafOrigin.data);
  const tint=lawn?keeper(mesh.instanceColor):null;
  const count=lawn?mesh.count:geometry.instanceCount;
  const selected=Uint32Array.from({length:count},(_,i)=>i);
  const offset=lawn?12:0;
  // Bound the entire curved blade, including contact projection, wind,
  // slope, the screen's jitter guard band and the last live tuft vertex.
  const radius=lawn?1.35:.67;
  const reach=lawn?7.45+1.54*q:kind===3?9.56:Infinity;
  let visible=count;
  const set=n=>{if(lawn)mesh.count=n;else geometry.instanceCount=n};
  return {
    source:data.data,count,kind,
    apply(view){
      const d=data.data;
      let next=0,changed=false;
      for(let i=0,k=offset;i<count;i++,k+=16){
        if(view&&!view.sees(d[k],d[k+1],d[k+2],radius,reach*reach))continue;
        if(next>=visible||selected[next]!==i){
          selected[next]=i;
          data.copy(i,next);if(tint)tint.copy(i,next);
          changed=true
        }
        next++
      }
      if(changed){data.flush(next);if(tint)tint.flush(next)}
      set(visible=next)
    }
  }
}
export class GroundView{
  constructor(){
    this.mat=new T.Matrix4();
    this.frustum=new T.Frustum();
    this.last=new T.Matrix4();
    this.changed=true
  }
  render(cells,cam,mirror){
    const m=this.mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    if(!this.changed&&this.last.equals(m)&&mirror===this.mirror)return;
    this.changed=false;
    this.last.copy(m);this.frustum.setFromProjectionMatrix(m);
    this.eye=cam.position;
    this.mirror=mirror;
    for(const node of cells.values())node?.userData.patch?.apply(this)
  }
  sees(x,y,z,radius,maxD2){
    const eye=this.eye,dx=eye.x-x,dy=eye.y-y,dz=eye.z-z;
    const planar=dx*dx+dz*dz;
    // The mirror is a reflection through lake level. Evaluate its full
    // symmetric viewing cone before oblique clipping, so a blade visible
    // only in a water reflection stays resident.
    let regular=planar+dy*dy<=maxD2;
    let reflected=this.mirror&&planar+(eye.y+y)**2<=maxD2;
    for(let i=0;i<6&&(regular||reflected);i++){
      const plane=this.frustum.planes[i],n=plane.normal;
      const gap=x*n.x+z*n.z+plane.constant+radius;
      const up=y*n.y;
      regular=regular&&gap+up>=0;
      reflected=reflected&&gap-up>=0
    }
    return regular||reflected
  }
}
