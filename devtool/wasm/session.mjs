import {terrainKernel,specialTile,walkKernel} from './bridge.mjs';

// Opt-in on the isolated server only. Compile a single module per mode,
// initialize the height survey lazily and post its compiled module (never
// the multi-MiB linear memory) to the existing ray worker.
export async function configure(query){
  const mode=new URLSearchParams(query).get('wasm');
  globalThis.wasmLab=undefined;
  if(!['simd','scalar','auto','bvh'].includes(mode))return;
  for(const kind of mode==='auto'||mode==='bvh'?['simd','scalar']:[mode]){
    try{
      const url='/devtool/wasm/dist/'+kind+'.wasm';
      const response=await fetch(url);
      if(!response.ok)throw Error('Module not available');
      const module=await WebAssembly.compile(await response.arrayBuffer());
      if(mode==='bvh'){
        // Keep main's terrain and walk code. No WASM linear memory on
        // the main thread, no extra survey copy or road segment cache.
        globalThis.wasmLab={kind,module,workerOnly:true};
        return;
      }
      const instance=new WebAssembly.Instance(module);
      const paint=walkKernel(instance.exports);
      let cache,terrain;
      const counts={tiles:0,fallback:0,patches:0};
      globalThis.wasmLab={kind,module,counts,
        terrain(w,x,z,step,scale){
          if(cache!==w){terrain=terrainKernel(instance.exports,w);cache=w;}
          counts[specialTile(w,x,z)?'fallback':'tiles']++;
          return terrain(w,x,z,step,scale);
        },
        paint(...args){counts.patches++;paint(...args);}
      };
      return;
    }catch(e){
      console.warn('WASM lab unavailable',kind,e);
    }
  }
}
