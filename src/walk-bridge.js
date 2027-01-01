import {embeddedBytes} from './embedded-bytes.js';
import binary from './walk-binary.js';
import {lawnSite} from './meadow-site.js';
import {walkKernel} from './walk-kernel.js';
import {writeWalk} from './walk-surface.js';

let exportsReady;
async function load(){
  // Only inflate on first use. The original JS path remains available
  // during decompression and if the browser blocks compilation.
  const stream=new Blob([embeddedBytes(binary)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes=await new Response(stream).arrayBuffer();
  const {instance}=await WebAssembly.instantiate(bytes,{math:Math,vectors:{len3:Math.hypot},campus:{lawn:lawnSite}});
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

// The copy-heavy paths stay selectable for comparisons. JS remains the
// default for them until the whole operation consistently gets faster.
const all=options.get('wasm')==='all';
const enabled={
  treeIndex:options.get('treeIndexWasm')!=='off',
  shrubs:options.get('shrubWasm')!=='off',
  districtView:options.get('districtViewWasm')!=='off',
  sparks:options.get('sparkWasm')!=='off',
  indoor:options.get('indoorWasm')!=='off',
  curbs:options.get('curbWasm')!=='off',
  path:options.get('pathWasm')!=='off',
  groundcover:options.get('groundcoverWasm')!=='off',
  meadow:options.get('meadowWasm')!=='off',
  lawn:all||options.get('lawnWasm')==='on',
  woodland:options.get('woodlandWasm')!=='off',
  terrain:options.get('terrainWasm')!=='off',
  lighting:options.get('lightingWasm')!=='off',
  emitters:options.get('emitterWasm')!=='off',
  lamps:options.get('lampWasm')!=='off',
  reflections:options.get('reflectionsWasm')!=='off',
  shadows:options.get('shadowWasm')!=='off',
  litter:options.get('litterWasm')!=='off',
  roads:options.get('roadWasm')!=='off',
  footprints:options.get('footprintWasm')!=='off',
  props:options.get('propWasm')!=='off',
  instances:options.get('instanceWasm')!=='off',
  turf:options.get('turfWasm')!=='off',
  beds:all||options.get('turfWasm')==='on',
  draw:options.get('drawWasm')!=='off',
  mesh:options.get('meshWasm')!=='off',
  sprays:options.get('sprayWasm')!=='off',
  panels:options.get('panelWasm')!=='off',
  bus:options.get('busWasm')!=='off',
  riding:options.get('ridingWasm')!=='off',
  ground:options.get('groundWasm')!=='off',
  textures:options.get('textureWasm')!=='off'
};
export function nativeKernels(part){
  if(disabled||enabled[part]===false)return;
  if(!shared)pavement();
  return exportsReady
}
