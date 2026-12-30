import * as T from 'three';

// Keep enough margin to reuse a patch across a short camera movement.
// For unit quaternions the maximum displacement under a rotation is
// 2 * sqrt(1 - dot²) times the distance to the point, including roll.
const travel=1.2,alignment=.999;
const turn=2*Math.sqrt(1-alignment*alignment);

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
  const radius=(lawn?1.35:.67)+travel;
  const reach=(lawn?7.45+1.54*q:kind===3?9.56:Infinity)+travel;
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
    this.eye=new T.Vector3();
    this.look=new T.Quaternion();
    this.projection=new T.Matrix4();
    this.changed=true
  }
  render(cells,cam,mirror){
    // A resize or zoom can reveal new instances without moving the camera.
    if(!this.changed&&mirror===this.mirror&&this.projection.equals(cam.projectionMatrix)&&
      cam.position.distanceToSquared(this.eye)<travel*travel&&
      Math.abs(cam.quaternion.dot(this.look))>alignment)return;
    this.changed=false;
    this.eye.copy(cam.position);
    this.look.copy(cam.quaternion);
    this.projection.copy(cam.projectionMatrix);
    this.frustum.setFromProjectionMatrix(this.mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    this.mirror=mirror;
    for(const node of cells.values())node?.userData.patch?.apply(this)
  }
  sees(x,y,z,radius,maxD2){
    const eye=this.eye,dx=eye.x-x,dy=eye.y-y,dz=eye.z-z;
    const planar=dx*dx+dz*dz;
    const d2=planar+dy*dy;
    // The mirror is a reflection through lake level. Evaluate its full
    // symmetric viewing cone before oblique clipping, so a blade visible
    // only in a water reflection stays resident.
    let regular=d2<=maxD2;
    const mirrorD2=this.mirror?planar+(eye.y+y)**2:0;
    let reflected=this.mirror&&mirrorD2<=maxD2;
    if(!regular&&!reflected)return false;
    const pad=radius+turn*Math.sqrt(Math.max(d2,mirrorD2));
    for(let i=0;i<6&&(regular||reflected);i++){
      const plane=this.frustum.planes[i],n=plane.normal;
      const gap=x*n.x+z*n.z+plane.constant+pad;
      const up=y*n.y;
      regular=regular&&gap+up>=0;
      reflected=reflected&&gap-up>=0
    }
    return regular||reflected
  }
}
