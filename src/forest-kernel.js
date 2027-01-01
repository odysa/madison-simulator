import * as T from 'three';
import {forestRecords} from './treeline.js';
import {identity} from './foliage.js';
import {nativeKernels} from './walk-bridge.js';

// Capacity is independent of the visible index count. Every tree uses
// exactly four vertices and six indices in survey order, as in distantStand.
function allocate(capacity,light){
  const g=new T.BufferGeometry();
  const positions=new Float32Array(12*capacity),normals=new Float32Array(12*capacity);
  const tiles=new Float32Array(4*capacity),colors=new Int32Array(4*capacity);
  const words=new Int32Array(8*capacity),uv=new Uint8Array(8*capacity);
  const indices=new Uint16Array(6*capacity);
  for(let i=0;i<capacity;i++){
    const p=i*8,j=i*4,b=i*6;
    uv[p+2]=uv[p+4]=uv[p+5]=uv[p+7]=1;
    indices[b]=j;indices[b+1]=j+1;indices[b+2]=j+2;
    indices[b+3]=j;indices[b+4]=j+2;indices[b+5]=j+3
  }
  const shape=new T.InterleavedBuffer(new Int8Array(words.buffer),8);
  g.setAttribute('position',new T.BufferAttribute(positions,3));
  g.setAttribute('normal',new T.BufferAttribute(normals,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('tint',new T.BufferAttribute(new Uint8Array(colors.buffer),4,true));
  g.setAttribute('tile',new T.BufferAttribute(tiles,1));
  g.setAttribute('flanks',new T.InterleavedBufferAttribute(shape,4,0,true));
  g.setAttribute('span',new T.InterleavedBufferAttribute(shape,4,4,true));
  g.setIndex(new T.BufferAttribute(indices,1));
  g.boundingSphere=new T.Sphere();
  // Keep Three's buffers stable but expose only populated rows to the
  // packer. The index pattern and UVs are immutable across updates.
  g.userData.treeCapacity=capacity;
  const group=new T.Group();
  group.add(new T.Mesh(g,light.crowns));
  return {group,g,capacity,blocks:[],buffers:[
    [g.attributes.position,new Int32Array(positions.buffer),12],
    [g.attributes.normal,new Int32Array(normals.buffer),12],
    [g.attributes.tile,new Int32Array(tiles.buffer),4],
    [g.attributes.tint,colors,4],[shape,words,8]
  ]}
}

let disabled=new URLSearchParams(globalThis.location?.search).get('forestWasm')==='off';

export function refreshForest(forest,world,light){
  const wasm=!disabled&&nativeKernels();
  if(!wasm)return;
  let count=0;
  for(const trees of forest.tiles.values())count+=trees.length;
  if(!count||count>16383)return;
  try{
    let state=forest.packed;
    if(!state||state.capacity<count){
      state=allocate(Math.min(16383,Math.ceil(count*1.25)),light)
    }
    const {g,blocks}=state,updated=[];
    let offset=0,first=0;
    for(const trees of forest.tiles.values()){
      const records=forestRecords(trees,world,identity);
      if(first===offset&&blocks[updated.length]===records)first+=trees.length;
      updated.push(records);
      offset+=trees.length
    }
    // Resolve all survey lookups before taking views into shared WASM
    // memory. No typed array retained by Three depends on that memory.
    const ptr=wasm.forest_buffer(count);
    const input=new Int32Array(wasm.memory.buffer,ptr,count*11);
    offset=0;
    for(const records of updated){
      input.set(records,offset);
      offset+=records.length
    }
    const src=wasm.forest_pack(first);
    const sphere=new Float64Array(wasm.memory.buffer,wasm.forest_sphere(),4);
    g.boundingSphere.center.fromArray(sphere);
    g.boundingSphere.radius=sphere[3];
    g.index.count=count*6;
    g.attributes.uv.count=count*4;
    for(const [attribute] of state.buffers)attribute.count=count*4;
    let at=src;
    if(first<count)for(const [attr,array,stride] of state.buffers){
      const len=stride*(count-first);
      array.set(new Int32Array(wasm.memory.buffer,at,len),first*stride);
      at+=len*4;
      // Preserve preceding edits when several streaming updates happen
      // before an off-screen tree line returns to the camera.
      const scale=4/attr.array.BYTES_PER_ELEMENT;
      const begin=Math.min(first*stride*scale,attr.updateRanges[0]?.start??Infinity);
      attr.clearUpdateRanges();
      attr.addUpdateRange(begin,count*stride*scale-begin);
      attr.needsUpdate=true
    }
    state.blocks=updated;
    forest.packed=state;
    return state.group
  }catch{
    disabled=true;
    return undefined
  }
}
