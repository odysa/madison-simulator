import {asset,file} from './game-assets.js';

// Keep native URL loading for the portable build and the ordinary fast
// path. Some browsers retain a failed Image request for the whole page.
// Retry an interrupted hosted transfer through a fresh request and blob
// URL so returning to the same entrance does not reuse a failed decode.
/**
 * @template T
 * @param {import('#engine/assets/contracts.ts').TextureLoader<T>} loader
 * @param {string} path
 */
export async function indoorTexture(loader,path){
  const url=await file(path);
  try{return await loader.loadAsync(url)}
  catch(error){
    if(url.startsWith('data:')||!error||typeof error!=='object'||!('type' in error)||error.type!=='error')throw error;
    return asset(path,async response=>{
      const source=URL.createObjectURL(await response.blob());
      try{return await loader.loadAsync(source)}
      finally{URL.revokeObjectURL(source)}
    },true)
  }
}
