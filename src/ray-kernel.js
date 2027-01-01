import {embeddedBytes} from './embedded-bytes.js';
import binary from './ray-binary.js';
import {rayKernel} from './ray-bridge.js';
import {fieldSelector} from './ray-selection.js';
import {hierarchy} from './ray-bvh.js';

// Synchronous compilation is confined to the dedicated worker. Keeping the
// small module inline also works in the offline game's blob worker.
function instantiate(){
  const bytes=embeddedBytes(binary);
  const wasm=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  return Object.assign(rayKernel(wasm),{select:fieldSelector(wasm)})
}

export function staticBuilder(enabled,load=instantiate){
  let native;
  const build=(records,count,extraRows)=>{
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
  build.select=(sets,job)=>{
    if(enabled&&job.selection!==false){
      try{
        native??=load();
        return native.select(sets,job)
      }catch{
        enabled=false;
        native=null
      }
    }
    return null
  };
  return build
}
