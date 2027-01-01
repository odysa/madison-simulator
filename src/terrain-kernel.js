// Worker-only. Transfer independent arrays to Three, never WASM memory.
import binary from './terrain-binary.js';
import {scales,steps,specialTile,stitchTerrain} from './terrain-geometry.js';

export function districtKernels(){
  const bytes=Uint8Array.from(atob(binary),c=>c.charCodeAt(0));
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
    let n;
    try{n=wasm.terrain_mesh(x,z,steps[lod],scales[lod])}
    finally{
      // memory.grow detaches existing views, including the shared survey.
      refresh()
    }
    if(!n)return null;
    // The upstream kernel ends with four vertical skirts. Strip only
    // those suffixes before transfer. LOD0 already has 2 m edges.
    const step=steps[lod],cells=128/step,count=(cells+1)**2;
    const buffer=wasm.memory.buffer;
    const position=new Float32Array(buffer,wasm.terrain_positions(),count*3);
    const normal=new Float32Array(buffer,wasm.terrain_normals(),count*3);
    const uv=new Float32Array(buffer,wasm.terrain_uvs(),count*2);
    const index=new Uint16Array(buffer,wasm.terrain_indices(),wasm.terrain_index_count()-24*cells);
    const clip=!!wasm.terrain_clip();
    if(step===2)return {position:position.slice(),normal:normal.slice(),uv:uv.slice(),index:index.slice(),clip,step};
    return stitchTerrain(world,x,z,step,scales[lod],{position,normal,uv,index,clip})
  }
  return Object.assign(build,{refresh})
}
