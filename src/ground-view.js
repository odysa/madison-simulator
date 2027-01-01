import * as T from 'three';
import {nativeKernels} from './walk-bridge.js';
import {uploadInstances} from './foliage-upload.js';

// Keep enough margin to reuse a patch across a short camera movement.
// For unit quaternions the maximum displacement under a rotation is
// 2 * sqrt(1 - dot²) times the distance to the point, including roll.
const travel=.75,alignment=.999;
const turn=2*Math.sqrt(1-alignment*alignment);

// Send one camera per refresh. This arena is independent of the tree
// canopy's planes and may grow as denser patches arrive.
const failed=new WeakSet(),views=new WeakMap();
function prepare(wasm,frustum){
  if(!wasm||failed.has(wasm))return;
  try{
    // Profilers can wrap exports from the same module. The scratch
    // region belongs to the underlying memory, even across wrappers.
    let cache=views.get(wasm.memory);
    if(!cache)views.set(wasm.memory,cache={});
    cache.wasm=wasm;
    if(cache.planes?.buffer!==wasm.memory.buffer){
      const ptr=wasm.ground_planes();
      cache.planes=new Float64Array(wasm.memory.buffer,ptr,24)
    }
    const {planes}=cache;
    for(let i=0;i<6;i++){
      const p=frustum.planes[i];
      p.normal.toArray(planes,i*4);
      planes[i*4+3]=p.constant
    }
    return cache
  }catch{failed.add(wasm)}
}

function visible(cache,view,positions,count,radius,limit){
  const {wasm}=cache;
  if(failed.has(wasm))return;
  try{
    // Reserve both slices together. Another kernel can detach views
    // via memory.grow between passes, never while a patch is consumed.
    if(cache.origins?.buffer!==wasm.memory.buffer||cache.origins.length<positions.length){
      const capacity=2**Math.ceil(Math.log2(count));
      const input=wasm.ground_origins(capacity),output=wasm.ground_ids();
      cache.origins=new Float32Array(wasm.memory.buffer,input,capacity*3);
      cache.ids=new Uint32Array(wasm.memory.buffer,output,capacity+1)
    }
    cache.origins.set(positions);
    const {x,y,z}=view.eye;
    wasm.ground_select(count,x,y,z,view.mirror,radius,limit,turn);
    return cache.ids
  }catch{failed.add(wasm)}
}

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
    flush(first,end){uploadInstances(buffer,first,end)}
  }
}

export function patchView(mesh,kind,q){
  const lawn=kind===2;
  const geometry=lawn?mesh.geometry:mesh.children[0].geometry;
  const data=keeper(lawn?mesh.instanceMatrix:geometry.attributes.leafOrigin.data);
  const tint=lawn?keeper(mesh.instanceColor):null;
  const count=lawn?mesh.count:geometry.instanceCount;
  const selected=new Uint32Array(count);
  const offset=lawn?12:0;
  // Bound the actual origins, including heights on sloping ground.
  const d=data.data,box=new T.Box3(),p=new T.Vector3();
  for(let i=0,k=offset;i<count;i++,k+=16){
    selected[i]=i;
    box.expandByPoint(p.fromArray(d,k))
  }
  const center=box.getCenter(p),extent=box.getSize(new T.Vector3()).multiplyScalar(.5);
  let ordered=true,positions;
  // Bound the entire curved blade, including contact projection, wind,
  // slope, the screen's jitter guard band and the last live tuft vertex.
  const radius=(lawn?1.35:.67)+travel;
  // At 91% of even the longest strip reach in meadow.js the whole
  // tuft has life < .060, already below the shader's .063 cutoff.
  const reach=(lawn?.91*(7.45+1.54*q):kind===3?9.56:Infinity)+travel;
  const set=n=>{if(lawn)mesh.count=n;else geometry.instanceCount=n};
  const patch={
    source:data.data,count,kind,compacted:false,
    apply(view,cache){
      const state=view?(view.region?.(center,extent,radius,reach)??0):1;
      patch.compacted=!!view;
      if(state<0){set(0);return}
      if(state>0&&ordered){set(count);return}
      // Cache only XYZ, only for dense patches actually cut by a view.
      // Do not duplicate every matrix or move tint data through WASM.
      let ids;
      if(!state&&cache&&count>=96){
        if(!positions){
          positions=new Float32Array(3*count);
          for(let j=0,k=offset;j<positions.length;j+=3,k+=16){
            positions[j]=d[k];positions[j+1]=d[k+1];positions[j+2]=d[k+2]
          }
        }
        ids=visible(cache,view,positions,count,radius,reach*reach)
      }
      // Shrinking a draw leaves the unused slots intact. Re-expanding
      // can reuse those slots too if their source IDs still match.
      let next=0,first=-1,end=0;
      const n=ids?ids[0]:count,test=!ids&&state===0;
      for(let j=0,k=offset;j<n;j++,k+=16){
        const i=ids?ids[j+1]:j;
        if(test&&!view.sees(d[k],d[k+1],d[k+2],radius,reach*reach))continue;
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
      if(end)ordered=next===count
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
  render(cells,cam,mirror,wasm){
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
    if(!cells.size)return;
    const native=prepare(wasm===undefined?nativeKernels('ground'):wasm,this.frustum);
    for(const node of cells.values()){
      const patch=node?.userData.patch;
      if(patch&&(!reuse||!patch.compacted))patch.apply(this,native)
    }
  }
  // -1 outside both views, +1 fully inside one, 0 for per-instance tests.
  // For rejection use the largest possible turn margin across the box.
  // For full coverage, ignore that margin entirely.
  region({x,y,z},{x:a,y:b,z:c},radius,reach){
    const eye=this.eye,dx=Math.abs(eye.x-x),dy=Math.abs(eye.y-y),dz=Math.abs(eye.z-z),my=Math.abs(eye.y+y);
    const near=Math.max(0,dx-a)**2+Math.max(0,dz-c)**2;
    const far=(dx+a)**2+(dz+c)**2;
    const limit=reach*reach;
    let reg=near+Math.max(0,dy-b)**2<=limit+1e-6;
    let mir=this.mirror&&near+Math.max(0,my-b)**2<=limit+1e-6;
    if(!reg&&!mir)return -1;
    const d2=far+(dy+b)**2,m2=far+(my+b)**2;
    let full=reg&&d2<limit-1e-6,echo=mir&&m2<limit-1e-6;
    const hi=radius+turn*Math.sqrt(this.mirror?Math.max(d2,m2):d2);
    for(let i=0;i<6;i++){
      const {normal:n,constant}=this.frustum.planes[i];
      const extent=Math.abs(n.x)*a+Math.abs(n.y)*b+Math.abs(n.z)*c+1e-6;
      const side=x*n.x+z*n.z+constant,up=y*n.y;
      reg=reg&&side+up+extent+hi>=0;
      mir=mir&&side-up+extent+hi>=0;
      if(!reg&&!mir)return -1;
      full=full&&side+up-extent+radius>=0;
      echo=echo&&side-up-extent+radius>=0
    }
    return full||echo?1:0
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
