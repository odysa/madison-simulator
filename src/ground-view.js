import * as T from 'three';

// Keep enough margin to reuse a patch across a short camera movement.
// For unit quaternions the maximum displacement under a rotation is
// 2 * sqrt(1 - dot²) times the distance to the point, including roll.
const travel=.75,alignment=.99978;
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
    flush(first,end){
      let start=first*stride,stop=end*stride;
      // A culled patch can have a previously queued range.
      for(const r of buffer.updateRanges){
        start=Math.min(start,r.start);
        stop=Math.max(stop,r.start+r.count)
      }
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(start,stop-start);
      buffer.needsUpdate=true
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
  // At 91% of even the longest strip reach in meadow.js the whole
  // tuft has life < .060, already below the shader's .063 cutoff.
  const reach=(lawn?.91*(7.45+1.54*q):kind===3?9.56:Infinity)+travel;
  const set=n=>{if(lawn)mesh.count=n;else geometry.instanceCount=n};
  const patch={
    source:data.data,count,kind,compacted:false,
    apply(view){
      const d=data.data;
      // Shrinking a draw leaves the unused slots intact. Re-expanding
      // can reuse those slots too if their source IDs still match.
      let next=0,first=-1,end=0;
      for(let i=0,k=offset;i<count;i++,k+=16){
        if(view&&!view.sees(d[k],d[k+1],d[k+2],radius,reach*reach))continue;
        if(selected[next]!==i){
          selected[next]=i;
          data.copy(i,next);if(tint)tint.copy(i,next);
          if(first===-1)first=next;
          end=next+1
        }
        next++
      }
      if(end){data.flush(first,end);if(tint)tint.flush(first,end)}
      set(next);
      patch.compacted=!!view
    }
  };
  return patch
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
    const reuse=mirror===this.mirror&&this.projection.equals(cam.projectionMatrix)&&
      cam.position.distanceToSquared(this.eye)<travel*travel&&
      Math.abs(cam.quaternion.dot(this.look))>alignment;
    if(reuse&&!this.changed)return;
    this.changed=false;
    // Streaming a neighbouring cell does not invalidate existing patches.
    // Use the same padded frustum for new arrivals until the next refresh.
    if(!reuse){
      this.eye.copy(cam.position);
      this.look.copy(cam.quaternion);
      this.projection.copy(cam.projectionMatrix);
      this.frustum.setFromProjectionMatrix(this.mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      this.mirror=mirror
    }
    for(const node of cells.values()){
      const patch=node?.userData.patch;
      if(patch&&(!reuse||!patch.compacted))patch.apply(this)
    }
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
    const pad=radius+turn*Math.sqrt(Math.max(regular?d2:0,reflected?mirrorD2:0));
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
