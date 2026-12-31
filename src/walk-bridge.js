import binary from './walk-binary.js';
import {walkKernel} from './walk-kernel.js';
import {writeWalk} from './walk-surface.js';

async function load(){
  const bytes=Uint8Array.from(atob(binary),c=>c.charCodeAt(0));
  const {instance}=await WebAssembly.instantiate(bytes);
  return walkKernel(instance.exports)
}

// One scratch arena per page. Play can start before compilation finishes.
// Always repaint the same rectangle if the module fails mid-update.
export function createPainter(compile=load){
  let kernel;
  const paint=(...args)=>{
    if(kernel){
      try{return kernel(...args)}
      catch{kernel=null}
    }
    writeWalk(...args)
  };
  paint.active=()=>!!kernel;
  paint.ready=compile().then(fn=>{kernel=fn;return true},()=>false);
  return paint
}

let shared;
export function pavement(){
  const options=new URLSearchParams(globalThis.location?.search);
  if(options.get('wasm')==='off'||options.get('walkWasm')==='off')return writeWalk;
  return shared??=createPainter()
}
