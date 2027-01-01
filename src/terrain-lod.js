import * as T from 'three';
import {nativeKernels} from './walk-bridge.js';

function morphDelta(wasm,p,q,indices,step){
  const plain=a=>a.itemSize===3&&!a.isInterleavedBufferAttribute&&a.array instanceof Float32Array;
  if(!wasm||!plain(p)||!plain(q)||!p.count||p.count>65535||!(indices instanceof Uint16Array)||
      ![2,4,8].includes(step))return;
  try{
    const addr=wasm.morph_input(p.array.length+q.array.length,indices.length);
    const memory=wasm.memory.buffer;
    const input=new Float32Array(memory,addr,p.array.length+q.array.length);
    input.set(p.array);input.set(q.array,p.array.length);
    new Uint16Array(memory,wasm.morph_indices(),indices.length).set(indices);
    const ptr=wasm.morph_ground(p.count,step);
    return new Float32Array(wasm.memory.buffer,ptr,p.count).slice()
  }catch{/* Recompute the complete height target in JS. */}
}

// Rasterize the outgoing coarse triangles onto the finer lattice once per
// swap. The two levels share the same 2 m boundary, including the corners.
export function terrainMorph(fine,coarse,entering,wasm=nativeKernels('terrain')){
  const {position:p}=fine.attributes,q=coarse.attributes.position;
  // The perimeter fans also have centres at half a lattice step. Map
  // actual samples instead of assuming every vertex belongs to a row.
  // Leave surveyed, off-grid landing joints and shared boundaries fixed.
  const step=Math.max(2,fine.userData.step/2),indices=coarse.index.array;
  const delta=morphDelta(wasm,p,q,indices,step)??project(p,q,indices,step);
  const attr=fine.getAttribute('heightDelta');
  if(attr){attr.array.set(delta);attr.needsUpdate=true}
  else fine.setAttribute('heightDelta',new T.BufferAttribute(delta,1));
  return entering?1:-1
}

function project(p,q,indices,step){
  const n=128/step,stride=n+1;
  const x=p.getX(0),z=p.getZ(0),delta=new Float32Array(p.count);
  const targets=new Uint16Array(stride*stride);
  for(let k=0;k<p.count;k++){
    const i=(p.getX(k)-x)/step,j=(p.getZ(k)-z)/step;
    if(Number.isInteger(i)&&Number.isInteger(j)&&i>0&&j>0&&i<n&&j<n)targets[j*stride+i]=k+1
  }
  for(let k=0;k<indices.length;k+=3){
    const a=indices[k],b=indices[k+1],c=indices[k+2];
    const ax=(q.getX(a)-x)/step,az=(q.getZ(a)-z)/step;
    const bx=(q.getX(b)-x)/step,bz=(q.getZ(b)-z)/step;
    const cx=(q.getX(c)-x)/step,cz=(q.getZ(c)-z)/step;
    const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
    if(!det)continue;
    const i1=Math.min(n-1,Math.max(ax,bx,cx)),j1=Math.min(n-1,Math.max(az,bz,cz));
    for(let j=Math.max(1,Math.ceil(Math.min(az,bz,cz)));j<=j1;j++)
      for(let i=Math.max(1,Math.ceil(Math.min(ax,bx,cx)));i<=i1;i++){
        const at=targets[j*stride+i]-1;
        if(at<0)continue;
        const u=((bz-cz)*(i-cx)+(cx-bx)*(j-cz))/det;
        const v=((cz-az)*(i-cx)+(ax-cx)*(j-cz))/det;
        if(u<0||v<0||u+v>1)continue;
        delta[at]=u*q.getY(a)+v*q.getY(b)+(1-u-v)*q.getY(c)-p.getY(at)
      }
  }
  return delta
}
