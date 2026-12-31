import {typedTerrain,cachedWalk} from './controls.mjs';
import {terrainGeo} from '../../src/ground.js';
import {WalkField,writeWalk} from '../../src/walk-surface.js';
import {WalkField as Adapted} from './dist/walk-surface.mjs';
import {hierarchy} from '../../src/ray-bvh.js';
import {PLACES} from '../../src/places.js';
import {specialTile,walkKernel,terrainKernel,rayKernel} from './bridge.mjs';

import {hierarchy as pooled} from './dist/pooled.mjs';
export const spots=['terrace','bascom','lakeshore','mendota','redgym','library','garden','stadium','union','avenue','boathouse'];
export const places=spots.map(id=>PLACES.find(p=>p.id===id)).concat([{id:'state',x:640,z:260}]);
export const levels=[[2,8],[4,2],[8,.5],[16,.25]];
export const route=Array.from({length:76},(_,i)=>[-196+Math.sin(1.17+i*.21)*112,242+Math.cos(.481+i*.28)*79]);
export const points=places.map(({x,z})=>[x,z]);
export const rides=places.flatMap(({x,z})=>Array.from({length:9},(_,i)=>[x+i*8,z+2*i]));
export function check(ok,message){
  if(!ok)throw Error(message);
}

export function identical(a,b,tag){
  check(a?.constructor===b?.constructor&&a.byteLength===b.byteLength,tag+' array shape mismatch');
  const x=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
  const y=new Uint8Array(b.buffer,b.byteOffset,b.byteLength);
  for(let i=0;i<x.length;i++)if(x[i]!==y[i]){
    const k=Math.floor(i/a.BYTES_PER_ELEMENT);
    throw Error(tag+' byte '+i+', element '+k+' expected '+a[k]+' actual '+b[k]);
  }
}
export function sameTerrain(a,b,tag){
  check(!!a===!!b,tag+' changed tile presence');
  if(!a)return;
  check(a.userData.needsClip===b.userData.needsClip,tag+' clip');
  for(const key of ['position','normal','uv'])identical(a.attributes[key].array,b.attributes[key].array,tag+' '+key);
  identical(a.index.array,b.index.array,tag+' index');
}
export function sameTree(a,b,tag){
  for(const field of ['width','rows','end','count','leaves','deepest'])
    check(a[field]===b[field],tag+' '+field+' '+a[field]+' != '+b[field]);
  identical(a.data,b.data,tag+' packed BVH');
}

export function makeKernels(w,modules){
  const kit={js:{terrain:terrainGeo,paint:writeWalk,bvh:hierarchy},tuned:{terrain:typedTerrain,paint:cachedWalk(),bvh:pooled}};
  for(const [key,wasm] of Object.entries(modules)){
    check(!!wasm.simd_enabled()===(key==='simd'),'Wrong build '+key);
    kit[key]={terrain:terrainKernel(wasm,w),paint:walkKernel(wasm),bvh:rayKernel(wasm)};
  }
  return kit;
}

export function terrainInputs(w){
  const tile=new Map();
  const add=(x,z)=>tile.set(x+' '+z,[x,z]);
  for(const {x,z} of places)for(const dx of [-1,0,1])for(const dz of [-1,0,1]){
    add(128*(Math.floor(x/128)+dx),128*(Math.floor(z/128)+dz));
  }
  // Verify boundaries, special grades and the Henry Street extension.
  const [a,b,c,d]=w.bounds;
  for(const x of [a,c-128])for(const z of [b,d-128])add(x,z);
  for(const coords of [[768,128],[896,256],[-384,128],[-128,0],[0,0],[128,0],[512,256]])add(...coords);
  return [...tile.values()].flatMap(([x,z])=>levels.map(([step,scale])=>[x,z,step,scale]));
}

export function verify(w,kit){
  const tally={tiles:0,wasmTiles:0,emptyTiles:0,walkChecks:0,walkUpdates:0,rayCases:0};
  const names=Object.keys(kit).filter(k=>k!=='js');
  for(const args of terrainInputs(w)){
    const result=terrainGeo(w,...args);
    tally.tiles++;
    if(!specialTile(w,...args))tally.wasmTiles++;
    if(!result)tally.emptyTiles++;
    for(const key of names){
      const b=kit[key].terrain(w,...args);
      sameTerrain(result,b,key+' terrain '+args.join(','));
      b?.dispose();
    }
    result?.dispose();
  }
  const views=Object.fromEntries(names.map(k=>[k,new Adapted()]));
  const walk=new WalkField(),full=new WalkField();
  for(const [x,z] of [...points,...rides,...route,...route.slice().reverse(),...points]){
    const moved=walk.update(w,x,z);
    tally.walkChecks++;
    if(moved)tally.walkUpdates++;
    for(const key of names){
      const v=views[key];
      check(v.update(w,x,z,kit[key].paint)===moved,key+' walk trigger');
      check(v.origin.equals(walk.origin),key+' walk origin');
      identical(walk.data,v.data,key+' walk '+x+','+z);
    }
    if(moved){
      full.origin.set(Infinity,Infinity);
      // Match the updated patch's snapped origin at a boundary.
      full.update(w,walk.origin.x+32,walk.origin.y+32);
      identical(walk.data,full.data,'incremental JS vs full refresh');
    }
  }
  const buf=new Uint8Array(512*512*4),out=buf.slice();
  const roads=[[0,2.22,1,'',[-27,-24,-9,-7,6,15,28,19]],[0,6,1,'',[3,5,3,5,30,6]],
    [0,3.12,1,'',[-19,7,31,7]],[0,2.5,1,'',[0,0,0,0]],[5,2.2,1,'',[-24,-21,23,20]]];
  for(const rect of [[0,0,512,512],[0,1,1,512],[73,93,147,233],[1,1,3,4],[0,0,512,1]]){
    buf.fill(101);writeWalk(buf,roads,-32,-32,...rect);
    for(const key of names){
      out.fill(101);kit[key].paint(out,roads,-32,-32,...rect);
      identical(buf,out,key+' strip '+rect.join(','));
    }
  }
  let seed=51375;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5;
  for(const count of [0,1,5,6,23,77,1051,6101,24000]){
    const input=new Float32Array(16*count);
    if(count!==6101)for(let k=0;k<input.length;k++)input[k]=random()*(k%16<4?34:7);
    const a=hierarchy(input,count,3);
    for(const key of names)sameTree(a,kit[key].bvh(input,count,3),key+' ray '+count);
    tally.rayCases++;
  }
  return tally;
}
