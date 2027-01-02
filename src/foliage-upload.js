// WebGPU may have several consumers at different revisions. Record the
// latest edit separately from Three's pending union, which is cleared by
// WebGL draws. A reader that missed more than one edit must refresh.
const changed=new WeakMap();
export function lastFoliageEdit(buffer){return changed.get(buffer)}

// Only the changed slots need to reach the GPU. Three consumes these
// ranges on draw, so a culled mesh can still have pending writes from
// earlier frames, even beyond its current count. Keep a single union.
export function uploadInstances(buffer,first,end){
  const stride=buffer.stride||buffer.itemSize;
  const start=first*stride,stop=end*stride;
  const pending=buffer.updateRanges[0];
  if(pending){
    const last=Math.max(stop,pending.start+pending.count);
    pending.start=Math.min(start,pending.start);
    pending.count=last-pending.start
  }else buffer.addUpdateRange(start,stop-start);
  buffer.needsUpdate=true;
  if(buffer.isInstancedInterleavedBuffer){
    let edit=changed.get(buffer);
    if(!edit)changed.set(buffer,edit={});
    edit.version=buffer.version;edit.start=start;edit.stop=stop
  }
}
