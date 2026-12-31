// Shared inputs often appear in many TSL functions and materials in one
// pass. Reuse the node so NodeFrame refreshes it once per render. The
// wrapper, not its current scalar or vector, identifies the live value.
import {uniform,uniformArray} from 'three/tsl';

const parameters=new WeakMap(),arrays=new WeakMap();
export function live(slot){
  let node=parameters.get(slot);
  if(!node){
    node=uniform(slot.value).onRenderUpdate(()=>slot.value);
    parameters.set(slot,node)
  }
  return node
}

export function liveArray(slot,type){
  let layouts=arrays.get(slot);
  if(!layouts)arrays.set(slot,layouts=new Map());
  let node=layouts.get(type);
  if(!node){
    // Arrays are fixed length, but an animation may replace the wrapper's
    // contents. UniformArrayNode repacks the array after this callback.
    node=uniformArray(slot.value,type).onRenderUpdate((_,self)=>{self.array=slot.value});
    layouts.set(type,node)
  }
  return node
}
