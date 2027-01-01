import * as T from 'three';
import {withLawnSite} from './meadow-site.js';
import {lawnEdges} from './lawn-ground.js';
import {reserveMeadow,shadeMeadow,shadeShoots} from './grass-field.js';
import {copySurvey} from './terrain-sample.js';

const broken=new WeakSet();
// Grass has a private seed per 4 m square. Keep all decisions about
// mapped barriers in Campus.onLawn, including movable props. The Rust
// traversal computes edge distances, canopy cover, grade, matrices and
// colours in draw order. Return null for a completely empty square.
export function nativeMeadow(wasm,w,material,x,z,count,geometry,seed){
  if(!wasm?.meadow_build||broken.has(wasm)||!copySurvey(wasm,w,x,z,4))return;
  try{
    const {edges,beds,trees,aprons}=lawnEdges(w,x,z,4);
    const woods=w.areasGrid.get(x,z).filter(o=>o[0]===6);
    let words=edges.length*6+trees.length*3+aprons.length*4;
    for(const p of beds)words+=1+p.length;
    for(const [,rings] of woods){
      words++;
      for(const p of rings)words+=1+p.length
    }
    if(words>131072)return;
    const input=wasm.meadow_input(words),cap=count*count;
    const data=new Float64Array(wasm.memory.buffer,input,words);
    let i=0;
    for(const edge of edges){data.set(edge,i);i+=6}
    for(const tree of trees){data.set(tree,i);i+=3}
    for(const [p,d] of aprons){data[i++]=p.x;data[i++]=p.z;data[i++]=p.apron;data[i++]=d}
    const ring=p=>{data[i++]=p.length;data.set(p,i);i+=p.length};
    for(const p of beds)ring(p);
    for(const [,rings] of woods){
      data[i++]=rings.length;
      for(const p of rings)ring(p)
    }
    const ptr=reserveMeadow(wasm,cap);
    const live=withLawnSite(w,()=>wasm.meadow_build(x,z,count,seed,geometry.userData.radius,
      edges.length,trees.length,aprons.length,beds.length));
    if(!live)return null;
    shadeMeadow(wasm,live);
    const memory=wasm.memory.buffer;
    const field=new T.InstancedMesh(geometry,material,cap);
    field.userData.shared=true;field.userData.dispose=()=>field.dispose();field.name='Lawn';
    field.instanceMatrix.array.set(new Float32Array(memory,ptr,16*live));
    const colors=new Float32Array(3*cap).fill(1);
    colors.set(new Float32Array(memory,ptr+cap*64,live*3));
    field.instanceColor=new T.InstancedBufferAttribute(colors,3);
    field.count=live;
    shadeShoots(geometry);
    field.computeBoundingSphere();
    return field
  }catch{broken.add(wasm)}
}
