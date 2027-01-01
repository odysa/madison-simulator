import {embeddedBytes} from './embedded-bytes.js';
// Worker-only. Transfer independent arrays to Three, never WASM memory.
import binary from './terrain-binary.js';
import {steps,specialTile} from './terrain-geometry.js';
import {sampleTerrain} from './terrain-sample.js';

export function districtKernels(){
  const bytes=embeddedBytes(binary);
  return new WebAssembly.Instance(new WebAssembly.Module(bytes),{math:Math,vectors:{len3:Math.hypot}}).exports;
}

// The lake loads once. Hand out independent transferable buffers, then
// release the temporary storage for the ground survey and building jobs.
export function lakeMaps(compact,wasm){
  if(!wasm)return;
  try{
    const start=wasm.lake_maps(compact),n=2*256*256,side=compact?256:512;
    const data=new Uint8Array(wasm.memory.buffer,start,n*2+4*side*side);
    const maps={waves:data.slice(0,n),focus:data.slice(n,2*n),bed:data.slice(2*n)};
    wasm.lake_release();
    return maps
  }catch{/* Use the unmodified JS generators for this packet. */}
}

export function terrainPacketBuilder(world,wasm=districtKernels()){
  const [west,north,east,south]=world.bounds;
  const size=((east-west)/2+1)*((south-north)/2+1);
  if(size!==world.elevation.length||!(world.elevation instanceof Int16Array))throw Error('Bad height field');
  const addr=wasm.terrain_grid(...world.bounds);
  // Reuse the district worker's survey copy for buildings, foliage and
  // terrain. The main thread keeps its own original height field.
  const survey=()=>new Int16Array(wasm.memory.buffer,addr,size);
  const heights=survey();
  heights.set(world.elevation);
  world.elevation=heights;
  const refresh=()=>{
    if(world.elevation.buffer!==wasm.memory.buffer)world.elevation=survey()
  };
  const build=(x,z,lod)=>{
    if(x%128||z%128||!steps[lod]||specialTile(world,x,z))throw Error('Expected regular terrain tile');
    try{return sampleTerrain(wasm,x,z,lod)}
    finally{
      // memory.grow detaches existing views, including the shared survey.
      refresh()
    }
  }
  return Object.assign(build,{refresh})
}
