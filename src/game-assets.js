// Idempotent, local art and map downloads only. Never repeat a room
// request, user action or external link on a transient failure.
/** @param {string} path */
export function assetUrl(path){
  const files=/** @type {typeof globalThis & {MENDOTA_FILES?: Record<string,string>}} */ (globalThis).MENDOTA_FILES;
  // Offline bundles store one copy of each file, without the hosted cache key.
  return files?.[path.split('?')[0]]||'./'+path
}

/** @param {string} path */
export async function file(path){return assetUrl(path)}

/**
 * @overload
 * @param {string} path
 * @returns {Promise<ArrayBuffer>}
 */
/**
 * @template T
 * @overload
 * @param {string} path
 * @param {(response: Response) => Promise<T>} read
 * @param {boolean} [retrying]
 * @returns {Promise<T>}
 */
/**
 * @param {string} path
 * @param {(response: Response) => Promise<unknown>} [read]
 * @param {boolean} [retrying]
 */
export async function asset(path,read=reply=>reply.arrayBuffer(),retrying=false){
  const url=await file(path);
  const attempts=url.startsWith('data:')?1:3;
  for(let i=retrying&&attempts>1?1:0;i<attempts;i++){
    let retry=true;
    try{
      const response=await fetch(url,i?{cache:'reload'}:undefined);
      if(!response.ok){
        retry=response.status===408||response.status===429||response.status>=500;
        throw Error('Cannot load '+path+' ('+response.status+')')
      }
      return await read(response)
    }catch(e){
      if(!retry||i+1===attempts||(e && typeof e==='object' && 'name' in e && e.name==='AbortError'))throw e;
      await new Promise(resolve=>setTimeout(resolve,180*3**i))
    }
  }
}

/** @param {Blob} blob */
export async function imageFromBlob(blob){
  const url=URL.createObjectURL(blob);
  try{
    const image=new Image();
    image.decoding='async';
    image.src=url;
    await image.decode();
    return image
  }finally{URL.revokeObjectURL(url)}
}

/** @param {string} path */
export const webp=path=>asset(path,async reply=>imageFromBlob(await reply.blob()));
