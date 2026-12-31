// Only the lab imports these adapters. WASM buffers are scratch space.
// The returned results have standalone buffers that Three or a worker can keep.
import * as T from 'three';
import {terrainGeo} from '../../src/ground.js';
import {specialTile} from '../../src/terrain-geometry.js';
export {specialTile};

export {rayKernel} from '../../src/ray-bridge.js';

export function terrainKernel(wasm,w){
  const [west,north,east,south]=w.bounds;
  const size=((east-west)/2+1)*((south-north)/2+1);
  if(size!==w.elevation.length||!(w.elevation instanceof Int16Array))throw Error('Bad height field');
  const addr=wasm.terrain_grid(...w.bounds);
  new Int16Array(wasm.memory.buffer,addr,size).set(w.elevation);
  return (world,x,z,step,scale)=>{
    if(world!==w || x%128 || z%128 || ![2,4,8,16].includes(step) || specialTile(w,x,z))
      return terrainGeo(world,x,z,step,scale);
    const n=wasm.terrain_mesh(x,z,step,scale);
    if(!n)return;
    const g=new T.BufferGeometry();
    const bytes=wasm.memory.buffer;
    const bind=(name,address,width)=>{
      const data=new Float32Array(bytes,address,n*width).slice();
      g.setAttribute(name,new T.BufferAttribute(data,width));
    };
    bind('position',wasm.terrain_positions(),3);
    bind('normal',wasm.terrain_normals(),3);
    bind('uv',wasm.terrain_uvs(),2);
    g.setIndex(new T.BufferAttribute(new Uint16Array(bytes,wasm.terrain_indices(),wasm.terrain_index_count()).slice(),1));
    g.userData.needsClip=!!wasm.terrain_clip();
    return g;
  };
}

export {linesFor,walkKernel} from '../../src/walk-kernel.js';
