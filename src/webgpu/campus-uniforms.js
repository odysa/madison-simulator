// Shared inputs often appear in many TSL functions and materials in one
// pass. Reuse the node so NodeFrame refreshes it once per render. The
// wrapper, not its current scalar or vector, identifies the live value.
import {uniform,uniformArray,uniformGroup} from 'three/tsl';

const parameters=new WeakMap(),arrays=new WeakMap();
export function live(slot){
  let node=parameters.get(slot);
  if(!node){
    node=uniform(slot.value).onRenderUpdate(()=>slot.value);
    parameters.set(slot,node)
  }
  return node
}

// Three's UniformArrayNode writes its full buffer on every draw when it
// belongs to the default object group. Version the group using the exact
// f32 values the shader sees. Compare before Three repacks the array. No
// scratch allocation; a moving skeleton usually differs in the first row.
function changed(node,array){
  const data=node.value,type=node.elementType;
  if(type==='mat4'){
    for(let i=0;i<array.length;i++){
      const matrix=array[i].elements;
      for(let j=0;j<16;j++)if(data[16*i+j]!==Math.fround(matrix[j]))return true
    }
    return false
  }
  if(type!=='vec3'&&type!=='vec4')return true;
  for(let i=0;i<array.length;i++){
    const v=array[i],j=4*i;
    if(data[j]!==Math.fround(v.x)||data[j+1]!==Math.fround(v.y)||
       data[j+2]!==Math.fround(v.z)||type==='vec4'&&data[j+3]!==Math.fround(v.w))return true
  }
  return false
}

export function liveArray(slot,type,group){
  let layouts=arrays.get(slot);
  if(!layouts)arrays.set(slot,layouts=new Map());
  let node=layouts.get(type);
  if(!node){
    // Arrays are fixed length, but an animation may replace the wrapper's
    // contents. UniformArrayNode repacks the array after this callback.
    let prior;
    node=uniformArray(slot.value,type).setGroup(group??uniformGroup('campusMotion')).onRenderUpdate((_,self)=>{
      // setup() creates fresh storage on a new shader compilation. It
      // might already contain the new pose while old bind groups don't.
      if(self.value!==prior||changed(self,slot.value))self.groupNode.needsUpdate=true;
      prior=self.value;
      self.array=slot.value
    });
    layouts.set(type,node)
  }
  return node
}
