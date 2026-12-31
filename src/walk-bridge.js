import binary from './walk-binary.js';
import {walkKernel} from './walk-kernel.js';
import {writeWalk} from './walk-surface.js';

let exportsReady;
async function load(){
  const bytes=Uint8Array.from(atob(binary),c=>c.charCodeAt(0));
  const {instance}=await WebAssembly.instantiate(bytes);
  const paint=walkKernel(instance.exports);
  exportsReady=instance.exports;
  return paint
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

const options=new URLSearchParams(globalThis.location?.search);
const disabled=options.get('wasm')==='off';
let shared;
export function pavement(){
  if(disabled)return writeWalk;
  shared??=createPainter();
  return options.get('walkWasm')==='off'?writeWalk:shared
}

// Keep the two copy-heavy kernels selectable until browser replays show
// a gain. The all switch is for full visual comparisons on this branch.
const all=options.get('wasm')==='all';
const path=all||options.get('pathWasm')==='on';
const lawn=all||options.get('lawnWasm')==='on';
export function nativeKernels(part){
  if((part==='path'&&!path)||(part==='lawn'&&!lawn))return;
  if(!shared&&!disabled)pavement();
  return exportsReady
}
