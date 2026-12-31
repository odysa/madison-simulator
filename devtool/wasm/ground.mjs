// Companion benchmark for the real buildGround path. Uses the isolated
// server's one-line in-memory dispatch, including the JS path for special
// grades. Canvas draw submission is measured. GPU completion is not.
import {readCampus} from '../../src/geo.js';
import {visitCells,detailLevel} from '../../src/arrival-blocks.js';
import {buildGround} from '../../src/ground.js';
import {WalkField} from '../../src/walk-surface.js';
import {terrain} from '../../src/henry.js';
import {release} from '../../src/mesh.js';
import {terrainKernel,specialTile} from './bridge.mjs';
import {typedTerrain} from './controls.mjs';
import {places,check,identical,sameTerrain} from './verify.mjs';
import {loadWasm,now,ordered,summarize,mark} from './timing.mjs';

// Mirror a 32 m change in viewpoint using WorldStream's Balanced ground rings.
// Only cells entering the ring or changing their LOD need new ground meshes.
function ring(w,px,pz){
  const [west,north,east,south]=w.bounds;
  const map=new Map();
  visitCells(px,pz,128,815,null,(i,j,x,z,d)=>{
    if(x<west||z<north||z>=south)return;
    if(x>=east&&(!w.east||x>=terrain.east||z<terrain.north||z>=terrain.south))return;
    map.set(i+'_'+j,{x,z,d,lod:detailLevel(d,[72,238,505])});
  });
  return map;
}

function jobs(w){
  return places.flatMap(({id,x,z})=>{
    const prev=ring(w,x,z);
    return Array.from(ring(w,x+32,z)).filter(([key,g])=>prev.get(key)?.lod!==g.lod)
      .map(([,g])=>({...g,id})).sort((a,b)=>a.d-b.d);
  });
}

export async function ground(rounds){
  check(Number.isInteger(rounds)&&rounds>0,'Invalid rounds');
  const w=await readCampus();
  const {modules}=await loadWasm();
  const kernels={js:null,tuned:{terrain:typedTerrain},scalar:{terrain:terrainKernel(modules.scalar,w)},
    simd:{terrain:terrainKernel(modules.simd,w)}};
  const list=jobs(w),light={u:{}},walk=new WalkField();
  const run=({x,z,lod})=>buildGround(w,light,x,z,lod,walk);
  const texture=m=>{
    const c=m.material.uniforms.groundMap.value.image;
    return c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  };
  const drop=m=>{
    if(!m)return;
    const c=m.material.uniforms.groundMap.value.image;
    release(m);
    c.width=c.height=0;
  };
  const names=Object.keys(kernels),samples=Object.fromEntries(names.map(k=>[k,[]]));
  const counts={jobs:list.length,levels:[0,0,0,0],special:0,nonempty:0};
  let dispatched=0;
  globalThis.wasmLab={terrain(...args){dispatched++;return kernels.scalar.terrain(...args)}};
  drop(run(list[0]));
  check(dispatched===1,'Use the in-memory lab server for this replay');
  try{
    for(const item of list){
      globalThis.wasmLab=null;
      const ref=run(item),image=ref?texture(ref):null;
      counts.levels[item.lod]++;
      if(specialTile(w,item.x,item.z))counts.special++;
      if(ref)counts.nonempty++;
      for(const key of names.slice(1)){
        globalThis.wasmLab=kernels[key];
        const m=run(item);
        sameTerrain(ref?.geometry,m?.geometry,item.id+' '+key);
        if(m){
          identical(image,texture(m),item.id+' '+key+' ground map');
          check(JSON.stringify(ref.material.defines)===JSON.stringify(m.material.defines),'material defines');
        }
        drop(m);
      }
      drop(ref);
    }
    console.log('Verified full ground jobs',JSON.stringify(counts));
    const id='ground-balanced';
    const out=new Array(list.length);
    for(let r=0;r<rounds+2;r++){
      for(const key of ordered(names,r)){
        globalThis.wasmLab=kernels[key];
        if(r>=2)mark('start',id,key,r-2);
        const t=now();
        for(let i=0;i<list.length;i++)out[i]=run(list[i]);
        const dt=now()-t;
        if(r>=2){
          mark('end',id,key,r-2);
          samples[key].push(dt/list.length);
        }
        for(const m of out)drop(m);
        out.fill(null);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    return {scope:'ground',userAgent:navigator.userAgent,crossOriginIsolated,
      ground:counts,scenarios:[{id,units:list.length,samples,stats:summarize(samples)}]};
  }finally{globalThis.wasmLab=undefined}
}
