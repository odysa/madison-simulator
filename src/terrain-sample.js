import {scales,steps,specialTile} from './terrain-geometry.js';
import {Campus} from './geo.js';

// The worker owns a persistent survey. On the main thread copy only this
// 128 m tile and a 2 m border for the normal samples. Never retain a second
// campus-wide height map or a view of possibly detached linear memory.
export function localTerrain(wasm,w,x,z,lod){
  if(!wasm||x%128||z%128||!steps[lod]||w.altitude!==Campus.prototype.altitude||
    w.survey!==Campus.prototype.survey||!(w.elevation instanceof Int16Array)||specialTile(w,x,z))return;
  const [west,north,east,south]=w.bounds;
  if(x<west||z<north||x+128>east||z+128>south||w.cols!==(east-west)/2+1||
      w.elevation.length!==w.cols*((south-north)/2+1))return;
  const a=Math.max(west,x-2),b=Math.max(north,z-2),c=Math.min(east,x+130),d=Math.min(south,z+130);
  const stride=(c-a)/2+1,rows=(d-b)/2+1;
  try{
    const ptr=wasm.terrain_grid(a,b,c,d);
    wasm.terrain_origin(west,north,east,south);
    const target=new Int16Array(wasm.memory.buffer,ptr,rows*stride);
    let at=((b-north)*w.cols+(a-west))/2;
    for(let j=0;j<rows;j++,at+=w.cols)target.set(w.elevation.subarray(at,at+stride),j*stride);
    return sampleTerrain(wasm,x,z,lod)
  }catch{/* Undefined selects the original terrain sampler. Null means water. */}
}

export function sampleTerrain(wasm,x,z,lod){
  const step=steps[lod],n=wasm.terrain_mesh(x,z,step,scales[lod]);
  if(!n)return null;
  const buffer=wasm.memory.buffer;
  return {
    position:new Float32Array(buffer,wasm.terrain_positions(),n*3).slice(),
    normal:new Float32Array(buffer,wasm.terrain_normals(),n*3).slice(),
    uv:new Float32Array(buffer,wasm.terrain_uvs(),n*2).slice(),
    index:new Uint16Array(buffer,wasm.terrain_indices(),wasm.terrain_index_count()).slice(),
    clip:!!wasm.terrain_clip(),step
  }
}
