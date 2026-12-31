import binary from './ray-binary.js';
import {rayKernel} from './ray-bridge.js';
import {hierarchy} from './ray-bvh.js';

// Synchronous compilation is confined to the dedicated worker. Keeping the
// small module inline also works in the offline game's blob worker.
function instantiate(){
  const bytes=Uint8Array.from(atob(binary),c=>c.charCodeAt(0));
  return rayKernel(new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports)
}

export function staticBuilder(enabled,load=instantiate){
  let native;
  return (records,count,extraRows)=>{
    if(enabled){
      try{
        native??=load();
        return {...native(records,count,extraRows),wasmKind:'simd'}
      }catch{
        // Compilation may be blocked by policy or missing SIMD. A trap also
        // retires the instance. The untouched JS records can be retried now.
        enabled=false;
        native=null
      }
    }
    return {...hierarchy(records,count,extraRows),wasmKind:'js'}
  }
}
