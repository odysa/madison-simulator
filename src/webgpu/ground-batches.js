import * as T from 'three';
import {Landscape} from '../landscape.js';
import {createCullingBatch} from './culling.js';

// Capture unculled Landscape cells once. Reuse the game's deterministic
// garden exclusions, road edges, tree seeds, leaf spacing and turf tints.
// The Terrace itself is paved. The first lawn starts at the eastern end.
export function groundModels(w){
  const scene=new T.Scene(),solid=new T.ShaderMaterial();
  const source=new Landscape(scene,w,{solid,plants:solid,u:{}});
  source.update(65,22,1,true);
  const grass=[],leaves=[];
  for(const [key,node] of source.cells){
    if(!node)continue;
    if(key.startsWith('1-2-'))grass.push(node);
    if(key.startsWith('1-1-')||key.startsWith('1-3-'))leaves.push(node.children[0].geometry)
  }
  const models=[];
  if(grass.length)models.push(lawnModel(grass));
  if(leaves.length)models.push(leafModel(leaves));
  scene.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    else if(o.geometry&&!o.userData.shared)o.geometry.dispose()
  });
  solid.dispose();
  source.grade.heights.dispose();
  source.turf.uniforms.tufts.value.dispose();
  for(const m of [source.turf,source.fall.blade,source.fall.shadow])m.dispose();
  return models
}

function lawnModel(patches){
  const n=patches.reduce((sum,m)=>sum+m.count,0);
  const matrices=new Float32Array(16*n),colors=new Float32Array(3*n);
  let offset=0;
  for(const mesh of patches){
    matrices.set(mesh.instanceMatrix.array.subarray(0,mesh.count*16),offset*16);
    colors.set(mesh.instanceColor.array.subarray(0,mesh.count*3),offset*3);
    offset+=mesh.count
  }
  // Use only the triangular stems. The fescue cards require a separate
  // alpha atlas and would appear as solid walls without the WebGL shader.
  const prototype=patches[0].geometry;
  const {tile,tint}=prototype.attributes;
  const bare=prototype.index.array.filter(i=>!tile.getX(i));
  // Keep entire stems in the lower LOD, including the base and both
  // upper triangles of a bent blade. Each tip closes one stem.
  const stem=new Uint16Array(tile.count);
  for(let i=0,n=0;i<tile.count;i++){
    stem[i]=n;
    if(prototype.attributes.uv.getY(i)===1)n++
  }
  function blades(step){
    const g=prototype.clone();
    g.setIndex(Array.from(bare.filter(i=>stem[i]%step===0)));
    const t=g.attributes.tint;
    for(let i=0;i<t.count;i++){
      const gain=(tint.getY(i)/.53)**2;
      t.setXYZ(i,.14*gain,.24*gain,.04*gain)
    }
    return g
  }
  return {name:'grass',near:blades(1),far:blades(2),matrices,colors,lodPixels:18}
}

// A simplified curled maple profile replaces the scanned species atlas.
// Preserve each specimen's actual origin, orientation, length, aspect,
// slope and fold. The local Y axis scales with its individual curl.
function leafModel(patches){
  const n=patches.reduce((sum,g)=>sum+g.instanceCount,0);
  const matrices=new Float32Array(n*16),colors=new Float32Array(n*3);
  const matrix=new T.Matrix4(),color=new T.Color();
  const palette=[0xe59328,0xd0641c,0xbc3815,0xf8b324,0x9b391c,0xda7624];
  let j=0;
  for(const g of patches){
    const {leafOrigin:o,form:f,axis:a,leafColor:t}=g.attributes;
    for(let i=0;i<g.instanceCount;i++,j++){
      const len=o.getW(i),s=len*.5,c=f.getX(i),d=f.getY(i),r=f.getW(i)*s;
      const dx=a.getX(i),dz=a.getY(i);
      matrix.set(c*r,0,-d*s,o.getX(i),
        (dx*c+dz*d)*r,len*a.getW(i),(dz*c-dx*d)*s,o.getY(i)+len*.028,
        d*r,0,c*s,o.getZ(i),0,0,0,1).toArray(matrices,j*16);
      color.setHex(palette[f.getZ(i)%palette.length]);
      colors[j*3]=color.r*t.getX(i);
      colors[j*3+1]=color.g*t.getY(i);
      colors[j*3+2]=color.b*t.getZ(i)
    }
  }
  function blade(detail){
    const half=detail?[[0,1],[.19,.57],[.39,.63],[.33,.14],[.83,.42],[.79,.12],
      [1,.03],[.55,-.23],[.74,-.38],[.31,-.52],[.07,-.44],[0,-.96]]:
      [[0,1],[.38,.24],[1,.06],[.58,-.4],[0,-.58]];
    const outline=half.concat(half.slice(1,-1).reverse().map(([x,z])=>[-x,z]));
    const positions=[0,0,0],index=[];
    for(const [i,[x,z]] of outline.entries()){
      positions.push(x,x*x+.24*z*z,z);
      index.push(0,i+1,1+(i+1)%outline.length)
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setIndex(index);g.computeVertexNormals();
    return g
  }
  return {name:'litter',near:blade(true),far:blade(false),matrices,colors,lodPixels:8}
}

export function groundBatches(device,w){
  return groundModels(w).map(model=>{
    const batch=createCullingBatch(device,{...model,vertexTint:true,
      format:'rgba16float',depthFormat:'depth32float'});
    model.near.dispose();model.far.dispose();
    return {name:model.name,...batch}
  })
}
